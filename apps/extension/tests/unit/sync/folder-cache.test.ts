/**
 * Phase B Folder — folder cache subscribes to broadcast, re-projects
 * via parent-walk, persists to chrome.storage.local. Mirrors
 * collection-cache.test.ts.
 */

import { hostStorage } from '@openheaders/core/storage';
import {
  COLLECTION_ENTITY_TYPE,
  createFolder,
  FOLDER_CHILDREN_PATH,
  FOLDER_ENTITY_TYPE,
  renameFolder,
} from '@openheaders/core/sync';
import { seedCollection } from '@openheaders/core/sync-builders/projections/collection-projection';
import type { Collection } from '@openheaders/core/types';
import { type PersistedLocalFolder, wsKeys } from '@openheaders/oracle/storage';
import { InMemoryBroadcast } from '@openheaders/oracle/sync/broadcast';
import { createFolderCache } from '@openheaders/oracle/sync/caches/folder-cache';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { EntityOracle, type LockAcquirer } from '@openheaders/oracle/sync/oracle';
import { InMemoryPendingIntents } from '@openheaders/oracle/sync/pending-intents';
import { beforeEach, describe, expect, it } from 'vitest';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';

const lock: LockAcquirer = async (_ws, _t, _id, fn) => fn();

const makeCollection = (uid: string): Collection =>
  ({
    schemaVersion: 5,
    uid,
    name: `coll-${uid}`,
    path: `rules/${uid}`,
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
  }) as unknown as Collection;

let hlcCounter = 0;
const ctxFactory = () => {
  hlcCounter += 1;
  return {
    workspaceId: 'ws-1',
    hlc: { physicalMs: 1_000 + hlcCounter, logical: 0, nodeId: 'n0' },
    surfaceId: 's',
    deviceId: 'd',
  };
};

let oracle: EntityOracle;
let broadcast: InMemoryBroadcast;

beforeEach(() => {
  hlcCounter = 0;
  broadcast = new InMemoryBroadcast();
  oracle = new EntityOracle({
    workspaceId: 'ws-1',
    lock,
    log: new InMemoryMutationLog(),
    intents: new InMemoryPendingIntents(),
    broadcast,
  });
});

describe('FolderCache', () => {
  it('seeds folders into oracle and projects them with reconstructed paths', async () => {
    const coll = makeCollection('col-1');
    await oracle.apply(seedCollection(coll, ctxFactory()), 'person');

    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);
    const persisted: PersistedLocalFolder[] = [
      { schemaVersion: 5, uid: 'f-1', path: `${coll.path}/login-f-1`, name: 'Login' },
    ];
    await cache.seedFromPersistedFolders(persisted, [coll]);
    const folders = cache.getFolders();
    expect(folders.map((f) => f.uid)).toEqual(['f-1']);
    expect(folders[0].path).toBe(`${coll.path}/login-f-1`);
    cache.dispose();
  });

  it('updates the cache when a folder is renamed via the catalog', async () => {
    const coll = makeCollection('col-2');
    await oracle.apply(seedCollection(coll, ctxFactory()), 'person');
    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);
    await cache.seedFromPersistedFolders(
      [{ schemaVersion: 5, uid: 'f-r', path: `${coll.path}/old-f-r`, name: 'Old' }],
      [coll],
    );

    const intent = renameFolder(ctxFactory(), { folderUid: 'f-r', name: 'New name' });
    await oracle.apply(intent.batch, 'person');
    const folders = cache.getFolders();
    expect(folders[0].name).toBe('New name');
    // Path stays stable across rename — legacy invariant via persisted pathSegment.
    expect(folders[0].path).toBe(`${coll.path}/old-f-r`);
    cache.dispose();
  });

  it('updates when a folder is created via the catalog (parent slot landed)', async () => {
    const coll = makeCollection('col-3');
    await oracle.apply(seedCollection(coll, ctxFactory()), 'person');
    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);
    expect(cache.getFolders()).toEqual([]);

    const intent = createFolder(ctxFactory(), {
      folderUid: 'f-new',
      parent: { type: COLLECTION_ENTITY_TYPE, uid: coll.uid },
      name: 'Fresh',
    });
    await oracle.apply(intent.batch, 'person');
    expect(cache.getFolders().map((f) => f.uid)).toEqual(['f-new']);
    cache.dispose();
  });

  it('refreshes on parent-slot envelopes (nested folders)', async () => {
    const coll = makeCollection('col-4');
    await oracle.apply(seedCollection(coll, ctxFactory()), 'person');
    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);

    const root = createFolder(ctxFactory(), {
      folderUid: 'r',
      parent: { type: COLLECTION_ENTITY_TYPE, uid: coll.uid },
      name: 'Root',
    });
    await oracle.apply(root.batch, 'person');
    const leaf = createFolder(ctxFactory(), {
      folderUid: 'l',
      parent: { type: FOLDER_ENTITY_TYPE, uid: 'r' },
      name: 'Leaf',
    });
    await oracle.apply(leaf.batch, 'person');

    const folders = cache.getFolders();
    const byUid = new Map(folders.map((f) => [f.uid, f]));
    expect(byUid.get('r')?.path).toBe(`${coll.path}/root-r`);
    expect(byUid.get('l')?.path).toBe(`${coll.path}/root-r/leaf-l`);
    cache.dispose();
  });

  it('bulk seed re-projects once — one listener fire for the whole batch', async () => {
    const coll = makeCollection('col-b');
    await oracle.apply(seedCollection(coll, ctxFactory()), 'person');
    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);
    let fires = 0;
    cache.onChange(() => {
      fires += 1;
    });
    await cache.seedFromPersistedFolders(
      [
        { schemaVersion: 5, uid: 'f-1', path: `${coll.path}/a-f-1`, name: 'A' },
        { schemaVersion: 5, uid: 'f-2', path: `${coll.path}/a-f-1/b-f-2`, name: 'B' },
        { schemaVersion: 5, uid: 'f-3', path: `${coll.path}/a-f-1/b-f-2/c-f-3`, name: 'C' },
      ],
      [coll],
    );
    expect(fires).toBe(1);
    cache.dispose();
  });

  it('resolves deep nesting across sibling branches', async () => {
    const collA = makeCollection('col-da');
    const collB = makeCollection('col-db');
    await oracle.apply(seedCollection(collA, ctxFactory()), 'person');
    await oracle.apply(seedCollection(collB, ctxFactory()), 'person');
    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);
    await cache.seedFromPersistedFolders(
      [
        { schemaVersion: 5, uid: 'da-1', path: `${collA.path}/x-da-1`, name: 'X' },
        { schemaVersion: 5, uid: 'da-2', path: `${collA.path}/x-da-1/y-da-2`, name: 'Y' },
        { schemaVersion: 5, uid: 'da-3', path: `${collA.path}/x-da-1/y-da-2/z-da-3`, name: 'Z' },
        { schemaVersion: 5, uid: 'db-1', path: `${collB.path}/w-db-1`, name: 'W' },
      ],
      [collA, collB],
    );
    const byUid = new Map(cache.getFolders().map((f) => [f.uid, f]));
    expect(byUid.get('da-3')?.path).toBe(`${collA.path}/x-da-1/y-da-2/z-da-3`);
    expect(byUid.get('db-1')?.path).toBe(`${collB.path}/w-db-1`);
    expect(byUid.size).toBe(4);
    cache.dispose();
  });

  it('ignores rule envelopes', () => {
    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);
    let fires = 0;
    cache.onChange(() => {
      fires += 1;
    });
    broadcast.publish({
      envelope: {
        mutationId: 'r1',
        hlc: { physicalMs: 1, logical: 0, nodeId: 'n0' },
        origin: { surfaceId: 's', deviceId: 'd' },
        workspaceId: 'ws-1',
        orgId: 'org-test',
        mutatorVersion: 1,
        body: { kind: 'setField', type: 'rule', id: 'rule-x', path: 'name', value: 'x' },
      },
      outcome: { status: 'applied' },
    });
    expect(fires).toBe(0);
    cache.dispose();
  });

  it('dispose drops the broadcast subscription', async () => {
    const coll = makeCollection('col-5');
    await oracle.apply(seedCollection(coll, ctxFactory()), 'person');
    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);
    await cache.seedFromPersistedFolders(
      [{ schemaVersion: 5, uid: 'f-d', path: `${coll.path}/x-f-d`, name: 'X' }],
      [coll],
    );
    cache.dispose();

    const intent = renameFolder(ctxFactory(), { folderUid: 'f-d', name: 'Renamed' });
    await oracle.apply(intent.batch, 'person');
    expect(cache.getFolders()[0].name).toBe('X');
  });

  it('seeds sibling slots with ascending keys in persisted order (restart keeps the order)', async () => {
    const coll = makeCollection('col-k');
    await oracle.apply(seedCollection(coll, ctxFactory()), 'person');
    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);
    await cache.seedFromPersistedFolders(
      [
        { schemaVersion: 5, uid: 'f-z', path: `${coll.path}/z-f-z`, name: 'Z' },
        { schemaVersion: 5, uid: 'f-a', path: `${coll.path}/a-f-a`, name: 'A' },
        { schemaVersion: 5, uid: 'f-m', path: `${coll.path}/m-f-m`, name: 'M' },
      ],
      [coll],
    );
    const slots = oracle.liveOrderedSetItems(COLLECTION_ENTITY_TYPE, coll.uid, FOLDER_CHILDREN_PATH);
    expect(slots.map((s) => s.itemId)).toEqual(['f-z', 'f-a', 'f-m']);
    expect(slots[0].key < slots[1].key && slots[1].key < slots[2].key).toBe(true);
    expect(cache.getFolders().map((f) => f.uid)).toEqual(['f-z', 'f-a', 'f-m']);
    cache.dispose();
  });

  it("seeds siblings in the persisted tree-order record's order, array order for the rest", async () => {
    installBackingStorage();
    const coll = makeCollection('col00001');
    await oracle.apply(seedCollection(coll, ctxFactory()), 'person');
    await hostStorage.set(wsKeys('ws-1').treeOrder, {
      schemaVersion: 5,
      containers: { 'collection:col00001': { folders: ['fol0000m', 'fol0000z'], items: [] } },
    });
    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);
    await cache.seedFromPersistedFolders(
      [
        { schemaVersion: 5, uid: 'fol0000z', path: `${coll.path}/z-fol0000z`, name: 'Z' },
        { schemaVersion: 5, uid: 'fol0000b', path: `${coll.path}/b-fol0000b`, name: 'B' },
        { schemaVersion: 5, uid: 'fol0000a', path: `${coll.path}/a-fol0000a`, name: 'A' },
        { schemaVersion: 5, uid: 'fol0000m', path: `${coll.path}/m-fol0000m`, name: 'M' },
      ],
      [coll],
    );
    const slots = oracle.liveOrderedSetItems(COLLECTION_ENTITY_TYPE, coll.uid, FOLDER_CHILDREN_PATH);
    expect(slots.map((s) => s.itemId)).toEqual(['fol0000m', 'fol0000z', 'fol0000b', 'fol0000a']);
    cache.dispose();
  });
});
