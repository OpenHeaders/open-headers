/**
 * resolveRequest — the inherited settings leg over the REAL resolver
 * and a real tree oracle (only the entity-store leaves are mocked):
 * an ancestor's knob reaches the resolved request when the request
 * leaves it absent, the request's own knob shadows it, the proxy trio
 * rides as one unit with its vault credential, an inherited SNI
 * template resolves through the scope and gates like the request's
 * own, the inherited cookie jar keys on the workspace, and the
 * attribution names the ancestor-supplied knobs in the HTTP key order
 * — absent when nothing came from above.
 */

import type { Collection, Environment, Folder, Request, Vault, WorkspaceVariables } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resolveRequest, UnresolvedRequestError } from '../../../src/live/request-exec/resolve-request';
import { treeOracleFrom } from './tree-oracle';

// ── Entity-store leaves (the only host-state the resolver reads) ──────

const wsVars = vi.fn<() => WorkspaceVariables>(() => ({ schemaVersion: 5, variables: [] }));
const vault = vi.fn<() => Vault>(() => ({ schemaVersion: 5, secrets: [] }));
const environments = vi.fn<() => Environment[]>(() => []);
const pinnedActiveEnvironmentId = vi.fn<(workspaceId: string) => Promise<string | null>>(async () => null);

vi.mock('../../../src/entity/environment-store', () => ({
  getActiveEnvironmentId: () => null,
  getActiveEnvironmentIdForWorkspace: (workspaceId: string) => pinnedActiveEnvironmentId(workspaceId),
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
// The ancestor walk reads the tree index off the workspace oracle —
// built from the mocked lists above, every folder slotted under the
// parent its path names; the request nets by its stored path.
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
const liveRegistryFor = vi.fn<
  (workspaceId: string, environmentId: string | null) => Map<string, { value: string; workflowUid: string }>
>(() => new Map());
vi.mock('../../../src/rule-engine/variables-resolver', () => ({
  getLiveRegistrySnapshot: () => new Map(),
  getLiveRegistrySnapshotForWorkspace: (workspaceId: string, environmentId: string | null) =>
    liveRegistryFor(workspaceId, environmentId),
}));
vi.mock('../../../src/entity/oauth-token-store', () => ({
  getTokenBundle: async () => null,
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
// Trust at arrival: nothing is held here (`held-send.test.ts` has the held sends).
vi.mock('../../../src/entity/arrival-trust-store', () => ({
  readArrivalTrust: async () => ({ workspaceHeld: false, heldCollections: [] }),
}));

function makeCollection(overrides: Partial<Collection> = {}): Collection {
  return {
    schemaVersion: 5,
    uid: 'rcol0001',
    path: 'requests/api-rcol0001',
    name: 'API',
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
    ...overrides,
  };
}

function makeFolder(overrides: Partial<Folder> = {}): Folder {
  return {
    schemaVersion: 5,
    uid: 'rfold001',
    path: 'requests/api-rcol0001/auth-rfold001',
    name: 'Auth',
    ...overrides,
  };
}

function makeRequest(overrides: Partial<Request> = {}): Request {
  return {
    schemaVersion: 5,
    uid: 'req00001',
    path: 'requests/api-rcol0001/auth-rfold001/ping-req00001',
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

function seed(collection: Collection, folder: Folder): void {
  requestCollections.mockReturnValue([collection]);
  requestFolders.mockReturnValue([folder]);
}

beforeEach(() => {
  requestCollections.mockReturnValue([]);
  requestFolders.mockReturnValue([]);
  wsVars.mockReturnValue({ schemaVersion: 5, variables: [] });
  vault.mockReturnValue({ schemaVersion: 5, secrets: [] });
  environments.mockReturnValue([]);
  pinnedActiveEnvironmentId.mockImplementation(async () => null);
  liveRegistryFor.mockImplementation(() => new Map());
});

describe('resolveRequest — inherited settings', () => {
  it("an ancestor's knob reaches the resolved request; the innermost level wins; the attribution rides in key order", async () => {
    seed(
      makeCollection({ settings: { http: { timeoutMs: 30_000, sslVerification: false, followRedirects: false } } }),
      makeFolder({ settings: { http: { timeoutMs: 5_000 } } }),
    );
    const { resolved } = await resolveRequest(makeRequest(), {});
    expect(resolved.timeoutMs).toBe(5_000);
    expect(resolved.sslVerification).toBe(false);
    expect(resolved.followRedirects).toBe(false);
    expect(resolved.inheritedSettings).toEqual([
      { key: 'sslVerification', level: 'collection', uid: 'rcol0001', name: 'API' },
      { key: 'followRedirects', level: 'collection', uid: 'rcol0001', name: 'API' },
      { key: 'timeoutMs', level: 'folder', uid: 'rfold001', name: 'Auth' },
    ]);
  });

  it("the request's own knob shadows every ancestor's, whatever its value, and is never attributed", async () => {
    seed(makeCollection({ settings: { http: { timeoutMs: 30_000, sslVerification: false } } }), makeFolder());
    const { resolved } = await resolveRequest(makeRequest({ timeoutMs: 1_000, sslVerification: true }), {});
    expect(resolved.timeoutMs).toBe(1_000);
    expect(resolved.sslVerification).toBe(true);
    expect(resolved.inheritedSettings).toBeUndefined();
  });

  it('the proxy trio rides as one unit from the level that sets the mode, its credential resolved from the vault', async () => {
    vault.mockReturnValue({
      schemaVersion: 5,
      secrets: [{ uid: 'sec00001', name: 'corp-proxy', kind: 'string', value: 'jdoe:s3cret' }],
    });
    seed(
      makeCollection({
        settings: {
          http: { proxyMode: 'url', proxyUrl: 'http://proxy.openheaders.io:8080', proxyCredentialRef: 'corp-proxy' },
        },
      }),
      makeFolder(),
    );
    const { resolved } = await resolveRequest(makeRequest(), {});
    expect(resolved.proxyMode).toBe('url');
    expect(resolved.proxyUrl).toBe('http://proxy.openheaders.io:8080');
    expect(resolved.proxyCredentialRef).toBe('corp-proxy');
    expect(resolved.proxyCredential).toBe('jdoe:s3cret');
    expect(resolved.inheritedSettings?.map((s) => s.key)).toEqual(['proxyMode', 'proxyUrl', 'proxyCredentialRef']);
  });

  it("a request's own `direct` mode shadows the collection's proxy route whole — no URL leaks down", async () => {
    seed(
      makeCollection({ settings: { http: { proxyMode: 'url', proxyUrl: 'http://proxy.openheaders.io:8080' } } }),
      makeFolder(),
    );
    const { resolved } = await resolveRequest(makeRequest({ proxyMode: 'direct' }), {});
    expect(resolved.proxyMode).toBe('direct');
    expect(resolved.proxyUrl).toBeUndefined();
    expect(resolved.inheritedSettings).toBeUndefined();
  });

  it('an inherited SNI template resolves through the scope like the URL', async () => {
    wsVars.mockReturnValue({
      schemaVersion: 5,
      variables: [{ uid: 'var00001', name: 'EDGE', value: 'edge-eu', type: 'default' }],
    });
    seed(makeCollection({ settings: { http: { sniServerName: '{{EDGE}}.openheaders.io' } } }), makeFolder());
    const { resolved } = await resolveRequest(makeRequest(), {});
    expect(resolved.sniServerName).toBe('edge-eu.openheaders.io');
    expect(resolved.inheritedSettings).toEqual([
      { key: 'sniServerName', level: 'collection', uid: 'rcol0001', name: 'API' },
    ]);
  });

  it("the outcome's script scope reads a reference as the request's own templates do — collection, environment, a miss", async () => {
    environments.mockReturnValue([
      {
        schemaVersion: 5,
        uid: 'env00001',
        name: 'Staging',
        variables: [{ uid: 'var00002', name: 'HOST', value: 'staging.openheaders.io', type: 'default' }],
      },
    ]);
    seed(
      makeCollection({
        variables: [{ uid: 'var00001', name: 'BASE', value: 'https://api.openheaders.io/v2', type: 'default' }],
      }),
      makeFolder(),
    );
    const { scope } = await resolveRequest(makeRequest(), { environmentId: 'env00001' });
    expect(await scope.readVariable('collection.BASE')).toBe('https://api.openheaders.io/v2');
    expect(await scope.readVariable('BASE')).toBe('https://api.openheaders.io/v2');
    expect(await scope.readVariable('env.HOST')).toBe('staging.openheaders.io');
    expect(await scope.readVariable('nope')).toBeNull();
    expect(await scope.readVariable('step.s1.id')).toBeNull();
  });

  it("a TOTP code the scope hands a script joins the outcome's live usage list", async () => {
    vault.mockReturnValue({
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
    });
    const { scope, totpUsed } = await resolveRequest(makeRequest(), {});
    expect(totpUsed).toEqual([]);
    const code = await scope.readVariable('vault.otp');
    expect(code).toMatch(/^\d{6}$/);
    expect(totpUsed).toEqual([{ name: 'otp', code, period: 30 }]);
  });

  it('an inherited SNI template nobody defines rides as written and the resolved shape names it', async () => {
    seed(makeCollection({ settings: { http: { sniServerName: '{{EDGE}}.openheaders.io' } } }), makeFolder());
    const { resolved } = await resolveRequest(makeRequest(), {});
    expect(resolved.sniServerName).toBe('{{EDGE}}.openheaders.io');
    expect(resolved.sentAsWritten).toEqual([
      {
        reference: 'EDGE',
        hint: 'Not found in vault, environment, collection, or workspace. Define it in one of those scopes.',
      },
    ]);
  });

  it('a request whose every reference resolves carries no sent-as-written list', async () => {
    const { resolved } = await resolveRequest(makeRequest({ url: 'https://api.openheaders.io/ping' }), {});
    expect(resolved.sentAsWritten).toBeUndefined();
  });

  it('an inherited cookie jar keys on the workspace the run resolved against', async () => {
    seed(makeCollection({ settings: { http: { cookieJar: true } } }), makeFolder());
    const { resolved } = await resolveRequest(makeRequest(), {});
    expect(resolved.cookieJarKey).toBe('ws-active');
    const pinned = await resolveRequest(makeRequest(), { workspaceId: 'ws-1' });
    expect(pinned.resolved.cookieJarKey).toBe('ws-1');
  });

  it('a request with no ancestors resolves its own knobs, unattributed', async () => {
    const { resolved } = await resolveRequest(makeRequest({ uid: 'req00009', path: 'scratch/x', timeoutMs: 700 }), {});
    expect(resolved.timeoutMs).toBe(700);
    expect(resolved.inheritedSettings).toBeUndefined();
  });
});

describe('resolveRequest — the environment of a send that names its workspace', () => {
  const STAGING: Environment = {
    schemaVersion: 5,
    uid: 'env00001',
    name: 'Staging',
    variables: [{ uid: 'var00002', name: 'HOST', value: 'staging.openheaders.io', type: 'default' }],
  };
  const PRODUCTION: Environment = {
    schemaVersion: 5,
    uid: 'env00002',
    name: 'Production',
    variables: [{ uid: 'var00003', name: 'HOST', value: 'api.openheaders.io', type: 'default' }],
  };
  const templated = () =>
    makeRequest({
      url: 'https://{{env.HOST}}/ping',
      headers: [{ uid: 'hdr00001', key: 'Authorization', value: 'Bearer {{live.token}}', enabled: true }],
    });

  beforeEach(() => {
    environments.mockReturnValue([STAGING, PRODUCTION]);
    liveRegistryFor.mockImplementation((_workspaceId, environmentId) =>
      environmentId === null
        ? new Map()
        : new Map([['token', { value: `token-of-${environmentId}`, workflowUid: 'wf000001' }]]),
    );
  });

  it("resolves in that workspace's active environment when the send names none — its variables and its live values", async () => {
    pinnedActiveEnvironmentId.mockImplementation(async (workspaceId) => (workspaceId === 'ws-1' ? 'env00001' : null));
    const { resolved } = await resolveRequest(templated(), { workspaceId: 'ws-1' });
    expect(resolved.url).toBe('https://staging.openheaders.io/ping');
    expect(resolved.headers).toContainEqual({ key: 'Authorization', value: 'Bearer token-of-env00001' });
    expect(resolved.sentAsWritten).toBeUndefined();
  });

  it('resolves in the environment the dispatch names, over the active one — both scopes from the same one', async () => {
    pinnedActiveEnvironmentId.mockImplementation(async () => 'env00001');
    const { resolved } = await resolveRequest(templated(), { workspaceId: 'ws-1', environmentId: 'env00002' });
    expect(resolved.url).toBe('https://api.openheaders.io/ping');
    expect(resolved.headers).toContainEqual({ key: 'Authorization', value: 'Bearer token-of-env00002' });
  });

  it('a dispatch that names no environment at all resolves in none, whatever the active one is', async () => {
    pinnedActiveEnvironmentId.mockImplementation(async () => 'env00001');
    const { resolved } = await resolveRequest(templated(), { workspaceId: 'ws-1', environmentId: null });
    expect(resolved.url).toBe('https://{{env.HOST}}/ping');
    expect(resolved.sentAsWritten?.map((entry) => entry.reference)).toEqual(['env.HOST', 'live.token']);
  });
});

describe('resolveRequest — the gate names every unresolved reference with its reason', () => {
  const secretRequest = () =>
    makeRequest({
      headers: [{ uid: 'authhdr1', key: 'Authorization', value: 'Bearer {{vault.opToken}}', enabled: true }],
    });

  beforeEach(() => {
    vault.mockReturnValue({
      schemaVersion: 5,
      secrets: [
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
      ],
    });
  });

  it('substitutes the path parameters into the URL — each value a template, encoded as one segment, the suffix kept, the query after', async () => {
    seed(
      makeCollection({ variables: [{ uid: 'var00001', name: 'USER', value: '42', type: 'default' }] }),
      makeFolder(),
    );
    const { resolved } = await resolveRequest(
      makeRequest({
        url: 'https://api.openheaders.io/users/:id/files/:name.json',
        pathParams: [
          { uid: 'pth00001', key: 'id', value: '{{USER}}' },
          { uid: 'pth00002', key: 'name', value: 'a/b' },
        ],
        params: [{ uid: 'qpr00001', key: 'q', value: '1' }],
      }),
      {},
    );
    expect(resolved.url).toBe('https://api.openheaders.io/users/42/files/a%2Fb.json?q=1');
    expect(resolved.pathParams).toEqual([
      { key: 'id', value: '42' },
      { key: 'name', value: 'a/b' },
    ]);
  });

  it('a path value that expands to parameter syntax is data, and a URL naming none carries no list', async () => {
    const colon = await resolveRequest(
      makeRequest({
        url: 'https://api.openheaders.io/f/:name',
        pathParams: [{ uid: 'pth00001', key: 'name', value: ':x' }],
      }),
      {},
    );
    expect(colon.resolved.url).toBe('https://api.openheaders.io/f/%3Ax');
    const plain = await resolveRequest(makeRequest(), {});
    expect(plain.resolved.pathParams).toBeUndefined();
  });

  it('a named path parameter with no value sends as written — the literal :name on the wire, named in the attribution', async () => {
    const hint =
      'No value on its Path Parameters row, so the segment went on the wire as written. Set a value on the Params tab.';
    const one = await resolveRequest(
      makeRequest({
        url: 'https://api.openheaders.io/users/:id/files/:name',
        pathParams: [
          { uid: 'pth00001', key: 'id', value: ' ' },
          { uid: 'pth00002', key: 'name', value: 'a' },
        ],
      }),
      {},
    );
    expect(one.resolved.url).toBe('https://api.openheaders.io/users/:id/files/a');
    expect(one.resolved.sentAsWritten).toEqual([{ reference: 'id', hint, kind: 'path-param' }]);
    expect(one.resolved.pathParams).toEqual([
      { key: 'id', value: ' ' },
      { key: 'name', value: 'a' },
    ]);
    // Beside the references the same send carried, in that order.
    const two = await resolveRequest(
      makeRequest({ url: 'https://api.openheaders.io/users/:id/posts/:postId?q={{MISSING}}' }),
      {},
    );
    expect(two.resolved.url).toBe('https://api.openheaders.io/users/:id/posts/:postId?q={{MISSING}}');
    expect(two.resolved.sentAsWritten?.map((r) => [r.reference, r.kind ?? 'ref'])).toEqual([
      ['MISSING', 'ref'],
      ['id', 'path-param'],
      ['postId', 'path-param'],
    ]);
  });

  it("a secret-manager entry's typed failure reads apart from a plain miss on a send", async () => {
    const request = makeRequest({
      url: 'https://{{env.HOST}}/ping',
      headers: secretRequest().headers,
    });
    const failure = await resolveRequest(request, {}).catch((err: unknown) => err);
    expect(failure).toBeInstanceOf(UnresolvedRequestError);
    const error = failure as UnresolvedRequestError;
    expect(error.message).toMatch(/^Request has unresolved variables\. /);
    expect(error.message).toContain('{{env.HOST}}: No active environment is selected.');
    expect(error.message).toContain(
      '{{vault.opToken}}: The secret manager for this entry is not available on this device.',
    );
    expect(error.errors.map((e) => [e.reference, e.reason])).toEqual([
      ['env.HOST', 'unset-in-scope'],
      ['vault.opToken', 'secret-unavailable'],
    ]);
  });

  it('the copy-as-command path writes a secret-manager reference literally and names it, gating nothing', async () => {
    const outcome = await resolveRequest(secretRequest(), { resolveSecretManager: false });
    expect(outcome.resolved.headers).toEqual([{ key: 'Authorization', value: 'Bearer {{vault.opToken}}' }]);
    expect(outcome.secretManagerReferencesKept).toEqual(['vault.opToken']);
  });

  it('a send never keeps a reference — the names list is empty', async () => {
    const outcome = await resolveRequest(makeRequest({ url: 'https://api.openheaders.io/ping' }), {});
    expect(outcome.secretManagerReferencesKept).toEqual([]);
  });

  it('the copy path still gates on a real miss, naming the kept reference for what it is beside it', async () => {
    const request = makeRequest({ url: 'https://{{env.HOST}}/ping', headers: secretRequest().headers });
    const failure = await resolveRequest(request, { resolveSecretManager: false }).catch((err: unknown) => err);
    expect(failure).toBeInstanceOf(UnresolvedRequestError);
    expect((failure as Error).message).toBe(
      "Request has unresolved variables. {{env.HOST}}: No active environment is selected. Select one in Environments, or set a default environment. {{vault.opToken}}: a secret manager's value is resolved only when sending and never enters a copied command.",
    );
  });
});
