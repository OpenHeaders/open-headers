/**
 * Workbench `executeRequest` route — the daemon's user-facing Send over
 * the REAL `runStepRequest` + resolver (only the entity-store leaves are
 * mocked) with an injected fake transport. Pins the handler contract:
 * snapshot passthrough, uid-vs-draft precedence, error mapping (error
 * snapshots resolve `success: true`; missing input and unexpected
 * throws resolve `success: false`), the unresolved-variable and TOTP
 * cooldown gates, and the runtime-Active cookie-jar key stamp.
 */

import type { Environment, GraphqlRequest, Request, Vault } from '@openheaders/core/types';
import type {
  RequestTransport,
  TransportRequest,
  TransportResponse,
} from '@openheaders/oracle/live/request-exec/transport';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  vault: vi.fn((): Vault => ({ schemaVersion: 5, secrets: [] })),
  /** The Active-bound mirror — a send by uid never reads it. */
  getRequest: vi.fn((_uid: string): Request | null => null),
  requestInWorkspace: vi.fn((_uid: string, _workspaceId: string): Request | null => null),
  checkCooldown: vi.fn(() => ({ inCooldown: false }) as { inCooldown: boolean; remainingSeconds?: number }),
  recordUsage: vi.fn(),
  environments: vi.fn((): Environment[] => []),
  activeEnvironmentId: vi.fn((): string | null => null),
  environmentsForWorkspace: vi.fn((_workspaceId: string): Environment[] => []),
  getTokenBundle: vi.fn(async (_ref: string, _wsId?: string): Promise<unknown> => null),
  putTokenBundle: vi.fn(async (): Promise<void> => {}),
}));

vi.mock('@openheaders/oracle/entity/environment-store', () => ({
  getActiveEnvironmentId: () => h.activeEnvironmentId(),
  getDefaultEnvironmentId: () => null,
  getActiveEnvironmentIdForWorkspace: async () => null,
  getDefaultEnvironmentIdForWorkspace: async () => null,
  getEnvironments: () => h.environments(),
  getEnvironmentsForWorkspace: (workspaceId: string) => h.environmentsForWorkspace(workspaceId),
  getVault: () => h.vault(),
  getVaultForWorkspace: () => h.vault(),
  getWorkspaceVariables: () => ({ schemaVersion: 5, variables: [] }),
  getWorkspaceVariablesForWorkspace: () => ({ schemaVersion: 5, variables: [] }),
}));
vi.mock('@openheaders/oracle/entity/request-store', () => ({
  getRequest: (uid: string) => h.getRequest(uid),
  getRequestInWorkspace: (uid: string, workspaceId: string) => h.requestInWorkspace(uid, workspaceId),
  getRequestCollections: () => [],
  getRequestCollectionsForWorkspace: () => [],
  getRequestFolders: () => [],
  getRequestFoldersForWorkspace: () => [],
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
  getFileBlob: async () => null,
  listFiles: async () => [],
}));
vi.mock('@openheaders/oracle/rule-engine/variables-resolver', () => ({
  getLiveRegistrySnapshot: () => new Map(),
  getLiveRegistrySnapshotForWorkspace: () => new Map(),
}));
vi.mock('@openheaders/oracle/entity/oauth-token-store', () => ({
  getTokenBundle: (ref: string, wsId?: string) => h.getTokenBundle(ref, wsId),
  putTokenBundle: (...args: unknown[]) => h.putTokenBundle(...(args as [])),
}));
vi.mock('@openheaders/oracle/entity/totp-cooldown-store', () => ({
  checkCooldown: (...args: unknown[]) => h.checkCooldown(...(args as [])),
  recordUsage: (...args: unknown[]) => h.recordUsage(...args),
}));
vi.mock('@openheaders/oracle/workspace/extension-workspace-store', () => ({
  getActiveWorkspaceId: () => 'ws-active',
  peekActiveWorkspaceId: () => 'ws-active',
}));
const wire = vi.hoisted(() => ({
  frames: [] as Array<Record<string, unknown>>,
  backendIds: [] as string[],
  answer: { success: true } as Record<string, unknown>,
}));
vi.mock('@openheaders/oracle/sync/client/delegated-wire-client', () => ({
  delegatedWireFor: (backendId: string) => {
    wire.backendIds.push(backendId);
    return {
      call: async (frame: Record<string, unknown>) => {
        wire.frames.push(frame);
        return wire.answer;
      },
      abort: () => {},
      subscribeFrames: () => () => {},
    };
  },
}));
const devicePems = vi.hoisted(() => ({ value: [] as string[] }));
vi.mock('@openheaders/oracle/entity/device-trust-store', () => ({
  getDeviceTrustPems: () => devicePems.value,
}));
// Trust at arrival: nothing is held here (the oracle's `held-send.test.ts` has the held sends).
vi.mock('@openheaders/oracle/entity/arrival-trust-store', () => ({
  readArrivalTrust: async () => ({ workspaceHeld: false, heldCollections: [] }),
}));

import type { ScriptExecutionResult } from '@openheaders/core/scripts';
import { OH, setHostStorage } from '@openheaders/core/storage';
import { __resetRateLimiterForTests } from '@openheaders/oracle/live/request-exec/rate-limiter';
import { stopActiveSend } from '@openheaders/oracle/live/request-exec/send-stream';
import { OFF_DEVICE_VAULT_HINT } from '@openheaders/oracle/live/request-exec/vault-reach';
import { handleExecuteGraphqlRequestRpc as graphqlRequestThroughDoor } from '../../../src/daemon/execute-graphql-request-rpc';
import {
  type NodeRequestDoor,
  handleExecuteRequestRpc as requestThroughDoor,
} from '../../../src/daemon/execute-request-rpc';
import { setHostScriptCapabilities } from '../../../src/daemon/script-capability';
import { createHostStorageFake } from '../_host-storage-fake';

type StreamSink = NonNullable<NodeRequestDoor['emitStreamEvent']>;

/** The door every case of this suite speaks through: this host's own window. */
function ownWindow(transport: RequestTransport, emitStreamEvent?: StreamSink): NodeRequestDoor {
  return { asker: 'own-window', ownTransport: transport, ...(emitStreamEvent ? { emitStreamEvent } : {}) };
}

const handleExecuteRequestRpc = (
  message: Record<string, unknown>,
  transport: RequestTransport,
  emitStreamEvent?: StreamSink,
) => requestThroughDoor(message, ownWindow(transport, emitStreamEvent));

const handleExecuteGraphqlRequestRpc = (
  message: Record<string, unknown>,
  transport: RequestTransport,
  emitStreamEvent?: StreamSink,
) => graphqlRequestThroughDoor(message, ownWindow(transport, emitStreamEvent));

function makeRequest(overrides: Partial<Request> = {}): Request {
  return {
    schemaVersion: 5,
    uid: 'r1',
    path: 'requests/default/r1',
    name: 'R',
    method: 'GET',
    url: 'https://api.openheaders.io/ping',
    headers: [],
    params: [],
    auth: { type: 'none' },
    body: { type: 'none' },
    ...overrides,
  };
}

function captureTransport(): { transport: RequestTransport; sent: () => TransportRequest; calls: () => number } {
  let captured: TransportRequest | undefined;
  let n = 0;
  const transport: RequestTransport = {
    async send(req): Promise<TransportResponse> {
      captured = req;
      n += 1;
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
  return {
    transport,
    sent: () => {
      if (!captured) throw new Error('transport.send not called');
      return captured;
    },
    calls: () => n,
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  __resetRateLimiterForTests();
  h.vault.mockReturnValue({ schemaVersion: 5, secrets: [] });
  h.getRequest.mockReturnValue(null);
  h.requestInWorkspace.mockReturnValue(null);
  h.checkCooldown.mockReturnValue({ inCooldown: false });
  h.environments.mockReturnValue([]);
  h.activeEnvironmentId.mockReturnValue(null);
  h.environmentsForWorkspace.mockReturnValue([]);
  h.getTokenBundle.mockResolvedValue(null);
  h.putTokenBundle.mockResolvedValue(undefined);
});

describe('handleExecuteRequestRpc — draft path', () => {
  it('executes the draft and passes the snapshot through', async () => {
    const { transport, sent } = captureTransport();
    const result = await handleExecuteRequestRpc({ draft: makeRequest() }, transport);
    expect(result.success).toBe(true);
    expect(result.snapshot?.status).toBe(200);
    expect(result.snapshot?.error).toBeNull();
    expect(sent().url).toBe('https://api.openheaders.io/ping');
  });

  it('dials with this device’s pinned certificates and counts them on their own field', async () => {
    const pin = '-----BEGIN CERTIFICATE-----\nPIN\n-----END CERTIFICATE-----\n';
    devicePems.value = [pin];
    try {
      const { transport, sent } = captureTransport();
      const res = await handleExecuteRequestRpc({ draft: makeRequest() }, transport);
      expect(sent().trustedRootsPem).toEqual([pin]);
      expect(res.snapshot?.deviceTrustApplied).toBe(1);
      expect(res.snapshot?.trustedRootsApplied).toBeUndefined();
    } finally {
      devicePems.value = [];
    }
  });

  it('stamps a cookieJar opt-in with the runtime-Active workspace id', async () => {
    const { transport, sent } = captureTransport();
    await handleExecuteRequestRpc({ draft: makeRequest({ cookieJar: true }) }, transport);
    expect(sent().cookieJarKey).toBe('ws-active');
  });

  it('a plain miss rides as written — the send goes with the literal and the snapshot names the reference', async () => {
    const { transport, calls, sent } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest({ url: 'https://api.openheaders.io/{{MISSING}}' }) },
      transport,
    );
    expect(result.success).toBe(true);
    expect(result.snapshot?.error).toBeNull();
    expect(calls()).toBe(1);
    expect(sent().url).toBe('https://api.openheaders.io/{{MISSING}}');
    expect(result.snapshot?.sentAsWritten?.map((r) => r.reference)).toEqual(['MISSING']);
  });

  it('returns a TOTP cooldown error snapshot without touching the wire', async () => {
    h.vault.mockReturnValue({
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
    h.checkCooldown.mockReturnValue({ inCooldown: true, remainingSeconds: 12 });
    const { transport, calls } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest({ headers: [{ uid: 'h1', key: 'X-OTP', value: '{{vault.otp}}' }] }) },
      transport,
    );
    expect(result.success).toBe(true);
    expect(result.snapshot?.error).toMatch(/wait 12s/);
    expect(calls()).toBe(0);
  });

  it('maps a transport failure to an error snapshot, not a rejection', async () => {
    const transport: RequestTransport = {
      send: async () => {
        throw new Error('socket hang up');
      },
    };
    const result = await handleExecuteRequestRpc({ draft: makeRequest() }, transport);
    expect(result.success).toBe(true);
    expect(result.snapshot?.error).toBe('socket hang up');
  });
});

describe('handleExecuteRequestRpc — workspace scoping', () => {
  it('runs unpinned when the stamped workspace IS the runtime-Active one', async () => {
    const { transport, sent } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest({ cookieJar: true }), workspaceId: 'ws-active' },
      transport,
    );
    expect(result.success).toBe(true);
    // The unpinned jar-key stamp — the Active-bound mirror path.
    expect(sent().cookieJarKey).toBe('ws-active');
  });

  it('runs pinned when the stamped workspace differs — per-workspace scopes and jar key', async () => {
    const { transport, sent } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest({ cookieJar: true }), workspaceId: 'ws-other' },
      transport,
    );
    expect(result.success).toBe(true);
    expect(sent().cookieJarKey).toBe('ws-other');
  });
});

describe('handleExecuteRequestRpc — environment scoping (tri-state)', () => {
  const activeEnv: Environment = {
    schemaVersion: 5,
    uid: 'env-active',
    name: 'Active',
    variables: [{ uid: 'v1', name: 'HOST', value: 'active.openheaders.io', type: 'default' }],
  };
  const otherEnv: Environment = {
    schemaVersion: 5,
    uid: 'env-other',
    name: 'Other',
    variables: [{ uid: 'v2', name: 'HOST', value: 'other.openheaders.io', type: 'default' }],
  };

  it('absent environmentId defers to this host’s active-environment pointer', async () => {
    h.environments.mockReturnValue([activeEnv, otherEnv]);
    h.activeEnvironmentId.mockReturnValue('env-active');
    const { transport, sent } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest({ url: 'https://{{HOST}}/ping' }), workspaceId: 'ws-active' },
      transport,
    );
    expect(result.success).toBe(true);
    expect(result.snapshot?.error).toBeNull();
    expect(sent().url).toBe('https://active.openheaders.io/ping');
  });

  it('an explicit environment string pins that env over the pointer', async () => {
    h.environments.mockReturnValue([activeEnv, otherEnv]);
    h.activeEnvironmentId.mockReturnValue('env-active');
    const { transport, sent } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest({ url: 'https://{{HOST}}/ping' }), workspaceId: 'ws-active', environmentId: 'env-other' },
      transport,
    );
    expect(result.success).toBe(true);
    expect(sent().url).toBe('https://other.openheaders.io/ping');
  });

  it('explicit null runs with NO environment — the pointer must not resolve the send', async () => {
    h.environments.mockReturnValue([activeEnv, otherEnv]);
    h.environmentsForWorkspace.mockReturnValue([activeEnv, otherEnv]);
    h.activeEnvironmentId.mockReturnValue('env-active');
    const { transport, sent } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest({ url: 'https://{{HOST}}/ping' }), workspaceId: 'ws-active', environmentId: null },
      transport,
    );
    expect(result.success).toBe(true);
    // The pointer's value never reached the send: the reference rode as written.
    expect(sent().url).toBe('https://{{HOST}}/ping');
    expect(result.snapshot?.sentAsWritten?.map((r) => r.reference)).toEqual(['HOST']);
  });

  it('explicit null forces the pinned dispatch — per-workspace scopes, same jar key', async () => {
    const { transport, sent } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest({ cookieJar: true }), workspaceId: 'ws-active', environmentId: null },
      transport,
    );
    expect(result.success).toBe(true);
    // The per-workspace env read proves the pinned scope was built...
    expect(h.environmentsForWorkspace).toHaveBeenCalledWith('ws-active');
    // ...while the jar key stays the same workspace either way.
    expect(sent().cookieJarKey).toBe('ws-active');
  });
});

describe('handleExecuteRequestRpc — uid path', () => {
  it('loads the saved request by uid from the workspace the send runs in, and executes it', async () => {
    h.requestInWorkspace.mockReturnValue(makeRequest({ uid: 'saved-1', url: 'https://api.openheaders.io/saved' }));
    const { transport, sent } = captureTransport();
    const result = await handleExecuteRequestRpc({ requestUid: 'saved-1' }, transport);
    expect(h.requestInWorkspace).toHaveBeenCalledWith('saved-1', 'ws-active');
    expect(result.success).toBe(true);
    expect(sent().url).toBe('https://api.openheaders.io/saved');
  });

  it("a uid under another workspace's name is read there — the active workspace's request of that uid is never sent", async () => {
    h.getRequest.mockReturnValue(makeRequest({ uid: 'saved-1', url: 'https://api.openheaders.io/saved' }));
    const { transport, calls } = captureTransport();
    const result = await handleExecuteRequestRpc({ requestUid: 'saved-1', workspaceId: 'ws-other' }, transport);
    expect(h.requestInWorkspace).toHaveBeenCalledWith('saved-1', 'ws-other');
    expect(h.getRequest).not.toHaveBeenCalled();
    expect(result.snapshot?.error).toBe('Request saved-1 not found');
    expect(calls()).toBe(0);
  });

  it('takes precedence over a draft when both are provided', async () => {
    h.requestInWorkspace.mockReturnValue(makeRequest({ uid: 'saved-1', url: 'https://api.openheaders.io/saved' }));
    const { transport, sent } = captureTransport();
    await handleExecuteRequestRpc(
      { requestUid: 'saved-1', draft: makeRequest({ url: 'https://api.openheaders.io/draft' }) },
      transport,
    );
    expect(sent().url).toBe('https://api.openheaders.io/saved');
  });

  it('returns a not-found error snapshot for an unknown uid', async () => {
    const { transport, calls } = captureTransport();
    const result = await handleExecuteRequestRpc({ requestUid: 'missing' }, transport);
    expect(result.success).toBe(true);
    expect(result.snapshot?.error).toBe('Request missing not found');
    expect(calls()).toBe(0);
  });
});

describe('handleExecuteRequestRpc — scripts', () => {
  afterEach(() => {
    setHostScriptCapabilities(null);
  });

  it('stays scriptless without a host script capability — the daemon posture', async () => {
    const { transport } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest({ preRequestScript: 'oh.setHeader("X-Scripted", "1");' }) },
      transport,
    );
    expect(result.success).toBe(true);
    expect(result.snapshot?.scripts ?? null).toBeNull();
  });

  it('runs pre-request scripts through the capability, applies the mutation, and stamps the mode', async () => {
    setHostScriptCapabilities({
      safe: {
        mode: 'safe',
        endSession: () => {},
        runScript: async (opts) => ({
          executionId: 'e1',
          succeeded: true,
          mutation: {
            headers: [...('request' in opts ? opts.request.headers : []), { key: 'X-Scripted', value: '1' }],
          },
          assertions: [],
          consoleLog: [],
          durationMs: 2,
        }),
      },
    });
    const { transport, sent } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest({ preRequestScript: 'oh.setHeader("X-Scripted", "1");' }) },
      transport,
    );
    expect(result.success).toBe(true);
    expect(result.snapshot?.error).toBeNull();
    expect(sent().headers).toContainEqual({ key: 'X-Scripted', value: '1' });
    expect(result.snapshot?.scripts?.mode).toBe('safe');
    expect(result.snapshot?.scripts?.preRequest?.succeeded).toBe(true);
  });

  it('interactive semantics are lenient — a failed assertion never fails the run', async () => {
    setHostScriptCapabilities({
      safe: {
        mode: 'safe',
        endSession: () => {},
        runScript: async () => ({
          executionId: 'e2',
          succeeded: true,
          assertions: [{ name: 'status is 201', passed: false, message: 'expected 200 to be 201' }],
          consoleLog: [],
          durationMs: 1,
        }),
      },
    });
    const { transport } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest({ postResponseScript: 'await oh.test("status is 201", () => {});' }) },
      transport,
    );
    expect(result.success).toBe(true);
    expect(result.snapshot?.error).toBeNull();
    expect(result.snapshot?.scripts?.postResponse?.assertions).toEqual([
      { name: 'status is 201', passed: false, message: 'expected 200 to be 201' },
    ]);
    expect(result.snapshot?.scripts?.mode).toBe('safe');
  });

  it('a pre-request script failure is recorded and the send still reaches the wire, unmutated', async () => {
    setHostScriptCapabilities({
      safe: {
        mode: 'safe',
        endSession: () => {},
        runScript: async () => ({
          executionId: 'e3',
          succeeded: false,
          error: { name: 'ReferenceError', message: 'nope is not defined' },
          assertions: [{ name: 'script error', passed: false, message: 'nope is not defined' }],
          consoleLog: [],
          durationMs: 1,
        }),
      },
    });
    const { transport, calls, sent } = captureTransport();
    const result = await handleExecuteRequestRpc({ draft: makeRequest({ preRequestScript: 'nope();' }) }, transport);
    expect(result.success).toBe(true);
    expect(calls()).toBe(1);
    expect(sent().headers).toEqual([]);
    expect(result.snapshot?.error).toBeNull();
    expect(result.snapshot?.scripts?.preRequest?.succeeded).toBe(false);
  });
});

describe('handleExecuteRequestRpc — OAuth refresh-on-expired', () => {
  const oauthAuth: Extract<Request['auth'], { type: 'oauth2' }> = {
    type: 'oauth2',
    credentialRef: 'cred-e2e',
    flow: 'authorization-code-pkce',
    tokenEndpoint: 'https://auth.openheaders.io/token',
    clientId: 'client-1',
    scopes: [],
  };

  function bundle(overrides: Record<string, unknown> = {}) {
    return {
      accessToken: 'at-stale',
      refreshToken: 'rt-1',
      tokenType: 'Bearer',
      expiresAt: Date.now() - 1000,
      issuedAt: Date.now() - 3_600_000,
      scope: '',
      ...overrides,
    };
  }

  // The refresh POST rides the SAME injected transport as the send
  // (the egress-coverage slice) — answer the token endpoint's URL and
  // let everything else fall through to the capture.
  function tokenEndpointTransport(respond: () => TransportResponse): {
    transport: RequestTransport;
    sent: () => TransportRequest;
  } {
    const inner = captureTransport();
    const transport: RequestTransport = {
      async send(req): Promise<TransportResponse> {
        if (req.url.startsWith('https://auth.openheaders.io/token')) return respond();
        return inner.transport.send(req);
      },
    };
    return { transport, sent: inner.sent };
  }

  function tokenJson(json: Record<string, unknown>, status = 200): TransportResponse {
    const body = JSON.stringify(json);
    return {
      status,
      statusText: status === 200 ? 'OK' : 'Bad Request',
      url: 'https://auth.openheaders.io/token',
      headers: [],
      body,
      bodyTruncated: false,
      bodyBytes: body.length,
    };
  }

  it('an expired bundle refreshes through the REAL runner and the fresh token rides the wire', async () => {
    h.getTokenBundle.mockResolvedValue(bundle());
    const { transport, sent } = tokenEndpointTransport(() => tokenJson({ access_token: 'at-fresh', expires_in: 3600 }));
    const result = await handleExecuteRequestRpc({ draft: makeRequest({ auth: { ...oauthAuth } }) }, transport);
    expect(result.success).toBe(true);
    expect(result.snapshot?.error).toBeNull();
    expect(sent().headers).toContainEqual({ key: 'Authorization', value: 'Bearer at-fresh' });
    // The refreshed bundle persists through the store so the next
    // send skips the refresh.
    expect(h.putTokenBundle).toHaveBeenCalledOnce();
  });

  it('a failed refresh attaches the stale bundle — the run is not failed, the 401 speaks', async () => {
    h.getTokenBundle.mockResolvedValue(bundle());
    const { transport, sent } = tokenEndpointTransport(() => tokenJson({ error: 'invalid_grant' }, 400));
    const result = await handleExecuteRequestRpc({ draft: makeRequest({ auth: { ...oauthAuth } }) }, transport);
    expect(result.success).toBe(true);
    expect(result.snapshot?.error).toBeNull();
    expect(sent().headers).toContainEqual({ key: 'Authorization', value: 'Bearer at-stale' });
    expect(h.putTokenBundle).not.toHaveBeenCalled();
  });

  it('an unexpired bundle attaches as-is — no token-endpoint round-trip', async () => {
    h.getTokenBundle.mockResolvedValue(bundle({ accessToken: 'at-live', expiresAt: Date.now() + 3_600_000 }));
    const { transport, sent } = tokenEndpointTransport(() => {
      throw new Error('token endpoint must not be called');
    });
    const result = await handleExecuteRequestRpc({ draft: makeRequest({ auth: { ...oauthAuth } }) }, transport);
    expect(result.success).toBe(true);
    expect(sent().headers).toContainEqual({ key: 'Authorization', value: 'Bearer at-live' });
    expect(h.putTokenBundle).not.toHaveBeenCalled();
  });

  it('an expired bundle WITHOUT a refresh token attaches stale — nothing to refresh with', async () => {
    h.getTokenBundle.mockResolvedValue(bundle({ refreshToken: undefined }));
    const { transport, sent } = tokenEndpointTransport(() => {
      throw new Error('token endpoint must not be called');
    });
    const result = await handleExecuteRequestRpc({ draft: makeRequest({ auth: { ...oauthAuth } }) }, transport);
    expect(result.success).toBe(true);
    expect(sent().headers).toContainEqual({ key: 'Authorization', value: 'Bearer at-stale' });
  });

  it('a pinned dispatch refreshes against the pinned workspace store', async () => {
    h.getTokenBundle.mockResolvedValue(bundle());
    const { transport } = tokenEndpointTransport(() => tokenJson({ access_token: 'at-fresh' }));
    await handleExecuteRequestRpc(
      { draft: makeRequest({ auth: { ...oauthAuth } }), workspaceId: 'ws-other' },
      transport,
    );
    expect(h.getTokenBundle).toHaveBeenCalledWith('cred-e2e', 'ws-other');
    const putArgs = h.putTokenBundle.mock.calls[0] as unknown[];
    expect(putArgs[2]).toBe('host');
    expect(putArgs[4]).toBe('ws-other');
  });
});

describe('handleExecuteRequestRpc — a named execution place (the delegated leg)', () => {
  beforeEach(() => {
    wire.frames = [];
    wire.backendIds = [];
    wire.answer = {
      success: true,
      response: {
        status: 201,
        statusText: 'Created',
        url: 'https://api.openheaders.io/ping',
        headers: [],
        body: '{"ok":true}',
        bodyTruncated: false,
        bodyBytes: 11,
      },
      executedOn: { kind: 'backend', name: 'acme-1' },
    };
  });

  it("resolves here and rides the delegating transport to the named backend — this host's own transport never dials", async () => {
    const { transport, calls } = captureTransport();
    const result = await handleExecuteRequestRpc(
      {
        draft: makeRequest({ headers: [{ uid: 'h1', key: 'X-Token', value: 'resolved-here', enabled: true }] }),
        executionPlace: { backendId: 'backend-acme' },
      },
      transport,
    );
    expect(calls()).toBe(0);
    expect(wire.backendIds).toEqual(['backend-acme']);
    expect(wire.frames).toHaveLength(1);
    expect(wire.frames[0]).toMatchObject({ type: 'delegateRequest', workspaceId: 'ws-active' });
    const request = wire.frames[0].request as { url: string; headers: Array<{ key: string; value: string }> };
    expect(request.url).toBe('https://api.openheaders.io/ping');
    expect(request.headers).toEqual([{ key: 'X-Token', value: 'resolved-here' }]);
    expect(result.success).toBe(true);
    expect(result.snapshot?.status).toBe(201);
    expect(result.snapshot?.executedOn).toEqual({ kind: 'backend', name: 'acme-1' });
  });

  it("lands the place's classified failure on the snapshot with its stamp", async () => {
    wire.answer = {
      success: false,
      error: 'self signed certificate',
      hint: { kind: 'trust-certificate', host: 'api.openheaders.io', port: 443, code: 'DEPTH_ZERO_SELF_SIGNED_CERT' },
      executedOn: { kind: 'backend', name: 'acme-1' },
    };
    const { transport } = captureTransport();
    const result = await handleExecuteRequestRpc(
      { draft: makeRequest(), executionPlace: { backendId: 'backend-acme' } },
      transport,
    );
    expect(result.success).toBe(true);
    expect(result.snapshot?.error).toBe('self signed certificate');
    expect(result.snapshot?.errorHint).toMatchObject({ kind: 'trust-certificate' });
    expect(result.snapshot?.executedOn).toEqual({ kind: 'backend', name: 'acme-1' });
  });

  it('a frame naming no backend keeps the own transport', async () => {
    const { transport, calls } = captureTransport();
    await handleExecuteRequestRpc({ draft: makeRequest(), executionPlace: { backendId: '' } }, transport);
    expect(calls()).toBe(1);
    expect(wire.frames).toHaveLength(0);
  });
});

describe('handleExecuteRequestRpc — input errors', () => {
  it('rejects a message with neither uid nor draft', async () => {
    const { transport, calls } = captureTransport();
    const result = await handleExecuteRequestRpc({}, transport);
    expect(result).toEqual({ success: false, error: 'No request or draft provided' });
    expect(calls()).toBe(0);
  });
});

describe('handleExecuteRequestRpc — streaming capture mode (sendId)', () => {
  /** A transport whose streaming leg answers immediately — enough to
   *  prove the RPC threads the sendId + frame sink through to it. */
  function streamingCaptureTransport(): { transport: RequestTransport; streamingCalls: () => number } {
    let n = 0;
    const transport: RequestTransport = {
      async send(req): Promise<TransportResponse> {
        return {
          status: 200,
          statusText: 'OK',
          url: req.url,
          headers: [],
          body: 'buffered',
          bodyTruncated: false,
          bodyBytes: 8,
        };
      },
      async sendStreaming(req, observer): Promise<TransportResponse> {
        n += 1;
        observer.onHead({ status: 200, statusText: 'OK', url: req.url, headers: [] });
        return {
          status: 200,
          statusText: 'OK',
          url: req.url,
          headers: [],
          body: 'streamed',
          bodyTruncated: false,
          bodyBytes: 8,
        };
      },
    };
    return { transport, streamingCalls: () => n };
  }

  it('a frame carrying a sendId rides the streaming leg and emits head + done to the sink', async () => {
    const { transport, streamingCalls } = streamingCaptureTransport();
    const frames: Array<{ sendId: string; seq: number; kind: string }> = [];
    const result = await handleExecuteRequestRpc(
      { type: 'executeRequest', draft: makeRequest(), sendId: 'send-rpc' },
      transport,
      (event) => frames.push(event),
    );
    expect(result.success).toBe(true);
    expect(result.snapshot?.body).toBe('streamed');
    expect(streamingCalls()).toBe(1);
    expect(frames.map((f) => f.kind)).toEqual(['head', 'done']);
    expect(frames.every((f) => f.sendId === 'send-rpc')).toBe(true);
  });

  it('a frame without a sendId keeps the buffered send and emits nothing', async () => {
    const { transport, streamingCalls } = streamingCaptureTransport();
    const frames: unknown[] = [];
    const result = await handleExecuteRequestRpc({ type: 'executeRequest', draft: makeRequest() }, transport, (event) =>
      frames.push(event),
    );
    expect(result.success).toBe(true);
    expect(result.snapshot?.body).toBe('buffered');
    expect(streamingCalls()).toBe(0);
    expect(frames).toHaveLength(0);
  });

  it("registers a send the door runs for a person as theirs — another person's Stop and this host's own find nothing", async () => {
    let dialed = false;
    const transport: RequestTransport = {
      send: () => Promise.reject(new Error('buffered send not expected')),
      sendStreaming: (_req, _observer, signal) => {
        dialed = true;
        return new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new Error('This operation was aborted.')));
        });
      },
    };
    const pending = requestThroughDoor(
      { type: 'executeRequest', draft: makeRequest(), sendId: 'send-owned-rpc' },
      { asker: 'other-host', actsFor: 'user-john-doe', ownTransport: transport, emitStreamEvent: () => {} },
    );
    await vi.waitFor(() => {
      expect(dialed).toBe(true);
    });
    expect(stopActiveSend('send-owned-rpc', 'user-jane-doe')).toBe(false);
    expect(stopActiveSend('send-owned-rpc')).toBe(false);
    expect(stopActiveSend('send-owned-rpc', 'user-john-doe')).toBe(true);
    const result = await pending;
    expect(result.snapshot?.error).toBe('Request stopped before a response arrived.');
  });
});

describe('handleExecuteGraphqlRequestRpc — draft path', () => {
  const TWO_OPERATIONS = 'query A { echo(text: "a") } query B { echo(text: "b") }';
  function makeGraphql(overrides: Partial<GraphqlRequest> = {}): GraphqlRequest {
    return {
      schemaVersion: 5,
      uid: 'g1',
      path: 'requests/default/g1',
      name: 'G',
      url: 'https://api.openheaders.io/graphql',
      query: 'query Viewer { viewer { id } }',
      headers: [],
      auth: { type: 'none' },
      ...overrides,
    };
  }

  it('compiles the entity ONCE and runs the HTTP leg: one POST of the JSON envelope', async () => {
    const { transport, sent } = captureTransport();
    const result = await handleExecuteGraphqlRequestRpc(
      { draft: makeGraphql({ variables: '{"first": 2}' }) },
      transport,
      () => {},
    );
    expect(result.success).toBe(true);
    expect(result.snapshot?.status).toBe(200);
    expect(result.snapshot?.error).toBeNull();
    const request = sent();
    expect(request.method).toBe('POST');
    expect(request.url).toBe('https://api.openheaders.io/graphql');
    expect(request.headers.some((h) => h.key.toLowerCase() === 'content-type' && h.value === 'application/json')).toBe(
      true,
    );
    expect(request.body.kind).toBe('raw');
    if (request.body.kind !== 'raw') return;
    expect(JSON.parse(request.body.content)).toEqual({
      query: 'query Viewer { viewer { id } }',
      variables: { first: 2 },
    });
  });

  it('puts the live operationName override on the wire over the stored pick', async () => {
    const { transport, sent } = captureTransport();
    await handleExecuteGraphqlRequestRpc(
      { draft: makeGraphql({ query: TWO_OPERATIONS, operationName: 'A' }), operationName: 'B' },
      transport,
      () => {},
    );
    const body = sent().body;
    expect(body.kind).toBe('raw');
    if (body.kind !== 'raw') return;
    expect(JSON.parse(body.content)).toEqual({ query: TWO_OPERATIONS, operationName: 'B' });
  });

  it('answers success: false with no entity or draft', async () => {
    const { transport, calls } = captureTransport();
    const result = await handleExecuteGraphqlRequestRpc({}, transport, () => {});
    expect(result).toEqual({ success: false, error: 'No GraphQL request or draft provided' });
    expect(calls()).toBe(0);
  });
});

describe('who asked decides the room, never the workspace a frame names', () => {
  const SCRIPTED = { preRequestScript: 'oh.setHeader("X-Scripted", "1");' };
  const ran: string[] = [];

  function runtime(mode: 'safe' | 'developer') {
    return {
      mode,
      endSession: () => {},
      runScript: async (): Promise<ScriptExecutionResult> => {
        ran.push(mode);
        return { executionId: mode, succeeded: true, assertions: [], consoleLog: [], durationMs: 1 };
      },
    };
  }

  /** A person chose Developer here for the workspaces named. */
  async function chooseDeveloperFor(...workspaceIds: string[]): Promise<void> {
    const storage = createHostStorageFake();
    await storage.set(OH.scriptExecutionModes, Object.fromEntries(workspaceIds.map((id) => [id, 'developer'])));
    setHostStorage(storage);
  }

  const FRAMES = [
    ['naming no workspace', {}],
    ["naming this host's active workspace", { workspaceId: 'ws-active' }],
    ['naming another workspace', { workspaceId: 'ws-other' }],
  ] as const;

  beforeEach(() => {
    ran.length = 0;
    setHostScriptCapabilities({ safe: runtime('safe'), developer: runtime('developer') });
  });

  afterEach(() => {
    setHostScriptCapabilities(null);
    setHostStorage(createHostStorageFake());
  });

  it.each(FRAMES)("another host's send runs Safe with Developer chosen here, %s", async (_name, frame) => {
    await chooseDeveloperFor('ws-active', 'ws-other');
    const { transport } = captureTransport();
    const result = await requestThroughDoor(
      { draft: makeRequest(SCRIPTED), ...frame },
      { asker: 'other-host', ownTransport: transport },
    );
    expect(result.snapshot?.scripts?.mode).toBe('safe');
    expect(ran).toEqual(['safe']);
  });

  it.each(FRAMES)("a script's own send runs Safe with Developer chosen here, %s", async (_name, frame) => {
    await chooseDeveloperFor('ws-active', 'ws-other');
    const { transport } = captureTransport();
    const result = await requestThroughDoor(
      { draft: makeRequest(SCRIPTED), ...frame },
      { asker: 'script', ownTransport: transport },
    );
    expect(result.snapshot?.scripts?.mode).toBe('safe');
    expect(ran).toEqual(['safe']);
  });

  it.each(FRAMES)("a send from this host's own window rides the setting, %s", async (_name, frame) => {
    await chooseDeveloperFor('ws-active', 'ws-other');
    const { transport } = captureTransport();
    const result = await handleExecuteRequestRpc({ draft: makeRequest(SCRIPTED), ...frame }, transport);
    expect(result.snapshot?.scripts?.mode).toBe('developer');
    expect(ran).toEqual(['developer']);
  });

  it("the own window's send reads the setting of the workspace it runs under, not the active one's", async () => {
    await chooseDeveloperFor('ws-active');
    const { transport } = captureTransport();
    const other = await handleExecuteRequestRpc({ draft: makeRequest(SCRIPTED), workspaceId: 'ws-other' }, transport);
    expect(other.snapshot?.scripts?.mode).toBe('safe');
    const active = await handleExecuteRequestRpc({ draft: makeRequest(SCRIPTED) }, transport);
    expect(active.snapshot?.scripts?.mode).toBe('developer');
    expect(ran).toEqual(['safe', 'developer']);
  });

  it("a GraphQL send follows the same rule: another host's Safe, the own window's by the setting", async () => {
    await chooseDeveloperFor('ws-active');
    const draft: GraphqlRequest = {
      schemaVersion: 5,
      uid: 'g-door',
      path: 'requests/default/g-door',
      name: 'G',
      url: 'https://api.openheaders.io/graphql',
      query: 'query Viewer { viewer { id } }',
      headers: [],
      auth: { type: 'none' },
      ...SCRIPTED,
    };
    const { transport } = captureTransport();
    const peer = await graphqlRequestThroughDoor({ draft }, { asker: 'other-host', ownTransport: transport });
    expect(peer.snapshot?.scripts?.mode).toBe('safe');
    const own = await handleExecuteGraphqlRequestRpc({ draft }, transport);
    expect(own.snapshot?.scripts?.mode).toBe('developer');
  });
});

describe("the door for another host's person — a send asked from another device", () => {
  const SECRET: Vault = {
    schemaVersion: 5,
    secrets: [{ uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-john-doe' }],
  };
  const draft = () => makeRequest({ url: 'https://api.openheaders.io/ping?k={{vault.api_key}}' });
  const doorOf = (transport: RequestTransport, offDevice: boolean): NodeRequestDoor => ({
    asker: 'other-host',
    actsFor: 'user-john-doe',
    offDevice,
    ownTransport: transport,
  });

  it('reads no vault entry of this host: the reference rides as written, on the wire and in the answer', async () => {
    h.vault.mockReturnValue(SECRET);
    const { transport, sent } = captureTransport();
    const result = await requestThroughDoor({ draft: draft(), workspaceId: 'ws-active' }, doorOf(transport, true));
    expect(sent().url).toBe('https://api.openheaders.io/ping?k={{vault.api_key}}');
    expect(result.snapshot?.error).toBeNull();
    expect(result.snapshot?.sentAsWritten).toEqual([{ reference: 'vault.api_key', hint: OFF_DEVICE_VAULT_HINT }]);
    expect(JSON.stringify(result)).not.toContain('k-john-doe');
  });

  it('the same draft, asked from this device through the same door, carries the entry', async () => {
    h.vault.mockReturnValue(SECRET);
    const { transport, sent } = captureTransport();
    const result = await requestThroughDoor({ draft: draft(), workspaceId: 'ws-active' }, doorOf(transport, false));
    expect(sent().url).toBe('https://api.openheaders.io/ping?k=k-john-doe');
    expect(result.snapshot?.sentAsWritten).toBeUndefined();
  });

  it('a GraphQL send through the door reads none either', async () => {
    h.vault.mockReturnValue(SECRET);
    const { transport, sent } = captureTransport();
    const graphql = {
      schemaVersion: 5,
      uid: 'gqrq0001',
      path: 'requests/viewer-gqrq0001',
      name: 'Viewer',
      url: 'https://api.openheaders.io/graphql?k={{vault.api_key}}',
      query: 'query Viewer { viewer { id } }',
      headers: [],
      auth: { type: 'none' },
    };
    const result = await graphqlRequestThroughDoor({ draft: graphql }, doorOf(transport, true));
    expect(sent().url).toBe('https://api.openheaders.io/graphql?k={{vault.api_key}}');
    expect(JSON.stringify(result)).not.toContain('k-john-doe');
  });
});
