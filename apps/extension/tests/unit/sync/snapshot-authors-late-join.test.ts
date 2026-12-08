/**
 * A host that joins late keeps who each row's fields are by.
 *
 * The source holds rows people wrote; its snapshot says so beside each
 * row; a fresh host seeds from that snapshot alone and holds the same
 * authors, field for field. The joiner's seeds are its own writes, not
 * a peer's: none is one the wire bridge received, so the Activity feed
 * takes none of them.
 */

import type { WorkspaceSnapshot } from '@openheaders/core/protocol';
import { CollectionSchema, LiveWorkflowSchema } from '@openheaders/core/schemas';
import {
  COLLECTION_ENTITY_TYPE,
  createFolder,
  type MutationBatch,
  type MutatorContext,
  renameFolder,
  rowFieldAuthor,
  setLiveWorkflowField,
  WORKSPACE_ROOTS_REF,
} from '@openheaders/core/sync';
import { seedCollection } from '@openheaders/core/sync-builders/projections/collection-projection';
import { seedLayoutState } from '@openheaders/core/sync-builders/projections/layout-state-projection';
import { seedLiveWorkflow } from '@openheaders/core/sync-builders/projections/live-workflow-projection';
import type { Collection, LiveWorkflow } from '@openheaders/core/types';
import {
  applyWorkspaceSnapshot,
  buildSnapshotForWorkspace,
  classifyEnvelopeForActivity,
  hasRecentlyApplied,
  type OracleSyncBroadcastEvent,
  setOracleHostHooks,
} from '@openheaders/oracle/sync';
import {
  __initSyncServiceForTests,
  applySyncRequest,
  dispose as disposeSyncService,
} from '@openheaders/oracle/sync/service';
import * as v from 'valibot';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const wsId = 'ws-authors-late-join';
const JOHN = '01900000-0000-7000-8000-0000000000e1';
const JANE = '01900000-0000-7000-8000-0000000000e2';
const PAUSED_AT = 1_733_133_600_000;

const makeWorkflow = (uid: string, name: string): LiveWorkflow =>
  v.parse(LiveWorkflowSchema, {
    schemaVersion: 5,
    uid,
    path: `live-workflows/${uid}`,
    name,
    steps: [{ uid: 'stpcall0', id: 'list', requestUid: 'httpreq1', captures: [] }],
    refresh: { kind: 'interval', seconds: 300 },
    enabled: true,
    published: true,
  });

const orders = makeWorkflow('wforders', 'Orders');
const invoices = makeWorkflow('wfinvoic', 'Invoices');

const collection: Collection = v.parse(CollectionSchema, {
  schemaVersion: 5,
  uid: 'colauth1',
  path: 'rules/auth-colauth1',
  name: 'auth',
  variables: [],
});

let clock = 0;
const ctx = (nodeId: string, userId?: string): MutatorContext => ({
  workspaceId: wsId,
  hlc: { physicalMs: ++clock + 10_000, logical: 0, nodeId },
  surfaceId: 's',
  deviceId: 'd0',
  ...(userId !== undefined ? { userId } : {}),
});

const write = (batch: MutationBatch) => applySyncRequest({ type: 'oh.sync.apply', batch }, 'person');

async function snapshot(): Promise<WorkspaceSnapshot> {
  const built = await buildSnapshotForWorkspace(wsId);
  if (built === null) throw new Error('expected snapshot for authorized workspace');
  return built;
}

/** The source: rows people wrote, and one nobody is named on. */
async function writeTheSource(): Promise<WorkspaceSnapshot> {
  await write(seedLiveWorkflow(orders, ctx('source', JOHN)));
  await write(
    setLiveWorkflowField(ctx('source', JANE), {
      workflowUid: orders.uid,
      path: 'schedulePausedAt',
      value: PAUSED_AT,
    }).batch,
  );
  await write(seedLiveWorkflow(invoices, ctx('source')));
  await write(seedCollection(collection, ctx('source'), { parent: WORKSPACE_ROOTS_REF, orderKey: 'a' }));
  await write(
    createFolder(ctx('source', JOHN), {
      folderUid: 'fldlogin',
      parent: { type: COLLECTION_ENTITY_TYPE, uid: collection.uid },
      name: 'Login',
      orderKey: 'a',
    }).batch,
  );
  await write(renameFolder(ctx('source', JANE), { folderUid: 'fldlogin', name: 'Sign in' }).batch);
  await write(seedLayoutState({ sidebar: 280 }, ctx('source', JOHN)));
  return snapshot();
}

/** A fresh host seeded from `sent` alone; its seeds' events are returned. */
async function joinLate(sent: WorkspaceSnapshot): Promise<OracleSyncBroadcastEvent[]> {
  disposeSyncService();
  __initSyncServiceForTests(wsId);
  const seeds: OracleSyncBroadcastEvent[] = [];
  setOracleHostHooks({ broadcastSyncEvent: (event) => seeds.push(event) });
  await applyWorkspaceSnapshot(sent, { makeContext: () => ctx('joiner') });
  return seeds;
}

const workflowRow = (held: WorkspaceSnapshot, uid: string) => {
  const row = held.liveWorkflows.find((entry) => entry.workflow.uid === uid);
  if (row === undefined) throw new Error(`workflow ${uid} is not in the snapshot`);
  return row;
};

beforeEach(() => {
  clock = 0;
  __initSyncServiceForTests(wsId);
  installTestIdentitySnapshot();
});

afterEach(() => {
  setOracleHostHooks({});
  disposeSyncService();
  clearTestIdentitySnapshot();
});

describe('a host that joins late', () => {
  it('is sent each row with who its fields are by', async () => {
    const sent = await writeTheSource();

    expect(workflowRow(sent, orders.uid).authors).toStrictEqual({ by: JOHN, except: { schedulePausedAt: JANE } });
    expect(workflowRow(sent, invoices.uid)).not.toHaveProperty('authors');
    expect(rowFieldAuthor(sent.folders[0].authors, 'name')).toBe(JANE);
    expect(sent.folders[0].authors?.by).toBe(JOHN);
    expect(sent.layoutState[0].authors?.by).toBe(JOHN);
    expect(sent.collections[0]).not.toHaveProperty('authors');
  });

  it('holds the same authors, field for field, and the same rows', async () => {
    const sent = await writeTheSource();

    await joinLate(sent);
    const held = await snapshot();

    expect(workflowRow(held, orders.uid)).toStrictEqual(workflowRow(sent, orders.uid));
    expect(workflowRow(held, invoices.uid)).toStrictEqual(workflowRow(sent, invoices.uid));
    expect(held.folders.map((row) => row.authors)).toStrictEqual(sent.folders.map((row) => row.authors));
    expect(held.folders.map((row) => row.folder)).toEqual(sent.folders.map((row) => row.folder));
    expect(held.layoutState).toStrictEqual(sent.layoutState);
    expect(held.collections[0]).not.toHaveProperty('authors');
  });

  it('seeds with its own writes, not a peer’s: the Activity feed takes none of them', async () => {
    const sent = await writeTheSource();

    const seeds = await joinLate(sent);

    expect(seeds.some((event) => event.envelope.origin.userId === JANE)).toBe(true);
    expect(seeds.every((event) => event.applyOrigin === 'inbound')).toBe(true);
    expect(seeds.filter((event) => hasRecentlyApplied(event.envelope.mutationId))).toEqual([]);
    const rows = seeds.flatMap((event) =>
      classifyEnvelopeForActivity({
        envelope: event.envelope,
        outcome: event.outcome,
        isInbound: hasRecentlyApplied(event.envelope.mutationId),
        observedAt: 0,
      }),
    );
    expect(rows).toEqual([]);
  });

  it('seeds as it always did where the snapshot names nobody: no write names a person', async () => {
    await write(seedLiveWorkflow(invoices, ctx('source')));
    const sent = await snapshot();

    const seeds = await joinLate(sent);
    const held = await snapshot();

    expect(seeds.length).toBeGreaterThan(0);
    expect(seeds.filter((event) => event.envelope.origin.userId !== undefined)).toEqual([]);
    expect(held.liveWorkflows).toStrictEqual(sent.liveWorkflows);
  });
});
