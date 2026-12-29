/**
 * gRPC server reflection — the ask of a server for its own definition,
 * against a fake transport that answers as a reflecting server does
 * (one answer a request, in order, on one stream; a version it does
 * not hold answered unimplemented in the head). The server's messages
 * are written through the core codec from the protocol's field
 * numbers, its files as serialized descriptors that name what they
 * import.
 *
 * Pins the exchange (the list, a file a listed service, an import the
 * answers did not carry asked by name once, a refused name kept beside
 * the rest), the two versions (the older one asked when the current
 * one is not held, the credential on both, neither held = reflection
 * off), the failure kinds with the server's own words, the wire policy
 * (the ask's own deadline unless the request sets one, the byte cap,
 * Stop), and what the ask shares with a call's setup: the address, the
 * metadata rows and the credential resolved the same way, the gate on
 * a secret manager's failure, one-time codes gated and recorded once,
 * a held device's unread token — and what it leaves out: the message
 * is never resolved.
 */

import {
  buildRegistry,
  decodeMessage,
  encodeMessage,
  GRPC_REFLECTION_PATHS,
  type ProtoJsonValue,
  parseProto,
  writeGrpcFrame,
} from '@openheaders/core/proto';
import { createTotpUsageTracker, type TotpCooldownPlane, type TotpUsage } from '@openheaders/core/totp';
import type { ConcreteAuthConfig, GrpcRequest, Vault } from '@openheaders/core/types';
import { decodeBase64Bytes } from '@openheaders/core/utils';
import { buildPostResolveError, type ResolutionError } from '@openheaders/core/variables';
import {
  GRPC_REFLECTION_DEADLINE_MS,
  GRPC_REFLECTION_MAX_BYTES,
  reflectGrpcServer,
} from '@openheaders/oracle/live/grpc-exec/reflect';
import {
  type GrpcStreamCallbacks,
  type GrpcTransport,
  GrpcTransportError,
  type GrpcTransportStreamRequest,
} from '@openheaders/oracle/live/grpc-exec/transport';
import { stopActiveSend } from '@openheaders/oracle/live/request-exec/send-stream';
import type { SessionResolve } from '@openheaders/oracle/live/request-exec/session-resolution';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/entity/trusted-roots-store', () => ({
  getTrustedRootPemsForWorkspace: () => [],
}));
vi.mock('../../../src/entity/device-trust-store', () => ({
  getDeviceTrustPems: () => [],
}));
// An ask on the injected path builds no oracle resolver, like a call.
vi.mock('../../../src/live/request-exec/resolver-scope', () => ({
  buildResolver: () => {
    throw new Error('the oracle resolver was built on the injected path');
  },
}));

/** The protocol's messages by field number, and a file descriptor's
 *  first three fields — what a server writes its answers from. */
const SERVER_MESSAGES = buildRegistry([
  {
    path: 'server.proto',
    census: parseProto(`syntax = "proto3";
package server;

message Request {
  string host = 1;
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

interface ServedFile {
  name: string;
  services: string[];
  imports: string[];
}

interface ServerScript {
  files: ServedFile[];
  /** The versions the server holds; default both. */
  holds?: readonly string[];
  /** Whether a file's answer carries the files it imports; default yes. */
  sendsImports?: boolean;
  /** Names the server refuses a file for. */
  refuses?: readonly string[];
  /** A status the server ends every exchange with before any message. */
  endsWith?: { code: number; message: string };
}

const LIBRARY: ServedFile = { name: 'library.proto', services: ['library.v1.Library'], imports: ['common.proto'] };
const SHOP: ServedFile = { name: 'shop.proto', services: ['shop.v1.Shop'], imports: ['common.proto'] };
const COMMON: ServedFile = { name: 'common.proto', services: [], imports: ['base.proto'] };
const BASE: ServedFile = { name: 'base.proto', services: [], imports: [] };
const ALL: ServedFile[] = [LIBRARY, SHOP, COMMON, BASE];

function descriptorOf(file: ServedFile): Uint8Array {
  return encodeMessage(SERVER_MESSAGES, 'server.File', { name: file.name, dependency: file.imports });
}

function base64Of(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('base64');
}

function fileNameOf(descriptorBase64: string): string {
  const bytes = decodeBase64Bytes(descriptorBase64);
  if (bytes === null) throw new Error('a descriptor that is not base64');
  return (decodeMessage(SERVER_MESSAGES, 'server.File', new Uint8Array(bytes)) as { name: string }).name;
}

function withImports(script: ServerScript, file: ServedFile, seen = new Set<string>()): ServedFile[] {
  if (seen.has(file.name)) return [];
  seen.add(file.name);
  const imported = file.imports.flatMap((name) => {
    const next = script.files.find((candidate) => candidate.name === name);
    return next !== undefined ? withImports(script, next, seen) : [];
  });
  return [file, ...imported];
}

function answerOf(script: ServerScript, asked: Record<string, string>): ProtoJsonValue {
  if (asked.listServices !== undefined) {
    return {
      listServicesResponse: { service: script.files.flatMap((file) => file.services).map((name) => ({ name })) },
    };
  }
  const name = asked.fileContainingSymbol ?? asked.fileByFilename;
  const file =
    asked.fileContainingSymbol !== undefined
      ? script.files.find((candidate) => candidate.services.includes(name))
      : script.files.find((candidate) => candidate.name === name);
  if (file === undefined || script.refuses?.includes(name)) {
    return { errorResponse: { errorCode: 5, errorMessage: `not found: ${name}` } };
  }
  const sent = script.sendsImports === false ? [file] : withImports(script, file);
  return { fileDescriptorResponse: { fileDescriptorProto: sent.map((one) => base64Of(descriptorOf(one))) } };
}

/** A transport whose streams a scripted server answers. */
function reflectingTransport(script: ServerScript) {
  const opened: GrpcTransportStreamRequest[] = [];
  /** What each exchange was asked, in order: `list`, a symbol, a file name. */
  const asked: string[][] = [];
  const halfClosed: boolean[] = [];
  const signals: (AbortSignal | undefined)[] = [];
  const holds = script.holds ?? GRPC_REFLECTION_PATHS;
  const transport: GrpcTransport = {
    invoke: () => Promise.reject(new Error('an ask never makes a unary call')),
    openStream(request, cb, signal) {
      const index = opened.push(request) - 1;
      asked.push([]);
      halfClosed.push(false);
      signals.push(signal);
      let ended = false;
      const end = (trailers?: { code: number; message: string }): void => {
        if (ended) return;
        ended = true;
        if (trailers !== undefined) {
          cb.onTrailers([
            { key: 'grpc-status', value: String(trailers.code) },
            { key: 'grpc-message', value: trailers.message },
          ]);
        }
        cb.onEnd();
      };
      signal?.addEventListener('abort', () => end(), { once: true });
      const refused = !holds.includes(request.path)
        ? { code: 12, message: 'unknown service' }
        : (script.endsWith ?? null);
      queueMicrotask(() => {
        if (ended) return;
        if (refused !== null) {
          // A trailers-only reply: the status rides the head, no message follows.
          cb.onHead(200, [
            { key: 'content-type', value: 'application/grpc' },
            { key: 'grpc-status', value: String(refused.code) },
            { key: 'grpc-message', value: refused.message },
          ]);
          ended = true;
          cb.onEnd();
          return;
        }
        cb.onHead(200, [{ key: 'content-type', value: 'application/grpc+proto' }]);
      });
      return {
        sendMessage(message) {
          const request = decodeMessage(SERVER_MESSAGES, 'server.Request', message) as Record<string, string>;
          asked[index].push(
            request.listServices !== undefined ? 'list' : (request.fileContainingSymbol ?? request.fileByFilename),
          );
          if (refused !== null) return;
          const answer = encodeMessage(SERVER_MESSAGES, 'server.Response', answerOf(script, request));
          queueMicrotask(() => {
            if (!ended) cb.onData(writeGrpcFrame(answer));
          });
        },
        halfClose() {
          halfClosed[index] = true;
          queueMicrotask(() => end({ code: 0, message: 'OK' }));
        },
      };
    },
  };
  return { transport, opened, asked, halfClosed, signals };
}

/** A transport whose one stream the test drives by hand. */
function handDrivenTransport() {
  let callbacks: GrpcStreamCallbacks | null = null;
  let signal: AbortSignal | undefined;
  let halfClosed = false;
  const transport: GrpcTransport = {
    invoke: () => Promise.reject(new Error('an ask never makes a unary call')),
    openStream(_request, cb, sig) {
      callbacks = cb;
      signal = sig;
      sig?.addEventListener('abort', () => cb.onEnd(), { once: true });
      return {
        sendMessage: () => {},
        halfClose: () => {
          halfClosed = true;
        },
      };
    },
  };
  return {
    transport,
    halfClosed: () => halfClosed,
    cb: (): GrpcStreamCallbacks => {
      if (callbacks === null) throw new Error('openStream not called');
      return callbacks;
    },
    aborted: () => signal?.aborted === true,
  };
}

/** Until the ask has opened its stream — the setup is asynchronous. */
async function opened(fake: ReturnType<typeof handDrivenTransport>): Promise<GrpcStreamCallbacks> {
  await vi.waitFor(() => fake.cb());
  return fake.cb();
}

const SCOPE: Record<string, string> = { host: 'grpc.openheaders.io', tenant: 'acme', token: 'tok-123' };

/** A `vault.` name is a secret-manager entry no broker answers; any other miss is a plain one. */
const scopedResolution: SessionResolve = (template, unresolved: Map<string, ResolutionError>) =>
  template.replace(/\{\{([^}]+)\}\}/g, (whole, name: string) => {
    const value = SCOPE[name.trim()];
    if (value !== undefined) return value;
    const reason = name.trim().startsWith('vault.') ? 'secret-broker-unreachable' : 'unresolved';
    unresolved.set(name.trim(), buildPostResolveError(name, reason, undefined));
    return whole;
  });

function grpcRequest(overrides: Partial<GrpcRequest> = {}): GrpcRequest {
  return {
    schemaVersion: 5,
    uid: 'grpc0001',
    path: 'requests/api-rcol0001/note-grpc0001',
    name: 'Ask',
    url: '{{host}}:443',
    tls: true,
    message: '{"text":"{{vault.only-the-call-reads-this}}"}',
    metadata: [{ uid: 'm1', key: 'x-tenant', value: '{{tenant}}' }],
    ...overrides,
  };
}

function ask(transport: GrpcTransport, request = grpcRequest(), extra: Record<string, unknown> = {}) {
  return reflectGrpcServer(request, {
    workspaceId: 'ws-1',
    environmentId: undefined,
    transport,
    resolution: scopedResolution,
    authChain: [],
    settingsChain: [],
    ...extra,
  });
}

describe('reflectGrpcServer — the exchange', () => {
  it('asks the list, then the file of each listed service, on one stream of the current version', async () => {
    const server = reflectingTransport({ files: ALL });
    const answer = await ask(server.transport);
    expect(answer.failure).toBeNull();
    expect(answer.definition?.version).toBe('v1');
    expect(answer.definition?.services).toEqual(['library.v1.Library', 'shop.v1.Shop']);
    // The imports rode with the files — nothing is asked by name, each file is kept once.
    expect(server.asked).toEqual([['list', 'library.v1.Library', 'shop.v1.Shop']]);
    expect(answer.definition?.files.map((file) => file.name)).toEqual([
      'library.proto',
      'common.proto',
      'base.proto',
      'shop.proto',
    ]);
    expect(answer.definition?.files.map((file) => fileNameOf(file.descriptorBase64))).toEqual([
      'library.proto',
      'common.proto',
      'base.proto',
      'shop.proto',
    ]);
    expect(answer.definition?.refused).toBeUndefined();
    expect(server.halfClosed).toEqual([true]);
  });

  it('asks by name for an import no answer carried — once, and for what that file imports in turn', async () => {
    const server = reflectingTransport({ files: ALL, sendsImports: false });
    const answer = await ask(server.transport);
    expect(server.asked).toEqual([['list', 'library.v1.Library', 'shop.v1.Shop', 'common.proto', 'base.proto']]);
    expect(answer.definition?.files.map((file) => file.name)).toEqual([
      'library.proto',
      'shop.proto',
      'common.proto',
      'base.proto',
    ]);
  });

  it('keeps what the server answered beside a name it refused', async () => {
    const server = reflectingTransport({ files: ALL, refuses: ['shop.v1.Shop'] });
    const answer = await ask(server.transport);
    expect(answer.failure).toBeNull();
    expect(answer.definition?.services).toEqual(['library.v1.Library', 'shop.v1.Shop']);
    expect(answer.definition?.files.map((file) => file.name)).toEqual(['library.proto', 'common.proto', 'base.proto']);
    expect(answer.definition?.refused).toEqual([{ name: 'shop.v1.Shop', code: 5, message: 'not found: shop.v1.Shop' }]);
  });

  it('a server that lists no service answers an empty definition', async () => {
    const server = reflectingTransport({ files: [] });
    const answer = await ask(server.transport);
    expect(answer.definition).toEqual({ version: 'v1', services: [], files: [] });
    expect(server.halfClosed).toEqual([true]);
  });

  it('dials the request as a call would — its address, its rows, its credential — and never resolves the message', async () => {
    const server = reflectingTransport({ files: [BASE] });
    const prepared: string[] = [];
    const answer = await ask(server.transport, grpcRequest({ auth: { type: 'bearer', token: '{{token}}' } }), {
      prepareResolution: (templates: readonly string[]) => {
        prepared.push(...templates);
        return null;
      },
    });
    expect(answer.failure).toBeNull();
    expect(server.opened[0]).toMatchObject({
      authority: 'grpc.openheaders.io:443',
      tls: true,
      path: '/grpc.reflection.v1.ServerReflection/ServerReflectionInfo',
      metadata: [
        { key: 'x-tenant', value: 'acme' },
        { key: 'authorization', value: 'Bearer tok-123' },
      ],
    });
    expect(answer.auth).toEqual({ type: 'bearer', source: { level: 'request' } });
    // The message names an entry no broker answers: a call would be refused, an ask never reads it.
    expect(prepared.some((template) => template.includes('only-the-call-reads-this'))).toBe(false);
    expect(prepared).toContain('{{host}}:443');
    expect(answer.sentAsWritten).toBeUndefined();
  });
});

describe('reflectGrpcServer — the two versions', () => {
  it('asks by the older version when the server does not hold the current one, the credential on both', async () => {
    const server = reflectingTransport({ files: [BASE], holds: [GRPC_REFLECTION_PATHS[1]] });
    const answer = await ask(server.transport, grpcRequest({ auth: { type: 'bearer', token: '{{token}}' } }));
    expect(answer.definition?.version).toBe('v1alpha');
    expect(server.opened.map((request) => request.path)).toEqual([...GRPC_REFLECTION_PATHS]);
    for (const request of server.opened) {
      expect(request.metadata).toEqual([
        { key: 'x-tenant', value: 'acme' },
        { key: 'authorization', value: 'Bearer tok-123' },
      ]);
    }
  });

  it('a server that holds neither version has reflection off', async () => {
    const server = reflectingTransport({ files: ALL, holds: [] });
    const answer = await ask(server.transport);
    expect(answer.definition).toBeNull();
    expect(answer.failure).toEqual({ kind: 'unavailable' });
    expect(server.opened).toHaveLength(2);
  });
});

describe('reflectGrpcServer — why there is no definition', () => {
  it("a status the server ends the exchange with is its refusal, in its own words — the older version isn't tried", async () => {
    const server = reflectingTransport({ files: ALL, endsWith: { code: 16, message: 'no token' } });
    const answer = await ask(server.transport);
    expect(answer.failure).toEqual({ kind: 'refused', code: 16, message: 'no token' });
    expect(server.opened).toHaveLength(1);
  });

  it('every listed name refused is the refusal of the ask', async () => {
    const server = reflectingTransport({ files: [LIBRARY], refuses: ['library.v1.Library'] });
    const answer = await ask(server.transport);
    expect(answer.definition).toBeNull();
    expect(answer.failure).toEqual({ kind: 'refused', code: 5, message: 'not found: library.v1.Library' });
  });

  it("a dial that never produced a head carries the call's sentence, advice and canonical status", async () => {
    const transport: GrpcTransport = {
      invoke: () => Promise.reject(new Error('an ask never makes a unary call')),
      openStream(_request, cb) {
        queueMicrotask(() =>
          cb.onEnd(new GrpcTransportError('Could not connect to grpc.openheaders.io:443.', 14, undefined, 'Check it.')),
        );
        return { sendMessage: () => {}, halfClose: () => {} };
      },
    };
    const answer = await ask(transport);
    expect(answer.failure).toEqual({
      kind: 'failed',
      message: 'Could not connect to grpc.openheaders.io:443.',
      advice: 'Check it.',
      localStatus: 14,
    });
  });

  it('an answer that is no file is unreadable, and the exchange is abandoned', async () => {
    const fake = handDrivenTransport();
    const pending = ask(fake.transport);
    const cb = await opened(fake);
    cb.onHead(200, []);
    cb.onData(
      writeGrpcFrame(
        encodeMessage(SERVER_MESSAGES, 'server.Response', {
          listServicesResponse: { service: [{ name: 'library.v1.Library' }] },
        }),
      ),
    );
    cb.onData(
      writeGrpcFrame(
        encodeMessage(SERVER_MESSAGES, 'server.Response', {
          fileDescriptorResponse: { fileDescriptorProto: [base64Of(new Uint8Array([0x0a, 0x7f, 0x01]))] },
        }),
      ),
    );
    const answer = await pending;
    expect(answer.definition).toBeNull();
    expect(answer.failure?.kind).toBe('unreadable');
    expect(fake.aborted()).toBe(true);
  });

  it('a server that ends before answering every request left the ask incomplete; one that is no gRPC server refused it', async () => {
    const early = handDrivenTransport();
    const pendingEarly = ask(early.transport);
    const cb = await opened(early);
    cb.onHead(200, []);
    cb.onData(
      writeGrpcFrame(
        encodeMessage(SERVER_MESSAGES, 'server.Response', {
          listServicesResponse: { service: [{ name: 'library.v1.Library' }] },
        }),
      ),
    );
    cb.onTrailers([{ key: 'grpc-status', value: '0' }]);
    cb.onEnd();
    expect((await pendingEarly).failure).toEqual({ kind: 'incomplete' });

    const stranger = handDrivenTransport();
    const pendingStranger = ask(stranger.transport);
    const other = await opened(stranger);
    other.onHead(404, [{ key: 'content-type', value: 'text/html' }]);
    other.onEnd();
    expect((await pendingStranger).failure).toEqual({ kind: 'refused', code: null });
  });

  it('ends its own side once the server has said its last word — a stream stays open until both sides end it', async () => {
    // The status in the head: a trailers-only reply.
    const refusing = handDrivenTransport();
    const pendingRefusal = ask(refusing.transport);
    const head = await opened(refusing);
    expect(refusing.halfClosed()).toBe(false);
    head.onHead(200, [
      { key: 'grpc-status', value: '16' },
      { key: 'grpc-message', value: 'no token' },
    ]);
    expect(refusing.halfClosed()).toBe(true);
    head.onEnd();
    expect((await pendingRefusal).failure).toEqual({ kind: 'refused', code: 16, message: 'no token' });

    // Its trailers, with requests still unanswered.
    const early = handDrivenTransport();
    const pendingEarly = ask(early.transport);
    const cb = await opened(early);
    cb.onHead(200, []);
    expect(early.halfClosed()).toBe(false);
    cb.onTrailers([{ key: 'grpc-status', value: '0' }]);
    expect(early.halfClosed()).toBe(true);
    cb.onEnd();
    expect((await pendingEarly).failure).toEqual({ kind: 'incomplete' });

    // A reply that is no gRPC reply.
    const stranger = handDrivenTransport();
    const pendingStranger = ask(stranger.transport);
    const other = await opened(stranger);
    other.onHead(502, []);
    expect(stranger.halfClosed()).toBe(true);
    other.onEnd();
    expect((await pendingStranger).failure).toEqual({ kind: 'refused', code: null });
  });

  it('reads no further than the cap', async () => {
    const fake = handDrivenTransport();
    const pending = ask(fake.transport);
    const cb = await opened(fake);
    cb.onHead(200, []);
    cb.onData(new Uint8Array(GRPC_REFLECTION_MAX_BYTES + 1));
    const answer = await pending;
    expect(answer.failure).toEqual({ kind: 'too-large', capBytes: GRPC_REFLECTION_MAX_BYTES });
    expect(fake.aborted()).toBe(true);
  });

  it('a Stop ends the ask as stopped', async () => {
    const fake = handDrivenTransport();
    const pending = ask(fake.transport, grpcRequest(), { sendId: 'ask-stop-1' });
    const cb = await opened(fake);
    cb.onHead(200, []);
    expect(stopActiveSend('ask-stop-1')).toBe(true);
    const answer = await pending;
    expect(answer.failure).toEqual({ kind: 'stopped' });
    // The hook is released with the ask.
    expect(stopActiveSend('ask-stop-1')).toBe(false);
  });

  it('a host with no stream to open says so, and an empty address is the call’s sentence', async () => {
    const unaryOnly: GrpcTransport = { invoke: () => Promise.reject(new Error('never')) };
    expect((await ask(unaryOnly)).failure?.kind).toBe('failed');
    const server = reflectingTransport({ files: ALL });
    const answer = await ask(server.transport, grpcRequest({ url: '  ' }));
    expect(answer.failure).toEqual({ kind: 'failed', message: 'URL is empty' });
    expect(server.opened).toHaveLength(0);
  });
});

describe('reflectGrpcServer — what it shares with a call', () => {
  it("waits its own deadline unless the request's settings set one", async () => {
    const server = reflectingTransport({ files: [BASE] });
    await ask(server.transport);
    await ask(server.transport, grpcRequest({ timeoutMs: 5_000 }));
    expect(server.opened.map((request) => request.timeoutMs)).toEqual([GRPC_REFLECTION_DEADLINE_MS, 5_000]);
  });

  it("a secret manager's failure in a row refuses the ask in the call's wording; a plain miss rides as written and is named", async () => {
    const server = reflectingTransport({ files: [BASE] });
    const refused = await ask(
      server.transport,
      grpcRequest({ metadata: [{ uid: 'm1', key: 'authorization', value: 'Bearer {{vault.token}}' }] }),
    );
    expect(refused.failure?.kind).toBe('failed');
    expect(refused.failure).toMatchObject({
      message: expect.stringMatching(/^Request has unresolved variables\. \{\{vault\.token\}\}: /),
    });
    expect(server.opened).toHaveLength(0);

    const written = await ask(
      server.transport,
      grpcRequest({ metadata: [{ uid: 'm1', key: 'x-tenant', value: '{{nope}}' }] }),
    );
    expect(written.failure).toBeNull();
    expect(server.opened[0].metadata).toEqual([{ key: 'x-tenant', value: '{{nope}}' }]);
    expect(written.sentAsWritten?.map((note) => note.reference)).toEqual(['nope']);
  });

  it('gates a one-time code before the wire and records it once, however many versions were asked', async () => {
    const vault: Vault = {
      schemaVersion: 5,
      secrets: [
        {
          uid: 'totp0001',
          kind: 'totp',
          name: 'otp',
          seed: 'JBSWY3DPEHPK3PXP',
          algorithm: 'SHA1',
          digits: 6,
          period: 30,
        },
      ],
    };
    const codeResolution =
      (code: string): SessionResolve =>
      (template, _unresolved, totp) =>
        template.replace(/\{\{vault\.otp\}\}/g, () => {
          totp?.observe([{ name: 'vault.otp', resolved: true, value: code, scope: 'vault' }]);
          return code;
        });
    const recorded: TotpUsage[][] = [];
    const plane = (refusal: string | null): TotpCooldownPlane => ({
      tracker: () => createTotpUsageTracker(vault),
      refusal: async (usages) => (usages.length > 0 ? refusal : null),
      record: (usages) => {
        if (usages.length > 0) recorded.push([...usages]);
      },
    });
    const request = grpcRequest({
      url: 'grpc.openheaders.io:443',
      metadata: [{ uid: 'm1', key: 'x-otp', value: '{{vault.otp}}' }],
    });

    const gated = reflectingTransport({ files: [BASE] });
    const refused = await ask(gated.transport, request, {
      resolution: codeResolution('111111'),
      totp: plane("TOTP 'otp' code can't be reused — wait 20s for the next window."),
    });
    expect(refused.failure).toEqual({
      kind: 'failed',
      message: "TOTP 'otp' code can't be reused — wait 20s for the next window.",
    });
    expect(gated.opened).toHaveLength(0);
    expect(recorded).toEqual([]);

    const older = reflectingTransport({ files: [BASE], holds: [GRPC_REFLECTION_PATHS[1]] });
    const answered = await ask(older.transport, request, { resolution: codeResolution('222222'), totp: plane(null) });
    expect(answered.definition?.version).toBe('v1alpha');
    expect(older.opened).toHaveLength(2);
    expect(recorded).toEqual([[{ name: 'otp', code: '222222', period: 30 }]]);
  });

  it('a held device asks with its token unread, and the answer says so', async () => {
    const oauth: Extract<ConcreteAuthConfig, { type: 'oauth2' }> = {
      type: 'oauth2',
      credentialRef: 'oauth2-cred-abc12345',
      flow: 'client-credentials',
      tokenEndpoint: 'https://idp.openheaders.io/token',
      clientId: 'grpc-client',
      scopes: [],
    };
    const server = reflectingTransport({ files: [BASE] });
    const answer = await ask(server.transport, grpcRequest({ auth: oauth }), { held: { took: () => false } });
    expect(answer.failure).toBeNull();
    expect(server.opened[0].metadata).toEqual([{ key: 'x-tenant', value: 'acme' }]);
    expect(answer.heldBack).toEqual({ scripts: [], oauthToken: true });
  });
});
