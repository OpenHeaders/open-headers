/**
 * Workbench `reflectGrpcServer` route over the real wire — the node
 * host's ask of a gRPC server for its own definition, driven as the
 * workbench drives it: the door's handler, the shared route, the REAL
 * setup and resolver (entity-store leaves and the storage slots
 * mocked), the REAL node HTTP/2 transport, against h2c servers that
 * answer as reflecting servers do — one that holds both versions of
 * the protocol, one that holds the older alone and answers the current
 * one unimplemented in its response head, one with reflection off, one
 * that wants a credential.
 *
 * Pins what only a real HTTP/2 exchange shows: the requests written on
 * one open stream and answered in order, the half-close once every
 * request is answered, a trailers-only refusal read while the ask is
 * still writing and the same ask made again by the older version; and
 * the handler contract (uid over draft, the request's own variables
 * and credential on the wire, the settled ask on `success: true`).
 */

import { createServer as createHttp2Server, type Http2Server, type ServerHttp2Stream } from 'node:http2';
import {
  buildRegistry,
  createGrpcFrameReader,
  decodeMessage,
  encodeMessage,
  GRPC_REFLECTION_PATHS,
  type ProtoJsonValue,
  parseProto,
  writeGrpcFrame,
} from '@openheaders/core/proto';
import type { GrpcRequest, Vault } from '@openheaders/core/types';
import { afterEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  vault: vi.fn((): Vault => ({ schemaVersion: 5, secrets: [] })),
  storageSlots: new Map<string, unknown[]>(),
}));

vi.mock('@openheaders/oracle/entity/environment-store', () => ({
  getActiveEnvironmentId: () => null,
  getDefaultEnvironmentId: () => null,
  getActiveEnvironmentIdForWorkspace: async () => null,
  getDefaultEnvironmentIdForWorkspace: async () => null,
  getEnvironments: () => [],
  getEnvironmentsForWorkspace: () => [],
  getVault: () => h.vault(),
  getVaultForWorkspace: () => h.vault(),
  getWorkspaceVariables: () => ({ schemaVersion: 5, variables: [] }),
  getWorkspaceVariablesForWorkspace: () => ({ schemaVersion: 5, variables: [] }),
}));
vi.mock('@openheaders/oracle/entity/request-store', () => ({
  getRequestCollections: () => [],
  getRequestCollectionsForWorkspace: () => [],
}));
vi.mock('@openheaders/oracle/entity/rule-store', () => ({
  getCollections: () => [],
  getCollectionsForWorkspace: () => [],
}));
vi.mock('@openheaders/oracle/entity/template-store', () => ({
  getTemplateCollections: () => [],
  getTemplateCollectionsForWorkspace: () => [],
}));
vi.mock('@openheaders/oracle/entity/files-store', () => ({
  listFiles: async () => [],
}));
vi.mock('@openheaders/oracle/rule-engine/variables-resolver', () => ({
  getLiveRegistrySnapshot: () => new Map(),
  getLiveRegistrySnapshotForWorkspace: () => new Map(),
}));
vi.mock('@openheaders/oracle/workspace/extension-workspace-store', () => ({
  getActiveWorkspaceId: () => 'ws-active',
  peekActiveWorkspaceId: () => 'ws-active',
}));
vi.mock('@openheaders/oracle/entity/arrival-trust-store', () => ({
  readArrivalTrust: async () => ({ workspaceHeld: false, heldCollections: [] }),
}));
vi.mock('@openheaders/oracle/storage', () => ({
  wsKeys: (ws: string) => ({
    grpcRequests: { key: `oh.ws.${ws}.grpcRequests` },
    specs: { key: `oh.ws.${ws}.specs` },
  }),
  hostStorage: {
    getValidatedArray: async (spec: { key: string }) => h.storageSlots.get(spec.key) ?? [],
  },
}));

import { handleReflectGrpcServerRpc } from '../../../src/daemon/execute-grpc-request-rpc';

/** Every case speaks through one door — this host's own window — over this host's own HTTP/2 stack. */
const reflect = (message: Record<string, unknown>) => handleReflectGrpcServerRpc(message, { asker: 'own-window' });

/** The protocol's messages by field number, and a file descriptor's
 *  first three fields — what a server writes its answers from. */
const SERVER_MESSAGES = buildRegistry([
  {
    path: 'server.proto',
    census: parseProto(`syntax = "proto3";
package server;

message Request {
  oneof message_request {
    string file_by_filename = 3;
    string file_containing_symbol = 4;
    string list_services = 7;
  }
}
message Response {
  oneof message_response {
    Files file_descriptor_response = 4;
    Services list_services_response = 6;
    Refusal error_response = 7;
  }
}
message Files { repeated bytes file_descriptor_proto = 1; }
message Services { repeated Service service = 1; }
message Service { string name = 1; }
message Refusal {
  int32 error_code = 1;
  string error_message = 2;
}
message File {
  string name = 1;
  string package = 2;
  repeated string dependency = 3;
}
`),
  },
]);

const SERVICE = 'library.v1.Library';
const FILES: Record<string, string[]> = { 'library.proto': ['common.proto'], 'common.proto': [] };

function descriptorBase64(name: string): string {
  const bytes = encodeMessage(SERVER_MESSAGES, 'server.File', { name, dependency: FILES[name] });
  return Buffer.from(bytes).toString('base64');
}

function answerTo(asked: Record<string, string>): ProtoJsonValue {
  if (asked.listServices !== undefined) return { listServicesResponse: { service: [{ name: SERVICE }] } };
  // A file's answer carries the file alone: what it imports is asked for by name.
  if (asked.fileContainingSymbol === SERVICE) {
    return { fileDescriptorResponse: { fileDescriptorProto: [descriptorBase64('library.proto')] } };
  }
  if (asked.fileByFilename !== undefined && FILES[asked.fileByFilename] !== undefined) {
    return { fileDescriptorResponse: { fileDescriptorProto: [descriptorBase64(asked.fileByFilename)] } };
  }
  return { errorResponse: { errorCode: 5, errorMessage: 'not found' } };
}

interface ServerLog {
  /** The path and the metadata of every exchange, in order. */
  exchanges: { path: string; authorization: string | undefined; tenant: string | undefined }[];
  /** What each exchange was asked, in order. */
  asked: string[][];
  halfClosed: number;
}

const servers: Http2Server[] = [];
afterEach(() => {
  for (const s of servers.splice(0)) s.close();
  h.storageSlots.clear();
  h.vault.mockReset();
  h.vault.mockImplementation(() => ({ schemaVersion: 5, secrets: [] }));
});

/** A reflecting h2c server holding `holds` of the protocol's two versions. */
async function startServer(
  holds: readonly string[],
  wantsBearer?: string,
): Promise<{ authority: string; log: ServerLog }> {
  const log: ServerLog = { exchanges: [], asked: [], halfClosed: 0 };
  const server = createHttp2Server();
  server.on('stream', (stream: ServerHttp2Stream, headers) => {
    stream.on('error', () => {});
    const path = String(headers[':path'] ?? '');
    const authorization = typeof headers.authorization === 'string' ? headers.authorization : undefined;
    const tenant = typeof headers['x-tenant'] === 'string' ? headers['x-tenant'] : undefined;
    log.exchanges.push({ path, authorization, tenant });
    const asked: string[] = [];
    log.asked.push(asked);
    const refusal = !holds.includes(path)
      ? { code: 12, message: 'unknown service' }
      : wantsBearer !== undefined && authorization !== `Bearer ${wantsBearer}`
        ? { code: 16, message: 'no token' }
        : null;
    if (refusal !== null) {
      // As a stock server answers: the status in the response head, at once, no message.
      stream.on('data', () => {});
      stream.respond(
        {
          ':status': 200,
          'content-type': 'application/grpc',
          'grpc-status': String(refusal.code),
          'grpc-message': refusal.message,
        },
        { endStream: true },
      );
      return;
    }
    stream.respond({ ':status': 200, 'content-type': 'application/grpc+proto' }, { waitForTrailers: true });
    stream.on('wantTrailers', () => stream.sendTrailers({ 'grpc-status': '0' }));
    const reader = createGrpcFrameReader();
    stream.on('data', (chunk: Buffer) => {
      for (const frame of reader.push(new Uint8Array(chunk))) {
        const request = decodeMessage(SERVER_MESSAGES, 'server.Request', frame.data) as Record<string, string>;
        asked.push(
          request.listServices !== undefined ? 'list' : (request.fileContainingSymbol ?? request.fileByFilename),
        );
        stream.write(Buffer.from(writeGrpcFrame(encodeMessage(SERVER_MESSAGES, 'server.Response', answerTo(request)))));
      }
    });
    stream.on('end', () => {
      log.halfClosed += 1;
      if (!stream.destroyed) stream.end();
    });
  });
  servers.push(server);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  if (address === null || typeof address === 'string') throw new Error('no port');
  return { authority: `127.0.0.1:${address.port}`, log };
}

function grpcRequest(authority: string, overrides: Partial<GrpcRequest> = {}): GrpcRequest {
  return {
    schemaVersion: 5,
    uid: 'grpc0001',
    path: 'requests/default/ask-grpc0001',
    name: 'Ask',
    url: authority,
    tls: false,
    message: '{}',
    metadata: [],
    ...overrides,
  };
}

describe('handleReflectGrpcServerRpc — over the real wire', () => {
  it('asks a server that holds both versions on one stream, and follows an import by its name', async () => {
    const { authority, log } = await startServer(GRPC_REFLECTION_PATHS);
    const result = await reflect({ draft: grpcRequest(authority) });
    expect(result.success).toBe(true);
    expect(result.reflection?.failure).toBeNull();
    expect(result.reflection?.definition).toMatchObject({ version: 'v1', services: [SERVICE] });
    expect(result.reflection?.definition?.files.map((file) => file.name)).toEqual(['library.proto', 'common.proto']);
    expect(log.exchanges.map((exchange) => exchange.path)).toEqual([GRPC_REFLECTION_PATHS[0]]);
    expect(log.asked).toEqual([['list', SERVICE, 'common.proto']]);
    expect(log.halfClosed).toBe(1);
    // This host's own stack answered — no other host is stamped.
    expect(result.reflection?.executedOn).toBeUndefined();
  });

  it('asks again by the older version a server that answers the current one unimplemented in its head', async () => {
    const { authority, log } = await startServer([GRPC_REFLECTION_PATHS[1]]);
    const result = await reflect({ draft: grpcRequest(authority) });
    expect(result.reflection?.definition).toMatchObject({ version: 'v1alpha', services: [SERVICE] });
    expect(log.exchanges.map((exchange) => exchange.path)).toEqual([...GRPC_REFLECTION_PATHS]);
    expect(log.asked[1]).toEqual(['list', SERVICE, 'common.proto']);
  });

  it('a server with reflection off answers both versions so', async () => {
    const { authority, log } = await startServer([]);
    const result = await reflect({ draft: grpcRequest(authority) });
    expect(result).toMatchObject({ success: true, reflection: { definition: null, failure: { kind: 'unavailable' } } });
    expect(log.exchanges).toHaveLength(2);
  });

  it("carries the request's own variables and credential, and reads a refusal in the server's own words", async () => {
    h.vault.mockImplementation(() => ({
      schemaVersion: 5,
      secrets: [
        { uid: 'vlt00001', kind: 'string', name: 'api_token', value: 'tok-123' },
        { uid: 'vlt00002', kind: 'string', name: 'tenant', value: 'acme' },
      ],
    }));
    const { authority, log } = await startServer(GRPC_REFLECTION_PATHS, 'tok-123');
    const signedIn = await reflect({
      draft: grpcRequest(authority, {
        auth: { type: 'bearer', token: '{{vault.api_token}}' },
        metadata: [{ uid: 'm1', key: 'x-tenant', value: '{{vault.tenant}}' }],
      }),
    });
    expect(signedIn.reflection?.definition?.services).toEqual([SERVICE]);
    expect(log.exchanges[0]).toMatchObject({ authorization: 'Bearer tok-123', tenant: 'acme' });

    const anonymous = await reflect({ draft: grpcRequest(authority) });
    expect(anonymous.reflection?.failure).toEqual({ kind: 'refused', code: 16, message: 'no token' });
    // A refusal of the ask is no missing version — the older one is not tried.
    expect(log.exchanges).toHaveLength(2);
  });

  it('nothing listening is the dial failure a call reports', async () => {
    const result = await reflect({ draft: grpcRequest('127.0.0.1:9') });
    expect(result.success).toBe(true);
    expect(result.reflection?.definition).toBeNull();
    expect(result.reflection?.failure).toMatchObject({ kind: 'failed', localStatus: 14 });
  });
});

describe('handleReflectGrpcServerRpc — the handler contract', () => {
  it('prefers the stored request over a draft, and answers a uid that names nothing as an unasked ask', async () => {
    const { authority, log } = await startServer(GRPC_REFLECTION_PATHS);
    h.storageSlots.set('oh.ws.ws-active.grpcRequests', [grpcRequest(authority)]);
    const stored = await reflect({ grpcRequestUid: 'grpc0001', draft: grpcRequest('127.0.0.1:9') });
    expect(stored.reflection?.definition?.services).toEqual([SERVICE]);
    expect(log.exchanges).toHaveLength(1);

    expect(await reflect({ grpcRequestUid: 'grpc-none' })).toEqual({
      success: true,
      reflection: {
        definition: null,
        failure: { kind: 'failed', message: 'gRPC request grpc-none not found' },
        durationMs: 0,
      },
    });
    expect(await reflect({})).toEqual({ success: false, error: 'No gRPC request or draft provided' });
  });
});
