/**
 * A send asked from another device — the same-device law's three seats
 * over the REAL resolver, runners and executor (only the entity-store
 * leaves are mocked): the send reads no vault entry, each reference the
 * vault would have answered riding as written under the law's own line;
 * a setting that names an entry finds none; its scripts run, and read no
 * further than the send did; everything that is not the vault's — a
 * secret variable, a live value, an OAuth token — is read as ever.
 */

import type { ArrivalTrustRecord, TemplateLookups } from '@openheaders/core/arrival-trust';
import type { SecretManagerBroker } from '@openheaders/core/secret-providers';
import type {
  AuthConfig,
  Collection,
  Environment,
  Folder,
  Request,
  ResolvedVariable,
  Vault,
  WorkspaceVariables,
} from '@openheaders/core/types';
import { resolveTemplate, type UnresolvedReferences } from '@openheaders/core/variables';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveRequest } from '../../../src/live/request-exec/resolve-request';
import { runInteractiveSend } from '../../../src/live/request-exec/run-interactive-send';
import { runStepRequest } from '../../../src/live/request-exec/run-step-request';
import type { StepScriptInput, StepScriptRunner } from '../../../src/live/request-exec/script-hooks';
import { workspaceScriptScope } from '../../../src/live/request-exec/script-scope';
import { setSecretManagerBroker } from '../../../src/live/request-exec/secret-manager-broker';
import { buildOracleSessionResolution } from '../../../src/live/request-exec/session-resolution';
import type { RequestTransport, TransportRequest, TransportResponse } from '../../../src/live/request-exec/transport';
import { HELD_REFERENCE_HINT } from '../../../src/live/request-exec/unresolved-references';
import { OFF_DEVICE_VAULT_HINT, withholdVault } from '../../../src/live/request-exec/vault-reach';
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

// ── The tree: one collection with a script of its own ─────────────────

const COLLECTION = 'rcol0001';

function makeCollection(overrides: Partial<Collection> = {}): Collection {
  return {
    schemaVersion: 5,
    uid: COLLECTION,
    path: `requests/team-${COLLECTION}`,
    name: 'Team',
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
    ...overrides,
  };
}

function makeRequest(collection: Collection, overrides: Partial<Request> = {}): Request {
  return {
    schemaVersion: 5,
    uid: 'req00001',
    path: `${collection.path}/ping-req00001`,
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

let team: Collection;

function captureTransport(): { transport: RequestTransport; sent: () => TransportRequest[] } {
  const sent: TransportRequest[] = [];
  const transport: RequestTransport = {
    async send(req): Promise<TransportResponse> {
      sent.push(req);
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
  team = makeCollection({ preRequestScript: 'collectionPre();' });
  requestCollections.mockReturnValue([team]);
  requestFolders.mockReturnValue([]);
  vault.mockReturnValue(SECRETS);
  wsVars.mockReturnValue({
    schemaVersion: 5,
    variables: [
      { uid: 'wv000001', name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' },
      { uid: 'wv000002', name: 'HOST', value: 'api.openheaders.io', type: 'default' },
      { uid: 'wv000003', name: 'api_key', value: 'ws-api-key', type: 'default' },
    ],
  });
  environments.mockReturnValue([
    {
      schemaVersion: 5,
      uid: 'env00001',
      path: 'environments/dev-env00001',
      name: 'Dev',
      variables: [{ uid: 'ev000001', name: 'ENV_SECRET', value: 'env-john-doe', type: 'secret' }],
    },
  ]);
  liveRegistry.mockReturnValue(new Map([['SESSION', { value: 'live-john-doe', workflowUid: 'wf000001' }]]));
  arrivalTrust.mockImplementation(async () => NOTHING);
  setSecretManagerBroker(broker);
});

afterEach(() => {
  setSecretManagerBroker(null);
  vi.clearAllMocks();
});

const everyReference = () =>
  makeRequest(team, {
    url: 'https://{{HOST}}/ping?k={{vault.api_key}}',
    headers: [
      header('X-Flat-Key', '{{api_key}}'),
      header('X-Otp', '{{vault.otp}}'),
      header('X-Managed', '{{vault.opToken}}'),
      header('X-Token', '{{API_TOKEN}}'),
      header('X-Env', '{{env.ENV_SECRET}}'),
      header('X-Live', '{{live.SESSION}}'),
      header('X-Typo', '{{vault.no_such_entry}}'),
    ],
  });

const headerOf = (headers: ReadonlyArray<{ key: string; value: string }>, key: string) =>
  headers.find((h) => h.key === key)?.value;

const OFF_DEVICE = { offDevice: true };

describe('the lookups of a send asked from another device', () => {
  const of = (scope: ResolvedVariable['scope'], name: string, value: string): ResolvedVariable => ({
    name,
    value,
    scope,
    isSensitive: scope === 'vault',
  });
  const base: TemplateLookups = {
    flat: (name) =>
      name === 'api_key' ? of('vault', name, 'k-john-doe') : name === 'HOST' ? of('workspace', name, 'host') : null,
    scoped: (name, namespace) => ({
      resolved:
        namespace === 'vault' && name === 'api_key'
          ? of('vault', name, 'k-john-doe')
          : namespace === 'env' && name === 'STAGE'
            ? of('environment', name, 'dev')
            : null,
    }),
  };

  it('answer nothing the vault would, and everything else as given', () => {
    const lookups = withholdVault(base);
    const { result } = resolveTemplate(
      '{{api_key}}|{{vault.api_key}}|{{HOST}}|{{env.STAGE}}',
      lookups.flat,
      lookups.scoped,
    );
    expect(result).toBe('{{api_key}}|{{vault.api_key}}|host|dev');
  });

  it('name each reference the vault would have answered under the law’s line, and no other', () => {
    const lookups = withholdVault(base);
    const { errors } = resolveTemplate('{{api_key}}|{{vault.api_key}}|{{vault.none}}', lookups.flat, lookups.scoped);
    const hints = new Map(lookups.named(errors).map((error) => [error.reference, error.hint]));
    expect(hints.get('api_key')).toBe(OFF_DEVICE_VAULT_HINT);
    expect(hints.get('vault.api_key')).toBe(OFF_DEVICE_VAULT_HINT);
    expect(hints.get('vault.none')).toBe('Set this secret in the Vault.');
    expect(hints.size).toBe(3);
  });
});

describe('a send asked from another device — the resolver’s seat', () => {
  it('reads no vault entry; each reference the vault would have answered rides as written under the law’s line', async () => {
    const { resolved, held, totpUsed } = await resolveRequest(everyReference(), OFF_DEVICE);

    expect(held).toBeNull();
    expect(resolved.url).toBe('https://api.openheaders.io/ping?k={{vault.api_key}}');
    expect(headerOf(resolved.headers, 'X-Flat-Key')).toBe('{{api_key}}');
    expect(headerOf(resolved.headers, 'X-Otp')).toBe('{{vault.otp}}');
    expect(headerOf(resolved.headers, 'X-Managed')).toBe('{{vault.opToken}}');
    // What is not the vault's is read as ever, a secret too.
    expect(headerOf(resolved.headers, 'X-Token')).toBe('ws-john-doe');
    expect(headerOf(resolved.headers, 'X-Env')).toBe('env-john-doe');
    expect(headerOf(resolved.headers, 'X-Live')).toBe('live-john-doe');

    const notes = new Map((resolved.sentAsWritten ?? []).map((note) => [note.reference, note]));
    for (const reference of ['vault.api_key', 'api_key', 'vault.otp', 'vault.opToken']) {
      expect(notes.get(reference)).toEqual({ reference, hint: OFF_DEVICE_VAULT_HINT });
    }
    // A reference nothing would have answered keeps its own line.
    expect(notes.get('vault.no_such_entry')).toEqual({
      reference: 'vault.no_such_entry',
      hint: 'Set this secret in the Vault.',
    });
    expect(notes.size).toBe(5);
    expect(totpUsed).toEqual([]);
  });

  it('a name the vault answers is not answered by a lower scope in its place', async () => {
    const { resolved } = await resolveRequest(
      makeRequest(team, { headers: [header('X-Flat-Key', '{{api_key}}')] }),
      OFF_DEVICE,
    );
    expect(headerOf(resolved.headers, 'X-Flat-Key')).toBe('{{api_key}}');
  });

  it('mints no TOTP code and asks no secret manager', async () => {
    await resolveRequest(everyReference(), OFF_DEVICE);
    expect(mintedCodes).not.toHaveBeenCalled();
    expect(brokerAsked).not.toHaveBeenCalled();
  });

  it('reads an OAuth token and attaches it — a token is not the vault’s', async () => {
    const { resolved } = await resolveRequest(makeRequest(team, { auth: OAUTH }), OFF_DEVICE);
    expect(headerOf(resolved.headers, 'Authorization')).toBe('Bearer at-john-doe');
  });

  it('the same send asked from this device reads every entry', async () => {
    const { resolved, totpUsed } = await resolveRequest(everyReference(), {});
    expect(resolved.url).toBe('https://api.openheaders.io/ping?k=k-john-doe');
    expect(headerOf(resolved.headers, 'X-Flat-Key')).toBe('k-john-doe');
    expect(headerOf(resolved.headers, 'X-Otp')).toMatch(/^\d{6}$/);
    expect(headerOf(resolved.headers, 'X-Managed')).toBe('from-the-manager');
    expect(resolved.sentAsWritten).toEqual([
      { reference: 'vault.no_such_entry', hint: 'Set this secret in the Vault.' },
    ]);
    expect(totpUsed).toHaveLength(1);
  });

  it('a leaf this device holds back is held, under the hold’s own line', async () => {
    arrivalTrust.mockImplementation(async () => ({ workspaceHeld: false, heldCollections: [COLLECTION] }));
    const { resolved, held } = await resolveRequest(
      makeRequest(team, { headers: [header('X-Key', '{{vault.api_key}}'), header('X-Token', '{{API_TOKEN}}')] }),
      OFF_DEVICE,
    );
    expect(held).toStrictEqual({ oauthToken: false, entries: {} });
    expect(resolved.sentAsWritten).toEqual([
      { reference: 'vault.api_key', hint: HELD_REFERENCE_HINT, kind: 'held' },
      { reference: 'API_TOKEN', hint: HELD_REFERENCE_HINT, kind: 'held' },
    ]);
  });
});

describe('a send asked from another device — the settings’ seat', () => {
  it('a setting that names an entry finds none: the name rides bare, for its transport to refuse', async () => {
    const { resolved } = await resolveRequest(
      makeRequest(team, { ...PROXIED, clientCertificateRef: 'dev-cert' }),
      OFF_DEVICE,
    );
    expect(resolved.clientCertificateRef).toBe('dev-cert');
    expect(resolved.clientCertificatePem).toBeUndefined();
    expect(resolved.clientCertificateKeyPem).toBeUndefined();
    expect(resolved.proxyCredentialRef).toBe('corp-proxy');
    expect(resolved.proxyCredential).toBeUndefined();
  });

  it('the same send asked from this device reads both entries', async () => {
    const { resolved } = await resolveRequest(makeRequest(team, { ...PROXIED, clientCertificateRef: 'dev-cert' }), {});
    expect(resolved.clientCertificatePem).toBe('CERT');
    expect(resolved.proxyCredential).toBe('jdoe:s3cret');
  });
});

describe('a send asked from another device — the script’s seat', () => {
  const scripted = () =>
    makeRequest(team, {
      preRequestScript: 'pre();',
      postResponseScript: 'post();',
      headers: [header('X-Key', '{{vault.api_key}}')],
    });

  it('a person’s send goes with the reference as written, says so, and runs its scripts', async () => {
    const { transport, sent } = captureTransport();
    const { runner, inputs } = captureRunner();
    const snapshot = await runInteractiveSend(scripted(), {
      workspaceId: 'ws-1',
      environmentId: undefined,
      transport,
      scriptRunner: runner,
      offDevice: true,
    });
    expect(inputs.map((input) => input.source)).toEqual(['collectionPre();', 'pre();', 'post();']);
    expect(headerOf(sent()[0].headers, 'X-Key')).toBe('{{vault.api_key}}');
    expect(snapshot.error).toBeNull();
    expect(snapshot.heldBack).toBeUndefined();
    expect(snapshot.sentAsWritten).toEqual([{ reference: 'vault.api_key', hint: OFF_DEVICE_VAULT_HINT }]);
  });

  it('a script of it reads no vault entry, and everything else as the send did', async () => {
    const { runner, inputs } = captureRunner();
    await runInteractiveSend(scripted(), {
      workspaceId: 'ws-1',
      environmentId: undefined,
      transport: captureTransport().transport,
      scriptRunner: runner,
      offDevice: true,
    });
    const scope = inputs[0].scope;
    expect(await scope?.readVariable('vault.api_key')).toBeNull();
    expect(await scope?.readVariable('api_key')).toBeNull();
    expect(await scope?.readVariable('vault.otp')).toBeNull();
    expect(await scope?.readVariable('vault.opToken')).toBeNull();
    expect(await scope?.readVariable('API_TOKEN')).toBe('ws-john-doe');
    expect(mintedCodes).not.toHaveBeenCalled();
    expect(brokerAsked).not.toHaveBeenCalled();
  });

  it('a send with no script to run goes the same way', async () => {
    const { transport, sent } = captureTransport();
    const snapshot = await runStepRequest(scripted(), {
      workspaceId: 'ws-1',
      environmentId: null,
      transport,
      offDevice: true,
    });
    expect(headerOf(sent()[0].headers, 'X-Key')).toBe('{{vault.api_key}}');
    expect(snapshot.sentAsWritten).toEqual([{ reference: 'vault.api_key', hint: OFF_DEVICE_VAULT_HINT }]);
  });

  it('the same send asked from this device carries the entry, and its scripts read it', async () => {
    const { transport, sent } = captureTransport();
    const { runner, inputs } = captureRunner();
    const snapshot = await runInteractiveSend(scripted(), {
      workspaceId: 'ws-1',
      environmentId: undefined,
      transport,
      scriptRunner: runner,
    });
    expect(headerOf(sent()[0].headers, 'X-Key')).toBe('k-john-doe');
    expect(snapshot.sentAsWritten).toBeUndefined();
    expect(await inputs[0].scope?.readVariable('vault.api_key')).toBe('k-john-doe');
  });

  it('a run that was handed no scope reads no vault entry of its workspace either', async () => {
    const away = await workspaceScriptScope('ws-1', true);
    expect(await away.readVariable('vault.api_key')).toBeNull();
    expect(await away.readVariable('vault.opToken')).toBeNull();
    expect(await away.readVariable('API_TOKEN')).toBe('ws-john-doe');
    expect(brokerAsked).not.toHaveBeenCalled();

    const here = await workspaceScriptScope('ws-1');
    expect(await here.readVariable('vault.api_key')).toBe('k-john-doe');
  });
});

describe('a call asked from another device — the session resolution', () => {
  const request = () => makeRequest(team);

  it('reads no vault entry, names each reference under the law’s line, and holds an empty vault', async () => {
    const resolution = await buildOracleSessionResolution(request(), {
      workspaceId: 'ws-1',
      environmentId: undefined,
      offDevice: true,
    });
    const templates = ['{{vault.api_key}}', '{{vault.otp}}', '{{vault.opToken}}', '{{API_TOKEN}}'];
    await resolution.prepare(templates);
    const unresolved: UnresolvedReferences = new Map();
    expect(templates.map((template) => resolution.resolve(template, unresolved))).toEqual([
      '{{vault.api_key}}',
      '{{vault.otp}}',
      '{{vault.opToken}}',
      'ws-john-doe',
    ]);
    expect([...unresolved.values()].map((error) => [error.reference, error.hint])).toEqual([
      ['vault.api_key', OFF_DEVICE_VAULT_HINT],
      ['vault.otp', OFF_DEVICE_VAULT_HINT],
      ['vault.opToken', OFF_DEVICE_VAULT_HINT],
    ]);
    expect(resolution.held).toBeNull();
    expect(resolution.vault.secrets).toEqual([]);
    expect(mintedCodes).not.toHaveBeenCalled();
    expect(brokerAsked).not.toHaveBeenCalled();
  });

  it('the same call asked from this device reads the entry', async () => {
    const resolution = await buildOracleSessionResolution(request(), { workspaceId: 'ws-1', environmentId: undefined });
    const unresolved: UnresolvedReferences = new Map();
    expect(resolution.resolve('{{vault.api_key}}', unresolved)).toBe('k-john-doe');
    expect(unresolved.size).toBe(0);
  });
});
