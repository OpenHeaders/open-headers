/**
 * A send this device holds back — trust at arrival's three seats over
 * the REAL resolver, runners and executor (only the entity-store leaves
 * are mocked): the record is read once where the send resolves; a held
 * send resolves with nothing the device keeps secret, each reference
 * taken riding as written under the hold's own line; it names no vault
 * entry by a setting; none of its scripts run; the wire still goes; and
 * the snapshot says what the send went without.
 */

import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import type { SecretManagerBroker } from '@openheaders/core/secret-providers';
import type {
  AuthConfig,
  Collection,
  Environment,
  Folder,
  Request,
  Vault,
  WorkspaceVariables,
} from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { chainForSend, heldBackOf, settingsUnderHold } from '../../../src/live/request-exec/leaf-hold';
import { resolveRequest, UnresolvedRequestError } from '../../../src/live/request-exec/resolve-request';
import { runInteractiveSend } from '../../../src/live/request-exec/run-interactive-send';
import { runStepRequest } from '../../../src/live/request-exec/run-step-request';
import type { StepScriptInput, StepScriptRunner } from '../../../src/live/request-exec/script-hooks';
import { setSecretManagerBroker } from '../../../src/live/request-exec/secret-manager-broker';
import type { RequestTransport, TransportRequest, TransportResponse } from '../../../src/live/request-exec/transport';
import { HELD_REFERENCE_HINT } from '../../../src/live/request-exec/unresolved-references';
import { treeOracleFrom } from './tree-oracle';

// ── Entity-store leaves (the only host-state a send reads) ────────────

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
const liveRegistry = vi.fn<() => Map<string, { value: string; workflowUid: string; isSensitive?: boolean }>>(
  () => new Map(),
);
vi.mock('../../../src/rule-engine/variables-resolver', () => ({
  getLiveRegistrySnapshot: () => liveRegistry(),
  getLiveRegistrySnapshotForWorkspace: () => liveRegistry(),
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
const activeWorkspace = vi.fn<() => string | null>(() => 'ws-active');
vi.mock('../../../src/workspace/extension-workspace-store', () => ({
  getActiveWorkspaceId: () => activeWorkspace() ?? 'ws-active',
  peekActiveWorkspaceId: () => activeWorkspace(),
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

function makeRequest(collection: Collection | null, overrides: Partial<Request> = {}): Request {
  return {
    schemaVersion: 5,
    uid: 'req00001',
    path: collection === null ? 'scratch/req00001' : `${collection.path}/ping-req00001`,
    name: 'Ping',
    method: 'GET',
    url: 'https://api.openheaders.io/ping',
    headers: [],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
    ...overrides,
  };
}

const header = (key: string, value: string) => ({ uid: `h-${key}`, key, value, enabled: true });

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

const PROXIED: Partial<Request> = {
  proxyMode: 'url',
  proxyUrl: 'http://proxy.openheaders.io:8080',
  proxyCredentialRef: 'corp-proxy',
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

function captureTransport(fail = false): { transport: RequestTransport; sent: () => TransportRequest[] } {
  const sent: TransportRequest[] = [];
  const transport: RequestTransport = {
    async send(req): Promise<TransportResponse> {
      sent.push(req);
      if (fail) throw new Error('connect ECONNREFUSED');
      return {
        status: 200,
        statusText: 'OK',
        url: req.url,
        headers: [],
        body: '{}',
        bodyTruncated: false,
        bodyBytes: 2,
      };
    },
  };
  return { transport, sent: () => sent };
}

function captureRunner(): { runner: StepScriptRunner; inputs: StepScriptInput[] } {
  const inputs: StepScriptInput[] = [];
  const runner: StepScriptRunner = async (input) => {
    inputs.push(input);
    return { executionId: 'x', succeeded: true, assertions: [], consoleLog: [], durationMs: 1 };
  };
  return { runner, inputs };
}

beforeEach(() => {
  arrived = makeCollection(ARRIVED, 'Arrived', {
    preRequestScript: 'collectionPre();',
    variables: [
      { uid: 'cv000001', name: 'COLL_SECRET', value: 'coll-john-doe', type: 'secret' },
      { uid: 'cv000002', name: 'COLL_PLAIN', value: 'coll-plain', type: 'default' },
    ],
  });
  own = makeCollection(OWN, 'Own');
  requestCollections.mockReturnValue([arrived, own]);
  requestFolders.mockReturnValue([]);
  vault.mockReturnValue(SECRETS);
  wsVars.mockReturnValue({
    schemaVersion: 5,
    variables: [
      { uid: 'wv000001', name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' },
      { uid: 'wv000002', name: 'HOST', value: 'api.openheaders.io', type: 'default' },
    ],
  });
  environments.mockReturnValue([
    {
      schemaVersion: 5,
      uid: 'env00001',
      path: 'environments/dev-env00001',
      name: 'Dev',
      variables: [
        { uid: 'ev000001', name: 'ENV_SECRET', value: 'env-john-doe', type: 'secret' },
        { uid: 'ev000002', name: 'STAGE', value: 'dev', type: 'default' },
      ],
    },
  ]);
  liveRegistry.mockReturnValue(
    new Map([
      ['SESSION', { value: 'live-john-doe', workflowUid: 'wf000001' }],
      ['BUILD', { value: 'build-7', workflowUid: 'wf000001', isSensitive: false }],
    ]),
  );
  activeWorkspace.mockReturnValue('ws-active');
  arrivalTrust.mockImplementation(async () => ({ workspaceHeld: false, heldCollections: [ARRIVED] }));
  setSecretManagerBroker(broker);
});

afterEach(() => {
  setSecretManagerBroker(null);
  vi.clearAllMocks();
});

const everyReference = (collection: Collection | null) =>
  makeRequest(collection, {
    url: 'https://{{HOST}}/ping?stage={{env.STAGE}}&build={{live.BUILD}}&c={{collection.COLL_PLAIN}}',
    headers: [
      header('X-Key', '{{vault.api_key}}'),
      header('X-Flat-Key', '{{api_key}}'),
      header('X-Otp', '{{vault.otp}}'),
      header('X-Managed', '{{vault.opToken}}'),
      header('X-Token', '{{API_TOKEN}}'),
      header('X-Env', '{{env.ENV_SECRET}}'),
      header('X-Coll', '{{collection.COLL_SECRET}}'),
      header('X-Live', '{{live.SESSION}}'),
      header('X-Step', '{{step.login.token}}'),
      header('X-Typo', '{{vault.no_such_entry}}'),
    ],
  });

const headerOf = (headers: ReadonlyArray<{ key: string; value: string }>, key: string) =>
  headers.find((h) => h.key === key)?.value;

describe('a held send — the resolver’s seat', () => {
  it('answers nothing the device keeps secret; each reference taken rides as written under the hold’s line', async () => {
    const { resolved, held, totpUsed } = await resolveRequest(everyReference(arrived), {
      stepCaptures: new Map([['login', new Map([['token', 'captured-john-doe']])]]),
    });

    expect(held).toStrictEqual({ oauthToken: false, entries: {} });
    // What is not secret resolves as it always did.
    expect(resolved.url).toBe('https://api.openheaders.io/ping?stage=dev&build=build-7&c=coll-plain');
    // Everything else went as written.
    for (const [key, written] of [
      ['X-Key', '{{vault.api_key}}'],
      ['X-Flat-Key', '{{api_key}}'],
      ['X-Otp', '{{vault.otp}}'],
      ['X-Managed', '{{vault.opToken}}'],
      ['X-Token', '{{API_TOKEN}}'],
      ['X-Env', '{{env.ENV_SECRET}}'],
      ['X-Coll', '{{collection.COLL_SECRET}}'],
      ['X-Live', '{{live.SESSION}}'],
      ['X-Step', '{{step.login.token}}'],
      ['X-Typo', '{{vault.no_such_entry}}'],
    ]) {
      expect(headerOf(resolved.headers, key)).toBe(written);
    }
    const notes = new Map((resolved.sentAsWritten ?? []).map((note) => [note.reference, note]));
    for (const reference of [
      'vault.api_key',
      'api_key',
      'vault.otp',
      'vault.opToken',
      'API_TOKEN',
      'env.ENV_SECRET',
      'collection.COLL_SECRET',
      'live.SESSION',
      'step.login.token',
    ]) {
      expect(notes.get(reference)).toEqual({ reference, hint: HELD_REFERENCE_HINT, kind: 'held' });
    }
    // A reference nothing would have answered keeps its own line.
    expect(notes.get('vault.no_such_entry')).toEqual({
      reference: 'vault.no_such_entry',
      hint: 'Set this secret in the Vault.',
    });
    expect(notes.size).toBe(10);
    expect(totpUsed).toEqual([]);
  });

  it('mints no TOTP code and asks no secret manager', async () => {
    await resolveRequest(everyReference(arrived), {});
    expect(mintedCodes).not.toHaveBeenCalled();
    expect(brokerAsked).not.toHaveBeenCalled();
  });

  it('the scope a script would read through reads no further than the send did', async () => {
    const { scope } = await resolveRequest(everyReference(arrived), {});
    expect(await scope.readVariable('vault.api_key')).toBeNull();
    expect(await scope.readVariable('API_TOKEN')).toBeNull();
    expect(await scope.readVariable('vault.opToken')).toBeNull();
    expect(await scope.readVariable('HOST')).toBe('api.openheaders.io');
    expect(brokerAsked).not.toHaveBeenCalled();
  });

  it('reads no OAuth token, and says so', async () => {
    const { resolved, held } = await resolveRequest(makeRequest(arrived, { auth: OAUTH }), {});
    expect(tokenBundle).not.toHaveBeenCalled();
    expect(headerOf(resolved.headers, 'Authorization')).toBeUndefined();
    expect(held).toStrictEqual({ oauthToken: true, entries: {} });
  });

  it('goes to its proxy with no credential: the entry is not read, its reference does not ride, its name is kept', async () => {
    const { resolved, held } = await resolveRequest(makeRequest(arrived, PROXIED), {});
    expect(resolved.proxyMode).toBe('url');
    expect(resolved.proxyUrl).toBe('http://proxy.openheaders.io:8080');
    expect(resolved.proxyCredentialRef).toBeUndefined();
    expect(resolved.proxyCredential).toBeUndefined();
    expect(held).toStrictEqual({ oauthToken: false, entries: { proxyCredential: 'corp-proxy' } });
  });

  it('goes with no client certificate: the entry is not read, its reference does not ride, its name is kept', async () => {
    const { resolved, held } = await resolveRequest(makeRequest(arrived, { clientCertificateRef: 'dev-cert' }), {});
    expect(resolved.clientCertificateRef).toBeUndefined();
    expect(resolved.clientCertificatePem).toBeUndefined();
    expect(resolved.clientCertificateKeyPem).toBeUndefined();
    expect(held).toStrictEqual({ oauthToken: false, entries: { clientCertificate: 'dev-cert' } });
  });

  it('names both entries beside a token not read', async () => {
    const { held } = await resolveRequest(
      makeRequest(arrived, { ...PROXIED, clientCertificateRef: 'dev-cert', auth: OAUTH }),
      {},
    );
    expect(held).toStrictEqual({
      oauthToken: true,
      entries: { clientCertificate: 'dev-cert', proxyCredential: 'corp-proxy' },
    });
  });

  it('names an entry by its setting alone: the vault is not read to see whether it is there', async () => {
    const { resolved, held } = await resolveRequest(makeRequest(arrived, { clientCertificateRef: 'no-such-cert' }), {});
    expect(resolved.clientCertificateRef).toBeUndefined();
    expect(held?.entries).toStrictEqual({ clientCertificate: 'no-such-cert' });
  });

  it('an entry a collection’s settings name is held as the request’s own is', async () => {
    arrived = makeCollection(ARRIVED, 'Arrived', { settings: { http: { clientCertificateRef: 'dev-cert' } } });
    requestCollections.mockReturnValue([arrived, own]);
    const { resolved, held } = await resolveRequest(makeRequest(arrived), {});
    expect(resolved.clientCertificateRef).toBeUndefined();
    expect(held?.entries).toStrictEqual({ clientCertificate: 'dev-cert' });
  });

  it('copy-as-command refuses a held reference by the hold’s line, a plain miss beside it by its own', async () => {
    const copy = resolveRequest(
      makeRequest(arrived, {
        headers: [header('X-Key', '{{vault.api_key}}'), header('X-Typo', '{{vault.no_such_entry}}')],
      }),
      { resolveSecretManager: false },
    );
    await expect(copy).rejects.toBeInstanceOf(UnresolvedRequestError);
    await expect(copy).rejects.toThrow(`{{vault.api_key}}: ${HELD_REFERENCE_HINT}`);
    await expect(copy).rejects.toThrow('{{vault.no_such_entry}}: Set this secret in the Vault.');
  });
});

describe('a send that is not held', () => {
  it('a leaf of another collection reads everything, as before', async () => {
    const { resolved, held, totpUsed } = await resolveRequest(everyReference(own), {});
    expect(held).toBeNull();
    expect(headerOf(resolved.headers, 'X-Key')).toBe('k-john-doe');
    expect(headerOf(resolved.headers, 'X-Otp')).toMatch(/^\d{6}$/);
    expect(headerOf(resolved.headers, 'X-Managed')).toBe('from-the-manager');
    expect(headerOf(resolved.headers, 'X-Token')).toBe('ws-john-doe');
    expect(headerOf(resolved.headers, 'X-Live')).toBe('live-john-doe');
    expect(resolved.sentAsWritten?.some((note) => note.kind === 'held')).toBe(false);
    expect(totpUsed).toHaveLength(1);
    expect(brokerAsked).toHaveBeenCalledWith(['opToken']);
  });

  it('an OAuth token is read and attached', async () => {
    const { resolved, held } = await resolveRequest(makeRequest(own, { auth: OAUTH }), {});
    expect(held).toBeNull();
    expect(headerOf(resolved.headers, 'Authorization')).toBe('Bearer at-john-doe');
  });

  it('a scratch draft in a trusted workspace is not held, though a collection is', async () => {
    const { held } = await resolveRequest(makeRequest(null), {});
    expect(held).toBeNull();
  });

  it('a client certificate and a proxy credential are read and ride with their references', async () => {
    const { resolved, held } = await resolveRequest(
      makeRequest(own, { ...PROXIED, clientCertificateRef: 'dev-cert' }),
      {},
    );
    expect(held).toBeNull();
    expect(resolved.clientCertificateRef).toBe('dev-cert');
    expect(resolved.clientCertificatePem).toBe('CERT');
    expect(resolved.clientCertificateKeyPem).toBe('KEY');
    expect(resolved.proxyCredentialRef).toBe('corp-proxy');
    expect(resolved.proxyCredential).toBe('jdoe:s3cret');
  });

  it('a reference with no entry on this device still rides bare, for its transport to refuse', async () => {
    const { resolved } = await resolveRequest(makeRequest(own, { clientCertificateRef: 'no-such-cert' }), {});
    expect(resolved.clientCertificateRef).toBe('no-such-cert');
    expect(resolved.clientCertificatePem).toBeUndefined();
  });
});

describe('where the record is read', () => {
  it('once a send, for the runtime-Active workspace when the send pins none', async () => {
    await resolveRequest(everyReference(arrived), {});
    expect(arrivalTrust.mock.calls).toEqual([['ws-active']]);
  });

  it('for the workspace the send pins, whichever is active', async () => {
    arrivalTrust.mockImplementation(async (workspaceId) => ({
      workspaceHeld: workspaceId === 'ws-joined',
      heldCollections: [],
    }));
    const pinned = await resolveRequest(makeRequest(own), { workspaceId: 'ws-joined' });
    expect(arrivalTrust.mock.calls).toEqual([['ws-joined']]);
    expect(pinned.held).toStrictEqual({ oauthToken: false, entries: {} });
    const active = await resolveRequest(makeRequest(own), {});
    expect(active.held).toBeNull();
  });

  it('a held workspace holds every leaf, a scratch draft too', async () => {
    arrivalTrust.mockImplementation(async () => ({ workspaceHeld: true, heldCollections: [] }));
    expect((await resolveRequest(makeRequest(own), {})).held).toStrictEqual({ oauthToken: false, entries: {} });
    expect((await resolveRequest(makeRequest(null), {})).held).toStrictEqual({ oauthToken: false, entries: {} });
  });

  it('with no workspace there is no record to read and nothing held', async () => {
    activeWorkspace.mockReturnValue(null);
    const { held } = await resolveRequest(makeRequest(null), {});
    expect(arrivalTrust).not.toHaveBeenCalled();
    expect(held).toBeNull();
  });
});

describe('a held send — the chain’s seat', () => {
  const scripted = (collection: Collection, over: Partial<Request> = {}) =>
    makeRequest(collection, {
      preRequestScript: 'pre();',
      postResponseScript: 'post();',
      headers: [header('X-Key', '{{vault.api_key}}')],
      ...over,
    });
  const NOT_RUN = [
    { kind: 'pre-request', level: 'collection', uid: ARRIVED, name: 'Arrived' },
    { kind: 'pre-request', level: 'request', uid: 'req00001', name: 'Ping' },
    { kind: 'post-response', level: 'request', uid: 'req00001', name: 'Ping' },
  ];

  it('a person’s send goes, runs none of its scripts, and names each one', async () => {
    const { transport, sent } = captureTransport();
    const { runner, inputs } = captureRunner();
    const snapshot = await runInteractiveSend(scripted(arrived), {
      workspaceId: null,
      environmentId: undefined,
      transport,
      scriptRunner: runner,
    });
    expect(inputs).toEqual([]);
    expect(sent()).toHaveLength(1);
    expect(headerOf(sent()[0].headers, 'X-Key')).toBe('{{vault.api_key}}');
    expect(snapshot.error).toBeNull();
    expect(snapshot.scripts ?? null).toBeNull();
    expect(snapshot.heldBack).toEqual({ scripts: NOT_RUN });
    expect(snapshot.sentAsWritten).toEqual([{ reference: 'vault.api_key', hint: HELD_REFERENCE_HINT, kind: 'held' }]);
  });

  it('a step with a runner runs none either; the same leaf trusted runs all three', async () => {
    const held = captureRunner();
    const heldSnapshot = await runStepRequest(scripted(arrived), {
      workspaceId: 'ws-1',
      environmentId: null,
      transport: captureTransport().transport,
      scriptRunner: held.runner,
    });
    expect(held.inputs).toEqual([]);
    expect(heldSnapshot.heldBack).toEqual({ scripts: NOT_RUN });

    arrivalTrust.mockImplementation(async () => NOTHING);
    const trusted = captureRunner();
    const { transport, sent } = captureTransport();
    const trustedSnapshot = await runStepRequest(scripted(arrived), {
      workspaceId: 'ws-1',
      environmentId: null,
      transport,
      scriptRunner: trusted.runner,
    });
    expect(trusted.inputs.map((input) => input.source)).toEqual(['collectionPre();', 'pre();', 'post();']);
    expect(headerOf(sent()[0].headers, 'X-Key')).toBe('k-john-doe');
    expect(trustedSnapshot.heldBack).toBeUndefined();
    expect(trustedSnapshot.sentAsWritten).toBeUndefined();
  });

  it('a run that would run no script anyway names none', async () => {
    const snapshot = await runStepRequest(scripted(arrived), {
      workspaceId: 'ws-1',
      environmentId: null,
      transport: captureTransport().transport,
    });
    expect(snapshot.heldBack).toBeUndefined();
    expect(snapshot.sentAsWritten).toEqual([{ reference: 'vault.api_key', hint: HELD_REFERENCE_HINT, kind: 'held' }]);
  });

  it('says a token was not read, with no script to name', async () => {
    const snapshot = await runStepRequest(makeRequest(own, { auth: OAUTH }), {
      workspaceId: 'ws-1',
      environmentId: null,
      transport: captureTransport().transport,
    });
    expect(snapshot.heldBack).toBeUndefined();

    arrivalTrust.mockImplementation(async () => ({ workspaceHeld: true, heldCollections: [] }));
    const heldSnapshot = await runStepRequest(makeRequest(own, { auth: OAUTH }), {
      workspaceId: 'ws-1',
      environmentId: null,
      transport: captureTransport().transport,
    });
    expect(heldSnapshot.heldBack).toEqual({ scripts: [], oauthToken: true });
  });

  it('a send that fails on the wire still says what it went without', async () => {
    const { runner } = captureRunner();
    const snapshot = await runInteractiveSend(scripted(arrived), {
      workspaceId: null,
      environmentId: undefined,
      transport: captureTransport(true).transport,
      scriptRunner: runner,
    });
    expect(snapshot.error).not.toBeNull();
    expect(snapshot.heldBack).toEqual({ scripts: NOT_RUN });
  });

  it('a send that is not held runs the chain it was given, the same object', () => {
    const composed = { pre: [], post: [] };
    expect(chainForSend(composed, null)).toEqual({ chain: composed, heldBack: undefined });
    expect(chainForSend(composed, null).chain).toBe(composed);
  });
});

describe('a held send — the settings’ seat', () => {
  const NAMING: Partial<Request> = { ...PROXIED, clientCertificateRef: 'dev-cert' };
  const handedEntries = (request: TransportRequest | undefined) => ({
    clientCertificateRef: request?.clientCertificateRef,
    clientCertificatePem: request?.clientCertificatePem,
    proxyUrl: request?.proxyUrl,
    proxyCredentialRef: request?.proxyCredentialRef,
    proxyCredential: request?.proxyCredential,
  });

  it('a person’s send with no script and no token goes on the wire without either entry, and names both', async () => {
    const { transport, sent } = captureTransport();
    const snapshot = await runInteractiveSend(makeRequest(own, NAMING), {
      workspaceId: null,
      environmentId: undefined,
      transport,
      scriptRunner: captureRunner().runner,
    });
    expect(snapshot.heldBack).toBeUndefined();

    arrivalTrust.mockImplementation(async () => ({ workspaceHeld: true, heldCollections: [] }));
    const held = captureTransport();
    const heldSnapshot = await runInteractiveSend(makeRequest(own, NAMING), {
      workspaceId: null,
      environmentId: undefined,
      transport: held.transport,
      scriptRunner: captureRunner().runner,
    });
    expect(held.sent()).toHaveLength(1);
    expect(handedEntries(held.sent()[0])).toEqual({
      clientCertificateRef: undefined,
      clientCertificatePem: undefined,
      proxyUrl: 'http://proxy.openheaders.io:8080',
      proxyCredentialRef: undefined,
      proxyCredential: undefined,
    });
    expect(heldSnapshot.error).toBeNull();
    expect(heldSnapshot.heldBack).toStrictEqual({
      scripts: [],
      clientCertificate: 'dev-cert',
      proxyCredential: 'corp-proxy',
    });
    // The same send trusted was handed both, with their references.
    expect(handedEntries(sent()[0])).toEqual({
      clientCertificateRef: 'dev-cert',
      clientCertificatePem: 'CERT',
      proxyUrl: 'http://proxy.openheaders.io:8080',
      proxyCredentialRef: 'corp-proxy',
      proxyCredential: 'jdoe:s3cret',
    });
  });

  it('a step’s send does the same, its scripts named beside the entry', async () => {
    const { transport, sent } = captureTransport();
    const snapshot = await runStepRequest(
      makeRequest(arrived, { preRequestScript: 'pre();', clientCertificateRef: 'dev-cert' }),
      { workspaceId: 'ws-1', environmentId: null, transport, scriptRunner: captureRunner().runner },
    );
    expect(sent()[0]?.clientCertificateRef).toBeUndefined();
    expect(snapshot.heldBack).toStrictEqual({
      scripts: [
        { kind: 'pre-request', level: 'collection', uid: ARRIVED, name: 'Arrived' },
        { kind: 'pre-request', level: 'request', uid: 'req00001', name: 'Ping' },
      ],
      clientCertificate: 'dev-cert',
    });
  });

  it('a send that fails on the wire still names the entry it went without', async () => {
    arrivalTrust.mockImplementation(async () => ({ workspaceHeld: true, heldCollections: [] }));
    const snapshot = await runInteractiveSend(makeRequest(own, PROXIED), {
      workspaceId: null,
      environmentId: undefined,
      transport: captureTransport(true).transport,
      scriptRunner: captureRunner().runner,
    });
    expect(snapshot.error).not.toBeNull();
    expect(snapshot.heldBack).toStrictEqual({ scripts: [], proxyCredential: 'corp-proxy' });
  });

  it('settings that are not held are the settings handed in, the same object, and name nothing', () => {
    const settings = { clientCertificateRef: 'dev-cert', proxyCredentialRef: 'corp-proxy', timeoutMs: 5 };
    const kept = settingsUnderHold(false, settings);
    expect(kept.settings).toBe(settings);
    expect(kept.entries).toStrictEqual({});
  });

  it('held settings keep every other knob and name only what was set', () => {
    interface Knobs {
      proxyCredentialRef?: string;
      proxyUrl?: string;
      timeoutMs: number;
    }
    const proxied: Knobs = { proxyCredentialRef: 'corp-proxy', proxyUrl: 'http://127.0.0.1:2', timeoutMs: 5 };
    const held = settingsUnderHold(true, proxied);
    expect(held.settings.proxyCredentialRef).toBeUndefined();
    expect(held.settings.proxyUrl).toBe('http://127.0.0.1:2');
    expect(held.settings.timeoutMs).toBe(5);
    expect(held.entries).toStrictEqual({ proxyCredential: 'corp-proxy' });
    const plain: Knobs = { timeoutMs: 5 };
    expect(settingsUnderHold(true, plain).entries).toStrictEqual({});
  });

  it('the snapshot’s word is absent when a held send went without nothing, and carries no empty name', () => {
    expect(heldBackOf([], false, {})).toBeUndefined();
    expect(heldBackOf([], false, { clientCertificate: 'dev-cert' })).toStrictEqual({
      scripts: [],
      clientCertificate: 'dev-cert',
    });
    expect(heldBackOf([], true, {})).toStrictEqual({ scripts: [], oauthToken: true });
  });
});
