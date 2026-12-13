/**
 * A refused change of a tree's child, kept (the Permissions plan,
 * section 5): the child's own write and the write that places it in its
 * parent's order are one entry, the child's — made, deleted or only
 * moved, and whichever of the two is refused first — and Apply again
 * puts both back as the one change it was.
 */

import {
  createRequest,
  createRequestCollection,
  deleteRequest,
  type MutationBatch,
  type MutatorContext,
  moveRequest,
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  type NotAcceptedEntry,
  notAcceptedEntriesOf,
  notAcceptedEntryWritesItem,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  REQUEST_FOLDER_ITEMS_PATH,
} from '@openheaders/core/sync';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { __resetMutationStreamBridgeForTests } from '@openheaders/oracle/sync/mutation-stream-bridge';
import type { EntityOracle } from '@openheaders/oracle/sync/oracle';
import { applyNotAcceptedEntriesAgain, keepAndUndoRefusedWrites } from '@openheaders/oracle/sync/refusal';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  getOracleForWorkspace,
} from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage, installHostStorage } from '../../helpers/chrome-storage-backing';
import { clearTestIdentitySnapshot, installTestIdentitySnapshot } from '../../helpers/identity-snapshot';

const WS = 'ws-1';
const AT = 1_800_000_000_000;
const COLLECTION = { type: REQUEST_COLLECTION_ENTITY_TYPE, uid: 'col00001' } as const;
const COLLECTION_PATH = 'requests/api-col00001';
const USERS = 'req00001';
const ORDERS = 'req00002';
const TEAMS = 'req00003';

let clock = 0;
const ctx = (): MutatorContext => {
  clock += 1;
  return {
    workspaceId: WS,
    orgId: 'org-test',
    hlc: { physicalMs: 1_000 + clock, logical: 0, nodeId: 'node-a' },
    surfaceId: 'workbench',
    deviceId: 'device-a',
  };
};

const collectionMade = (uid: string, name: string, orderKey: string): MutationBatch =>
  createRequestCollection(ctx(), {
    collectionUid: uid,
    payload: {
      schemaVersion: 5,
      uid,
      name,
      path: `requests/${name.toLowerCase()}-${uid}`,
      pinnedEnvironmentIds: [],
      defaultEnvironmentId: null,
    },
    orderKey,
  }).batch;

const requestMade = (uid: string, name: string, orderKey: string): MutationBatch =>
  createRequest(ctx(), {
    requestUid: uid,
    parent: COLLECTION,
    payload: {
      schemaVersion: 5,
      uid,
      path: `${COLLECTION_PATH}/get-${uid}`,
      pathSegment: `get-${uid}`,
      name,
      method: 'GET',
      url: 'https://api.openheaders.io/v1',
      auth: { type: 'inherit' },
      body: { type: 'none' },
    },
    orderKey,
  }).batch;

const idsOf = (batch: MutationBatch): string[] => batch.mutations.map((env) => env.mutationId);

let oracle: EntityOracle;

function entries(): NotAcceptedEntry[] {
  return notAcceptedEntriesOf(
    oracle.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH),
  );
}

const placedInTheCollection = (): string[] =>
  oracle.liveOrderedSetItems(COLLECTION.type, COLLECTION.uid, REQUEST_FOLDER_ITEMS_PATH).map(({ itemId }) => itemId);

beforeEach(async () => {
  installBackingStorage();
  await installHostStorage();
  installTestIdentitySnapshot('org-test');
  clock = 0;
  __resetMutationStreamBridgeForTests();
  setOracleHostHooks({ broadcastScopeRemade: () => undefined });

  __initSyncServiceForTests(WS, { log: new InMemoryMutationLog() });
  const engine = getOracleForWorkspace(WS);
  if (!engine) throw new Error('the workspace has no engine');
  oracle = engine;
  await oracle.apply(collectionMade(COLLECTION.uid, 'Api', 'm'), 'inbound');
  await oracle.apply(requestMade(USERS, 'Get users', 'g'), 'inbound');
  await oracle.apply(requestMade(ORDERS, 'Get orders', 'm'), 'inbound');
});

afterEach(() => {
  disposeSyncService();
  setOracleHostHooks({});
  clearTestIdentitySnapshot();
});

describe('a new request, refused', () => {
  it('is one entry, the request, with its slot — and none of its collection', async () => {
    const made = requestMade(TEAMS, 'Get teams', 't');
    await oracle.apply(made, 'person');

    await keepAndUndoRefusedWrites(WS, idsOf(made), {}, () => AT);

    expect(entries()).toEqual([
      { itemType: REQUEST_ENTITY_TYPE, itemId: TEAMS, name: 'Get teams', writes: made.mutations, refusedAt: AT },
    ]);
    expect(oracle.materializeOne(REQUEST_ENTITY_TYPE, TEAMS)).toBeNull();
    expect(placedInTheCollection()).toEqual([USERS, ORDERS]);
  });

  it('is one entry still where its slot is refused first and its create after', async () => {
    const made = requestMade(TEAMS, 'Get teams', 't');
    const [create, slot] = made.mutations;
    await oracle.apply(made, 'person');

    await keepAndUndoRefusedWrites(WS, [slot.mutationId], {}, () => AT);
    await keepAndUndoRefusedWrites(WS, [create.mutationId], {}, () => AT + 100);

    expect(entries()).toEqual([
      { itemType: REQUEST_ENTITY_TYPE, itemId: TEAMS, name: 'Get teams', writes: [create, slot], refusedAt: AT + 100 },
    ]);
  });

  it('is put back with its slot by Apply again, and its entry leaves the record', async () => {
    const made = requestMade(TEAMS, 'Get teams', 't');
    await oracle.apply(made, 'person');
    await keepAndUndoRefusedWrites(WS, idsOf(made), {}, () => AT);

    const outcomes = await applyNotAcceptedEntriesAgain(
      WS,
      [{ itemType: REQUEST_ENTITY_TYPE, itemId: TEAMS }],
      'person',
    );

    expect(outcomes).toEqual([{ itemType: REQUEST_ENTITY_TYPE, itemId: TEAMS, applied: true }]);
    expect(oracle.materializeOne(REQUEST_ENTITY_TYPE, TEAMS)).not.toBeNull();
    expect(placedInTheCollection()).toEqual([USERS, ORDERS, TEAMS]);
    expect(entries()).toEqual([]);
  });
});

describe('a deleted request, refused', () => {
  const gone = (): MutationBatch => deleteRequest(ctx(), { requestUid: USERS, parent: COLLECTION }).batch;

  it('is one entry, the request, named once it reads again', async () => {
    const refused = gone();
    await oracle.apply(refused, 'person');

    await keepAndUndoRefusedWrites(WS, idsOf(refused), {}, () => AT);

    expect(entries()).toEqual([
      { itemType: REQUEST_ENTITY_TYPE, itemId: USERS, name: 'Get users', writes: refused.mutations, refusedAt: AT },
    ]);
    expect(oracle.materializeOne(REQUEST_ENTITY_TYPE, USERS)).not.toBeNull();
    expect(placedInTheCollection()).toEqual([USERS, ORDERS]);
  });

  it("ends in the delete where the delete is refused first and its slot's removal after", async () => {
    const refused = gone();
    const [unplaced, deleted] = refused.mutations;
    await oracle.apply(refused, 'person');

    await keepAndUndoRefusedWrites(WS, [deleted.mutationId], {}, () => AT);
    await keepAndUndoRefusedWrites(WS, [unplaced.mutationId], {}, () => AT + 100);

    expect(entries()).toMatchObject([{ itemType: REQUEST_ENTITY_TYPE, itemId: USERS, writes: [unplaced, deleted] }]);
    expect(entries()[0].writes.at(-1)?.body.kind).toBe('delete');
  });

  it("is the request's where its slot's removal is refused while the delete still stands", async () => {
    const refused = gone();
    const [unplaced] = refused.mutations;
    await oracle.apply(refused, 'person');

    await keepAndUndoRefusedWrites(WS, [unplaced.mutationId], {}, () => AT);

    expect(entries()).toEqual([{ itemType: REQUEST_ENTITY_TYPE, itemId: USERS, writes: [unplaced], refusedAt: AT }]);
  });
});

describe('a request only moved, refused', () => {
  it('is one entry, the request, that holds no write of the request itself', async () => {
    const moved = moveRequest(ctx(), { requestUid: ORDERS, newParent: COLLECTION, orderKey: 'c' }).batch;
    await oracle.apply(moved, 'person');
    expect(placedInTheCollection()).toEqual([ORDERS, USERS]);

    await keepAndUndoRefusedWrites(WS, idsOf(moved), {}, () => AT);

    const kept = entries();
    expect(kept).toEqual([
      { itemType: REQUEST_ENTITY_TYPE, itemId: ORDERS, name: 'Get orders', writes: moved.mutations, refusedAt: AT },
    ]);
    expect(notAcceptedEntryWritesItem(kept[0])).toBe(false);
    expect(placedInTheCollection()).toEqual([USERS, ORDERS]);
  });
});

describe('a new collection, refused', () => {
  it('is one entry, the collection — and none of the workspace roots', async () => {
    const made = collectionMade('col00002', 'Docs', 't');
    await oracle.apply(made, 'person');

    await keepAndUndoRefusedWrites(WS, idsOf(made), {}, () => AT);

    expect(entries()).toEqual([
      {
        itemType: REQUEST_COLLECTION_ENTITY_TYPE,
        itemId: 'col00002',
        name: 'Docs',
        writes: made.mutations,
        refusedAt: AT,
      },
    ]);
  });
});
