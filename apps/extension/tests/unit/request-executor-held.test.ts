/**
 * A send the worker holds back — trust at arrival on the extension's own
 * executor: the record is read once where the send resolves, a held send
 * reads nothing the device keeps secret and runs none of its scripts, the
 * fetch still goes, and the snapshot says what the send went without. The
 * oracle pipeline's twin (`held-send.test.ts` there has the full table).
 */

import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import type { AuthConfig, Collection, Request, Vault, WorkspaceVariables } from '@openheaders/core/types';
import '@openheaders/ui/workbench/settings/schema/requests';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fetchMock = vi.fn();
vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
  fetchMock(input, init);
  return Promise.resolve(
    new Response('ok', { status: 200, statusText: 'OK', headers: { 'content-type': 'text/plain' } }),
  );
});
Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true, writable: true });

const arrivalTrust = vi.hoisted(() => ({
  record: { workspaceHeld: false, heldCollections: [] } as ArrivalTrustRecord,
  asked: [] as string[],
}));
vi.mock('@openheaders/oracle/entity/arrival-trust-store', () => ({
  readArrivalTrust: async (workspaceId: string) => {
    arrivalTrust.asked.push(workspaceId);
    return arrivalTrust.record;
  },
}));

// A record is a workspace's: the worker has an active one here.
vi.mock('@openheaders/oracle/workspace/extension-workspace-store', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getActiveWorkspaceId: () => 'ws-1',
  peekActiveWorkspaceId: () => 'ws-1',
}));

const tokenStore = vi.hoisted(() => ({ reads: 0 }));
vi.mock('@openheaders/oracle/entity/oauth-token-store', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  getTokenBundle: async () => {
    tokenStore.reads += 1;
    return {
      accessToken: 'at-john-doe',
      tokenType: 'Bearer',
      expiresAt: Date.now() + 3_600_000,
      issuedAt: Date.now(),
      scope: '',
    };
  },
}));

vi.mock('@openheaders/oracle/entity/environment-store', () => ({
  getEnvironments: vi.fn(() => []),
  getActiveEnvironmentId: vi.fn(() => null as string | null),
  getDefaultEnvironmentId: vi.fn(() => null as string | null),
  getWorkspaceVariables: vi.fn(() => ({ schemaVersion: 5, variables: [] }) as WorkspaceVariables),
  getVault: vi.fn(() => ({ schemaVersion: 5, secrets: [] }) as Vault),
}));

vi.mock('@openheaders/oracle/entity/request-store', () => ({
  getRequest: vi.fn(() => null),
  getRequestCollections: vi.fn(() => [] as Collection[]),
  getRequestCollectionsForWorkspace: vi.fn(() => [] as Collection[]),
  getRequestFolders: vi.fn(() => []),
  getRequestFoldersForWorkspace: vi.fn(() => []),
  getRequestUidsForWorkspace: vi.fn(() => null),
}));

// The ancestor walk reads the tree index off the workspace oracle —
// built from the mocked collections (the executor suite's own rig).
vi.mock('@openheaders/oracle/sync/service/accessors', async () => {
  const sync = await import('@openheaders/core/sync');
  const { seedRequestCollection } = await import(
    '@openheaders/core/sync-builders/projections/request-collection-projection'
  );
  const store = await import('@openheaders/oracle/entity/request-store');
  const { buildSchemaRegistry, WORKSPACE_REGISTRY } = await import('@openheaders/oracle/sync/entity-registry');
  const { EntityOracle } = await import('@openheaders/oracle/sync/oracle');
  const { InMemoryBroadcast } = await import('@openheaders/oracle/sync/broadcast');
  const { InMemoryMutationLog } = await import('@openheaders/oracle/sync/mutation-log');
  const { InMemoryPendingIntents } = await import('@openheaders/oracle/sync/pending-intents');
  let clock = 1_000;
  const ctx = () => ({
    workspaceId: 'ws-1',
    orgId: 'org-test',
    hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-x' },
    surfaceId: 'workbench',
    deviceId: 'device-a',
  });
  const treeOracle = () => {
    const doc = new sync.InMemoryDocumentStore(buildSchemaRegistry(WORKSPACE_REGISTRY));
    for (const c of store.getRequestCollections()) {
      for (const env of seedRequestCollection(c, ctx()).mutations) doc.apply(env);
    }
    return new EntityOracle({
      workspaceId: 'ws-1',
      lock: async <T>(_ws: string, _type: string, _id: string, fn: () => Promise<T>) => fn(),
      log: new InMemoryMutationLog(),
      intents: new InMemoryPendingIntents(),
      broadcast: new InMemoryBroadcast(),
      store: doc,
      schemas: buildSchemaRegistry(WORKSPACE_REGISTRY),
    });
  };
  return { getOracleForCurrentWorkspace: treeOracle, getOracleForWorkspace: treeOracle };
});

vi.mock('@openheaders/oracle/entity/rule-store', () => ({
  getCollections: vi.fn(() => [] as Collection[]),
}));
// A delegated send carries the trust anchors; none here.
vi.mock('@openheaders/oracle/live/trust-anchors', () => ({
  getTrustAnchorsForSend: () => undefined,
}));

const mockRunScript = vi.fn();
vi.mock('@/background/modules/offscreen-host', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  isOffscreenSupported: vi.fn(() => true),
  runScript: (req: unknown) => mockRunScript(req),
}));

import { getVault, getWorkspaceVariables } from '@openheaders/oracle/entity/environment-store';
import { getRequestCollections } from '@openheaders/oracle/entity/request-store';
import { setSecretManagerBroker } from '@openheaders/oracle/live/request-exec/secret-manager-broker';
import { HELD_REFERENCE_HINT } from '@openheaders/oracle/live/request-exec/unresolved-references';
import { executeRequestDraft } from '@/background/modules/request-executor';
import { resolveRequest } from '@/background/modules/request-executor/resolve';

const mockWsVars = getWorkspaceVariables as ReturnType<typeof vi.fn>;
const mockVault = getVault as ReturnType<typeof vi.fn>;
const mockRequestCollections = getRequestCollections as ReturnType<typeof vi.fn>;

const ARRIVED: Collection = {
  schemaVersion: 5,
  uid: 'rcol0001',
  path: 'requests/arrived-rcol0001',
  name: 'Arrived',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
  preRequestScript: 'collectionPre();',
};

const OAUTH: AuthConfig = {
  type: 'oauth2',
  credentialRef: 'cred-1',
  flow: 'authorization-code-pkce',
  tokenEndpoint: 'https://auth.openheaders.io/token',
  clientId: 'client-1',
  scopes: [],
};

function makeRequest(overrides: Partial<Request> = {}): Request {
  return {
    schemaVersion: 5,
    uid: 'req00001',
    path: 'requests/arrived-rcol0001/ping-req00001',
    name: 'Ping',
    method: 'GET',
    url: 'https://api.openheaders.io/v1/ping',
    headers: [
      { uid: 'hdr00001', key: 'X-Key', value: '{{vault.api_key}}' },
      { uid: 'hdr00002', key: 'X-Token', value: '{{API_TOKEN}}' },
      { uid: 'hdr00003', key: 'X-Host', value: '{{HOST}}' },
    ],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
    preRequestScript: 'pre();',
    postResponseScript: 'post();',
    ...overrides,
  };
}

const sentHeaders = (): Headers => (fetchMock.mock.calls[0] as [string, RequestInit])[1].headers as Headers;

const HELD_NOTES = [
  { reference: 'vault.api_key', hint: HELD_REFERENCE_HINT, kind: 'held' },
  { reference: 'API_TOKEN', hint: HELD_REFERENCE_HINT, kind: 'held' },
];

beforeEach(() => {
  fetchMock.mockReset();
  mockRunScript.mockReset();
  mockRunScript.mockResolvedValue({ executionId: 'x', succeeded: true, assertions: [], consoleLog: [], durationMs: 1 });
  arrivalTrust.record = { workspaceHeld: false, heldCollections: ['rcol0001'] };
  arrivalTrust.asked = [];
  tokenStore.reads = 0;
  mockRequestCollections.mockReturnValue([ARRIVED]);
  mockVault.mockReturnValue({
    schemaVersion: 5,
    secrets: [{ uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-john-doe' }],
  });
  mockWsVars.mockReturnValue({
    schemaVersion: 5,
    variables: [
      { uid: 'wv000001', name: 'API_TOKEN', value: 'ws-john-doe', type: 'secret' },
      { uid: 'wv000002', name: 'HOST', value: 'api.openheaders.io', type: 'default' },
    ],
  });
});

describe('a send the worker holds back', () => {
  it('goes with nothing the device keeps secret, runs none of its scripts, and says so', async () => {
    const snapshot = await executeRequestDraft(makeRequest());

    expect(arrivalTrust.asked).toEqual(['ws-1']);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(sentHeaders().get('x-key')).toBe('{{vault.api_key}}');
    expect(sentHeaders().get('x-token')).toBe('{{API_TOKEN}}');
    expect(sentHeaders().get('x-host')).toBe('api.openheaders.io');
    expect(mockRunScript).not.toHaveBeenCalled();
    expect(snapshot.error).toBeNull();
    expect(snapshot.scripts ?? null).toBeNull();
    expect(snapshot.sentAsWritten).toEqual(HELD_NOTES);
    expect(snapshot.heldBack).toEqual({
      scripts: [
        { kind: 'pre-request', level: 'collection', uid: 'rcol0001', name: 'Arrived' },
        { kind: 'pre-request', level: 'request', uid: 'req00001', name: 'Ping' },
        { kind: 'post-response', level: 'request', uid: 'req00001', name: 'Ping' },
      ],
    });
  });

  it('the same leaf trusted reads its secrets and runs all three scripts', async () => {
    arrivalTrust.record = { workspaceHeld: false, heldCollections: [] };
    const snapshot = await executeRequestDraft(makeRequest());

    expect(sentHeaders().get('x-key')).toBe('k-john-doe');
    expect(sentHeaders().get('x-token')).toBe('ws-john-doe');
    expect(mockRunScript.mock.calls.map(([input]) => (input as { source: string }).source)).toEqual([
      'collectionPre();',
      'pre();',
      'post();',
    ]);
    expect(snapshot.sentAsWritten).toBeUndefined();
    expect(snapshot.heldBack).toBeUndefined();
  });

  it('reads no OAuth token and says so; trusted, the token is read and rides', async () => {
    const request = makeRequest({
      auth: OAUTH,
      headers: [],
      preRequestScript: undefined,
      postResponseScript: undefined,
    });
    mockRequestCollections.mockReturnValue([{ ...ARRIVED, preRequestScript: undefined }]);

    const held = await executeRequestDraft(request);
    expect(tokenStore.reads).toBe(0);
    expect(sentHeaders().get('authorization')).toBeNull();
    expect(held.heldBack).toEqual({ scripts: [], oauthToken: true });

    fetchMock.mockReset();
    arrivalTrust.record = { workspaceHeld: false, heldCollections: [] };
    const trusted = await executeRequestDraft(request);
    expect(tokenStore.reads).toBe(1);
    expect(sentHeaders().get('authorization')).toBe('Bearer at-john-doe');
    expect(trusted.heldBack).toBeUndefined();
  });

  it('a send that runs no script anyway names none, and still reads no secret', async () => {
    const snapshot = await executeRequestDraft(makeRequest(), { skipScripts: true });
    expect(mockRunScript).not.toHaveBeenCalled();
    expect(snapshot.heldBack).toBeUndefined();
    expect(snapshot.sentAsWritten).toEqual(HELD_NOTES);
  });

  it('a held workspace holds a draft that lives in no collection', async () => {
    arrivalTrust.record = { workspaceHeld: true, heldCollections: [] };
    const snapshot = await executeRequestDraft(
      makeRequest({ path: 'scratch/req00001', postResponseScript: undefined }),
    );
    expect(mockRunScript).not.toHaveBeenCalled();
    expect(snapshot.heldBack).toEqual({
      scripts: [{ kind: 'pre-request', level: 'request', uid: 'req00001', name: 'Ping' }],
    });
  });
});

describe('what the worker gives a held send to resolve with', () => {
  const brokerAsked = vi.fn();

  beforeEach(() => {
    brokerAsked.mockReset();
    setSecretManagerBroker({
      resolveBatch: async (entries) => {
        brokerAsked(entries.map((entry) => entry.name));
        return new Map(entries.map((entry) => [entry.name, { ok: true, value: 'from-the-manager' }]));
      },
    });
    mockVault.mockReturnValue({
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
    });
  });

  afterEach(() => {
    setSecretManagerBroker(null);
  });

  const withCodes = () =>
    makeRequest({
      headers: [
        { uid: 'hdr00001', key: 'X-Otp', value: '{{vault.otp}}' },
        { uid: 'hdr00002', key: 'X-Managed', value: '{{vault.opToken}}' },
      ],
    });

  it('a TOTP entry and a secret manager’s entry stand as there, not read, and no manager is asked', async () => {
    const { resolved, totpUsed } = await resolveRequest(withCodes(), {});
    expect(resolved.sentAsWritten).toEqual([
      { reference: 'vault.otp', hint: HELD_REFERENCE_HINT, kind: 'held' },
      { reference: 'vault.opToken', hint: HELD_REFERENCE_HINT, kind: 'held' },
    ]);
    expect(totpUsed).toEqual([]);
    expect(brokerAsked).not.toHaveBeenCalled();

    arrivalTrust.record = { workspaceHeld: false, heldCollections: [] };
    const trusted = await resolveRequest(withCodes(), {});
    expect(trusted.resolved.sentAsWritten).toBeUndefined();
    expect(trusted.totpUsed).toHaveLength(1);
    expect(brokerAsked).toHaveBeenCalledWith(['opToken']);
  });

  const namingEntries = () =>
    makeRequest({
      headers: [],
      preRequestScript: undefined,
      postResponseScript: undefined,
      clientCertificateRef: 'dev-cert',
      proxyMode: 'url',
      proxyUrl: 'http://proxy.openheaders.io:8080',
      proxyCredentialRef: 'corp-proxy',
    });

  it('a send delegated to another place carries no vault entry of this device, nor its reference, and names each', async () => {
    const delegated = () => resolveRequest(namingEntries(), { executionPlace: { backendId: 'place-1' } });
    const held = await delegated();
    expect(held.resolved.delegated?.proxyUrl).toBe('http://proxy.openheaders.io:8080');
    expect(held.resolved.delegated?.proxyCredentialRef).toBeUndefined();
    expect(held.resolved.delegated?.proxyCredential).toBeUndefined();
    expect(held.resolved.delegated?.clientCertificateRef).toBeUndefined();
    expect(held.resolved.delegated?.clientCertificatePem).toBeUndefined();
    expect(held.held).toStrictEqual({
      oauthToken: false,
      entries: { clientCertificate: 'dev-cert', proxyCredential: 'corp-proxy' },
    });

    arrivalTrust.record = { workspaceHeld: false, heldCollections: [] };
    const trusted = await delegated();
    expect(trusted.resolved.delegated?.proxyCredentialRef).toBe('corp-proxy');
    expect(trusted.resolved.delegated?.proxyCredential).toBe('jdoe:s3cret');
    expect(trusted.resolved.delegated?.clientCertificateRef).toBe('dev-cert');
    expect(trusted.resolved.delegated?.clientCertificatePem).toBe('CERT');
    expect(trusted.held).toBeNull();
  });

  it('a send on the worker’s own socket presents neither entry, held or not, and says nothing of them', async () => {
    mockRequestCollections.mockReturnValue([{ ...ARRIVED, preRequestScript: undefined }]);

    const held = await resolveRequest(namingEntries(), {});
    expect(held.resolved.delegated).toBeUndefined();
    expect(held.held).toStrictEqual({ oauthToken: false, entries: {} });

    const snapshot = await executeRequestDraft(namingEntries());
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(snapshot.error).toBeNull();
    expect(snapshot.heldBack).toBeUndefined();
  });
});
