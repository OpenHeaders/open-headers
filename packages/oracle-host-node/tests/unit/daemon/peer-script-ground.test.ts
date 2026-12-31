/**
 * A peer's send whose script calls the host, over the REAL composition
 * (the peer plane, the shared Send route, the script gate, the rooms'
 * ledger, the `oh.*` servicing, the door a script asks through), with
 * the room, the entity-store leaves, the engine's apply and the
 * transport held by the suite.
 *
 * The send names a workspace that is NOT this host's active one. Every
 * call its script makes stays in that workspace and is the peer's: the
 * write, the OAuth token, the script's own send, the packages. Nothing
 * of the active workspace is read or written.
 */

import type { HttpScriptExecution, ScriptHostRequest, ScriptHostResponse } from '@openheaders/core/scripts';
import type { MutationBatch, MutatorContext } from '@openheaders/core/sync';
import { initialHlc } from '@openheaders/core/sync';
import type { TransportRequest, TransportResponse } from '@openheaders/oracle/live/request-exec/transport';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ACTIVE = 'ws-active';
const OWN = 'ws-own';

const h = vi.hoisted(() => ({
  transportSend: vi.fn(async (_request: TransportRequest): Promise<TransportResponse> => {
    throw new Error('the case sets what the transport does');
  }),
  apply: vi.fn(async (_request: { batch: MutationBatch }, _source: unknown): Promise<unknown> => ({ ok: true })),
  tokenBundle: vi.fn(async (_ref: string, _workspaceId?: string): Promise<unknown> => null),
}));

/** The one variable each workspace holds: its own id, under `region`. */
function variablesOf(workspaceId: string) {
  return {
    schemaVersion: 5,
    variables: [{ uid: `var-${workspaceId}`, name: 'region', value: workspaceId, type: 'default' }],
  };
}

vi.mock('@openheaders/core/identity', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/core/identity')>()),
  resolveDaemonPeerIdentitySnapshot: async (userId: string) => ({ resolvedFor: userId }),
  hasAct: () => ({ allow: true }),
  emitAuditEntry: () => {},
}));
vi.mock('@openheaders/oracle/entity/environment-store', () => ({
  getActiveEnvironmentId: () => null,
  getDefaultEnvironmentId: () => null,
  getActiveEnvironmentIdForWorkspace: async () => null,
  getDefaultEnvironmentIdForWorkspace: async () => null,
  getEnvironments: () => [],
  getEnvironmentsForWorkspace: () => [],
  getVault: () => ({ schemaVersion: 5, secrets: [] }),
  getVaultForWorkspace: () => ({ schemaVersion: 5, secrets: [] }),
  getWorkspaceVariables: () => variablesOf(ACTIVE),
  getWorkspaceVariablesForWorkspace: (workspaceId: string) => variablesOf(workspaceId),
}));
vi.mock('@openheaders/oracle/entity/request-store', () => ({
  getRequest: () => null,
  getRequestInWorkspace: () => null,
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
  getTokenBundle: (ref: string, workspaceId?: string) => h.tokenBundle(ref, workspaceId),
  getRefreshConfig: async () => null,
  putTokenBundle: async () => {},
}));
vi.mock('@openheaders/oracle/entity/totp-cooldown-store', () => ({
  checkCooldown: () => ({ inCooldown: false }),
  recordUsage: () => {},
}));
vi.mock('@openheaders/oracle/workspace/extension-workspace-store', () => ({
  getActiveWorkspaceId: () => ACTIVE,
  peekActiveWorkspaceId: () => ACTIVE,
}));
vi.mock('@openheaders/oracle/sync', () => ({
  makeOracleInverseAccess: () => ({}),
  rememberPriorForMutation: () => {},
}));
vi.mock('@openheaders/oracle/sync/service', () => {
  const contextOf = (workspaceId: string): MutatorContext => ({
    workspaceId,
    hlc: initialHlc('peer-script-ground', 0),
    surfaceId: 'script-host',
    deviceId: 'peer-script-ground',
  });
  const packagesOf = (workspaceId: string) => ({
    getScriptPackages: () => [{ name: `of-${workspaceId}`, source: 'module.exports = {};' }],
  });
  return {
    applySyncRequest: (request: { batch: MutationBatch }, source: unknown) => h.apply(request, source),
    getOracleForWorkspace: () => null,
    nextSwMutatorContext: () => contextOf(ACTIVE),
    nextSwMutatorContextForWorkspace: (workspaceId: string) => contextOf(workspaceId),
    getActiveCacheForRegistration: () => packagesOf(ACTIVE),
    getCacheForWorkspace: (_registration: unknown, workspaceId: string) => packagesOf(workspaceId),
  };
});
vi.mock('@openheaders/oracle/sync/client/delegated-wire-client', () => ({
  delegatedWireFor: () => {
    throw new Error("a peer's context send names no place");
  },
}));
vi.mock('../../../src/live/node-request-transport', () => ({
  createNodeRequestTransport: () => ({ send: (request: TransportRequest) => h.transportSend(request) }),
}));

import { setHostStorage } from '@openheaders/core/storage';
import { __resetRateLimiterForTests } from '@openheaders/oracle/live/request-exec/rate-limiter';
import { createRoomScriptRuns } from '@openheaders/oracle/live/script-host/room-runs';
import { createPeerExecuteOptIn } from '../../../src/daemon/peer-execute-opt-in';
import { createPeerRequestsRpc } from '../../../src/daemon/peer-requests-rpc';
import { setHostScriptCapabilities } from '../../../src/daemon/script-capability';
import { handleScriptHostRequest } from '../../../src/daemon/script-host-rpc';
import { createHostStorageFake } from '../_host-storage-fake';

const PEER = { userId: 'user-john-doe' };

/** What the script of a case asks the host, one call after another. */
type ScriptCall = (ids: { executionId: string; rpcId: string }) => ScriptHostRequest;

/** A draft in the peer's own workspace whose pre-request script is the room's to play. */
const draft = {
  schemaVersion: 5,
  uid: 'req-draft',
  path: 'scratch/draft',
  name: 'draft',
  method: 'GET',
  url: 'https://api.openheaders.io/outer',
  headers: [],
  params: [],
  auth: { type: 'none' },
  body: { type: 'none' },
  preRequestScript: 'played by the room of this suite',
};

/** A room held by the suite: its script makes `calls`, and what the host answered is kept. */
function installRoom(calls: readonly ScriptCall[]) {
  const runs: HttpScriptExecution[] = [];
  const answers: ScriptHostResponse[] = [];
  const scripts = createRoomScriptRuns({
    openRuns: (answer) => ({
      async oneShot(request) {
        runs.push(request);
        for (const [index, call] of calls.entries()) {
          answers.push(
            await answer(call({ executionId: request.executionId, rpcId: `${request.executionId}:${index}` })),
          );
        }
        return { executionId: request.executionId, succeeded: true, assertions: [], consoleLog: [], durationMs: 1 };
      },
      hook: async () => {
        throw new Error('no session in this suite');
      },
      sessionEnded: () => {},
      close: () => {},
    }),
    handleHostRequest: handleScriptHostRequest,
  });
  setHostScriptCapabilities({
    safe: { mode: 'safe', runScript: (opts) => scripts.runScript(opts), endSession: () => {} },
  });
  return { runs, answers };
}

/** The peer's send of the draft, in its own workspace, through the plane's own handlers, as a server takes it. */
function peerSends(): Promise<unknown> {
  const rpc = createPeerRequestsRpc({ peerExecute: createPeerExecuteOptIn({ hostKind: 'daemon' }) });
  return rpc.dispatch({ type: 'executeRequest', draft, workspaceId: OWN }, PEER);
}

beforeEach(() => {
  vi.clearAllMocks();
  __resetRateLimiterForTests();
  setHostStorage(createHostStorageFake());
  h.apply.mockResolvedValue({ ok: true });
  h.tokenBundle.mockImplementation(async (_ref, workspaceId) => ({
    accessToken: `token-of-${workspaceId ?? ACTIVE}`,
    tokenType: 'Bearer',
    obtainedAt: Date.now(),
    expiresAt: Date.now() + 3_600_000,
  }));
  h.transportSend.mockImplementation(async (request) => ({
    status: 200,
    statusText: 'OK',
    url: request.url,
    headers: [],
    body: '',
    bodyTruncated: false,
    bodyBytes: 0,
  }));
});

afterEach(() => {
  setHostScriptCapabilities(null);
});

describe("a peer's send in a workspace that is not this host's active one — what its script reaches", () => {
  it('oh.variables.set writes the workspace of the send, as the peer', async () => {
    const room = installRoom([(ids) => ({ ...ids, op: 'variables.set', name: 'region', value: 'written' })]);
    await peerSends();
    expect(room.answers).toEqual([expect.objectContaining({ ok: true })]);
    expect(h.apply).toHaveBeenCalledOnce();
    const [{ batch }, source] = h.apply.mock.calls[0];
    expect(batch.mutations.map((mutation) => mutation.workspaceId)).toEqual([OWN]);
    expect(batch.mutations.map((mutation) => mutation.origin.userId)).toEqual([PEER.userId]);
    expect(JSON.stringify(batch)).toContain(`var-${OWN}`);
    expect(JSON.stringify(batch)).not.toContain(`var-${ACTIVE}`);
    expect(source).toEqual({ person: { userId: PEER.userId, snapshot: { resolvedFor: PEER.userId } } });
  });

  it("a write the engine's door refuses is the script's to read, in the door's sentence", async () => {
    h.apply.mockResolvedValue({
      ok: false,
      failure: { status: 'permission-denied', detail: `variable:update denied on ${OWN}` },
    });
    const room = installRoom([(ids) => ({ ...ids, op: 'variables.set', name: 'region', value: 'written' })]);
    await peerSends();
    expect(room.answers).toHaveLength(1);
    expect(room.answers[0]).toMatchObject({ ok: false });
    if (!room.answers[0].ok) expect(room.answers[0].error).toContain(`variable:update denied on ${OWN}`);
  });

  it("oh.vault.get answers an OAuth token of the send's workspace", async () => {
    const room = installRoom([(ids) => ({ ...ids, op: 'vault.get', ref: 'github-oauth' })]);
    await peerSends();
    expect(room.answers).toEqual([expect.objectContaining({ ok: true, value: `token-of-${OWN}` })]);
    expect(h.tokenBundle).toHaveBeenCalledWith('github-oauth', OWN);
  });

  it("oh.sendRequest resolves in the send's workspace", async () => {
    const room = installRoom([
      (ids) => ({
        ...ids,
        op: 'sendRequest',
        request: {
          method: 'GET',
          url: 'https://api.openheaders.io/{{region}}',
          headers: [],
          params: [],
          pathParams: [],
          body: { type: 'none' },
        },
      }),
    ]);
    await peerSends();
    expect(room.answers).toEqual([expect.objectContaining({ ok: true })]);
    const urls = h.transportSend.mock.calls.map(([request]) => request.url);
    expect(urls).toEqual([`https://api.openheaders.io/${OWN}`, 'https://api.openheaders.io/outer']);
  });

  it("oh.require is handed the packages of the send's workspace", async () => {
    const room = installRoom([]);
    await peerSends();
    expect(room.runs.map((run) => run.packages)).toEqual([[{ name: `of-${OWN}`, source: 'module.exports = {};' }]]);
  });
});
