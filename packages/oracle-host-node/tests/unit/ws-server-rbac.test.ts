/**
 * Phase 5 slice 2 — RBAC at the gate, over real sockets.
 *
 * Two directory users hold different grants on the same workspace; each
 * connects with its own bound token against a real bound WS server:
 *
 *   - The EDITOR's `oh.sync.mutationBatch` applies end-to-end — the
 *     entity materializes in the workspace oracle and the write-gate
 *     audit names the editor as the actor.
 *   - The VIEWER's identical batch is refused + audited, and its reply
 *     says so; the socket stays up (deny never tears the connection down).
 *   - A no-grant peer's STATE_VECTOR catch-up is answered with an EMPTY
 *     SYNCED — the scope loop proceeds, the log is never read.
 *   - `broadcastFrame`'s `filterPeer` (fed by `makeWorkspaceReadFilter`)
 *     delivers a workspace frame to the granted peer only.
 *
 * The write path proves the whole chain: connection.ts threads the
 * peer's userId into `dispatchSyncRpc`, which re-resolves the user's
 * snapshot per frame and gates the inbound bridge as that user.
 */

import { createServer } from 'node:net';
import type { RunningMockWire } from '@openheaders/core/bridge';
import {
  clearIdentitySnapshot,
  createDaemonPairingService,
  createDaemonUser,
  DAEMON_CLI_CLIENT_ID,
  deactivateDaemonUser,
  ensureSyntheticIdentity,
  ensureWorkspaceRoleAssignments,
  grantWorkspaceRole,
  hasCapability,
  listDeliveredWorkspaceIds,
  listWorkspaceRolesForPrincipal,
  mintDaemonAuthToken,
  mintDaemonClientSession,
  type ResolvedAuditEntry,
  refreshIdentitySnapshotFromHostStorage,
  resetAuditSink,
  resolveDaemonPeerIdentitySnapshot,
  revokeWorkspaceRole,
  setAuditSink,
  setDaemonUserDaemonAdmin,
  setWorkspaceVisibilityProvider,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import type { AwarenessState } from '@openheaders/core/protocol';
import {
  PROTOCOL_VERSION,
  SYNC_AWARENESS_PRESENCE_TYPE,
  SYNC_HELLO_TYPE,
  SYNC_MUTATION_BATCH_TYPE,
  SYNC_MUTATION_TYPE,
  SYNC_STATE_VECTOR_TYPE,
  SYNC_SYNCED_TYPE,
  SYNC_WELCOME_TYPE,
  SYNC_WORKSPACE_RETRACT_TYPE,
} from '@openheaders/core/protocol';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import {
  EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type MutationBatch,
  type MutationEnvelope,
  type MutatorContext,
  RULE_ENTITY_TYPE,
  type StateVector,
  setWorkspaceOrgResolver,
  workspaceListRowIdForMutation,
} from '@openheaders/core/sync';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import type { DaemonUserRecord, Rule } from '@openheaders/core/types';
import { holdCollections, holdWorkspace, readArrivalTrust } from '@openheaders/oracle/entity/arrival-trust-store';
import { ARRIVAL_TRUST_RPC_TYPES } from '@openheaders/oracle/rpc';
import { __resetMutationStreamBridgeForTests, setOracleHostHooks } from '@openheaders/oracle/sync';
import { __initGlobalSyncServiceForTests, disposeGlobal } from '@openheaders/oracle/sync/global-service';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  getAwarenessStoreForWorkspace,
  getOracleForCurrentWorkspace,
} from '@openheaders/oracle/sync/service';
import {
  bootstrap as bootstrapWorkspaceStore,
  bridgeExtensionWorkspaceSyncEngine,
  createWorkspace,
  listWorkspaces,
  __resetForTests as resetWorkspaceStore,
} from '@openheaders/oracle/workspace/extension-workspace-store';
import { queryAuditEntries, SqliteAuditLog } from '@openheaders/oracle-host-node/sync/sqlite-audit-log';
import type Database from 'better-sqlite3';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { WebSocket } from 'ws';
import { createAdminChannelHandlers } from '../../src/daemon/admin-channels';
import { type AdminMocks, createAdminMocks, readerOfWorkspaces } from '../../src/daemon/admin-mocks';
import { createAwarenessPeerFanOut } from '../../src/daemon/awareness-fan-out';
import { composePeerRpc } from '../../src/daemon/compose-peer-rpc';
import { offerWorkspaceRowsToUserPeers } from '../../src/daemon/grant-workspace-offer';
import { retractWorkspaceRowsFromUserPeers } from '../../src/daemon/grant-workspace-retract';
import { forwardMutationToWsPeers, setMutationForwarderWsServer } from '../../src/daemon/mutation-forwarder';
import { ADMIN_DENIED_MESSAGE, createPeerAdminRpc } from '../../src/daemon/peer-admin-rpc';
import { createFilteredPeerBroadcast, makeWorkspaceReadFilter } from '../../src/daemon/peer-read-filter';
import { createPeerWorkspaceLeaveRpc } from '../../src/daemon/peer-workspace-leave';
import { createPeerWorkspaceMembersRpc, workspaceMemberName } from '../../src/daemon/peer-workspace-members';
import { type OracleWsServer, startOracleWsServer } from '../../src/host-runtime/ws-server';
import { openSqliteDatabase } from '../../src/sync/sqlite-database';
import { createHostStorageFake } from './_host-storage-fake';

const IDENTITY = { role: 'desktop' as const, nodeId: 'host-node-1', agent: '@openheaders/desktop@test' };
const WS_ID = 'ws-rbac';

let server: OracleWsServer | null = null;
const clients: WebSocket[] = [];
let daemonOrgId = '';
let audits: ResolvedAuditEntry[] = [];
let auditDb: Database.Database;

async function freePort(): Promise<number> {
  return new Promise<number>((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const addr = probe.address();
      const port = typeof addr === 'object' && addr ? addr.port : 0;
      probe.close(() => resolve(port));
    });
  });
}

async function addUserWithGrant(name: string, role: 'editor' | 'viewer' | null): Promise<DaemonUserRecord> {
  const created = await createDaemonUser({ displayName: name });
  if (!created.ok) throw new Error('directory create failed');
  if (role !== null) {
    await grantWorkspaceRole({ principalId: created.record.principal.id, workspaceId: WS_ID, role });
  }
  return created.record;
}

async function connectAs(port: number, record: DaemonUserRecord, nodeId: string): Promise<WebSocket> {
  const device = await connectDeviceAs(port, record, nodeId);
  return device.client;
}

/** `connectAs` variant that also exposes the minted per-device token id. */
async function connectDeviceAs(
  port: number,
  record: DaemonUserRecord,
  nodeId: string,
): Promise<{ client: WebSocket; tokenId: string }> {
  const bound = await mintDaemonAuthToken({ label: `${record.user.displayName} device`, userId: record.user.id });
  return { client: await connectWithSecret(port, bound.secret, nodeId), tokenId: bound.record.id };
}

/** A welcomed socket riding the given token's secret. */
async function connectWithSecret(port: number, secret: string, nodeId: string): Promise<WebSocket> {
  const client = new WebSocket(`ws://127.0.0.1:${port}`);
  clients.push(client);
  await new Promise<void>((resolve, reject) => {
    client.once('open', () => resolve());
    client.once('error', reject);
  });
  const welcome = new Promise<{ accepted: boolean }>((resolve) => {
    client.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === SYNC_WELCOME_TYPE) resolve(msg);
    });
  });
  client.send(
    JSON.stringify({
      type: SYNC_HELLO_TYPE,
      protocolVersion: PROTOCOL_VERSION,
      role: 'extension',
      nodeId,
      workspaceId: WS_ID,
      agent: '@openheaders/extension@test',
      authToken: secret,
    }),
  );
  expect((await welcome).accepted).toBe(true);
  return client;
}

function makeRule(uid: string): Rule {
  return {
    schemaVersion: 5,
    uid,
    path: `rules/x/${uid}`,
    type: 'header',
    name: 'r',
    enabled: true,
    conditions: [{ uid: 'cnd00001', kind: 'url-pattern', urlPattern: 'https://openheaders.io/*' }],
    action: {
      requestHeaders: [{ uid: 'hmd00001', headerName: 'X-A', operation: 'set', value: '1' }],
      responseHeaders: [],
    },
  } as unknown as Rule;
}

function makeBatch(uid: string, ms: number): MutationBatch {
  const ctx: MutatorContext = {
    workspaceId: WS_ID,
    orgId: daemonOrgId,
    hlc: { physicalMs: ms, logical: 0, nodeId: 'ext-node-1' },
    surfaceId: 's',
    deviceId: 'peer-device',
  };
  return seedRule(makeRule(uid), ctx);
}

/** Send a batch and await its RPC response frame's payload. */
async function sendBatch(client: WebSocket, batch: MutationBatch): Promise<unknown> {
  const responded = new Promise<unknown>((resolve) => {
    client.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === `${SYNC_MUTATION_BATCH_TYPE}:response`) resolve(msg.payload);
    });
  });
  client.send(JSON.stringify({ type: SYNC_MUTATION_BATCH_TYPE, workspaceId: WS_ID, batch }));
  return responded;
}

beforeAll(() => {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
});

beforeEach(async () => {
  server = null;
  clients.length = 0;
  audits = [];
  // Dual sink — the array for in-test assertions, the SQLite log for
  // the slice-4 "denials land as queryable rows" leg (the same sink
  // shape the boot spine installs).
  auditDb = openSqliteDatabase(':memory:');
  const sqliteAudit = new SqliteAuditLog(auditDb);
  setAuditSink((entry) => {
    audits.push(entry);
    void sqliteAudit.append(entry);
  });
  setHostStorage(createHostStorageFake());
  const record = await ensureSyntheticIdentity({ hostKind: 'daemon', now: '2026-07-10T00:00:00.000Z' });
  daemonOrgId = record.org.id;
  // The ingest org filter reads the DAEMON's registry snapshot; hydrate
  // it so envelopes stamped with the daemon's org pass to the write gate.
  await refreshIdentitySnapshotFromHostStorage();
  __initSyncServiceForTests(WS_ID);
  __resetMutationStreamBridgeForTests();
});

afterEach(async () => {
  for (const client of clients) {
    try {
      client.close();
    } catch {
      // ignore
    }
  }
  clients.length = 0;
  await server?.close();
  server = null;
  __resetMutationStreamBridgeForTests();
  disposeSyncService();
  resetAuditSink();
  auditDb.close();
  clearIdentitySnapshot();
});

describe('RBAC at the gate — two users over real sockets', () => {
  it("an editor's batch applies end-to-end; a viewer's identical write is refused in its reply + audited", async () => {
    const editor = await addUserWithGrant('Alice', 'editor');
    const viewer = await addUserWithGrant('Bob', 'viewer');
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });

    const editorClient = await connectAs(port, editor, 'ext-editor');
    const viewerClient = await connectAs(port, viewer, 'ext-viewer');

    const editorRuleUid = 'aaaaaaaa';
    expect(await sendBatch(editorClient, makeBatch(editorRuleUid, 1_000))).toEqual({ ok: true });
    const oracle = getOracleForCurrentWorkspace();
    expect(oracle?.materializeOne(RULE_ENTITY_TYPE, editorRuleUid)).toBeDefined();
    const editorGate = audits.find((a) => a.capability === 'workspace.write' && a.actorUserId === editor.user.id);
    expect(editorGate?.decision.allow).toBe(true);

    const viewerRuleUid = 'bbbbbbbb';
    const viewerBatch = makeBatch(viewerRuleUid, 2_000);
    expect(await sendBatch(viewerClient, viewerBatch)).toEqual({
      ok: false,
      code: 'permission-denied',
      scopeId: WS_ID,
      capability: 'workspace.write',
      act: 'rule:create',
      workspaceId: WS_ID,
      reason: 'insufficient-workspace-role',
      mutationIds: viewerBatch.mutations.map((env) => env.mutationId),
    });
    expect(oracle?.materializeOne(RULE_ENTITY_TYPE, viewerRuleUid)).toBeFalsy();
    const viewerGate = audits.find((a) => a.capability === 'workspace.write' && a.actorUserId === viewer.user.id);
    expect(viewerGate?.decision).toEqual({ allow: false, reason: 'insufficient-workspace-role' });
    expect(viewerGate?.act).toBe('rule:create');
    // Deny never tears the socket down.
    expect(viewerClient.readyState).toBe(WebSocket.OPEN);
    expect(server.connectedCount()).toBe(2);

    // Slice 4 — the denied write is a QUERYABLE row in the durable
    // audit log, filtered exactly the way `ohd audit list
    // --decision deny` reads it, with the viewer as the actor.
    const deniedRows = queryAuditEntries(auditDb, { allow: false, capability: 'workspace.write' });
    expect(deniedRows.map((r) => r.actorUserId)).toContain(viewer.user.id);
    expect(deniedRows.map((r) => r.actorUserId)).not.toContain(editor.user.id);
    expect(deniedRows.find((r) => r.actorUserId === viewer.user.id)?.decision.reason).toBe(
      'insufficient-workspace-role',
    );
  });

  it('a no-grant user cannot write at all', async () => {
    const stranger = await addUserWithGrant('Mallory', null);
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });

    const client = await connectAs(port, stranger, 'ext-stranger');
    await sendBatch(client, makeBatch('cccccccc', 3_000));
    expect(getOracleForCurrentWorkspace()?.materializeOne(RULE_ENTITY_TYPE, 'cccccccc')).toBeFalsy();
    const gate = audits.find((a) => a.capability === 'workspace.write' && a.actorUserId === stranger.user.id);
    expect(gate?.decision).toEqual({ allow: false, reason: 'no-workspace-role-assignment' });
  });

  it("a no-grant user's catch-up gets an EMPTY SYNCED for the scope", async () => {
    const stranger = await addUserWithGrant('Mallory', null);
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });

    const client = await connectAs(port, stranger, 'ext-stranger');
    const synced = new Promise<{ workspaceId: string; stateVectorAfter: Record<string, unknown> }>((resolve) => {
      client.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_SYNCED_TYPE) resolve(msg);
      });
    });
    client.send(JSON.stringify({ type: SYNC_STATE_VECTOR_TYPE, workspaceId: WS_ID, perNodeMaxHlc: {} }));
    const frame = await synced;
    expect(frame.workspaceId).toBe(WS_ID);
    expect(frame.stateVectorAfter).toEqual({});
    const gate = audits.find((a) => a.capability === 'workspace.read' && a.actorUserId === stranger.user.id);
    expect(gate?.decision).toEqual({ allow: false, reason: 'no-workspace-role-assignment' });
    expect(gate?.act).toBe('workspace:read');
  });

  it('broadcastFrame + makeWorkspaceReadFilter deliver a workspace frame to the granted peer only', async () => {
    const viewer = await addUserWithGrant('Alice', 'viewer');
    const stranger = await addUserWithGrant('Mallory', null);
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });

    const viewerClient = await connectAs(port, viewer, 'ext-viewer');
    const strangerClient = await connectAs(port, stranger, 'ext-stranger');

    const strangerGot: string[] = [];
    strangerClient.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'test.rule' || msg.type === 'test.sentinel') strangerGot.push(msg.type);
    });
    const viewerGot = new Promise<Record<string, unknown>>((resolve) => {
      viewerClient.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'test.rule') resolve(msg);
      });
    });

    const filterPeer = await makeWorkspaceReadFilter(WS_ID, server.listConnectedPeers());
    server.broadcastFrame({ type: 'test.rule', workspaceId: WS_ID }, { filterPeer });
    // Unfiltered sentinel on the same ordered sockets: if the gate holds,
    // the stranger sees only the sentinel.
    const strangerSentinel = new Promise<void>((resolve) => {
      strangerClient.on('message', (raw) => {
        if (JSON.parse(raw.toString()).type === 'test.sentinel') resolve();
      });
    });
    server.broadcastFrame({ type: 'test.sentinel' });
    await viewerGot;
    await strangerSentinel;
    expect(strangerGot).toEqual(['test.sentinel']);
  });

  it('a revoked grant bites the next frame without reconnecting', async () => {
    const editor = await addUserWithGrant('Alice', 'editor');
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });

    const client = await connectAs(port, editor, 'ext-editor');
    await sendBatch(client, makeBatch('dddddddd', 4_000));
    expect(getOracleForCurrentWorkspace()?.materializeOne(RULE_ENTITY_TYPE, 'dddddddd')).toBeDefined();

    // Downgrade to viewer while the socket stays up — the per-frame
    // re-resolution must refuse the very next write.
    await grantWorkspaceRole({ principalId: editor.principal.id, workspaceId: WS_ID, role: 'viewer' });
    await sendBatch(client, makeBatch('eeeeeeee', 5_000));
    expect(getOracleForCurrentWorkspace()?.materializeOne(RULE_ENTITY_TYPE, 'eeeeeeee')).toBeFalsy();
    const deny = audits.find((a) => a.capability === 'workspace.write' && a.decision.allow === false);
    expect(deny?.actorUserId).toBe(editor.user.id);
    expect(deny?.decision.reason).toBe('insufficient-workspace-role');
  });
});

// ── Slice-2 leftovers: per-row `__global__` filtering + §9 presence ──

function makeGlobalRowEnvelope(mutationId: string, rowWorkspaceId: string, ms: number): MutationEnvelope {
  return {
    mutationId,
    hlc: { physicalMs: ms, logical: 0, nodeId: 'daemon-node' },
    origin: { surfaceId: 'sw', deviceId: 'daemon-device' },
    workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
    orgId: daemonOrgId,
    mutatorVersion: 1,
    body: {
      kind: 'addToSet',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACES_SET_PATH,
      itemId: rowWorkspaceId,
      item: { id: rowWorkspaceId, kind: 'team', name: rowWorkspaceId, orgId: daemonOrgId },
      orderKey: mutationId,
    },
  };
}

function makeGlobalActiveIdEnvelope(mutationId: string, activeWorkspaceId: string, ms: number): MutationEnvelope {
  return {
    mutationId,
    hlc: { physicalMs: ms, logical: 0, nodeId: 'daemon-node' },
    origin: { surfaceId: 'sw', deviceId: 'daemon-device' },
    workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
    orgId: daemonOrgId,
    mutatorVersion: 1,
    body: {
      kind: 'setField',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
      value: activeWorkspaceId,
    },
  };
}

function makePresenceState(instanceId: string): AwarenessState {
  return {
    identity: { instanceId, surfaceKind: 'workbench', appId: 'extension', labelContext: 'Workbench' },
    entityFocus: null,
    fieldFocus: null,
    dirtyFields: [],
    lastActivityHlc: { physicalMs: Date.now(), logical: 0, nodeId: 'ext-node' },
  };
}

/**
 * Run a `__global__` catch-up on `client` presenting `perNodeMaxHlc`
 * (empty = a cold peer); return the streamed envelopes' workspace
 * subjects.
 */
async function catchUpGlobalRows(client: WebSocket, perNodeMaxHlc: StateVector = {}): Promise<string[]> {
  const rows: string[] = [];
  const synced = new Promise<void>((resolve) => {
    client.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === SYNC_MUTATION_TYPE && msg.workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE) {
        rows.push(msg.envelope.body.itemId ?? msg.envelope.body.value);
      }
      if (msg.type === SYNC_SYNCED_TYPE && msg.workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE) resolve();
    });
  });
  client.send(
    JSON.stringify({ type: SYNC_STATE_VECTOR_TYPE, workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE, perNodeMaxHlc }),
  );
  await synced;
  return rows;
}

describe('per-row __global__ filtering + same-user presence — two users over real sockets', () => {
  afterEach(() => {
    disposeGlobal();
  });

  it("a directory user's __global__ catch-up streams only granted rows and pointer values", async () => {
    const globalLog = new InMemoryMutationLog();
    await globalLog.appendAll([
      makeGlobalRowEnvelope('m-row-a', 'ws-a', 1_000),
      makeGlobalRowEnvelope('m-row-b', 'ws-b', 2_000),
      makeGlobalActiveIdEnvelope('m-active-b', 'ws-b', 3_000),
      makeGlobalActiveIdEnvelope('m-active-a', 'ws-a', 4_000),
    ]);
    __initGlobalSyncServiceForTests({ log: globalLog });

    const granted = await createDaemonUser({ displayName: 'Alice' });
    if (!granted.ok) throw new Error('directory create failed');
    await grantWorkspaceRole({ principalId: granted.record.principal.id, workspaceId: 'ws-a', role: 'viewer' });

    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    const client = await connectAs(port, granted.record, 'ext-alice');

    // The `activeId` pointer naming the ungranted ws-b is hidden like
    // ws-b's row — the pointer must not reveal an ungranted id.
    expect(await catchUpGlobalRows(client)).toEqual(['ws-a', 'ws-a']);
  });

  it('the live __global__ delta plane fans a workspace-list row to granted peers only', async () => {
    const grantedUser = await addUserWithGrant('Alice', null);
    await grantWorkspaceRole({ principalId: grantedUser.principal.id, workspaceId: 'ws-a', role: 'viewer' });
    const stranger = await addUserWithGrant('Mallory', null);

    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    const grantedClient = await connectAs(port, grantedUser, 'ext-alice');
    const strangerClient = await connectAs(port, stranger, 'ext-mallory');

    const strangerGot: string[] = [];
    strangerClient.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === SYNC_MUTATION_TYPE || msg.type === 'test.sentinel') strangerGot.push(msg.type);
    });
    const grantedGot = new Promise<{ envelope: MutationEnvelope }>((resolve) => {
      grantedClient.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_MUTATION_TYPE) resolve(msg);
      });
    });

    const broadcast = createFilteredPeerBroadcast(() => server);
    const envelope = makeGlobalRowEnvelope('m-live-a', 'ws-a', 3_000);
    broadcast.enqueue(
      { type: SYNC_MUTATION_TYPE, workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE, envelope },
      EXTENSION_WORKSPACE_GLOBAL_SCOPE,
    );

    const strangerSentinel = new Promise<void>((resolve) => {
      strangerClient.on('message', (raw) => {
        if (JSON.parse(raw.toString()).type === 'test.sentinel') resolve();
      });
    });
    expect((await grantedGot).envelope.mutationId).toBe('m-live-a');
    server?.broadcastFrame({ type: 'test.sentinel' });
    await strangerSentinel;
    expect(strangerGot).toEqual(['test.sentinel']);
  });

  it("presence is stamped at ingest and reaches the same user's other device — never the origin device or another user", async () => {
    const alice = await addUserWithGrant('Alice', 'viewer');
    const bob = await addUserWithGrant('Bob', 'viewer');

    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    const aliceDevice1 = await connectDeviceAs(port, alice, 'ext-alice-1');
    const aliceDevice2 = await connectDeviceAs(port, alice, 'ext-alice-2');
    const bobDevice = await connectDeviceAs(port, bob, 'ext-bob');

    // Device 1 publishes its presence into the hub.
    const ingested = new Promise<void>((resolve) => {
      aliceDevice1.client.on('message', (raw) => {
        if (JSON.parse(raw.toString()).type === `${SYNC_AWARENESS_PRESENCE_TYPE}:response`) resolve();
      });
    });
    const rowsBeforePresence = audits.length;
    aliceDevice1.client.send(
      JSON.stringify({
        type: SYNC_AWARENESS_PRESENCE_TYPE,
        workspaceId: WS_ID,
        presence: [makePresenceState('inst-alice-1')],
      }),
    );
    await ingested;
    expect(audits.slice(rowsBeforePresence).map((a) => [a.actorUserId, a.capability, a.act])).toEqual([
      [alice.user.id, 'workspace.read', 'workspace:read'],
    ]);

    // Stamp-at-ingest: the hub's store row carries the credential's
    // user + device, regardless of what the frame claimed.
    const stored = getAwarenessStoreForWorkspace(WS_ID)?.list() ?? [];
    expect(stored).toHaveLength(1);
    expect(stored[0].identity.userId).toBe(alice.user.id);
    expect(stored[0].identity.deviceId).toBe(aliceDevice1.tokenId);

    // Fan the canonical set out per peer — the boot spine's hook shape.
    const collect = (socket: WebSocket): string[][] => {
      const frames: string[][] = [];
      socket.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_AWARENESS_PRESENCE_TYPE) {
          frames.push((msg.presence as AwarenessState[]).map((s) => s.identity.instanceId));
        }
      });
      return frames;
    };
    const originFrames = collect(aliceDevice1.client);
    const bobFrames = collect(bobDevice.client);
    const device2Frame = new Promise<AwarenessState[]>((resolve) => {
      aliceDevice2.client.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_AWARENESS_PRESENCE_TYPE) resolve(msg.presence);
      });
    });

    const fanOut = createAwarenessPeerFanOut(() => server);
    fanOut.enqueue(WS_ID, stored);

    const relayed = await device2Frame;
    expect(relayed.map((s) => s.identity.instanceId)).toEqual(['inst-alice-1']);
    expect(relayed[0].identity.userId).toBe(alice.user.id);

    // Ordered sentinel proves the negative legs: the origin device and
    // Bob saw no presence frame by the time the sentinel landed.
    const sentinels = [aliceDevice1.client, bobDevice.client].map(
      (socket) =>
        new Promise<void>((resolve) => {
          socket.on('message', (raw) => {
            if (JSON.parse(raw.toString()).type === 'test.sentinel') resolve();
          });
        }),
    );
    server?.broadcastFrame({ type: 'test.sentinel' });
    await Promise.all(sentinels);
    expect(originFrames).toEqual([]);
    expect(bobFrames).toEqual([]);
  });
});

// ── Peer admin plane — gated `oh.daemon.*` over real sockets ────────

/** Send one RPC frame and await its `<type>:response` twin. */
async function callOverWire(
  client: WebSocket,
  message: Record<string, unknown>,
): Promise<{ payload?: Record<string, unknown>; __error?: string }> {
  const response = new Promise<{ payload?: Record<string, unknown>; __error?: string }>((resolve) => {
    client.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === `${String(message.type)}:response`) resolve(msg);
    });
  });
  client.send(JSON.stringify(message));
  return response;
}

/** Connect a peer riding an UNBOUND token — resolves to the operator. */
async function connectOperator(port: number, nodeId: string): Promise<WebSocket> {
  const minted = await mintDaemonAuthToken({ label: 'operator device' });
  const client = new WebSocket(`ws://127.0.0.1:${port}`);
  clients.push(client);
  await new Promise<void>((resolve, reject) => {
    client.once('open', () => resolve());
    client.once('error', reject);
  });
  const welcome = new Promise<{ accepted: boolean }>((resolve) => {
    client.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === SYNC_WELCOME_TYPE) resolve(msg);
    });
  });
  client.send(
    JSON.stringify({
      type: SYNC_HELLO_TYPE,
      protocolVersion: PROTOCOL_VERSION,
      role: 'web',
      nodeId,
      workspaceId: WS_ID,
      agent: '@openheaders/web@test',
      authToken: minted.secret,
    }),
  );
  expect((await welcome).accepted).toBe(true);
  return client;
}

async function startServerWithAdminPlane(port: number, mocks?: AdminMocks): Promise<OracleWsServer> {
  // Composed like the boot spine: the gated admin plane plus the
  // self-service leave verb (QD).
  const adminRpc = createPeerAdminRpc({
    channels: createAdminChannelHandlers({
      mocks,
      pairing: createDaemonPairingService(),
      peerExecute: {
        read: async () => ({ remote: false, hostKind: 'daemon' as const }),
        setRemote: async () => undefined,
      },
      getBoundPort: () => port,
      getWsServer: () => server,
      queryAudit: (filter) => queryAuditEntries(auditDb, filter),
      license: {
        getSnapshot: () => ({ status: 'unlicensed' as const }),
        getInstalledText: async () => null,
        install: async () => ({ ok: false as const, error: 'not under test' }),
        remove: async () => ({ ok: true as const, snapshot: { status: 'unlicensed' as const } }),
        reload: async () => ({ status: 'unlicensed' as const }),
        dispose: () => undefined,
      },
      cliProvision: {
        status: async () => ({
          configPath: '/dev/null',
          state: 'unconfigured' as const,
          binaryInstalled: false,
          hostPlatform: 'linux',
        }),
        provision: async () => ({ ok: false as const, error: 'not under test' }),
      },
      proxyTrust: {
        status: async () => ({ ca: null, stores: [], changes: [], systemKeychainTrustSupported: false }),
        install: async () => ({ ok: false as const, error: 'not under test' }),
        remove: async () => ({ ok: true, results: [] }),
        helperState: async () => ({ present: false, available: false, registration: null }),
        helperRegister: async () => ({ ok: false as const, error: 'not under test' }),
        helperUnregister: async () => ({ ok: false as const, error: 'not under test' }),
        helperOpenLoginItems: async () => ({ ok: false as const, error: 'not under test' }),
      },
      proxyCapture: {
        status: async () => ({
          running: false,
          boundPort: null,
          port: 8138,
          scopePatterns: [],
          caPresent: false,
          lastError: null,
        }),
        start: async () => ({ ok: false as const, error: 'not under test' }),
        stop: async () => ({ ok: true as const }),
        setScope: async () => ({ ok: false as const, error: 'not under test' }),
      },
      workspaceTreeDispatch: async () => ({ ok: false, error: 'not under test' }),
    }),
  });
  const peerRpc = composePeerRpc(
    adminRpc,
    createPeerWorkspaceLeaveRpc({ getWsServer: () => server }),
    createPeerWorkspaceMembersRpc({ getWsServer: () => server }),
  );
  return startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY, peerRpc });
}

describe('peer admin plane — gated oh.daemon.* over real sockets', () => {
  afterEach(() => {
    resetWorkspaceStore();
  });

  it('an operator peer administers the directory end-to-end; the probe answers admin without an audit row', async () => {
    // A2: the create channel mandates an initial grant, so the rig
    // needs a live workspace for the admission to grant against.
    await bootstrapWorkspaceStore({ seedOnEmpty: true });
    const seededWorkspaceId = listWorkspaces()[0].id;
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');

    // The HELLO admission gate stamps its own row per connect, under
    // the distinct `daemon.admission` vocabulary — never `daemon.admin`
    // (report surfaces label it "admission", not enforcement).
    expect(audits.filter((a) => a.capability === 'daemon.admission' && a.decision.allow).length).toBe(1);
    const baseline = audits.filter((a) => a.capability === 'daemon.admin').length;
    expect(baseline).toBe(0);
    const probe = await callOverWire(operator, { type: 'oh.daemon.admin.status' });
    // The probe names the calling subject — here the operator's own
    // synthetic identity — so the served tab can say who is signed in.
    expect(probe.payload?.admin).toBe(true);
    expect((probe.payload?.user as { displayName?: string } | undefined)?.displayName).toBeTruthy();
    // The probe is a visibility question, not an enforcement decision.
    expect(audits.filter((a) => a.capability === 'daemon.admin').length).toBe(baseline);

    const created = await callOverWire(operator, {
      type: 'oh.daemon.users.create',
      displayName: 'Carol',
      grants: [{ workspaceId: seededWorkspaceId, role: 'viewer' }],
    });
    expect(created.payload?.ok).toBe(true);
    const listed = await callOverWire(operator, { type: 'oh.daemon.users.list' });
    const users = listed.payload?.users as Array<{ displayName: string; userId: string; mayCreateWorkspaces: boolean }>;
    expect(users.map((u) => u.displayName)).toContain('Carol');

    // The workspace.create grant toggles over the wire and round-trips
    // through the list projection (fresh directory users start without).
    const carol = users.find((u) => u.displayName === 'Carol');
    expect(carol?.mayCreateWorkspaces).toBe(false);
    const granted = await callOverWire(operator, {
      type: 'oh.daemon.users.setCreateWorkspaces',
      userId: carol?.userId,
      allowed: true,
    });
    expect(granted.payload).toEqual({ ok: true, updated: true });
    const relisted = await callOverWire(operator, { type: 'oh.daemon.users.list' });
    const relistedUsers = relisted.payload?.users as Array<{ displayName: string; mayCreateWorkspaces: boolean }>;
    expect(relistedUsers.find((u) => u.displayName === 'Carol')?.mayCreateWorkspaces).toBe(true);

    // Every enforcement decision is audited as the operator.
    const record = await ensureSyntheticIdentity({ hostKind: 'daemon' });
    const allows = audits.filter((a) => a.capability === 'daemon.admin' && a.decision.allow);
    expect(allows.length).toBe(baseline + 4);
    expect(new Set(allows.map((a) => a.actorUserId))).toEqual(new Set([record.user.id]));
  });

  it('a directory user granted daemon.admin administers over the wire — and still reads no workspace they lack a grant on', async () => {
    // The claims-mapping seam (the front-door plan §4.4): the whole
    // point of the slice is that this peer needs no operator token.
    const bob = await addUserWithGrant('Bob', null);
    await setDaemonUserDaemonAdmin(bob.user.id, true);
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const client = await connectAs(port, bob, 'ext-bob');

    const probe = await callOverWire(client, { type: 'oh.daemon.admin.status' });
    expect(probe.payload).toEqual({ admin: true, user: { displayName: 'Bob', email: null } });

    const listed = await callOverWire(client, { type: 'oh.daemon.users.list' });
    expect(listed.__error).toBeUndefined();
    const users = listed.payload?.users as Array<{ displayName: string; isDaemonAdmin: boolean }>;
    expect(users.find((u) => u.displayName === 'Bob')?.isDaemonAdmin).toBe(true);

    // The enforcement row is stamped as Bob, allowed — no operator anywhere.
    const allow = audits.find((a) => a.capability === 'daemon.admin' && a.decision.allow);
    expect(allow?.actorUserId).toBe(bob.user.id);

    // …and administering the box is NOT workspace access. Bob holds no
    // WRA, so the resolver still denies the read (§4.4 / O5).
    const snapshot = await resolveDaemonPeerIdentitySnapshot(bob.user.id);
    expect(snapshot?.localAdmin).toBeUndefined();
    expect(hasCapability(snapshot, 'workspace.read', { workspaceId: WS_ID })).toEqual({
      allow: false,
      reason: 'no-workspace-role-assignment',
    });
    // Nor is it the operator plane — the vault reveal and the global
    // `activeId` write stay behind `daemon.operator` (§4.4 / O6).
    expect(hasCapability(snapshot, 'daemon.operator')).toEqual({ allow: false, reason: 'not-daemon-operator' });
  });

  it('an admin’s token that names no user is the admin’s own; the operator’s is bound to no one', async () => {
    const bob = await addUserWithGrant('Bob', null);
    await setDaemonUserDaemonAdmin(bob.user.id, true);
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const admin = await connectAs(port, bob, 'ext-bob');
    const operator = await connectOperator(port, 'web-operator');

    const adminsOwn = await callOverWire(admin, { type: 'oh.daemon.tokens.mint', label: 'made by an admin' });
    expect(adminsOwn.payload?.ok).toBe(true);
    const operators = await callOverWire(operator, { type: 'oh.daemon.tokens.mint', label: 'made by the operator' });
    expect(operators.payload?.ok).toBe(true);

    const listed = await callOverWire(operator, { type: 'oh.daemon.tokens.list' });
    const rows = listed.payload?.tokens as Array<{ id: string; userId?: string }>;
    expect(rows.find((row) => row.id === adminsOwn.payload?.tokenId)?.userId).toBe(bob.user.id);
    const operatorsRow = rows.find((row) => row.id === operators.payload?.tokenId);
    expect(operatorsRow).toBeDefined();
    expect(operatorsRow?.userId).toBeUndefined();
  });

  it('an administrator reads every running mock and stops any; a mock’s address is said only where they may read its workspace', async () => {
    // John administers the server and may read `WS_ID` alone.
    const john = await addUserWithGrant('John Doe', 'viewer');
    await setDaemonUserDaemonAdmin(john.user.id, true);
    const address = 'https://mocks.openheaders.io';
    const running: RunningMockWire[] = [
      {
        workspaceId: WS_ID,
        mockUid: 'mock-1',
        name: 'Notes',
        port: 443,
        addresses: ['mocks.openheaders.io'],
        address: `${address}/notes-7f3k9q2m`,
        startedAt: 1,
      },
      {
        workspaceId: 'ws-other',
        mockUid: 'mock-2',
        name: 'Billing',
        port: 443,
        addresses: ['mocks.openheaders.io'],
        address: `${address}/billing-k2m8x4pd`,
        startedAt: 2,
      },
    ];
    const stopped: string[] = [];
    const port = await freePort();
    server = await startServerWithAdminPlane(
      port,
      createAdminMocks({
        address,
        stated: true,
        door: {
          listAll: () => running,
          handedBy: (_workspaceId, mockUid) => (mockUid === 'mock-1' ? john.user.id : 'someone-else'),
          callCount: () => 3,
          stop: async (workspaceId, mockUid) => {
            stopped.push(`${workspaceId} ${mockUid}`);
            return true;
          },
        },
        readerOf: readerOfWorkspaces,
      }),
    );
    const client = await connectAs(port, john, 'web-john');

    const listed = await callOverWire(client, { type: 'oh.daemon.mocks.list' });
    expect(listed.payload).toEqual({
      address,
      stated: true,
      mocks: [
        {
          workspaceId: WS_ID,
          mockUid: 'mock-1',
          name: 'Notes',
          address: `${address}/notes-7f3k9q2m`,
          valuesBy: { userId: john.user.id, you: true },
          startedAt: 1,
          calls: 3,
        },
        {
          workspaceId: 'ws-other',
          mockUid: 'mock-2',
          name: 'Billing',
          valuesBy: { userId: 'someone-else', you: false },
          startedAt: 2,
          calls: 3,
        },
      ],
    });

    // Stop is the plane's own act: the workspace is not his to read, and the mock is his to stop.
    const stop = await callOverWire(client, {
      type: 'oh.daemon.mocks.stop',
      workspaceId: 'ws-other',
      mockUid: 'mock-2',
    });
    expect(stop.payload).toEqual({ ok: true, stopped: true });
    expect(stopped).toEqual(['ws-other mock-2']);

    // One who administers nothing is refused both, as every admin channel refuses.
    const jane = await addUserWithGrant('Jane Doe', 'viewer');
    const janeClient = await connectAs(port, jane, 'web-jane');
    expect((await callOverWire(janeClient, { type: 'oh.daemon.mocks.list' })).__error).toBe(ADMIN_DENIED_MESSAGE);
    const refused = await callOverWire(janeClient, {
      type: 'oh.daemon.mocks.stop',
      workspaceId: WS_ID,
      mockUid: 'mock-1',
    });
    expect(refused.__error).toBe(ADMIN_DENIED_MESSAGE);
    expect(stopped).toEqual(['ws-other mock-2']);
  });

  it('the setDaemonAdmin channel refuses to demote the last admin, with its typed reason', async () => {
    const bob = await addUserWithGrant('Bob', null);
    await setDaemonUserDaemonAdmin(bob.user.id, true);
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const client = await connectAs(port, bob, 'ext-bob');

    const refused = await callOverWire(client, {
      type: 'oh.daemon.users.setDaemonAdmin',
      userId: bob.user.id,
      allowed: false,
    });
    expect(refused.payload?.ok).toBe(false);
    expect(refused.payload?.reason).toBe('last-daemon-admin');

    // Promote a second admin and the same call goes through.
    const carol = await addUserWithGrant('Carol', null);
    const promoted = await callOverWire(client, {
      type: 'oh.daemon.users.setDaemonAdmin',
      userId: carol.user.id,
      allowed: true,
    });
    expect(promoted.payload).toEqual({ ok: true, updated: true });
    const stepDown = await callOverWire(client, {
      type: 'oh.daemon.users.setDaemonAdmin',
      userId: bob.user.id,
      allowed: false,
    });
    expect(stepDown.payload).toEqual({ ok: true, updated: true });

    // Revocation bites the very next frame — no cached snapshot.
    const after = await callOverWire(client, { type: 'oh.daemon.users.list' });
    expect(after.__error).toBe(ADMIN_DENIED_MESSAGE);
  });

  it("a directory user's admin call is denied in-band with the uniform message, audited, and queryable; the probe answers false silently", async () => {
    const viewer = await addUserWithGrant('Bob', 'viewer');
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const client = await connectAs(port, viewer, 'ext-bob');

    const baseline = audits.filter((a) => a.capability === 'daemon.admin').length;
    const probe = await callOverWire(client, { type: 'oh.daemon.admin.status' });
    expect(probe.payload).toEqual({ admin: false, user: { displayName: 'Bob', email: null } });
    // Probe deny is silent — a directory user's every connect would
    // otherwise bury real deny rows in noise.
    expect(audits.filter((a) => a.capability === 'daemon.admin').length).toBe(baseline);

    const denied = await callOverWire(client, { type: 'oh.daemon.users.list' });
    expect(denied.__error).toBe(ADMIN_DENIED_MESSAGE);
    expect(denied.payload).toBeUndefined();
    // Deny never tears the socket down.
    expect(client.readyState).toBe(WebSocket.OPEN);

    const deny = audits.find((a) => a.capability === 'daemon.admin' && !a.decision.allow);
    expect(deny?.actorUserId).toBe(viewer.user.id);
    expect(deny?.decision.reason).toBe('not-daemon-admin');
    // Slice-4 posture holds: the deny is a QUERYABLE audit row.
    const rows = queryAuditEntries(auditDb, { allow: false, capability: 'daemon.admin' });
    expect(rows.map((r) => r.actorUserId)).toContain(viewer.user.id);
  });

  it('telemetry consumer verbs ride the same daemon.admin gate — a directory user is denied, an operator reaches the inventory', async () => {
    const viewer = await addUserWithGrant('Bob', 'viewer');
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');
    const viewerClient = await connectAs(port, viewer, 'ext-bob');

    // The telemetry attach path (tab inventory, Debug-mode arming) is
    // admin-plane surface: a non-admin authenticated peer must not be
    // able to enumerate or arm another browser's streams over the wire.
    const deniedTabs = await callOverWire(viewerClient, { type: 'oh.daemon.telemetry.tabs.list' });
    expect(deniedTabs.__error).toBe(ADMIN_DENIED_MESSAGE);
    expect(deniedTabs.payload).toBeUndefined();
    const deniedDebug = await callOverWire(viewerClient, {
      type: 'oh.daemon.telemetry.debug.control',
      nodeId: 'ext-bob',
      command: 'status',
    });
    expect(deniedDebug.__error).toBe(ADMIN_DENIED_MESSAGE);

    const allowed = await callOverWire(operator, { type: 'oh.daemon.telemetry.tabs.list' });
    expect(allowed.payload).toEqual({ peers: [] });
  });

  it('an operator deactivates a connected directory user over the wire — tokens revoked, live socket evicted', async () => {
    const viewer = await addUserWithGrant('Bob', 'viewer');
    const port = await freePort();
    const rig = await startServerWithAdminPlane(port);
    server = rig;
    const operator = await connectOperator(port, 'web-operator');
    const viewerClient = await connectAs(port, viewer, 'ext-bob');

    const closed = new Promise<void>((resolve) => {
      viewerClient.once('close', () => resolve());
    });
    const result = await callOverWire(operator, { type: 'oh.daemon.users.deactivate', userId: viewer.user.id });
    expect(result.payload?.ok).toBe(true);
    await closed;
    // The client-side close can land before the server's own close
    // bookkeeping runs — the count converges, it isn't ordered.
    await vi.waitFor(() => expect(rig.connectedCount()).toBe(1));
  });

  it('an operator revokes a browser sign-in over the wire — the device it approved is revoked with it, both live sockets evicted, no other token of the person touched', async () => {
    const bob = await addUserWithGrant('Bob', 'viewer');
    const expiresAt = Date.now() + 60_000;
    const signIn = await mintDaemonAuthToken({ label: 'Bob sign-in', userId: bob.user.id, kind: 'session', expiresAt });
    const device = await mintDaemonClientSession({
      clientId: DAEMON_CLI_CLIENT_ID,
      userId: bob.user.id,
      label: 'Bob approved device',
      expiresAt,
      approvedByTokenId: signIn.record.id,
    });
    if (device === null) throw new Error('mint refused');
    const port = await freePort();
    const rig = await startServerWithAdminPlane(port);
    server = rig;
    const operator = await connectOperator(port, 'web-operator');
    const tab = await connectWithSecret(port, signIn.secret, 'web-bob');
    const approved = await connectWithSecret(port, device.secret, 'cli-bob');
    const untouched = await connectAs(port, bob, 'ext-bob');

    const closed = Promise.all(
      [tab, approved].map((client) => new Promise<void>((resolve) => client.once('close', () => resolve()))),
    );
    const result = await callOverWire(operator, { type: 'oh.daemon.tokens.revoke', tokenId: signIn.record.id });
    expect(result.payload?.ok).toBe(true);
    await closed;
    await vi.waitFor(() => expect(rig.connectedCount()).toBe(2));
    expect(untouched.readyState).toBe(WebSocket.OPEN);

    const listed = await callOverWire(operator, { type: 'oh.daemon.tokens.list' });
    const rows = listed.payload?.tokens as Array<Record<string, unknown>>;
    expect(rows.find((r) => r.label === 'Bob sign-in')?.revokedAt).not.toBeNull();
    expect(rows.find((r) => r.label === 'Bob approved device')?.revokedAt).not.toBeNull();
    expect(rows.find((r) => r.label === 'Bob device')?.revokedAt).toBeNull();
    // Which client a session was issued to, and who approved it, stay in the ledger.
    expect(rows.every((r) => !('issuedToClientId' in r) && !('approvedByTokenId' in r))).toBe(true);
  });

  it('tokens.list projects the ledger to an operator — revoked rows kept, hash excluded; a directory user gets the uniform deny', async () => {
    const viewer = await addUserWithGrant('Bob', 'viewer');
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');
    const viewerClient = await connectAs(port, viewer, 'ext-bob');

    // Mint-then-revoke over the wire so the projection carries a
    // revoked row beside the two live connection tokens.
    const minted = await callOverWire(operator, { type: 'oh.daemon.tokens.mint', label: 'retired device' });
    expect(minted.payload?.ok).toBe(true);
    const revoked = await callOverWire(operator, { type: 'oh.daemon.tokens.revoke', tokenId: minted.payload?.tokenId });
    expect(revoked.payload?.ok).toBe(true);

    const listed = await callOverWire(operator, { type: 'oh.daemon.tokens.list' });
    const rows = listed.payload?.tokens as Array<Record<string, unknown>>;
    expect(rows.map((r) => r.label)).toEqual(
      expect.arrayContaining(['operator device', 'Bob device', 'retired device']),
    );
    const retired = rows.find((r) => r.label === 'retired device');
    expect(retired?.revokedAt).not.toBeNull();
    const bobRow = rows.find((r) => r.label === 'Bob device');
    expect(bobRow?.userId).toBe(viewer.user.id);
    // The secret hash never crosses the projection.
    expect(rows.every((r) => !('tokenHash' in r))).toBe(true);
    // Kind crosses it: wire mints are operator apiTokens; a session
    // mint projects as session so surfaces can group without sniffing.
    expect(retired?.kind).toBe('apiToken');
    await mintDaemonAuthToken({ label: 'sso:bob@openheaders.io', userId: viewer.user.id, kind: 'session' });
    const relisted = await callOverWire(operator, { type: 'oh.daemon.tokens.list' });
    const relistedRows = relisted.payload?.tokens as Array<Record<string, unknown>>;
    expect(relistedRows.find((r) => r.label === 'sso:bob@openheaders.io')?.kind).toBe('session');

    const denied = await callOverWire(viewerClient, { type: 'oh.daemon.tokens.list' });
    expect(denied.__error).toBe(ADMIN_DENIED_MESSAGE);
    expect(denied.payload).toBeUndefined();
  });

  it('tokens.list hands on what each client said of itself at its HELLO, and nothing for a token no client presented', async () => {
    const john = await addUserWithGrant('John Doe', 'viewer');
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');
    await connectAs(port, john, 'ext-john');
    const never = await mintDaemonAuthToken({ label: 'never presented' });

    const listed = await callOverWire(operator, { type: 'oh.daemon.tokens.list' });
    const rows = listed.payload?.tokens as Array<Record<string, unknown>>;
    const rowOf = (label: string) => rows.find((r) => r.label === label);
    const said = (kind: string) => ({ kind, version: 'test', saidAt: expect.any(Number) });
    expect(rowOf('operator device')?.client).toEqual(said('web'));
    expect(rowOf('John Doe device')?.client).toEqual(said('extension'));
    expect(rowOf('never presented')?.id).toBe(never.record.id);
    expect(rowOf('never presented')).not.toHaveProperty('client');
  });

  it('audit.query projects the log to an operator — filters, distinguishable admission rows, keyset pages; a directory user gets the uniform deny', async () => {
    const viewer = await addUserWithGrant('Bob', 'viewer');
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');
    const viewerClient = await connectAs(port, viewer, 'ext-bob');

    // Mint an enforcement deny row: the viewer touches an admin channel.
    const denied = await callOverWire(viewerClient, { type: 'oh.daemon.users.list' });
    expect(denied.__error).toBe(ADMIN_DENIED_MESSAGE);

    // Deny-filtered query, the way the console's Decision=Deny filter
    // reads it — the viewer's enforcement deny is a queryable row.
    const denyPage = await callOverWire(operator, {
      type: 'oh.daemon.audit.query',
      allow: false,
      capability: 'daemon.admin',
    });
    const denyRows = denyPage.payload?.entries as Array<{ actorUserId: string; decision: { reason?: string } }>;
    expect(denyRows.map((r) => r.actorUserId)).toContain(viewer.user.id);
    expect(denyRows.find((r) => r.actorUserId === viewer.user.id)?.decision.reason).toBe('not-daemon-admin');

    // The two connects each stamped a `daemon.admission` allow —
    // present and distinguishable from enforcement by capability alone.
    const admissionPage = await callOverWire(operator, {
      type: 'oh.daemon.audit.query',
      capability: 'daemon.admission',
    });
    const admissionRows = admissionPage.payload?.entries as Array<{
      id: string;
      actorUserId: string;
      capability: string;
      decision: { allow: boolean };
    }>;
    expect(admissionRows.length).toBe(2);
    expect(admissionRows.every((r) => r.decision.allow)).toBe(true);
    expect(admissionRows.map((r) => r.actorUserId)).toContain(viewer.user.id);

    // Actor filter parity with `ohd audit --actor`.
    const actorPage = await callOverWire(operator, {
      type: 'oh.daemon.audit.query',
      actorUserId: viewer.user.id,
    });
    const actorRows = actorPage.payload?.entries as Array<{ actorUserId: string }>;
    expect(actorRows.length).toBeGreaterThan(0);
    expect(actorRows.every((r) => r.actorUserId === viewer.user.id)).toBe(true);

    // A search: the text is looked for in a row's own IDs, case ignored,
    // a value named is matched whole, and every answer says the server
    // narrows by one.
    const textPage = await callOverWire(operator, {
      type: 'oh.daemon.audit.query',
      search: { text: viewer.user.id.toUpperCase() },
    });
    const textRows = textPage.payload?.entries as Array<{ actorUserId: string }>;
    expect(textRows.length).toBeGreaterThan(0);
    expect(textRows.every((r) => r.actorUserId === viewer.user.id)).toBe(true);
    expect(textPage.payload?.searchable).toBe(true);
    const namedPage = await callOverWire(operator, {
      type: 'oh.daemon.audit.query',
      search: { text: 'no row holds this text', allows: [false] },
    });
    const namedRows = namedPage.payload?.entries as Array<{ decision: { allow: boolean } }>;
    expect(namedRows.length).toBeGreaterThan(0);
    expect(namedRows.every((r) => !r.decision.allow)).toBe(true);
    expect(actorPage.payload?.searchable).toBe(true);

    // Keyset pagination: limit=1 pages walk the full result set with no
    // loss and no repeats, then the cursor drains to null.
    const seen: string[] = [];
    let after: Record<string, unknown> | null = null;
    for (;;) {
      const page = await callOverWire(operator, {
        type: 'oh.daemon.audit.query',
        capability: 'daemon.admission',
        limit: 1,
        ...(after ? { after } : {}),
      });
      const entries = page.payload?.entries as Array<{ id: string }>;
      seen.push(...entries.map((e) => e.id));
      after = (page.payload?.nextCursor as Record<string, unknown> | null) ?? null;
      if (after === null) break;
    }
    expect(seen).toEqual(admissionRows.map((r) => r.id));
    expect(new Set(seen).size).toBe(seen.length);

    // A directory user's query gets the plane's uniform deny.
    const deniedQuery = await callOverWire(viewerClient, { type: 'oh.daemon.audit.query' });
    expect(deniedQuery.__error).toBe(ADMIN_DENIED_MESSAGE);
    expect(deniedQuery.payload).toBeUndefined();
  });

  it('an unowned oh.daemon.* channel stays silently ignored', async () => {
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');

    const got: string[] = [];
    operator.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (typeof msg.type === 'string' && msg.type.endsWith(':response')) got.push(msg.type);
    });
    operator.send(JSON.stringify({ type: 'oh.daemon.nonexistent' }));
    const probe = await callOverWire(operator, { type: 'oh.daemon.admin.status' });
    expect(probe.payload?.admin).toBe(true);
    expect(got).toEqual(['oh.daemon.admin.status:response']);
  });
});

// ── Trust at arrival — a peer never grants ──────────────────────────

describe('trust at arrival — a peer’s frame of the four channels, over real sockets', () => {
  afterEach(() => {
    setOracleHostHooks({});
  });

  it('is answered by nobody, even the operator’s, and the record stands', async () => {
    // A device a person is at, holding a workspace a join brought it.
    setOracleHostHooks({ keepsArrivalTrust: true });
    await holdWorkspace(WS_ID);
    await holdCollections(WS_ID, ['col00001']);
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');

    const got: string[] = [];
    operator.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (typeof msg.type === 'string' && msg.type.endsWith(':response')) got.push(msg.type);
    });
    for (const type of ARRIVAL_TRUST_RPC_TYPES) {
      operator.send(JSON.stringify({ type, workspaceId: WS_ID, uid: 'col00001' }));
    }
    const probe = await callOverWire(operator, { type: 'oh.daemon.admin.status' });
    expect(probe.payload?.admin).toBe(true);
    expect(got).toEqual(['oh.daemon.admin.status:response']);
    expect(await readArrivalTrust(WS_ID)).toEqual({ workspaceHeld: true, heldCollections: ['col00001'] });
  });
});

// ── Slice 3 — grant-time workspace offer to connected sockets ───────

describe('grant-time workspace offer — a zero-grant peer learns a granted workspace live', () => {
  afterEach(() => {
    setWorkspaceOrgResolver(null);
    disposeGlobal();
    resetWorkspaceStore();
  });

  it("an operator grant over the admin plane replays the workspace row to the granted user's open socket only", async () => {
    __initGlobalSyncServiceForTests({ log: new InMemoryMutationLog() });
    // The boot spine installs this in production; without it the
    // `__global__` envelopes stamp the pre-bootstrap sentinel org and
    // the delta stream's org filter drops them.
    setWorkspaceOrgResolver(() => daemonOrgId);
    await bootstrapWorkspaceStore({ seedOnEmpty: true });
    await bridgeExtensionWorkspaceSyncEngine();
    const team = await createWorkspace({ name: 'Team A', kind: 'team' });

    const alice = await addUserWithGrant('Alice', null);
    const mallory = await addUserWithGrant('Mallory', null);
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');
    const aliceClient = await connectAs(port, alice, 'ext-alice');
    const malloryClient = await connectAs(port, mallory, 'ext-mallory');

    const malloryGot: string[] = [];
    malloryClient.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === SYNC_MUTATION_TYPE || msg.type === 'test.sentinel') malloryGot.push(msg.type);
    });
    const aliceRow = new Promise<MutationEnvelope>((resolve) => {
      aliceClient.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_MUTATION_TYPE && msg.workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE) {
          resolve(msg.envelope);
        }
      });
    });

    const granted = await callOverWire(operator, {
      type: 'oh.daemon.users.grant',
      userId: alice.user.id,
      workspaceId: team.id,
      role: 'viewer',
    });
    expect(granted.payload?.ok).toBe(true);

    expect(workspaceListRowIdForMutation(await aliceRow)).toBe(team.id);
    const malSentinel = new Promise<void>((resolve) => {
      malloryClient.on('message', (raw) => {
        if (JSON.parse(raw.toString()).type === 'test.sentinel') resolve();
      });
    });
    server.broadcastFrame({ type: 'test.sentinel' });
    await malSentinel;
    expect(malloryGot).toEqual(['test.sentinel']);
  });

  it('the offer re-judges the fresh snapshot: no grant, a deactivated user, or no connected peer ⇒ nothing rides', async () => {
    const globalLog = new InMemoryMutationLog();
    await globalLog.appendAll([makeGlobalRowEnvelope('m-row-a', 'ws-a', 1_000)]);
    __initGlobalSyncServiceForTests({ log: globalLog });

    const alice = await addUserWithGrant('Alice', null);
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    const aliceClient = await connectAs(port, alice, 'ext-alice');
    const aliceGot: string[] = [];
    aliceClient.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === SYNC_MUTATION_TYPE || msg.type === 'test.sentinel') aliceGot.push(msg.type);
    });

    // Ungranted workspace — the fresh resolution refuses the row.
    expect(await offerWorkspaceRowsToUserPeers(alice.user.id, ['ws-a'], () => server)).toBe(0);
    // No connected peer for the user — early exit before any read.
    expect(await offerWorkspaceRowsToUserPeers('no-such-user', ['ws-a'], () => server)).toBe(0);
    // Granted but deactivated — the snapshot no longer resolves.
    await grantWorkspaceRole({ principalId: alice.principal.id, workspaceId: 'ws-a', role: 'viewer' });
    await deactivateDaemonUser(alice.user.id);
    expect(await offerWorkspaceRowsToUserPeers(alice.user.id, ['ws-a'], () => server)).toBe(0);

    const sentinel = new Promise<void>((resolve) => {
      aliceClient.on('message', (raw) => {
        if (JSON.parse(raw.toString()).type === 'test.sentinel') resolve();
      });
    });
    server.broadcastFrame({ type: 'test.sentinel' });
    await sentinel;
    expect(aliceGot).toEqual(['test.sentinel']);
  });
});

// ── F2 S5c — revoke retraction to connected sockets ─────────────────

describe('revoke retraction — a revoked user’s open socket evicts the workspace live', () => {
  afterEach(() => {
    setWorkspaceOrgResolver(null);
    disposeGlobal();
    resetWorkspaceStore();
  });

  it("an operator revoke over the admin plane pushes the retract frame to the revoked user's socket only", async () => {
    __initGlobalSyncServiceForTests({ log: new InMemoryMutationLog() });
    setWorkspaceOrgResolver(() => daemonOrgId);
    await bootstrapWorkspaceStore({ seedOnEmpty: true });
    await bridgeExtensionWorkspaceSyncEngine();
    const team = await createWorkspace({ name: 'Team A', kind: 'team' });

    const alice = await addUserWithGrant('Alice', null);
    await grantWorkspaceRole({ principalId: alice.principal.id, workspaceId: team.id, role: 'viewer' });
    const mallory = await addUserWithGrant('Mallory', null);
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');
    const aliceClient = await connectAs(port, alice, 'ext-alice');
    const malloryClient = await connectAs(port, mallory, 'ext-mallory');

    const malloryGot: string[] = [];
    malloryClient.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === SYNC_WORKSPACE_RETRACT_TYPE || msg.type === 'test.sentinel') malloryGot.push(msg.type);
    });
    const aliceRetract = new Promise<{ workspaceId: string }>((resolve) => {
      aliceClient.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_WORKSPACE_RETRACT_TYPE) resolve(msg);
      });
    });

    const revoked = await callOverWire(operator, {
      type: 'oh.daemon.users.revokeGrant',
      userId: alice.user.id,
      workspaceId: team.id,
    });
    expect(revoked.payload).toEqual({ ok: true });

    expect((await aliceRetract).workspaceId).toBe(team.id);
    const malSentinel = new Promise<void>((resolve) => {
      malloryClient.on('message', (raw) => {
        if (JSON.parse(raw.toString()).type === 'test.sentinel') resolve();
      });
    });
    server.broadcastFrame({ type: 'test.sentinel' });
    await malSentinel;
    expect(malloryGot).toEqual(['test.sentinel']);
  });

  it('the retraction re-judges the fresh snapshot: a still-readable workspace or no connected peer ⇒ nothing rides', async () => {
    const alice = await addUserWithGrant('Alice', 'viewer');
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    const aliceClient = await connectAs(port, alice, 'ext-alice');
    const aliceGot: string[] = [];
    aliceClient.on('message', (raw) => {
      const msg = JSON.parse(raw.toString());
      if (msg.type === SYNC_WORKSPACE_RETRACT_TYPE || msg.type === 'test.sentinel') aliceGot.push(msg.type);
    });

    // Alice still reads WS_ID (a racing re-grant's posture) — no retract.
    expect(await retractWorkspaceRowsFromUserPeers(alice.user.id, [WS_ID], () => server)).toBe(0);
    // No connected peer for the user — early exit.
    expect(await retractWorkspaceRowsFromUserPeers('no-such-user', ['ws-a'], () => server)).toBe(0);
    // A workspace she never read retracts — she cannot read it now.
    expect(await retractWorkspaceRowsFromUserPeers(alice.user.id, ['ws-other'], () => server)).toBe(1);

    const sentinel = new Promise<void>((resolve) => {
      aliceClient.on('message', (raw) => {
        if (JSON.parse(raw.toString()).type === 'test.sentinel') resolve();
      });
    });
    server.broadcastFrame({ type: 'test.sentinel' });
    await sentinel;
    expect(aliceGot).toEqual([SYNC_WORKSPACE_RETRACT_TYPE, 'test.sentinel']);
  });
});

// ── F2 QD — the self-service leave verb over real sockets ───────────

describe('leaveWorkspace — a granted user drops their own grant', () => {
  afterEach(() => {
    resetWorkspaceStore();
  });

  it('leaving drops the WRA row, audits the act, and retracts from the leaver’s own socket', async () => {
    const alice = await addUserWithGrant('Alice', 'viewer');
    await grantWorkspaceRole({ principalId: alice.principal.id, workspaceId: 'ws-idp', role: 'editor', origin: 'idp' });
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const aliceClient = await connectAs(port, alice, 'ext-alice');

    const retract = new Promise<{ workspaceId: string }>((resolve) => {
      aliceClient.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_WORKSPACE_RETRACT_TYPE) resolve(msg);
      });
    });
    const left = await callOverWire(aliceClient, { type: 'leaveWorkspace', workspaceId: WS_ID });
    expect(left.payload).toEqual({ ok: true });
    expect((await retract).workspaceId).toBe(WS_ID);

    const rows = await listWorkspaceRolesForPrincipal(alice.principal.id);
    expect(rows.map((r) => r.workspaceId)).toEqual(['ws-idp']);
    const audit = audits.find((a) => a.capability === 'daemon.workspace-leave');
    expect(audit?.actorUserId).toBe(alice.user.id);
    expect(audit?.workspaceId).toBe(WS_ID);
    expect(audit?.decision).toEqual({ allow: true });
  });

  it('an IdP-managed grant refuses to be left; an unheld workspace answers not-granted', async () => {
    const alice = await addUserWithGrant('Alice', null);
    await grantWorkspaceRole({ principalId: alice.principal.id, workspaceId: 'ws-idp', role: 'viewer', origin: 'idp' });
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const aliceClient = await connectAs(port, alice, 'ext-alice');

    const managed = await callOverWire(aliceClient, { type: 'leaveWorkspace', workspaceId: 'ws-idp' });
    expect(managed.payload?.ok).toBe(false);
    expect(managed.payload?.reason).toBe('managed');
    expect((await listWorkspaceRolesForPrincipal(alice.principal.id)).map((r) => r.workspaceId)).toEqual(['ws-idp']);

    const unheld = await callOverWire(aliceClient, { type: 'leaveWorkspace', workspaceId: 'ws-nope' });
    expect(unheld.payload?.ok).toBe(false);
    expect(unheld.payload?.reason).toBe('not-granted');

    const missing = await callOverWire(aliceClient, { type: 'leaveWorkspace' });
    expect(missing.payload).toEqual({ ok: false, error: 'missing workspaceId' });
  });
});

// ── Decision c — the last-seen projection in users.list ─────────────

describe('users.list last-seen — the per-user max of token lastUsedAt', () => {
  afterEach(() => {
    resetWorkspaceStore();
  });

  it('a connected user projects a numeric lastSeenAt; a never-seen user projects null', async () => {
    const alice = await addUserWithGrant('Alice', 'viewer');
    const bob = await addUserWithGrant('Bob', null);
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');
    await connectAs(port, alice, 'ext-alice');

    const listed = await callOverWire(operator, { type: 'oh.daemon.users.list' });
    const users = listed.payload?.users as Array<{ userId: string; lastSeenAt: number | null }>;
    expect(typeof users.find((u) => u.userId === alice.user.id)?.lastSeenAt).toBe('number');
    expect(users.find((u) => u.userId === bob.user.id)?.lastSeenAt).toBeNull();
  });
});

// ── S2 — the server workspace projection (the server-access plan A6) ─

describe('server workspace projection — admin surfaces read the server set over the wire', () => {
  afterEach(() => {
    setWorkspaceOrgResolver(null);
    disposeGlobal();
    resetWorkspaceStore();
  });

  it("workspaces.list projects the server's live set to a zero-grant admin — every offered id passes the grant gate; a directory user gets the uniform deny", async () => {
    __initGlobalSyncServiceForTests({ log: new InMemoryMutationLog() });
    setWorkspaceOrgResolver(() => daemonOrgId);
    await bootstrapWorkspaceStore({ seedOnEmpty: true });
    await bridgeExtensionWorkspaceSyncEngine();
    const team = await createWorkspace({ name: 'Team A', kind: 'team', color: 'blue', icon: 'RocketTwoTone' });

    // The Q2 fixture: a directory admin with NO workspace grants — the
    // tab-local mirror holds nothing of the server's, so anything this
    // peer can offer or label must come from the projection.
    const carol = await addUserWithGrant('Carol', null);
    await setDaemonUserDaemonAdmin(carol.user.id, true);
    const viewer = await addUserWithGrant('Bob', 'viewer');

    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const carolClient = await connectAs(port, carol, 'ext-carol');
    const viewerClient = await connectAs(port, viewer, 'ext-bob');

    const listed = await callOverWire(carolClient, { type: 'oh.daemon.workspaces.list' });
    const rows = listed.payload?.workspaces as Array<{ id: string; name: string; color?: string; icon?: string }>;
    // The daemon's seeded default first (the Git card's default
    // target), then the created team workspace — store sort order.
    expect(rows.map((r) => r.name)).toEqual(['Workspace', 'Team A']);
    expect(rows.map((r) => r.id)).toContain(team.id);
    // A workspace's prefix is drawn from what it set, and nothing is said for what it did not.
    expect(rows[1]).toEqual({ id: team.id, name: 'Team A', color: 'blue', icon: 'RocketTwoTone' });
    expect(rows[0]).not.toHaveProperty('icon');

    // Projection–validation coherence: every id the projection offers
    // is accepted by the same live set `users.grant` validates against.
    for (const row of rows) {
      const granted = await callOverWire(carolClient, {
        type: 'oh.daemon.users.grant',
        userId: viewer.user.id,
        workspaceId: row.id,
        role: 'viewer',
      });
      expect(granted.payload?.ok).toBe(true);
    }

    const denied = await callOverWire(viewerClient, { type: 'oh.daemon.workspaces.list' });
    expect(denied.__error).toBe(ADMIN_DENIED_MESSAGE);
    expect(denied.payload).toBeUndefined();
  });
});

// ── S3 — the invite carries grants (the server-access plan A2) ──────

describe('invite path carries grants — users.create applies initial grants after the seat gate', () => {
  afterEach(() => {
    setWorkspaceOrgResolver(null);
    disposeGlobal();
    resetWorkspaceStore();
  });

  async function bootStoreWithTeam(): Promise<{ seededId: string; teamId: string }> {
    __initGlobalSyncServiceForTests({ log: new InMemoryMutationLog() });
    setWorkspaceOrgResolver(() => daemonOrgId);
    await bootstrapWorkspaceStore({ seedOnEmpty: true });
    await bridgeExtensionWorkspaceSyncEngine();
    const team = await createWorkspace({ name: 'Team A', kind: 'team' });
    return { seededId: listWorkspaces()[0].id, teamId: team.id };
  }

  it('a create with initial grants admits and grants in one act — the projection and the resolver both see the access', async () => {
    const { seededId, teamId } = await bootStoreWithTeam();
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');

    const created = await callOverWire(operator, {
      type: 'oh.daemon.users.create',
      displayName: 'Dana',
      email: 'dana@openheaders.io',
      grants: [
        { workspaceId: teamId, role: 'editor' },
        { workspaceId: seededId, role: 'viewer' },
      ],
    });
    expect(created.payload?.ok).toBe(true);
    const userId = String(created.payload?.userId);

    // The directory projection carries the initial grants.
    const listed = await callOverWire(operator, { type: 'oh.daemon.users.list' });
    const users = listed.payload?.users as Array<{
      userId: string;
      grants: Array<{ workspaceId: string; role: string; origin?: string }>;
    }>;
    const dana = users.find((u) => u.userId === userId);
    expect(dana?.grants).toEqual(
      expect.arrayContaining([
        { workspaceId: teamId, role: 'editor' },
        { workspaceId: seededId, role: 'viewer' },
      ]),
    );
    // Manual provenance: an admission grant is operator-owned, never idp.
    expect(dana?.grants.every((g) => g.origin === undefined)).toBe(true);

    // And the capability resolver honours them — admission conferred access.
    const snapshot = await resolveDaemonPeerIdentitySnapshot(userId);
    expect(hasCapability(snapshot, 'workspace.write', { workspaceId: teamId }).allow).toBe(true);
    expect(hasCapability(snapshot, 'workspace.read', { workspaceId: seededId }).allow).toBe(true);
  });

  it('a grant-less or invalid grants list refuses up front — no seat is consumed', async () => {
    const { teamId } = await bootStoreWithTeam();
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');

    const directorySize = async (): Promise<number> => {
      const listed = await callOverWire(operator, { type: 'oh.daemon.users.list' });
      return (listed.payload as { users: unknown[] }).users.length;
    };
    const before = await directorySize();

    const empty = await callOverWire(operator, { type: 'oh.daemon.users.create', displayName: 'Eve', grants: [] });
    expect(empty.payload).toEqual({ ok: false, error: 'at least one workspace grant is required' });

    const missing = await callOverWire(operator, { type: 'oh.daemon.users.create', displayName: 'Eve' });
    expect(missing.payload?.ok).toBe(false);

    const unknown = await callOverWire(operator, {
      type: 'oh.daemon.users.create',
      displayName: 'Eve',
      grants: [{ workspaceId: 'ws-not-here', role: 'viewer' }],
    });
    expect(unknown.payload).toEqual({ ok: false, error: 'unknown workspace' });

    const badRole = await callOverWire(operator, {
      type: 'oh.daemon.users.create',
      displayName: 'Eve',
      grants: [{ workspaceId: teamId, role: 'root' }],
    });
    expect(badRole.payload?.ok).toBe(false);

    expect(await directorySize()).toBe(before);
  });

  it('the seat gate stays first: a seat-blocked create refuses with the seat wall and grants nothing', async () => {
    const { teamId } = await bootStoreWithTeam();
    // Fill the free tier (6 seats) directly in the directory.
    for (let i = 0; i < 6; i++) {
      const filled = await createDaemonUser({ displayName: `Seat ${i}` });
      expect(filled.ok).toBe(true);
    }
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const operator = await connectOperator(port, 'web-operator');

    const wraBefore = ((await hostStorage.get(OH.workspaceRoleAssignments)) ?? []).length;
    const refused = await callOverWire(operator, {
      type: 'oh.daemon.users.create',
      displayName: 'Seventh',
      grants: [{ workspaceId: teamId, role: 'editor' }],
    });
    expect(refused.payload?.ok).toBe(false);
    expect(refused.payload?.reason).toBe('seat-limit-reached');
    expect(String(refused.payload?.error)).toContain('seat limit reached (all 6 seats in use)');
    // Grants follow admission — the refusal minted no WRA row.
    const wraAfter = ((await hostStorage.get(OH.workspaceRoleAssignments)) ?? []).length;
    expect(wraAfter).toBe(wraBefore);
  });
});

// ── F4 — the owner self-service members plane over real sockets ─────

describe('workspace members plane — owners manage grants without daemon.admin', () => {
  afterEach(() => {
    setWorkspaceOrgResolver(null);
    disposeGlobal();
    resetWorkspaceStore();
  });

  async function bootTeamWorkspace(): Promise<string> {
    __initGlobalSyncServiceForTests({ log: new InMemoryMutationLog() });
    setWorkspaceOrgResolver(() => daemonOrgId);
    await bootstrapWorkspaceStore({ seedOnEmpty: true });
    await bridgeExtensionWorkspaceSyncEngine();
    const team = await createWorkspace({ name: 'Team A', kind: 'team' });
    return team.id;
  }

  it('any granted user lists members; only the owner also gets the grantable candidates', async () => {
    const teamId = await bootTeamWorkspace();
    // The boot reconcile's synthetic owner rows, so the operator
    // projects as a member like production.
    await ensureWorkspaceRoleAssignments(listWorkspaces().map((w) => w.id));
    const alice = await addUserWithGrant('Alice', null);
    await grantWorkspaceRole({ principalId: alice.principal.id, workspaceId: teamId, role: 'owner' });
    const bob = await addUserWithGrant('Bob', null);
    await grantWorkspaceRole({ principalId: bob.principal.id, workspaceId: teamId, role: 'editor' });
    const carol = await addUserWithGrant('Carol', null);
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const aliceClient = await connectAs(port, alice, 'ext-alice');
    const bobClient = await connectAs(port, bob, 'ext-bob');
    const carolClient = await connectAs(port, carol, 'ext-carol');

    const ownerView = await callOverWire(aliceClient, { type: 'listWorkspaceMembers', workspaceId: teamId });
    expect(ownerView.payload?.ok).toBe(true);
    expect(ownerView.payload?.callerRole).toBe('owner');
    const members = ownerView.payload?.members as Array<Record<string, unknown>>;
    const operatorRow = members.find((m) => m.operator === true);
    expect(operatorRow?.role).toBe('owner');
    expect(members.find((m) => m.displayName === 'Alice')?.role).toBe('owner');
    expect(members.find((m) => m.displayName === 'Bob')?.role).toBe('editor');
    // The caller's own line is the one marked, and no other.
    expect(members.filter((m) => m.self === true).map((m) => m.displayName)).toEqual(['Alice']);
    // Candidates are the active, not-yet-granted principals only —
    // minimally projected (no roles, grants, or last-seen).
    const candidates = ownerView.payload?.candidates as Array<Record<string, unknown>>;
    expect(candidates.map((c) => c.displayName)).toEqual(['Carol']);
    expect(Object.keys(candidates[0]).sort()).toEqual(['displayName', 'email', 'kind', 'userId']);

    const editorView = await callOverWire(bobClient, { type: 'listWorkspaceMembers', workspaceId: teamId });
    expect(editorView.payload?.ok).toBe(true);
    expect(editorView.payload?.callerRole).toBe('editor');
    expect(editorView.payload?.candidates).toBeUndefined();
    const asBobReads = editorView.payload?.members as Array<Record<string, unknown>>;
    expect(asBobReads.filter((m) => m.self === true).map((m) => m.displayName)).toEqual(['Bob']);

    const strangerView = await callOverWire(carolClient, { type: 'listWorkspaceMembers', workspaceId: teamId });
    expect(strangerView.payload?.ok).toBe(false);
    expect(strangerView.payload?.reason).toBe('not-granted');
  });

  it('names a member as the list tells it, and no one who holds no grant, is deactivated or is not known', async () => {
    const teamId = await bootTeamWorkspace();
    const alice = await addUserWithGrant('Alice', null);
    await grantWorkspaceRole({ principalId: alice.principal.id, workspaceId: teamId, role: 'editor' });
    const bob = await addUserWithGrant('Bob', null);
    await grantWorkspaceRole({ principalId: bob.principal.id, workspaceId: teamId, role: 'viewer' });
    const carol = await addUserWithGrant('Carol', null);

    expect(await workspaceMemberName(teamId, alice.user.id)).toBe('Alice');
    expect(await workspaceMemberName(teamId, bob.user.id)).toBe('Bob');
    expect(await workspaceMemberName(teamId, carol.user.id)).toBeNull();
    expect(await workspaceMemberName(teamId, 'user-not-known')).toBeNull();

    await deactivateDaemonUser(bob.user.id);
    expect(await workspaceMemberName(teamId, bob.user.id)).toBeNull();
  });

  it('an owner grants a member live, re-roles below owner, and can touch neither owner rows nor unknown targets', async () => {
    const teamId = await bootTeamWorkspace();
    const alice = await addUserWithGrant('Alice', null);
    await grantWorkspaceRole({ principalId: alice.principal.id, workspaceId: teamId, role: 'owner' });
    const carol = await addUserWithGrant('Carol', null);
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const aliceClient = await connectAs(port, alice, 'ext-alice');
    const carolClient = await connectAs(port, carol, 'ext-carol');

    const carolRow = new Promise<MutationEnvelope>((resolve) => {
      carolClient.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_MUTATION_TYPE && msg.workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE) {
          resolve(msg.envelope);
        }
      });
    });
    const granted = await callOverWire(aliceClient, {
      type: 'grantWorkspaceMember',
      workspaceId: teamId,
      userId: carol.user.id,
      role: 'viewer',
    });
    expect(granted.payload).toEqual({ ok: true, updated: false });
    // The fresh grant rides the live offer to the member's open socket.
    expect(workspaceListRowIdForMutation(await carolRow)).toBe(teamId);
    expect((await listWorkspaceRolesForPrincipal(carol.principal.id)).map((r) => r.role)).toEqual(['viewer']);

    const reroled = await callOverWire(aliceClient, {
      type: 'grantWorkspaceMember',
      workspaceId: teamId,
      userId: carol.user.id,
      role: 'editor',
    });
    expect(reroled.payload).toEqual({ ok: true, updated: true });

    // The plane assigns below owner only, never mutates an owner row,
    // and refuses an unknown target.
    const asOwner = await callOverWire(aliceClient, {
      type: 'grantWorkspaceMember',
      workspaceId: teamId,
      userId: carol.user.id,
      role: 'owner',
    });
    expect(asOwner.payload).toEqual({ ok: false, error: 'role must be editor or viewer' });
    const selfDemote = await callOverWire(aliceClient, {
      type: 'grantWorkspaceMember',
      workspaceId: teamId,
      userId: alice.user.id,
      role: 'editor',
    });
    expect(selfDemote.payload?.reason).toBe('owner-managed');
    const unknownUser = await callOverWire(aliceClient, {
      type: 'grantWorkspaceMember',
      workspaceId: teamId,
      userId: 'no-such-user',
      role: 'viewer',
    });
    expect(unknownUser.payload).toEqual({ ok: false, error: 'unknown user' });

    // Every gated frame stamped the owner-gate allow under the
    // dedicated vocabulary, with the workspace as the subject.
    const allows = audits.filter((a) => a.capability === 'daemon.workspace-grant' && a.decision.allow);
    expect(allows.length).toBe(5);
    expect(new Set(allows.map((a) => a.workspaceId))).toEqual(new Set([teamId]));
    expect(new Set(allows.map((a) => a.actorUserId))).toEqual(new Set([alice.user.id]));
  });

  it('a non-owner mutation refuses in-band with a deny audit row; managed rows refuse on any caller', async () => {
    const teamId = await bootTeamWorkspace();
    const alice = await addUserWithGrant('Alice', null);
    await grantWorkspaceRole({ principalId: alice.principal.id, workspaceId: teamId, role: 'owner' });
    const bob = await addUserWithGrant('Bob', null);
    await grantWorkspaceRole({ principalId: bob.principal.id, workspaceId: teamId, role: 'editor' });
    const dana = await addUserWithGrant('Dana', null);
    await grantWorkspaceRole({ principalId: dana.principal.id, workspaceId: teamId, role: 'viewer', origin: 'idp' });
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const aliceClient = await connectAs(port, alice, 'ext-alice');
    const bobClient = await connectAs(port, bob, 'ext-bob');

    const grantDenied = await callOverWire(bobClient, {
      type: 'grantWorkspaceMember',
      workspaceId: teamId,
      userId: dana.user.id,
      role: 'editor',
    });
    expect(grantDenied.payload?.ok).toBe(false);
    expect(grantDenied.payload?.reason).toBe('not-owner');
    const revokeDenied = await callOverWire(bobClient, {
      type: 'revokeWorkspaceMember',
      workspaceId: teamId,
      userId: dana.user.id,
    });
    expect(revokeDenied.payload?.reason).toBe('not-owner');
    // Deny never tears the socket down; both denies are audit rows.
    expect(bobClient.readyState).toBe(WebSocket.OPEN);
    const grantDeny = audits.find((a) => a.capability === 'daemon.workspace-grant' && !a.decision.allow);
    expect(grantDeny?.actorUserId).toBe(bob.user.id);
    expect(grantDeny?.decision.reason).toBe('insufficient-workspace-role');
    expect(grantDeny?.act).toBe('member:manage');
    expect(audits.find((a) => a.capability === 'daemon.workspace-revoke' && !a.decision.allow)).toBeDefined();

    // An IdP-managed row refuses mutation even from a real owner.
    const managedGrant = await callOverWire(aliceClient, {
      type: 'grantWorkspaceMember',
      workspaceId: teamId,
      userId: dana.user.id,
      role: 'editor',
    });
    expect(managedGrant.payload?.reason).toBe('managed');
    const managedRevoke = await callOverWire(aliceClient, {
      type: 'revokeWorkspaceMember',
      workspaceId: teamId,
      userId: dana.user.id,
    });
    expect(managedRevoke.payload?.reason).toBe('managed');
    expect((await listWorkspaceRolesForPrincipal(dana.principal.id)).map((r) => r.origin)).toEqual(['idp']);
  });

  it('an owner revokes a member live — the row drops and the retract frame reaches the member only', async () => {
    const teamId = await bootTeamWorkspace();
    const alice = await addUserWithGrant('Alice', null);
    await grantWorkspaceRole({ principalId: alice.principal.id, workspaceId: teamId, role: 'owner' });
    const carol = await addUserWithGrant('Carol', null);
    await grantWorkspaceRole({ principalId: carol.principal.id, workspaceId: teamId, role: 'viewer' });
    const port = await freePort();
    server = await startServerWithAdminPlane(port);
    const aliceClient = await connectAs(port, alice, 'ext-alice');
    const carolClient = await connectAs(port, carol, 'ext-carol');

    const retract = new Promise<{ workspaceId: string }>((resolve) => {
      carolClient.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_WORKSPACE_RETRACT_TYPE) resolve(msg);
      });
    });
    const revoked = await callOverWire(aliceClient, {
      type: 'revokeWorkspaceMember',
      workspaceId: teamId,
      userId: carol.user.id,
    });
    expect(revoked.payload).toEqual({ ok: true });
    expect((await retract).workspaceId).toBe(teamId);
    expect(await listWorkspaceRolesForPrincipal(carol.principal.id)).toEqual([]);
    const allow = audits.find((a) => a.capability === 'daemon.workspace-revoke' && a.decision.allow);
    expect(allow?.actorUserId).toBe(alice.user.id);
    expect(allow?.workspaceId).toBe(teamId);

    const notGranted = await callOverWire(aliceClient, {
      type: 'revokeWorkspaceMember',
      workspaceId: teamId,
      userId: carol.user.id,
    });
    expect(notGranted.payload?.reason).toBe('not-granted');
  });
});

// ── F5 — internal visibility over real sockets ──────────────────────

describe('internal visibility — members read without a WRA, machines and flips stay gated', () => {
  afterEach(() => {
    setWorkspaceVisibilityProvider(null);
    setMutationForwarderWsServer(null);
    setOracleHostHooks({});
    setWorkspaceOrgResolver(null);
    disposeGlobal();
    resetWorkspaceStore();
  });

  it("a member's __global__ catch-up streams an internal workspace's row; a service account's streams nothing", async () => {
    const globalLog = new InMemoryMutationLog();
    await globalLog.appendAll([makeGlobalRowEnvelope('m-row-int', 'ws-int', 1_000)]);
    __initGlobalSyncServiceForTests({ log: globalLog });
    setWorkspaceVisibilityProvider(() => new Map([['ws-int', 'internal']]));

    const nora = await createDaemonUser({ displayName: 'Nora' });
    const bot = await createDaemonUser({ displayName: 'CI deploy', kind: 'service' });
    if (!nora.ok || !bot.ok) throw new Error('directory create failed');

    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    const noraClient = await connectAs(port, nora.record, 'ext-nora');
    const botClient = await connectAs(port, bot.record, 'ext-bot');

    expect(await catchUpGlobalRows(noraClient)).toEqual(['ws-int']);
    expect(await catchUpGlobalRows(botClient)).toEqual([]);
  });

  it('internal admits a no-WRA member through the per-scope read gate, and write stays refused', async () => {
    setWorkspaceVisibilityProvider(() => new Map([[WS_ID, 'internal']]));
    const nora = await createDaemonUser({ displayName: 'Nora' });
    if (!nora.ok) throw new Error('directory create failed');
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    const client = await connectAs(port, nora.record, 'ext-nora');

    const synced = new Promise<void>((resolve) => {
      client.on('message', (raw) => {
        if (JSON.parse(raw.toString()).type === SYNC_SYNCED_TYPE) resolve();
      });
    });
    client.send(JSON.stringify({ type: SYNC_STATE_VECTOR_TYPE, workspaceId: WS_ID, perNodeMaxHlc: {} }));
    await synced;
    const readGate = audits.find((a) => a.capability === 'workspace.read' && a.actorUserId === nora.record.user.id);
    expect(readGate?.decision).toEqual({ allow: true });

    // Visibility never confers write — the same member's batch drops.
    await sendBatch(client, makeBatch('ffffffff', 6_000));
    expect(getOracleForCurrentWorkspace()?.materializeOne(RULE_ENTITY_TYPE, 'ffffffff')).toBeFalsy();
    const writeGate = audits.find((a) => a.capability === 'workspace.write' && a.actorUserId === nora.record.user.id);
    expect(writeGate?.decision).toEqual({ allow: false, reason: 'no-workspace-role-assignment' });
  });

  it('an operator flip widens live (the slot mutation reaches the member) and narrows live (the retract evicts)', async () => {
    __initGlobalSyncServiceForTests({ log: new InMemoryMutationLog() });
    setWorkspaceOrgResolver(() => daemonOrgId);
    await bootstrapWorkspaceStore({ seedOnEmpty: true });
    await bridgeExtensionWorkspaceSyncEngine();
    const team = await createWorkspace({ name: 'Team A', kind: 'team' });
    // The boot spine's two F5 wirings, mirrored: the identity layer
    // reads visibility from the live store, and an applied flip runs
    // the retract fan-out over every connected directory user.
    setWorkspaceVisibilityProvider(() => new Map(listWorkspaces().map((w) => [w.id, w.visibility])));
    setOracleHostHooks({
      broadcastSyncEvent: (event) => forwardMutationToWsPeers(event),
      onWorkspaceVisibilityChanged: (workspaceId) => {
        const srv = server;
        if (!srv) return;
        const userIds = new Set<string>();
        for (const peer of srv.listConnectedPeers()) {
          if (peer.userId !== null) userIds.add(peer.userId);
        }
        for (const userId of userIds) {
          void retractWorkspaceRowsFromUserPeers(userId, [workspaceId], () => server);
        }
      },
    });

    const nora = await createDaemonUser({ displayName: 'Nora' });
    if (!nora.ok) throw new Error('directory create failed');
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    setMutationForwarderWsServer(server);
    const operator = await connectOperator(port, 'web-operator');
    const noraClient = await connectAs(port, nora.record, 'ext-nora');

    const flipEnvelope = (mutationId: string, ms: number, visibility: string): MutationEnvelope => ({
      mutationId,
      hlc: { physicalMs: ms, logical: 0, nodeId: 'web-operator' },
      origin: { surfaceId: 'workbench', deviceId: 'operator-device' },
      workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
      orgId: daemonOrgId,
      mutatorVersion: 1,
      body: {
        kind: 'addToSet',
        type: EXTENSION_WORKSPACE_ENTITY_TYPE,
        id: EXTENSION_WORKSPACE_ID,
        path: EXTENSION_WORKSPACES_SET_PATH,
        itemId: team.id,
        item: {
          id: team.id,
          kind: 'team',
          name: team.name,
          createdAt: team.createdAt,
          updatedAt: team.updatedAt,
          orgId: daemonOrgId,
          visibility,
        },
      },
    });
    const sendFlip = async (mutationId: string, ms: number, visibility: string): Promise<void> => {
      const responded = new Promise<void>((resolve) => {
        operator.on('message', (raw) => {
          if (JSON.parse(raw.toString()).type === `${SYNC_MUTATION_BATCH_TYPE}:response`) resolve();
        });
      });
      operator.send(
        JSON.stringify({
          type: SYNC_MUTATION_BATCH_TYPE,
          workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
          batch: { batchId: `b-${mutationId}`, mutations: [flipEnvelope(mutationId, ms, visibility)] },
        }),
      );
      await responded;
    };

    // Widening: the flip's own slot mutation is the offer — the member
    // reads the row live through the per-frame read filter. The flip
    // HLCs must outrank createWorkspace's wall-clock mint or the
    // whole-record LWW keeps the old slot.
    const noraRow = new Promise<MutationEnvelope>((resolve) => {
      noraClient.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_MUTATION_TYPE && msg.workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE) {
          resolve(msg.envelope);
        }
      });
    });
    await sendFlip('m-flip-internal', Date.now() + 60_000, 'internal');
    expect(workspaceListRowIdForMutation(await noraRow)).toBe(team.id);
    const flipAllow = audits.find((a) => a.capability === 'daemon.workspace-visibility' && a.decision.allow);
    expect(flipAllow?.workspaceId).toBe(team.id);

    // Narrowing: the retract fan-out evicts the visibility-only reader.
    const noraRetract = new Promise<{ workspaceId: string }>((resolve) => {
      noraClient.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_WORKSPACE_RETRACT_TYPE) resolve(msg);
      });
    });
    await sendFlip('m-flip-private', Date.now() + 120_000, 'private');
    expect((await noraRetract).workspaceId).toBe(team.id);
  });
});

// ── Workspace-list scope Part 4 — the delivered-row ledger over real sockets ──

describe('delivered-row ledger — a join resumes from its vector and reveals an offline grant exactly once', () => {
  // Every row rides `daemon-node`; a peer presenting this watermark
  // already holds everything the log has for that node.
  const CAUGHT_UP: StateVector = { 'daemon-node': { physicalMs: 9_000, logical: 0, nodeId: 'daemon-node' } };

  afterEach(() => {
    disposeGlobal();
  });

  it('an offline grant streams the workspace history on the next join and nothing on the one after; a revoke and re-grant reveal it again', async () => {
    const globalLog = new InMemoryMutationLog();
    await globalLog.appendAll([
      makeGlobalRowEnvelope('m-row-a', 'ws-a', 1_000),
      makeGlobalRowEnvelope('m-row-b', 'ws-b', 2_000),
      makeGlobalActiveIdEnvelope('m-active-a', 'ws-a', 3_000),
    ]);
    __initGlobalSyncServiceForTests({ log: globalLog });

    const alice = await addUserWithGrant('Alice', null);
    // Granted while no socket of hers is up — nothing is offered.
    await grantWorkspaceRole({ principalId: alice.principal.id, workspaceId: 'ws-a', role: 'viewer' });

    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    const client = await connectAs(port, alice, 'ext-alice');

    // Her vector covers the whole log, yet the unmarked grant reveals
    // ws-a's rows (the row and the pointer naming it); ws-b stays hidden.
    expect(await catchUpGlobalRows(client, CAUGHT_UP)).toEqual(['ws-a', 'ws-a']);
    expect(await listDeliveredWorkspaceIds(alice.principal.id)).toEqual(new Set(['ws-a']));
    // Marked at SYNCED: the same join again streams nothing.
    expect(await catchUpGlobalRows(client, CAUGHT_UP)).toEqual([]);
    // A row minted after her watermark rides the ordinary delta.
    await globalLog.appendAll([makeGlobalRowEnvelope('m-row-a-2', 'ws-a', 10_000)]);
    expect(await catchUpGlobalRows(client, CAUGHT_UP)).toEqual(['ws-a']);

    // Revoke clears the pair; a re-grant with no row minted since is
    // revealed again on the next join, then marked again.
    expect(await revokeWorkspaceRole(alice.principal.id, 'ws-a')).toEqual({ ok: true });
    expect(await listDeliveredWorkspaceIds(alice.principal.id)).toEqual(new Set());
    expect(await catchUpGlobalRows(client, CAUGHT_UP)).toEqual([]);
    await grantWorkspaceRole({ principalId: alice.principal.id, workspaceId: 'ws-a', role: 'viewer' });
    expect(await catchUpGlobalRows(client, CAUGHT_UP)).toEqual(['ws-a', 'ws-a', 'ws-a']);
    expect(await listDeliveredWorkspaceIds(alice.principal.id)).toEqual(new Set(['ws-a']));
  });

  it('a user with no grants is never marked; the operator never touches the ledger', async () => {
    const globalLog = new InMemoryMutationLog();
    await globalLog.appendAll([makeGlobalRowEnvelope('m-row-a', 'ws-a', 1_000)]);
    __initGlobalSyncServiceForTests({ log: globalLog });

    const nobody = await addUserWithGrant('Nora', null);
    const port = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port, handshakeIdentity: IDENTITY });
    const noraClient = await connectAs(port, nobody, 'ext-nora');
    expect(await catchUpGlobalRows(noraClient, {})).toEqual([]);
    expect(await listDeliveredWorkspaceIds(nobody.principal.id)).toEqual(new Set());

    const operator = await connectOperator(port, 'web-operator');
    expect(await catchUpGlobalRows(operator, {})).toEqual(['ws-a']);
    expect(await hostStorage.get(OH.workspaceListDeliveries)).toBeUndefined();
  });
});

describe('the scope’s checked-out HEAD rides its SYNCED — the git-sync plan §3.5', () => {
  async function catchUp(client: WebSocket): Promise<Record<string, unknown>> {
    const synced = new Promise<Record<string, unknown>>((resolve) => {
      client.on('message', (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === SYNC_SYNCED_TYPE && msg.workspaceId === WS_ID) resolve(msg);
      });
    });
    client.send(JSON.stringify({ type: SYNC_STATE_VECTOR_TYPE, workspaceId: WS_ID, perNodeMaxHlc: {} }));
    return synced;
  }

  it('stamps the head the host answers for the scope onto the SYNCED frame', async () => {
    const nora = await addUserWithGrant('Nora', 'editor');
    const asked: string[] = [];
    const port = await freePort();
    server = await startOracleWsServer({
      host: '127.0.0.1',
      port,
      handshakeIdentity: IDENTITY,
      scopeGitHead: (workspaceId) => {
        asked.push(workspaceId);
        return workspaceId === WS_ID ? 'feature/auth-headers' : null;
      },
    });
    const client = await connectAs(port, nora, 'ext-nora');
    const synced = await catchUp(client);
    expect(asked).toEqual([WS_ID]);
    expect(synced.gitHead).toBe('feature/auth-headers');
  });

  it('omits the field when the host answers null — an unbound scope — and when no reader is installed', async () => {
    const nora = await addUserWithGrant('Nora', 'editor');
    const port = await freePort();
    server = await startOracleWsServer({
      host: '127.0.0.1',
      port,
      handshakeIdentity: IDENTITY,
      scopeGitHead: () => null,
    });
    const unbound = await catchUp(await connectAs(port, nora, 'ext-nora'));
    expect(unbound).not.toHaveProperty('gitHead');
    await server.close();

    const bare = await freePort();
    server = await startOracleWsServer({ host: '127.0.0.1', port: bare, handshakeIdentity: IDENTITY });
    const plain = await catchUp(await connectAs(bare, nora, 'ext-nora-2'));
    expect(plain).not.toHaveProperty('gitHead');
  });
});
