/**
 * The "Not accepted" record's read (the Permissions plan, section 5): a
 * page of this host is answered the entries a list shows, asked the
 * read of the workspace; a peer a hub serves is not answered at all,
 * whatever it holds — the record is the host's own.
 */

import {
  clearIdentitySnapshot,
  createDaemonUser,
  ensureSyntheticIdentity,
  ensureWorkspaceRoleAssignments,
  grantWorkspaceRole,
  type ResolvedAuditEntry,
  refreshIdentitySnapshotFromHostStorage,
  resetAuditSink,
  setAuditSink,
} from '@openheaders/core/identity';
import {
  keepNotAccepted,
  type MutatorContext,
  type NotAcceptedEntry,
  REQUEST_ENTITY_TYPE,
} from '@openheaders/core/sync';
import { dispatchSyncRpc, PermissionDeniedError, type SyncRpcPeerContext } from '@openheaders/oracle/rpc';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { acquireScopeEngine } from '@openheaders/oracle/sync/scope-engine-accessor';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  getOracleForWorkspace,
} from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage, installHostStorage } from '../../helpers/chrome-storage-backing';

const WS = '0193a8ff-c000-7000-8000-0000000000a1';
const NOW = '2026-12-01T00:00:00.000Z';
const JOHN = '0190a000-0000-7000-8000-00000000000a';
const HOUR_MS = 60 * 60 * 1000;

let clock = 0;
const ctx = (): MutatorContext => {
  clock += 1;
  return {
    workspaceId: WS,
    orgId: 'org-test',
    hlc: { physicalMs: 1_000 + clock, logical: 0, nodeId: 'node-host' },
    surfaceId: 'host',
    deviceId: 'device-host',
  };
};

/** A rename John Doe made on this host and the server refused. */
const renamed = (id: string, name: string, refusedAt: number): NotAcceptedEntry => ({
  itemType: REQUEST_ENTITY_TYPE,
  itemId: id,
  name,
  writes: [
    {
      mutationId: `m-${id}`,
      hlc: { physicalMs: 500, logical: 0, nodeId: 'node-john' },
      origin: { surfaceId: 'workbench', deviceId: 'device-john', userId: JOHN },
      workspaceId: WS,
      orgId: 'org-test',
      mutatorVersion: 1,
      body: { kind: 'setField', type: REQUEST_ENTITY_TYPE, id, path: 'name', value: name },
    },
  ],
  refusedAt,
  act: 'request:update',
});

async function keep(entry: NotAcceptedEntry): Promise<void> {
  const oracle = getOracleForWorkspace(WS);
  if (!oracle) throw new Error('the workspace has no engine');
  const written = await oracle.apply(keepNotAccepted(ctx(), { entry }).batch, 'host');
  expect(written.failure).toBeUndefined();
}

const read = (channel: string, peer?: SyncRpcPeerContext) => dispatchSyncRpc({ type: channel, workspaceId: WS }, peer);

/** A workspace of this host that is not the Active one. */
const OTHER = '0193a8ff-c000-7000-8000-0000000000b2';
const recordOf = (workspaceId: string) => dispatchSyncRpc({ type: 'oh.sync.snapshotNotAccepted', workspaceId });

let audits: ResolvedAuditEntry[];
let operatorId: string;

beforeEach(async () => {
  installBackingStorage();
  await installHostStorage();
  clearIdentitySnapshot();
  clock = 0;
  setOracleHostHooks({});
  const operator = await ensureSyntheticIdentity({ hostKind: 'daemon', now: NOW });
  operatorId = operator.user.id;
  await ensureWorkspaceRoleAssignments([WS]);
  await refreshIdentitySnapshotFromHostStorage();
  __initSyncServiceForTests(WS);
  audits = [];
  setAuditSink((entry) => audits.push(entry));
});

afterEach(() => {
  resetAuditSink();
  disposeSyncService();
  setOracleHostHooks({});
  clearIdentitySnapshot();
});

describe('the "Not accepted" record, read by a page of this host', () => {
  it('answers the entries a list shows, the latest refusal first, asked the read of the workspace', async () => {
    const now = Date.now();
    const older = renamed('req-login', 'Log in', now - 2 * HOUR_MS);
    const latest = renamed('req-search', 'Search', now - HOUR_MS);
    await keep(older);
    await keep(latest);

    expect(read('oh.sync.snapshotNotAccepted')).toEqual({
      kind: 'sync',
      response: { entries: [{ entries: [latest, older] }] },
    });
    expect(audits).toMatchObject([
      { capability: 'workspace.read', act: 'workspace:read', workspaceId: WS, decision: { allow: true } },
    ]);
  });

  it('answers no record where nothing was refused', () => {
    expect(read('oh.sync.snapshotNotAccepted')).toEqual({ kind: 'sync', response: { entries: [] } });
  });

  it("answers the record of the workspace asked for, not the Active one's", async () => {
    const theirs = renamed('req-login', 'Log in', Date.now() - HOUR_MS);
    const scope = acquireScopeEngine(OTHER);
    try {
      await scope.hydrated;
      const kept = keepNotAccepted({ ...ctx(), workspaceId: OTHER }, { entry: theirs }).batch;
      expect((await scope.oracle.apply(kept, 'host')).failure).toBeUndefined();

      expect(recordOf(OTHER)).toEqual({ kind: 'sync', response: { entries: [{ entries: [theirs] }] } });
      expect(recordOf(WS)).toEqual({ kind: 'sync', response: { entries: [] } });
    } finally {
      scope.release();
    }
  });

  it('answers no record for a workspace this host holds no engine of', () => {
    expect(getOracleForWorkspace(OTHER)).toBeNull();
    expect(recordOf(OTHER)).toEqual({ kind: 'sync', response: { entries: [] } });
  });

  it('is refused where nobody is signed in', () => {
    clearIdentitySnapshot();
    expect(() => read('oh.sync.snapshotNotAccepted')).toThrow(PermissionDeniedError);
  });

  it('answers not ready while the host is still loading, so the mirror asks again', () => {
    setOracleHostHooks({ isSnapshotPlaneReady: () => false });
    expect(read('oh.sync.snapshotNotAccepted')).toEqual({ kind: 'sync', response: { notReady: true } });
    expect(audits).toEqual([]);
  });
});

describe('the "Not accepted" record, asked by a peer a hub serves', () => {
  async function anOwner(): Promise<string> {
    const created = await createDaemonUser({ displayName: 'Jane Doe' });
    if (!created.ok) throw new Error('setup failed');
    await grantWorkspaceRole({ principalId: created.record.principal.id, workspaceId: WS, role: 'owner' });
    return created.record.user.id;
  }

  it('is not answered, to an owner of the workspace or to the operator, and nothing is judged', async () => {
    await keep(renamed('req-login', 'Log in', Date.now()));
    const owner = await anOwner();

    expect(read('oh.sync.snapshotNotAccepted', { userId: owner })).toBeNull();
    expect(read('oh.sync.snapshotNotAccepted', { userId: operatorId })).toBeNull();
    expect(audits).toEqual([]);
  });

  it('while the same owner is answered a record that syncs', async () => {
    const owner = await anOwner();

    const people = read('oh.sync.snapshotPeople', { userId: owner });
    if (people?.kind !== 'async') throw new Error('expected an async result');

    expect(await people.promise).toEqual({ entries: [] });
    expect(audits).toMatchObject([{ actorUserId: owner, capability: 'workspace.read', decision: { allow: true } }]);
  });
});
