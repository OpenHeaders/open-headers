/**
 * A session this device holds back — trust at arrival's seats on the
 * three session kinds, over the REAL session resolution and executors
 * (only the entity-store leaves and the wire are stood in): the record
 * is read once, where the session's resolution is made; a held session
 * resolves with nothing the device keeps secret at Connect and at every
 * rider, each reference taken riding as written under the hold's own
 * line; none of its hooks run; an OAuth 2.0 token is not read; the wire
 * still goes; and the snapshot says what the session went without. A
 * host that injects its resolution hands the hold beside it.
 */

import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import type { GrpcStreamEventWire, MqttStreamEventWire, WsStreamEventWire } from '@openheaders/core/bridge';
import { decodeMqttPacket, encodeMqttPacket, MQTT_PROTOCOL_VERSIONS, type MqttPacket } from '@openheaders/core/mqtt';
import { buildRegistry, encodeMessage, parseProto, writeGrpcFrame } from '@openheaders/core/proto';
import type { ScriptExecutionResult } from '@openheaders/core/scripts';
import type { SecretManagerBroker } from '@openheaders/core/secret-providers';
import type {
  AuthConfig,
  Collection,
  Environment,
  ExecutedHeldBack,
  Folder,
  GrpcRequest,
  MqttRequest,
  SentAsWrittenReference,
  Spec,
  Vault,
  WebSocketRequest,
  WorkspaceVariables,
} from '@openheaders/core/types';
import type { UnresolvedReferences } from '@openheaders/core/variables';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { executeGrpcInvoke } from '../../../src/live/grpc-exec/execute';
import type {
  GrpcStreamCallbacks,
  GrpcTransport,
  GrpcTransportRequest,
  GrpcTransportStreamRequest,
} from '../../../src/live/grpc-exec/transport';
import { executeMqttSession } from '../../../src/live/mqtt-exec/execute';
import {
  closeActiveMqttSession,
  publishActiveMqttMessage,
  setActiveMqttSubscription,
} from '../../../src/live/mqtt-exec/session-plane';
import type {
  MqttByteTransport,
  MqttStreamCallbacks,
  MqttTransportRequest,
} from '../../../src/live/mqtt-exec/transport';
import type { SessionScriptHost, SessionScriptInput } from '../../../src/live/request-exec/script-hooks';
import { setSecretManagerBroker } from '../../../src/live/request-exec/secret-manager-broker';
import { heldWhileOpen, sessionUnderHold } from '../../../src/live/request-exec/session-hold';
import { buildOracleSessionResolution } from '../../../src/live/request-exec/session-resolution';
import { HELD_REFERENCE_HINT } from '../../../src/live/request-exec/unresolved-references';
import { executeWsSession } from '../../../src/live/ws-exec/execute';
import { closeActiveWsSession, sendActiveWsSessionMessage } from '../../../src/live/ws-exec/session-plane';
import type { WsSessionCallbacks, WsTransport, WsTransportRequest } from '../../../src/live/ws-exec/transport';
import { treeOracleFrom } from './tree-oracle';

// ── Entity-store leaves (the only host-state a session reads) ─────────

const NOTHING: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: [] };
const arrivalTrust = vi.fn<(workspaceId: string) => Promise<ArrivalTrustRecord>>(async () => NOTHING);
vi.mock('../../../src/entity/arrival-trust-store', () => ({
  readArrivalTrust: (workspaceId: string) => arrivalTrust(workspaceId),
}));

const wsVars = vi.fn<() => WorkspaceVariables>(() => ({ schemaVersion: 5, variables: [] }));
const vault = vi.fn<() => Vault>(() => ({ schemaVersion: 5, secrets: [] }));
const environments = vi.fn<() => Environment[]>(() => []);
vi.mock('../../../src/entity/environment-store', () => ({
  getActiveEnvironmentId: () => 'env00001',
  getActiveEnvironmentIdForWorkspace: async () => 'env00001',
  getDefaultEnvironmentId: () => null,
  getDefaultEnvironmentIdForWorkspace: async () => null,
  getEnvironments: () => environments(),
  getEnvironmentsForWorkspace: () => environments(),
  getVault: () => vault(),
  getVaultForWorkspace: () => vault(),
  getWorkspaceVariables: () => wsVars(),
  getWorkspaceVariablesForWorkspace: () => wsVars(),
}));

const requestCollections = vi.fn<() => Collection[]>(() => []);
const requestFolders = vi.fn<() => Folder[]>(() => []);
vi.mock('../../../src/entity/request-store', () => ({
  getRequest: () => null,
  getRequestInWorkspace: () => null,
  getRequestCollections: () => requestCollections(),
  getRequestCollectionsForWorkspace: () => requestCollections(),
  getRequestFolders: () => requestFolders(),
  getRequestFoldersForWorkspace: () => requestFolders(),
}));
vi.mock('../../../src/sync/service/accessors', () => ({
  getOracleForCurrentWorkspace: () => treeOracleFrom(requestCollections(), requestFolders()).oracle,
  getOracleForWorkspace: () => treeOracleFrom(requestCollections(), requestFolders()).oracle,
}));
vi.mock('../../../src/entity/rule-store', () => ({
  getCollections: () => [],
  getCollectionsForWorkspace: () => [],
}));
vi.mock('../../../src/entity/template-store', () => ({
  getTemplateCollections: () => [],
  getTemplateCollectionsForWorkspace: () => [],
}));
vi.mock('../../../src/entity/files-store', () => ({
  getFileBlob: async () => null,
  listFiles: async () => [],
}));
vi.mock('../../../src/rule-engine/variables-resolver', () => ({
  getLiveRegistrySnapshot: () => new Map(),
  getLiveRegistrySnapshotForWorkspace: () => new Map(),
}));
const tokenBundle = vi.fn(async () => ({
  accessToken: 'at-john-doe',
  tokenType: 'Bearer',
  expiresAt: Date.now() + 3_600_000,
  issuedAt: Date.now(),
  scope: '',
}));
vi.mock('../../../src/entity/oauth-token-store', () => ({
  getTokenBundle: () => tokenBundle(),
}));
vi.mock('../../../src/entity/totp-cooldown-store', () => ({
  checkCooldown: () => ({ inCooldown: false }),
  recordUsage: () => {},
}));
vi.mock('../../../src/workspace/extension-workspace-store', () => ({
  getActiveWorkspaceId: () => 'ws-active',
  peekActiveWorkspaceId: () => 'ws-active',
}));
vi.mock('../../../src/entity/trusted-roots-store', () => ({
  getTrustedRootPemsForWorkspace: () => [],
}));
vi.mock('../../../src/entity/device-trust-store', () => ({
  getDeviceTrustPems: () => [],
}));
const mintedCodes = vi.fn();
vi.mock('@openheaders/core/totp', async (original) => {
  const totp = await original<typeof import('@openheaders/core/totp')>();
  return {
    ...totp,
    generateTotp: (...args: Parameters<typeof totp.generateTotp>) => {
      mintedCodes();
      return totp.generateTotp(...args);
    },
  };
});

// ── The tree: one collection an import made, one the person made ──────

const ARRIVED = 'rcol0001';
const OWN = 'rcol0002';

function makeCollection(uid: string, name: string, overrides: Partial<Collection> = {}): Collection {
  return {
    schemaVersion: 5,
    uid,
    path: `requests/${name.toLowerCase()}-${uid}`,
    name,
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
    ...overrides,
  };
}

const OAUTH: AuthConfig = {
  type: 'oauth2',
  credentialRef: 'cred-1',
  flow: 'authorization-code-pkce',
  tokenEndpoint: 'https://auth.openheaders.io/token',
  clientId: 'client-1',
  scopes: [],
};

const SECRETS: Vault = {
  schemaVersion: 5,
  secrets: [
    { uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-john-doe' },
    { uid: 'totp0001', kind: 'totp', name: 'otp', seed: 'JBSWY3DPEHPK3PXP', algorithm: 'SHA1', digits: 6, period: 30 },
    {
      uid: 'smrow001',
      kind: 'secret-manager',
      name: 'opToken',
      locator: {
        provider: 'onepassword',
        connectionId: 'conn0001',
        vault: 'Engineering',
        item: 'api.openheaders.io',
        field: 'token',
      },
    },
    { uid: 'cred0001', kind: 'string', name: 'corp-proxy', value: 'jdoe:s3cret' },
    { uid: 'cert0001', kind: 'client-certificate', name: 'dev-cert', cert: 'CERT', key: 'KEY' },
  ],
};

const brokerAsked = vi.fn();
const broker: SecretManagerBroker = {
  resolveBatch: async (entries) => {
    brokerAsked(entries.map((entry) => entry.name));
    return new Map(entries.map((entry) => [entry.name, { ok: true, value: 'from-the-manager' }]));
  },
};

let arrived: Collection;
let own: Collection;

beforeEach(() => {
  arrived = makeCollection(ARRIVED, 'Arrived', {
    scripts: {
      'ws-before-connect': 'collectionConnect();',
      'grpc-before-invoke': 'collectionInvoke();',
      'mqtt-before-connect': 'collectionConnect();',
    },
  });
  own = makeCollection(OWN, 'Own');
  requestCollections.mockReturnValue([arrived, own]);
  requestFolders.mockReturnValue([]);
  vault.mockReturnValue(SECRETS);
  wsVars.mockReturnValue({
    schemaVersion: 5,
    variables: [
      { uid: 'wv000001', name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' },
      { uid: 'wv000002', name: 'HOST', value: 'events.openheaders.io', type: 'default' },
    ],
  });
  arrivalTrust.mockImplementation(async () => ({ workspaceHeld: false, heldCollections: [ARRIVED] }));
  setSecretManagerBroker(broker);
});

afterEach(() => {
  setSecretManagerBroker(null);
  vi.clearAllMocks();
});

// ── Rigs ──────────────────────────────────────────────────────────────

const ok = (): ScriptExecutionResult => ({
  executionId: 'e',
  succeeded: true,
  assertions: [],
  consoleLog: [],
  durationMs: 1,
});

function scriptedHost() {
  const ran: SessionScriptInput[] = [];
  const host: SessionScriptHost = {
    mode: 'safe',
    run: async (input) => {
      ran.push(input);
      return ok();
    },
    endSession: () => {},
  };
  return { host, ran };
}

const tick = (): Promise<void> => new Promise((r) => setTimeout(r, 0));

/** Wait for something a session does after its own awaits — its dial, a hook's turn. */
async function until(happened: () => boolean): Promise<void> {
  for (let turn = 0; turn < 100 && !happened(); turn++) await tick();
  if (!happened()) throw new Error('what the case waits for never happened');
}

const HELD = (reference: string) => ({ reference, hint: HELD_REFERENCE_HINT, kind: 'held' });

const row = (key: string, value: string) => ({ uid: `row-${key}`, key, value, enabled: true });

// WebSocket

function wsRequest(collection: Collection, overrides: Partial<WebSocketRequest> = {}): WebSocketRequest {
  return {
    schemaVersion: 5,
    uid: 'wsrq0001',
    path: `${collection.path}/live-wsrq0001`,
    name: 'Live',
    flavor: 'raw',
    url: 'wss://{{HOST}}/live',
    subprotocols: [],
    headers: [row('X-Key', '{{vault.api_key}}'), row('X-Typo', '{{vault.no_such_entry}}')],
    params: [],
    message: '',
    scripts: { 'ws-on-message': 'onMessage();' },
    proxyMode: 'url',
    proxyUrl: 'http://proxy.openheaders.io:3128',
    proxyCredentialRef: 'corp-proxy',
    ...overrides,
  };
}

function wsRig() {
  const dials: Array<{ request: WsTransportRequest; callbacks: WsSessionCallbacks; sent: string[] }> = [];
  const transport: WsTransport = {
    connect(request, callbacks) {
      const dial = { request, callbacks, sent: [] as string[] };
      dials.push(dial);
      return {
        send: (text) => dial.sent.push(text),
        close: (code, reason) => {
          callbacks.onClose({ code, reason, wasClean: true });
          queueMicrotask(() => callbacks.onEnd());
        },
      };
    },
  };
  const first = () => {
    const dial = dials[0];
    if (dial === undefined) throw new Error('the session never dialed');
    return dial;
  };
  return {
    transport,
    dialed: () => dials.length > 0,
    request: () => first().request,
    sent: () => first().sent,
    open: () => first().callbacks.onOpen('', ''),
    inbound: (text: string) => first().callbacks.onMessage({ data: new TextEncoder().encode(text), binary: false }),
  };
}

const headerOf = (headers: ReadonlyArray<{ key: string; value: string }>, key: string) =>
  headers.find((h) => h.key.toLowerCase() === key.toLowerCase())?.value;

// gRPC

const PROTO = `syntax = "proto3";
package library.v1;

service Library {
  rpc GetNote(Note) returns (Note);
  rpc WatchNotes(Note) returns (stream Note);
}

message Note { string text = 1; }
`;

const SPEC: Spec = {
  schemaVersion: 5,
  uid: 'spec0001',
  path: 'specs/library-spec0001',
  name: 'Library',
  format: 'protobuf',
  rootFileUid: 'file0001',
  files: [{ uid: 'file0001', fileName: 'index.proto', content: PROTO }],
};

const REGISTRY = buildRegistry([{ path: 'index.proto', census: parseProto(PROTO) }]);

function grpcRequest(collection: Collection, overrides: Partial<GrpcRequest> = {}): GrpcRequest {
  return {
    schemaVersion: 5,
    uid: 'grpc0001',
    path: `${collection.path}/note-grpc0001`,
    name: 'Note',
    url: 'grpc.openheaders.io:443',
    tls: true,
    method: { service: 'library.v1.Library', rpc: 'GetNote' },
    message: '{"text":"hi"}',
    metadata: [{ uid: 'm1', key: 'x-key', value: '{{vault.api_key}}' }],
    specLink: { specUid: SPEC.uid },
    scripts: { 'grpc-after-response': 'afterResponse();' },
    ...overrides,
  };
}

function grpcRig(): { transport: GrpcTransport; wire: () => GrpcTransportRequest } {
  let seen: GrpcTransportRequest | null = null;
  return {
    transport: {
      invoke: async (request) => {
        seen = request;
        return {
          httpStatus: 200,
          headers: [],
          trailers: [{ key: 'grpc-status', value: '0' }],
          body: writeGrpcFrame(encodeMessage(REGISTRY, 'library.v1.Note', { text: 'ok' })),
          bodyTruncated: false,
        };
      },
    },
    wire: () => {
      if (seen === null) throw new Error('the call never reached the wire');
      return seen;
    },
  };
}

// MQTT

function mqttRequest(collection: Collection, overrides: Partial<MqttRequest> = {}): MqttRequest {
  return {
    schemaVersion: 5,
    uid: 'mqtt0001',
    path: `${collection.path}/probe-mqtt0001`,
    name: 'Probe',
    url: 'mqtt://broker.openheaders.io:1883',
    clientId: 'oh-probe',
    topic: 'probe/echo',
    payload: 'hello',
    topics: [],
    savedMessages: [],
    userProperties: [],
    auth: { type: 'basic', username: 'probe', password: '{{vault.api_key}}' },
    scripts: { 'mqtt-before-publish': 'beforePublish();' },
    ...overrides,
  };
}

function mqttRig() {
  const version = MQTT_PROTOCOL_VERSIONS.v5;
  let seen: MqttStreamCallbacks | null = null;
  let dialedWith: MqttTransportRequest | null = null;
  const written: MqttPacket[] = [];
  const transport: MqttByteTransport = {
    connect(request, callbacks) {
      dialedWith = request;
      seen = callbacks;
      return {
        write: (bytes) => {
          const decoded = decodeMqttPacket(bytes, version);
          if (!decoded.ok) throw new Error(`the client wrote a malformed packet: ${decoded.error}`);
          written.push(decoded.packet);
        },
        end: () => queueMicrotask(() => callbacks.onEnd()),
      };
    },
  };
  const callbacks = (): MqttStreamCallbacks => {
    if (seen === null) throw new Error('the session never dialed');
    return seen;
  };
  return {
    transport,
    dialed: () => seen !== null,
    request: (): MqttTransportRequest => {
      if (dialedWith === null) throw new Error('the session never dialed');
      return dialedWith;
    },
    establish: () => callbacks().onConnect(),
    push: (packet: MqttPacket) => {
      const encoded = encodeMqttPacket(packet, version);
      if (!encoded.ok) throw new Error(`the broker's packet did not encode: ${encoded.error}`);
      callbacks().onData(encoded.bytes);
    },
    packets: <T extends MqttPacket['type']>(type: T) =>
      written.filter((packet): packet is Extract<MqttPacket, { type: T }> => packet.type === type),
  };
}

const utf8 = (bytes: Uint8Array | undefined): string => new TextDecoder().decode(bytes);

// ── The executor's seat, alone ────────────────────────────────────────

describe('what a session goes on with', () => {
  const chains = {
    'ws-before-connect': [
      { level: 'collection' as const, uid: ARRIVED, name: 'Arrived', label: "Collection 'Arrived'", source: 'a();' },
    ],
    'ws-before-send': [],
    'ws-on-message': [
      { level: 'folder' as const, uid: 'fold0001', name: 'Feeds', label: "Folder 'Feeds'", source: 'b();' },
      { level: 'request' as const, uid: 'wsrq0001', name: 'Live', label: 'Request', source: 'c();' },
    ],
    'ws-after-close': [],
  };
  const pair = {
    kind: 'pair' as const,
    placement: 'header' as const,
    pair: { key: 'Authorization', value: 'Bearer x' },
  };
  const oauth = { kind: 'oauth2' as const, auth: { ...OAUTH, type: 'oauth2' as const } };
  const hold = { took: () => false };

  it('a session that is not held: its chains and its credential as composed, nothing said', () => {
    expect(sessionUnderHold(null, chains, oauth, {})).toEqual({ chains, credential: oauth, heldBack: undefined });
  });

  it('a held session: no chain to run, every hook named by its slot in the order it would have run', () => {
    expect(sessionUnderHold(hold, chains, pair, {})).toStrictEqual({
      chains: null,
      credential: pair,
      heldBack: {
        scripts: [
          { kind: 'ws-before-connect', level: 'collection', uid: ARRIVED, name: 'Arrived' },
          { kind: 'ws-on-message', level: 'folder', uid: 'fold0001', name: 'Feeds' },
          { kind: 'ws-on-message', level: 'request', uid: 'wsrq0001', name: 'Live' },
        ],
      },
    });
  });

  it('a held session’s OAuth 2.0 credential is dropped and said, with or without a hook', () => {
    expect(sessionUnderHold(hold, null, oauth, {})).toStrictEqual({
      chains: null,
      credential: null,
      heldBack: { scripts: [], oauthToken: true },
    });
  });

  it('a held session with no hook, no token and no entry named has nothing to say', () => {
    expect(sessionUnderHold(hold, null, pair, {})).toEqual({ chains: null, credential: pair, heldBack: undefined });
    expect(sessionUnderHold(hold, null, null, {})).toEqual({ chains: null, credential: null, heldBack: undefined });
  });

  it('a held session names the entries its dial went without, with or without a hook or a token', () => {
    const entries = { clientCertificate: 'dev-cert', proxyCredential: 'corp-proxy' };
    expect(sessionUnderHold(hold, null, pair, entries).heldBack).toStrictEqual({ scripts: [], ...entries });
    expect(sessionUnderHold(hold, null, oauth, { proxyCredential: 'corp-proxy' }).heldBack).toStrictEqual({
      scripts: [],
      oauthToken: true,
      proxyCredential: 'corp-proxy',
    });
    expect(sessionUnderHold(hold, chains, null, { clientCertificate: 'dev-cert' }).heldBack?.scripts).toHaveLength(3);
  });

  it('a session that is not held says nothing of an entry, whatever it is handed', () => {
    expect(sessionUnderHold(null, null, pair, { clientCertificate: 'dev-cert' }).heldBack).toBeUndefined();
  });
});

// ── What the opening frame says, alone ────────────────────────────────

describe('what the frame that opens a session says of its hold', () => {
  const hold = { took: () => false };
  const heldBack: ExecutedHeldBack = {
    scripts: [{ kind: 'ws-on-message', level: 'request', uid: 'wsrq0001', name: 'Live' }],
  };
  const taken: SentAsWrittenReference = { reference: 'vault.api_key', hint: HELD_REFERENCE_HINT, kind: 'held' };
  const missed: SentAsWrittenReference = { reference: 'vault.no_such_entry', hint: 'Set this secret in the Vault.' };

  it('a held session: its scripts not run and the references the hold took, a plain miss left out', () => {
    expect(heldWhileOpen(hold, heldBack, [taken, missed])).toEqual({ heldBack, sentAsWritten: [taken] });
  });

  it('each word alone when the other has nothing to say', () => {
    expect(heldWhileOpen(hold, heldBack, undefined)).toEqual({ heldBack });
    expect(heldWhileOpen(hold, heldBack, [missed])).toEqual({ heldBack });
    expect(heldWhileOpen(hold, undefined, [taken])).toEqual({ sentAsWritten: [taken] });
  });

  it('a held session that went without nothing says nothing', () => {
    expect(heldWhileOpen(hold, undefined, undefined)).toBeUndefined();
    expect(heldWhileOpen(hold, undefined, [missed])).toBeUndefined();
  });

  it('a session that is not held says nothing, whatever it carried', () => {
    expect(heldWhileOpen(null, heldBack, [taken, missed])).toBeUndefined();
  });
});

// ── The resolution's seat ─────────────────────────────────────────────

describe('a held session’s resolution', () => {
  const pinned = { workspaceId: null, environmentId: undefined };

  it('reads the record once and answers nothing the device keeps secret', async () => {
    const resolution = await buildOracleSessionResolution(wsRequest(arrived), pinned);

    expect(arrivalTrust).toHaveBeenCalledTimes(1);
    expect(arrivalTrust).toHaveBeenCalledWith('ws-active');
    const unresolved: UnresolvedReferences = new Map();
    expect(resolution.resolve('{{vault.api_key}} {{API_TOKEN}} {{HOST}} {{vault.no_such_entry}}', unresolved)).toBe(
      '{{vault.api_key}} {{API_TOKEN}} events.openheaders.io {{vault.no_such_entry}}',
    );
    const took = [...unresolved.values()].map((error) => [error.reference, resolution.held?.took(error)]);
    expect(took).toEqual([
      ['vault.api_key', true],
      ['API_TOKEN', true],
      ['vault.no_such_entry', false],
    ]);
    // A rider typed later rides the same reading.
    await resolution.prepare(['{{vault.otp}}', '{{vault.opToken}}']);
    expect(resolution.resolve('{{vault.otp}} {{vault.opToken}}', new Map())).toBe('{{vault.otp}} {{vault.opToken}}');
    expect(arrivalTrust).toHaveBeenCalledTimes(1);
  });

  it('asks no secret manager, mints no code, gates none, and holds no entry for the dial’s policies', async () => {
    const resolution = await buildOracleSessionResolution(wsRequest(arrived), pinned);

    expect(resolution.prepare(['{{vault.otp}}', '{{vault.opToken}}'])).toBeNull();
    expect(mintedCodes).not.toHaveBeenCalled();
    expect(brokerAsked).not.toHaveBeenCalled();
    expect(resolution.vault.secrets).toEqual([]);
    expect(resolution.totp.tracker()).toBeNull();
    expect(resolution.referencesSecret(['{{vault.opToken}}'])).toBe(false);
  });

  it('a session of the person’s own collection reads as it always did', async () => {
    const resolution = await buildOracleSessionResolution(wsRequest(own), pinned);

    expect(resolution.held).toBeNull();
    await resolution.prepare(['{{vault.opToken}}']);
    expect(resolution.resolve('{{vault.api_key}} {{API_TOKEN}} {{vault.opToken}}', new Map())).toBe(
      'k-john-doe ws-john-doe from-the-manager',
    );
    expect(brokerAsked).toHaveBeenCalledWith(['opToken']);
    expect(resolution.vault).toBe(SECRETS);
    expect(resolution.totp.tracker()).not.toBeNull();
  });

  it('reads the record of the workspace the session is pinned to', async () => {
    arrivalTrust.mockImplementation(async (workspaceId) =>
      workspaceId === 'ws-pinned' ? { workspaceHeld: true, heldCollections: [] } : NOTHING,
    );

    const resolution = await buildOracleSessionResolution(wsRequest(own), { ...pinned, workspaceId: 'ws-pinned' });

    expect(arrivalTrust).toHaveBeenCalledWith('ws-pinned');
    expect(resolution.held).not.toBeNull();
  });

  it('a draft in no collection is held with a held workspace, and not with a held collection', async () => {
    const scratch = wsRequest(own, { path: 'scratch/wsrq0001' });
    expect((await buildOracleSessionResolution(scratch, pinned)).held).toBeNull();

    arrivalTrust.mockImplementation(async () => ({ workspaceHeld: true, heldCollections: [] }));
    expect((await buildOracleSessionResolution(scratch, pinned)).held).not.toBeNull();
  });
});

// ── WebSocket ─────────────────────────────────────────────────────────

describe('a held WebSocket session', () => {
  it('dials with its references as written, runs no hook, and says what it went without', async () => {
    const t = wsRig();
    const { host, ran } = scriptedHost();
    const settled = executeWsSession(wsRequest(arrived), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'held-ws-1',
      scriptHost: host,
    });
    await until(t.dialed);

    expect(t.request().url).toBe('wss://events.openheaders.io/live');
    expect(headerOf(t.request().headers, 'X-Key')).toBe('{{vault.api_key}}');
    // The proxy's credential is a vault entry: the dial goes to the
    // proxy with neither its value nor its reference.
    expect(t.request().proxyUrl).toBe('http://proxy.openheaders.io:3128');
    expect(t.request().proxyCredentialRef).toBeUndefined();
    expect(t.request().proxyCredential).toBeUndefined();

    t.open();
    const sent = await sendActiveWsSessionMessage('held-ws-1', 'token {{API_TOKEN}} on {{HOST}}');
    expect(sent).toEqual({ success: true, sentAsWritten: [HELD('API_TOKEN')] });
    expect(t.sent()).toEqual(['token {{API_TOKEN}} on events.openheaders.io']);
    t.inbound('pong');
    await tick();
    expect(closeActiveWsSession('held-ws-1')).toBe(true);
    const snapshot = await settled;

    expect(ran).toEqual([]);
    expect(snapshot.outcome).toEqual({ kind: 'connected' });
    expect(snapshot.scripts).toBeUndefined();
    expect(snapshot.heldBack).toStrictEqual({
      scripts: [
        { kind: 'ws-before-connect', level: 'collection', uid: ARRIVED, name: 'Arrived' },
        { kind: 'ws-on-message', level: 'request', uid: 'wsrq0001', name: 'Live' },
      ],
      proxyCredential: 'corp-proxy',
    });
    expect(snapshot.sentAsWritten).toEqual([
      HELD('vault.api_key'),
      { reference: 'vault.no_such_entry', hint: 'Set this secret in the Vault.' },
    ]);
    expect(snapshot.messages.find((message) => message.direction === 'up')?.sentAsWritten).toEqual([HELD('API_TOKEN')]);
    expect(mintedCodes).not.toHaveBeenCalled();
    expect(brokerAsked).not.toHaveBeenCalled();
  });

  it('reads no OAuth 2.0 token: the dial carries none, and the snapshot says so', async () => {
    const t = wsRig();
    const settled = executeWsSession(wsRequest(arrived, { auth: OAUTH, headers: [], scripts: undefined }), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'held-ws-2',
    });
    await until(t.dialed);
    t.open();
    closeActiveWsSession('held-ws-2');
    const snapshot = await settled;

    expect(tokenBundle).not.toHaveBeenCalled();
    expect(headerOf(t.request().headers, 'Authorization')).toBeUndefined();
    expect(snapshot.heldBack).toStrictEqual({ scripts: [], oauthToken: true, proxyCredential: 'corp-proxy' });
  });

  it('dials with no client certificate, with no hook and no token to name beside it', async () => {
    const t = wsRig();
    const certified = {
      headers: [],
      scripts: undefined,
      proxyCredentialRef: undefined,
      clientCertificateRef: 'dev-cert',
    };
    const settled = executeWsSession(wsRequest(own, certified), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'own-ws-cert',
    });
    await until(t.dialed);
    expect(t.request().clientCertificateRef).toBe('dev-cert');
    expect(t.request().clientCertificatePem).toBe('CERT');
    t.open();
    closeActiveWsSession('own-ws-cert');
    expect((await settled).heldBack).toBeUndefined();

    arrivalTrust.mockImplementation(async () => ({ workspaceHeld: true, heldCollections: [] }));
    const held = wsRig();
    const frames: WsStreamEventWire[] = [];
    const heldSettled = executeWsSession(wsRequest(own, certified), {
      workspaceId: null,
      environmentId: undefined,
      transport: held.transport,
      sendId: 'held-ws-cert',
      emitStreamEvent: (frame) => frames.push(frame),
    });
    await until(held.dialed);
    expect(held.request().clientCertificateRef).toBeUndefined();
    expect(held.request().clientCertificatePem).toBeUndefined();
    held.open();
    const opened = frames.find((frame): frame is Extract<WsStreamEventWire, { kind: 'open' }> => frame.kind === 'open');
    closeActiveWsSession('held-ws-cert');
    const snapshot = await heldSettled;

    expect(snapshot.heldBack).toStrictEqual({ scripts: [], clientCertificate: 'dev-cert' });
    // The frame that opens it says the same while it is still open.
    expect(opened?.held).toStrictEqual({ heldBack: { scripts: [], clientCertificate: 'dev-cert' } });
  });

  it('a session whose Connect fails before the wire still says what it went without', async () => {
    const t = wsRig();
    const snapshot = await executeWsSession(wsRequest(arrived, { url: 'https://{{HOST}}/live' }), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'held-ws-3',
      scriptHost: scriptedHost().host,
    });

    expect(snapshot.outcome).toMatchObject({ kind: 'failed', error: 'The URL must start with ws:// or wss://.' });
    expect(t.dialed()).toBe(false);
    expect(snapshot.heldBack?.scripts).toHaveLength(2);
  });

  const openFrameOf = (frames: WsStreamEventWire[]) =>
    frames.find((frame): frame is Extract<WsStreamEventWire, { kind: 'open' }> => frame.kind === 'open');

  it('says what it went without on the frame that opens it, while it is still open', async () => {
    const t = wsRig();
    const frames: WsStreamEventWire[] = [];
    const settled = executeWsSession(wsRequest(arrived), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'held-ws-open',
      scriptHost: scriptedHost().host,
      emitStreamEvent: (frame) => frames.push(frame),
    });
    await until(t.dialed);
    t.open();
    const opened = openFrameOf(frames);
    closeActiveWsSession('held-ws-open');
    const snapshot = await settled;

    expect(snapshot.heldBack?.scripts).toHaveLength(2);
    expect(snapshot.heldBack?.proxyCredential).toBe('corp-proxy');
    expect(opened?.held).toEqual({ heldBack: snapshot.heldBack, sentAsWritten: [HELD('vault.api_key')] });
  });

  it('the opening frame of the same session in the person’s own collection says nothing of a hold', async () => {
    const t = wsRig();
    const frames: WsStreamEventWire[] = [];
    const settled = executeWsSession(wsRequest(own), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'own-ws-open',
      scriptHost: scriptedHost().host,
      emitStreamEvent: (frame) => frames.push(frame),
    });
    await until(t.dialed);
    t.open();
    const opened = openFrameOf(frames);
    closeActiveWsSession('own-ws-open');
    await settled;

    expect(opened).toBeDefined();
    expect(opened).not.toHaveProperty('held');
  });

  it('the same session in the person’s own collection runs as it always did', async () => {
    const t = wsRig();
    const { host, ran } = scriptedHost();
    const settled = executeWsSession(wsRequest(own, { auth: OAUTH }), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'own-ws-1',
      scriptHost: host,
    });
    await until(t.dialed);

    expect(headerOf(t.request().headers, 'X-Key')).toBe('k-john-doe');
    expect(headerOf(t.request().headers, 'Authorization')).toBe('Bearer at-john-doe');
    expect(t.request().proxyCredential).toBe('jdoe:s3cret');
    t.open();
    expect(await sendActiveWsSessionMessage('own-ws-1', 'token {{API_TOKEN}}')).toEqual({ success: true });
    expect(t.sent()).toEqual(['token ws-john-doe']);
    t.inbound('pong');
    await until(() => ran.length === 1);
    closeActiveWsSession('own-ws-1');
    const snapshot = await settled;

    expect(ran.map((input) => input.kind)).toEqual(['ws-on-message']);
    expect(snapshot.heldBack).toBeUndefined();
    expect(snapshot.sentAsWritten).toEqual([
      { reference: 'vault.no_such_entry', hint: 'Set this secret in the Vault.' },
    ]);
  });

  it('a host that injects its resolution hands the hold beside it: no hook, no token', async () => {
    const t = wsRig();
    const { host, ran } = scriptedHost();
    const settled = executeWsSession(wsRequest(own, { auth: OAUTH, headers: [] }), {
      workspaceId: 'ws-page',
      environmentId: undefined,
      transport: t.transport,
      sendId: 'page-ws-1',
      resolution: (template) => template,
      scriptChain: [
        {
          level: 'collection',
          label: "Collection 'Arrived'",
          entity: { uid: ARRIVED, name: 'Arrived', scripts: arrived.scripts },
        },
      ],
      held: { took: () => true },
      scriptHost: host,
    });
    await until(t.dialed);
    t.open();
    t.inbound('pong');
    await tick();
    closeActiveWsSession('page-ws-1');
    const snapshot = await settled;

    expect(ran).toEqual([]);
    expect(tokenBundle).not.toHaveBeenCalled();
    // An injected resolution reads no record here: the word is the host's.
    expect(arrivalTrust).not.toHaveBeenCalled();
    // It reads no vault either, held or not: the proxy credential's
    // reference rides bare as it always did, and nothing is said of it.
    expect(t.request().proxyCredentialRef).toBe('corp-proxy');
    expect(snapshot.heldBack).toStrictEqual({
      scripts: [
        { kind: 'ws-before-connect', level: 'collection', uid: ARRIVED, name: 'Arrived' },
        { kind: 'ws-on-message', level: 'request', uid: 'wsrq0001', name: 'Live' },
      ],
      oauthToken: true,
    });
  });

  it('an injected resolution with no hold handed is not held', async () => {
    const t = wsRig();
    const { host, ran } = scriptedHost();
    const settled = executeWsSession(wsRequest(arrived, { headers: [] }), {
      workspaceId: 'ws-page',
      environmentId: undefined,
      transport: t.transport,
      sendId: 'page-ws-2',
      resolution: (template) => template,
      scriptChain: [],
      scriptHost: host,
    });
    await until(t.dialed);
    t.open();
    t.inbound('pong');
    await until(() => ran.length === 1);
    closeActiveWsSession('page-ws-2');

    expect((await settled).heldBack).toBeUndefined();
  });
});

// ── gRPC ──────────────────────────────────────────────────────────────

describe('a held gRPC call', () => {
  it('goes with its references as written, no hook run and no token read', async () => {
    const t = grpcRig();
    const { host, ran } = scriptedHost();
    const snapshot = await executeGrpcInvoke(grpcRequest(arrived, { auth: OAUTH }), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      spec: SPEC,
      scriptHost: host,
    });

    expect(snapshot.error).toBeNull();
    expect(headerOf(t.wire().metadata, 'x-key')).toBe('{{vault.api_key}}');
    expect(headerOf(t.wire().metadata, 'authorization')).toBeUndefined();
    expect(tokenBundle).not.toHaveBeenCalled();
    expect(ran).toEqual([]);
    expect(snapshot.scripts).toBeUndefined();
    expect(snapshot.heldBack).toEqual({
      scripts: [
        { kind: 'grpc-before-invoke', level: 'collection', uid: ARRIVED, name: 'Arrived' },
        { kind: 'grpc-after-response', level: 'request', uid: 'grpc0001', name: 'Note' },
      ],
      oauthToken: true,
    });
    expect(snapshot.sentAsWritten).toEqual([HELD('vault.api_key')]);
  });

  it('the same call in the person’s own collection runs as it always did', async () => {
    const t = grpcRig();
    const { host, ran } = scriptedHost();
    const snapshot = await executeGrpcInvoke(grpcRequest(own, { auth: OAUTH }), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      spec: SPEC,
      scriptHost: host,
    });

    expect(headerOf(t.wire().metadata, 'x-key')).toBe('k-john-doe');
    expect(headerOf(t.wire().metadata, 'authorization')).toBe('Bearer at-john-doe');
    expect(ran.map((input) => input.kind)).toEqual(['grpc-after-response']);
    expect(snapshot.heldBack).toBeUndefined();
    expect(snapshot.sentAsWritten).toBeUndefined();
  });

  it('a host that injects its resolution hands the hold beside it: no hook, no token', async () => {
    const t = grpcRig();
    const { host, ran } = scriptedHost();
    const snapshot = await executeGrpcInvoke(grpcRequest(own, { auth: OAUTH, metadata: [] }), {
      workspaceId: 'ws-page',
      environmentId: undefined,
      transport: t.transport,
      spec: SPEC,
      resolution: (template) => template,
      scriptChain: [],
      held: { took: () => true },
      scriptHost: host,
    });

    expect(snapshot.error).toBeNull();
    expect(ran).toEqual([]);
    expect(tokenBundle).not.toHaveBeenCalled();
    expect(arrivalTrust).not.toHaveBeenCalled();
    expect(headerOf(t.wire().metadata, 'authorization')).toBeUndefined();
    expect(snapshot.heldBack).toEqual({
      scripts: [{ kind: 'grpc-after-response', level: 'request', uid: 'grpc0001', name: 'Note' }],
      oauthToken: true,
    });
  });

  const ENTRIES: Partial<GrpcRequest> = {
    metadata: [],
    scripts: undefined,
    clientCertificateRef: 'dev-cert',
    proxyMode: 'url',
    proxyUrl: 'http://proxy.openheaders.io:3128',
    proxyCredentialRef: 'corp-proxy',
  };
  const entriesOf = (wire: GrpcTransportRequest) => ({
    clientCertificateRef: wire.clientCertificateRef,
    clientCertificatePem: wire.clientCertificatePem,
    proxyUrl: wire.proxyUrl,
    proxyCredentialRef: wire.proxyCredentialRef,
    proxyCredential: wire.proxyCredential,
  });

  it('goes with no client certificate and to its proxy with no credential, and names both', async () => {
    const trusted = grpcRig();
    const trustedSnapshot = await executeGrpcInvoke(grpcRequest(own, ENTRIES), {
      workspaceId: null,
      environmentId: undefined,
      transport: trusted.transport,
      spec: SPEC,
    });
    expect(entriesOf(trusted.wire())).toEqual({
      clientCertificateRef: 'dev-cert',
      clientCertificatePem: 'CERT',
      proxyUrl: 'http://proxy.openheaders.io:3128',
      proxyCredentialRef: 'corp-proxy',
      proxyCredential: 'jdoe:s3cret',
    });
    expect(trustedSnapshot.heldBack).toBeUndefined();

    arrivalTrust.mockImplementation(async () => ({ workspaceHeld: true, heldCollections: [] }));
    const held = grpcRig();
    const snapshot = await executeGrpcInvoke(grpcRequest(own, ENTRIES), {
      workspaceId: null,
      environmentId: undefined,
      transport: held.transport,
      spec: SPEC,
    });
    expect(snapshot.error).toBeNull();
    expect(entriesOf(held.wire())).toEqual({
      clientCertificateRef: undefined,
      clientCertificatePem: undefined,
      proxyUrl: 'http://proxy.openheaders.io:3128',
      proxyCredentialRef: undefined,
      proxyCredential: undefined,
    });
    expect(snapshot.heldBack).toStrictEqual({
      scripts: [],
      clientCertificate: 'dev-cert',
      proxyCredential: 'corp-proxy',
    });
  });

  it('an injected resolution reads no vault, held or not: both references ride bare and nothing is said of them', async () => {
    const t = grpcRig();
    const snapshot = await executeGrpcInvoke(grpcRequest(own, ENTRIES), {
      workspaceId: 'ws-page',
      environmentId: undefined,
      transport: t.transport,
      spec: SPEC,
      resolution: (template) => template,
      scriptChain: [],
      held: { took: () => true },
    });
    expect(entriesOf(t.wire())).toEqual({
      clientCertificateRef: 'dev-cert',
      clientCertificatePem: undefined,
      proxyUrl: 'http://proxy.openheaders.io:3128',
      proxyCredentialRef: 'corp-proxy',
      proxyCredential: undefined,
    });
    expect(snapshot.heldBack).toBeUndefined();
  });

  it('a held streaming call says what it went without on its sent frame, while it is still open', async () => {
    const frames: GrpcStreamEventWire[] = [];
    const stream: { callbacks: GrpcStreamCallbacks | null } = { callbacks: null };
    const transport: GrpcTransport = {
      invoke: () => Promise.reject(new Error('unary invoke not expected')),
      openStream(_request, callbacks) {
        stream.callbacks = callbacks;
        return { sendMessage: () => {}, halfClose: () => {} };
      },
    };
    const settled = executeGrpcInvoke(
      grpcRequest(arrived, { method: { service: 'library.v1.Library', rpc: 'WatchNotes' } }),
      {
        workspaceId: null,
        environmentId: undefined,
        transport,
        spec: SPEC,
        sendId: 'held-grpc-open',
        scriptHost: scriptedHost().host,
        emitStreamEvent: (frame) => frames.push(frame),
      },
    );
    await until(() => stream.callbacks !== null);
    const sent = frames.find((frame): frame is Extract<GrpcStreamEventWire, { kind: 'sent' }> => frame.kind === 'sent');
    stream.callbacks?.onHead(200, []);
    stream.callbacks?.onTrailers([{ key: 'grpc-status', value: '0' }]);
    stream.callbacks?.onEnd();
    const snapshot = await settled;

    expect(snapshot.heldBack?.scripts).toHaveLength(2);
    expect(sent?.held).toEqual({ heldBack: snapshot.heldBack, sentAsWritten: [HELD('vault.api_key')] });
  });

  it('a held streaming call’s sent frame names the entry its dial went without', async () => {
    const frames: GrpcStreamEventWire[] = [];
    const stream: { request: GrpcTransportStreamRequest | null; callbacks: GrpcStreamCallbacks | null } = {
      request: null,
      callbacks: null,
    };
    const transport: GrpcTransport = {
      invoke: () => Promise.reject(new Error('unary invoke not expected')),
      openStream(request, callbacks) {
        stream.request = request;
        stream.callbacks = callbacks;
        return { sendMessage: () => {}, halfClose: () => {} };
      },
    };
    const settled = executeGrpcInvoke(
      grpcRequest(arrived, {
        method: { service: 'library.v1.Library', rpc: 'WatchNotes' },
        metadata: [],
        scripts: undefined,
        clientCertificateRef: 'dev-cert',
      }),
      {
        workspaceId: null,
        environmentId: undefined,
        transport,
        spec: SPEC,
        sendId: 'held-grpc-cert',
        emitStreamEvent: (frame) => frames.push(frame),
      },
    );
    await until(() => stream.callbacks !== null);
    const sent = frames.find((frame): frame is Extract<GrpcStreamEventWire, { kind: 'sent' }> => frame.kind === 'sent');
    stream.callbacks?.onHead(200, []);
    stream.callbacks?.onTrailers([{ key: 'grpc-status', value: '0' }]);
    stream.callbacks?.onEnd();
    const snapshot = await settled;

    expect(stream.request?.clientCertificateRef).toBeUndefined();
    expect(snapshot.heldBack).toStrictEqual({ scripts: [], clientCertificate: 'dev-cert' });
    expect(sent?.held).toStrictEqual({ heldBack: { scripts: [], clientCertificate: 'dev-cert' } });
  });
});

// ── MQTT ──────────────────────────────────────────────────────────────

describe('a held MQTT session', () => {
  const connack: MqttPacket = { type: 'connack', sessionPresent: false, reasonCode: 0 };

  it('connects, publishes and subscribes with its references as written, and runs no hook', async () => {
    const t = mqttRig();
    const { host, ran } = scriptedHost();
    const settled = executeMqttSession(mqttRequest(arrived), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'held-mqtt-1',
      scriptHost: host,
    });
    await until(t.dialed);
    t.establish();
    expect(utf8(t.packets('connect')[0]?.password)).toBe('{{vault.api_key}}');
    t.push(connack);

    const published = await publishActiveMqttMessage('held-mqtt-1', { topic: 'probe/{{API_TOKEN}}', payload: 'x' });
    expect(published).toEqual({ success: true, sentAsWritten: [HELD('API_TOKEN')] });
    expect(t.packets('publish')[0]?.topic).toBe('probe/{{API_TOKEN}}');

    const subscribing = setActiveMqttSubscription('held-mqtt-1', {
      rowUid: 'tp000009',
      topicFilter: 'probe/{{API_TOKEN}}/reply',
      subscribe: true,
    });
    await until(() => t.packets('subscribe').length === 1);
    const subscribe = t.packets('subscribe')[0];
    if (subscribe === undefined) throw new Error('no SUBSCRIBE was written');
    t.push({ type: 'suback', packetId: subscribe.packetId, reasonCodes: [0] });
    expect(await subscribing).toMatchObject({ success: true, sentAsWritten: [HELD('API_TOKEN')] });

    expect(closeActiveMqttSession('held-mqtt-1')).toBe(true);
    const snapshot = await settled;

    expect(ran).toEqual([]);
    expect(snapshot.outcome).toEqual({ kind: 'connected' });
    expect(snapshot.scripts).toBeUndefined();
    expect(snapshot.heldBack).toEqual({
      scripts: [
        { kind: 'mqtt-before-connect', level: 'collection', uid: ARRIVED, name: 'Arrived' },
        { kind: 'mqtt-before-publish', level: 'request', uid: 'mqtt0001', name: 'Probe' },
      ],
    });
    expect(snapshot.sentAsWritten).toEqual([HELD('vault.api_key')]);
  });

  it('the same session in the person’s own collection runs as it always did', async () => {
    const t = mqttRig();
    const { host, ran } = scriptedHost();
    const settled = executeMqttSession(mqttRequest(own), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'own-mqtt-1',
      scriptHost: host,
    });
    await until(t.dialed);
    t.establish();
    expect(utf8(t.packets('connect')[0]?.password)).toBe('k-john-doe');
    t.push(connack);
    expect(await publishActiveMqttMessage('own-mqtt-1', { topic: 'probe/{{API_TOKEN}}', payload: 'x' })).toEqual({
      success: true,
    });
    expect(t.packets('publish')[0]?.topic).toBe('probe/ws-john-doe');
    closeActiveMqttSession('own-mqtt-1');
    const snapshot = await settled;

    expect(ran.map((input) => input.kind)).toEqual(['mqtt-before-publish']);
    expect(snapshot.heldBack).toBeUndefined();
    expect(snapshot.sentAsWritten).toBeUndefined();
  });

  const openFrameOf = (frames: MqttStreamEventWire[]) =>
    frames.find((frame): frame is Extract<MqttStreamEventWire, { kind: 'open' }> => frame.kind === 'open');

  it('says what it went without on the frame that opens it, while it is still open', async () => {
    const t = mqttRig();
    const frames: MqttStreamEventWire[] = [];
    const settled = executeMqttSession(mqttRequest(arrived), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'held-mqtt-open',
      scriptHost: scriptedHost().host,
      emitStreamEvent: (frame) => frames.push(frame),
    });
    await until(t.dialed);
    t.establish();
    t.push(connack);
    const opened = openFrameOf(frames);
    closeActiveMqttSession('held-mqtt-open');
    const snapshot = await settled;

    expect(snapshot.heldBack?.scripts).toHaveLength(2);
    expect(opened?.held).toEqual({ heldBack: snapshot.heldBack, sentAsWritten: [HELD('vault.api_key')] });
  });

  it('the opening frame of the same session in the person’s own collection says nothing of a hold', async () => {
    const t = mqttRig();
    const frames: MqttStreamEventWire[] = [];
    const settled = executeMqttSession(mqttRequest(own), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'own-mqtt-open',
      scriptHost: scriptedHost().host,
      emitStreamEvent: (frame) => frames.push(frame),
    });
    await until(t.dialed);
    t.establish();
    t.push(connack);
    const opened = openFrameOf(frames);
    closeActiveMqttSession('own-mqtt-open');
    await settled;

    expect(opened).toBeDefined();
    expect(opened).not.toHaveProperty('held');
  });

  it('dials with no client certificate and to its proxy with no credential, and says so from the frame that opens it', async () => {
    const naming: Partial<MqttRequest> = {
      auth: undefined,
      scripts: undefined,
      clientCertificateRef: 'dev-cert',
      proxyMode: 'url',
      proxyUrl: 'http://proxy.openheaders.io:3128',
      proxyCredentialRef: 'corp-proxy',
    };
    const trusted = mqttRig();
    const trustedSettled = executeMqttSession(mqttRequest(own, naming), {
      workspaceId: null,
      environmentId: undefined,
      transport: trusted.transport,
      sendId: 'own-mqtt-entries',
    });
    await until(trusted.dialed);
    expect(trusted.request().clientCertificateRef).toBe('dev-cert');
    expect(trusted.request().clientCertificatePem).toBe('CERT');
    expect(trusted.request().proxyCredential).toBe('jdoe:s3cret');
    trusted.establish();
    trusted.push(connack);
    closeActiveMqttSession('own-mqtt-entries');
    expect((await trustedSettled).heldBack).toBeUndefined();

    arrivalTrust.mockImplementation(async () => ({ workspaceHeld: true, heldCollections: [] }));
    const t = mqttRig();
    const frames: MqttStreamEventWire[] = [];
    const settled = executeMqttSession(mqttRequest(own, naming), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'held-mqtt-entries',
      emitStreamEvent: (frame) => frames.push(frame),
    });
    await until(t.dialed);
    expect(t.request().clientCertificateRef).toBeUndefined();
    expect(t.request().clientCertificatePem).toBeUndefined();
    expect(t.request().proxyUrl).toBe('http://proxy.openheaders.io:3128');
    expect(t.request().proxyCredentialRef).toBeUndefined();
    expect(t.request().proxyCredential).toBeUndefined();
    t.establish();
    t.push(connack);
    const opened = openFrameOf(frames);
    closeActiveMqttSession('held-mqtt-entries');
    const snapshot = await settled;

    const went = { scripts: [], clientCertificate: 'dev-cert', proxyCredential: 'corp-proxy' };
    expect(snapshot.heldBack).toStrictEqual(went);
    expect(opened?.held).toStrictEqual({ heldBack: went });
  });

  it('a host that injects its resolution hands the hold beside it: no hook', async () => {
    const t = mqttRig();
    const { host, ran } = scriptedHost();
    const naming: Partial<MqttRequest> = {
      clientCertificateRef: 'dev-cert',
      proxyMode: 'url',
      proxyUrl: 'http://proxy.openheaders.io:3128',
      proxyCredentialRef: 'corp-proxy',
    };
    const settled = executeMqttSession(mqttRequest(own, naming), {
      workspaceId: null,
      environmentId: undefined,
      transport: t.transport,
      sendId: 'page-mqtt-1',
      resolution: (template) => template,
      scriptChain: [],
      held: { took: () => true },
      scriptHost: host,
    });
    await until(t.dialed);
    t.establish();
    t.push(connack);
    expect(await publishActiveMqttMessage('page-mqtt-1', { topic: 'probe/echo', payload: 'x' })).toEqual({
      success: true,
    });
    closeActiveMqttSession('page-mqtt-1');
    const snapshot = await settled;

    expect(ran).toEqual([]);
    expect(arrivalTrust).not.toHaveBeenCalled();
    // It reads no vault either, held or not: both references ride bare
    // as they always did, and nothing is said of them.
    expect(t.request().clientCertificateRef).toBe('dev-cert');
    expect(t.request().clientCertificatePem).toBeUndefined();
    expect(t.request().proxyCredentialRef).toBe('corp-proxy');
    expect(t.request().proxyCredential).toBeUndefined();
    expect(snapshot.heldBack).toStrictEqual({
      scripts: [{ kind: 'mqtt-before-publish', level: 'request', uid: 'mqtt0001', name: 'Probe' }],
    });
  });
});
