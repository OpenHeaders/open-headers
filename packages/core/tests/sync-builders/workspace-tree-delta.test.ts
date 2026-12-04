/**
 * Coverage for the working-tree delta emission
 * (`sync-builders/mutations/workspace-tree-delta.ts`).
 *
 * The load-bearing properties:
 *   - three-way discipline — only files that moved against the
 *     last-materialized baseline are tree-authored; a file the engine
 *     is merely ahead of (stale materialization) emits NOTHING, so the
 *     sweep can never revert a just-applied batch;
 *   - deletions are gated on the baseline — an entity whose manifest
 *     the materializer never wrote is not deletable from the tree side;
 *   - tree-authored values converge a live store to the tree's state
 *     through the ordinary mutators (creates, diff-updates, moves).
 */

import { describe, expect, it } from 'vitest';
import {
  FOLDER_CHILDREN_PATH,
  FOLDER_ITEMS_PATH,
  GRPC_REQUEST_ENTITY_TYPE,
  InMemoryDocumentStore,
  type MutatorContext,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_FOLDER_ITEMS_PATH,
  WORKSPACE_ROOTS_ENTITY_TYPE,
  WORKSPACE_ROOTS_ID,
  WORKSPACE_ROOTS_RULE_COLLECTIONS_PATH,
} from '../../src/sync';
import type { EmissionBatch } from '../../src/sync-builders/mutations/workspace-import-emission';
import {
  keptContainerManifests,
  synthesizeWorkspaceTreeDelta,
} from '../../src/sync-builders/mutations/workspace-tree-delta';
import type {
  Collection,
  Environment,
  Folder,
  GrpcRequest,
  HeaderRule,
  Rule,
  Variable,
  Vault,
  WebSocketRequest,
} from '../../src/types';
import type { TreeReadResult, WorkspaceTreeState } from '../../src/workspace-tree';

let hlcMs = 1_000;
const nextCtx = (): MutatorContext => {
  hlcMs += 1_000;
  return {
    workspaceId: 'ws-1',
    orgId: 'org-test',
    hlc: { physicalMs: hlcMs, logical: 0, nodeId: 'node-tree' },
    surfaceId: 'sw',
    deviceId: 'device-a',
  };
};

const liveReaderFor = (store: InMemoryDocumentStore) => (entityType: string, id: string, setPath: string) =>
  store
    .liveOrderedSetItems(entityType, id, setPath)
    .map((entry) => ({ itemId: entry.itemId, orderKey: entry.key, item: entry.item }));

function applyTo(store: InMemoryDocumentStore, batches: EmissionBatch[]): void {
  for (const { batch } of batches) {
    for (const env of batch.mutations) store.apply(env);
  }
}

const workspace = {
  schemaVersion: 5,
  uid: 'wsaaaaaa',
  name: 'Tree Delta',
  orgId: '01890000-0000-7000-8000-000000000000',
};

function emptyState(overrides: Partial<WorkspaceTreeState> = {}): WorkspaceTreeState {
  return {
    workspace,
    rules: [],
    collections: [],
    folders: [],
    requests: [],
    grpcRequests: [],
    websocketRequests: [],
    mqttRequests: [],
    graphqlRequests: [],
    requestCollections: [],
    requestFolders: [],
    templates: [],
    templateCollections: [],
    templateFolders: [],
    environments: [],
    workspaceVariables: null,
    vault: null,
    trustedRoots: null,
    specRules: null,
    specs: [],
    mocks: [],
    liveWorkflows: [],
    liveVariables: [],
    ...overrides,
  };
}

function asNext(state: WorkspaceTreeState): TreeReadResult['state'] {
  return state;
}

const baseRule: HeaderRule = {
  schemaVersion: 5,
  uid: 'rul00001',
  path: 'rules/probe-rul00001',
  name: 'Probe',
  enabled: true,
  type: 'header',
  conditions: [{ uid: 'cond0001', type: 'url', operator: 'contains', value: 'openheaders.io' }],
  action: {
    requestHeaders: [{ uid: 'hdr00001', operation: 'set', headerName: 'X-A', value: '1' }],
    responseHeaders: [],
  },
} as unknown as HeaderRule;

const editedRule: HeaderRule = {
  ...baseRule,
  name: 'Probe (vim)',
  enabled: false,
} as unknown as HeaderRule;

const RULE_MANIFEST = 'rules/probe-rul00001/rule.yaml';

function delta(args: {
  prev: WorkspaceTreeState;
  next: WorkspaceTreeState;
  changed?: string[];
  removed?: string[];
  store?: InMemoryDocumentStore;
}): EmissionBatch[] {
  const store = args.store ?? new InMemoryDocumentStore();
  return synthesizeWorkspaceTreeDelta({
    prev: args.prev,
    next: asNext(args.next),
    changedPaths: new Set(args.changed ?? []),
    removedPaths: new Set(args.removed ?? []),
    deps: { nextCtx, liveSetEntries: liveReaderFor(store) },
  });
}

describe('synthesizeWorkspaceTreeDelta — three-way discipline', () => {
  it('a file the engine is ahead of (unchanged vs baseline) emits nothing', () => {
    // Engine holds the edited rule; the tree still holds the stale
    // pre-edit bytes, but the file matches the baseline (not changed).
    const batches = delta({
      prev: emptyState({ rules: [editedRule as Rule] }),
      next: emptyState({ rules: [baseRule as Rule] }),
      changed: [],
    });
    expect(batches).toHaveLength(0);
  });

  it('a hand-edited manifest converges the store to the tree value', () => {
    const store = new InMemoryDocumentStore();
    const seed = delta({
      prev: emptyState(),
      next: emptyState({ rules: [baseRule as Rule] }),
      changed: [RULE_MANIFEST],
      store,
    });
    applyTo(store, seed);

    const batches = delta({
      prev: emptyState({ rules: [baseRule as Rule] }),
      next: emptyState({ rules: [editedRule as Rule] }),
      changed: [RULE_MANIFEST],
      store,
    });
    expect(batches.length).toBeGreaterThan(0);
    applyTo(store, batches);
    const data = store.materializeOne('rule', 'rul00001')?.data as HeaderRule;
    expect(data.name).toBe('Probe (vim)');
    expect(data.enabled).toBe(false);
  });

  it('a hand-added manifest emits a create-first seed batch', () => {
    const batches = delta({
      prev: emptyState(),
      next: emptyState({ rules: [baseRule as Rule] }),
      changed: [RULE_MANIFEST],
    });
    expect(batches).toHaveLength(1);
    expect(batches[0].batch.mutations[0].body.kind).toBe('create');
  });

  it('an unchanged tree-authored file (formatting-only edit) emits nothing', () => {
    const batches = delta({
      prev: emptyState({ rules: [baseRule as Rule] }),
      next: emptyState({ rules: [baseRule as Rule] }),
      changed: [RULE_MANIFEST],
    });
    expect(batches).toHaveLength(0);
  });
});

describe('synthesizeWorkspaceTreeDelta — deletions', () => {
  it('a manifest missing from disk but present in the baseline tombstones the entity', () => {
    const batches = delta({
      prev: emptyState({ rules: [baseRule as Rule] }),
      next: emptyState(),
      removed: [RULE_MANIFEST],
    });
    expect(batches).toHaveLength(1);
    expect(batches[0].batch.mutations[0].body).toMatchObject({ kind: 'delete', type: 'rule', id: 'rul00001' });
  });

  it('an engine entity the materializer never wrote is NOT deleted by its absence', () => {
    const batches = delta({
      prev: emptyState({ rules: [baseRule as Rule] }),
      next: emptyState(),
      removed: [],
    });
    expect(batches).toHaveLength(0);
  });

  const col = { schemaVersion: 5, uid: 'col0000a', path: 'rules/api-col0000a', name: 'API' } as never;
  const ruleInCol = { ...baseRule, path: 'rules/api-col0000a/probe-rul00001' } as Rule;

  it('a vanished leaf under a live parent tombstones its parent items slot too', () => {
    const batches = delta({
      prev: emptyState({ collections: [col], rules: [ruleInCol] }),
      next: emptyState({ collections: [col] }),
      removed: ['rules/api-col0000a/probe-rul00001/rule.yaml'],
    });
    expect(batches).toHaveLength(1);
    expect(batches[0].batch.mutations.map((m) => m.body)).toMatchObject([
      { kind: 'removeFromSet', type: 'collection', id: 'col0000a', path: FOLDER_ITEMS_PATH, itemId: 'rul00001' },
      { kind: 'delete', type: 'rule', id: 'rul00001' },
    ]);
  });

  it('a vanished leaf whose parent vanished with it takes the bare tombstone', () => {
    const batches = delta({
      prev: emptyState({ collections: [col], rules: [ruleInCol] }),
      next: emptyState(),
      removed: ['rules/api-col0000a/probe-rul00001/rule.yaml', 'rules/api-col0000a/_collection.yaml'],
    });
    const ruleBatch = batches.find((b) => b.label === 'rule:rul00001 (delete)');
    expect(ruleBatch?.batch.mutations.map((m) => m.body)).toEqual([{ kind: 'delete', type: 'rule', id: 'rul00001' }]);
    expect(batches.map((b) => b.label)).toContain('collection:col0000a (delete)');
  });

  const COL_MANIFEST = 'rules/api-col0000a/_collection.yaml';
  const otherRule = { ...baseRule, uid: 'rul00002', path: 'rules/api-col0000a/other-rul00002' } as Rule;

  it("a collection whose manifest is gone while a leaf's file is left in it is not deleted", () => {
    const prev = emptyState({ collections: [col], rules: [ruleInCol] });
    const next = emptyState();
    expect(delta({ prev, next, removed: [COL_MANIFEST] })).toEqual([]);
    expect(keptContainerManifests({ prev, next: asNext(next), removedPaths: new Set([COL_MANIFEST]) })).toEqual([
      COL_MANIFEST,
    ]);
  });

  it('a leaf that vanished from a collection kept for another leaf tombstones its slot there', () => {
    const batches = delta({
      prev: emptyState({ collections: [col], rules: [ruleInCol, otherRule] }),
      next: emptyState(),
      removed: [COL_MANIFEST, 'rules/api-col0000a/probe-rul00001/rule.yaml'],
    });
    expect(batches.map((b) => b.label)).toEqual(['rule:rul00001 (delete)']);
    expect(batches[0].batch.mutations.map((m) => m.body)).toMatchObject([
      { kind: 'removeFromSet', type: 'collection', id: 'col0000a', path: FOLDER_ITEMS_PATH, itemId: 'rul00001' },
      { kind: 'delete', type: 'rule', id: 'rul00001' },
    ]);
  });

  it("a folder whose manifest is gone while its leaf's file is left is not deleted, nor is anything above it", () => {
    const folder = {
      schemaVersion: 5,
      uid: 'fol0000f',
      path: 'rules/api-col0000a/auth-fol0000f',
      name: 'Auth',
    } as Folder;
    const ruleInFolder = { ...baseRule, path: `${folder.path}/probe-rul00001` } as Rule;
    const prev = emptyState({ collections: [col], folders: [folder], rules: [ruleInFolder] });
    const removed = [`${folder.path}/_folder.yaml`, COL_MANIFEST];
    expect(delta({ prev, next: emptyState(), removed })).toEqual([]);
    expect(keptContainerManifests({ prev, next: asNext(emptyState()), removedPaths: new Set(removed) })).toEqual([
      `${folder.path}/_folder.yaml`,
      COL_MANIFEST,
    ]);
  });

  it('a folder whose directory was renamed above it, its manifest not read there, is not deleted for the leaf read under it', () => {
    const auth = {
      schemaVersion: 5,
      uid: 'fol0000f',
      path: 'rules/api-col0000a/auth-fol0000f',
      name: 'Auth',
    } as Folder;
    const deep = { schemaVersion: 5, uid: 'fol0000d', path: `${auth.path}/deep-fol0000d`, name: 'Deep' } as Folder;
    const inner = { ...baseRule, path: `${deep.path}/probe-rul00001` } as Rule;
    const renamedAuth = { ...auth, path: 'rules/api-col0000a/authz-fol0000f' };
    const renamedInner = { ...inner, path: `${renamedAuth.path}/deep-fol0000d/probe-rul00001` };
    const prev = emptyState({ collections: [col], folders: [auth, deep], rules: [inner] });
    const next = emptyState({ collections: [col], folders: [renamedAuth], rules: [renamedInner] });
    const removed = [`${auth.path}/_folder.yaml`, `${deep.path}/_folder.yaml`, `${inner.path}/rule.yaml`];
    const changed = [
      `${renamedAuth.path}/_folder.yaml`,
      `${renamedAuth.path}/deep-fol0000d/_folder.yaml`,
      `${renamedInner.path}/rule.yaml`,
    ];
    const labels = delta({ prev, next, changed, removed }).map((b) => b.label);
    expect(labels.filter((label) => label.endsWith('(delete)'))).toEqual([]);
    expect(keptContainerManifests({ prev, next: asNext(next), removedPaths: new Set(removed) })).toEqual([
      `${deep.path}/_folder.yaml`,
    ]);
  });

  it('an empty folder renamed the same way is not deleted for a rule new to the engine read under it — the rule is slotted on it', () => {
    const auth = {
      schemaVersion: 5,
      uid: 'fol0000f',
      path: 'rules/api-col0000a/auth-fol0000f',
      name: 'Auth',
    } as Folder;
    const deep = { schemaVersion: 5, uid: 'fol0000d', path: `${auth.path}/deep-fol0000d`, name: 'Deep' } as Folder;
    const renamedAuth = { ...auth, path: 'rules/api-col0000a/authz-fol0000f' };
    const fresh = { ...baseRule, path: `${renamedAuth.path}/deep-fol0000d/probe-rul00001` } as Rule;
    const prev = emptyState({ collections: [col], folders: [auth, deep] });
    const next = emptyState({ collections: [col], folders: [renamedAuth], rules: [fresh] });
    const removed = [`${auth.path}/_folder.yaml`, `${deep.path}/_folder.yaml`];
    const changed = [
      `${renamedAuth.path}/_folder.yaml`,
      `${renamedAuth.path}/deep-fol0000d/_folder.yaml`,
      `${fresh.path}/rule.yaml`,
    ];
    const batches = delta({ prev, next, changed, removed });
    expect(batches.map((b) => b.label).filter((label) => label.endsWith('(delete)'))).toEqual([]);
    expect(batches.flatMap((b) => b.batch.mutations.map((m) => m.body))).toContainEqual(
      expect.objectContaining({ kind: 'addToSet', type: 'folder', id: 'fol0000d', path: FOLDER_ITEMS_PATH }),
    );
    expect(keptContainerManifests({ prev, next: asNext(next), removedPaths: new Set(removed) })).toEqual([
      `${deep.path}/_folder.yaml`,
    ]);
  });

  it('names nothing kept where the reading removed nothing', () => {
    const prev = emptyState({ collections: [col], rules: [ruleInCol] });
    expect(keptContainerManifests({ prev, next: asNext(emptyState()), removedPaths: new Set() })).toEqual([]);
  });
});

describe('synthesizeWorkspaceTreeDelta — moves', () => {
  it('a directory rename emits a single path setField', () => {
    const moved = { ...baseRule, path: 'rules/renamed-rul00001' } as Rule;
    const batches = delta({
      prev: emptyState({ rules: [baseRule as Rule] }),
      next: emptyState({ rules: [moved] }),
      changed: ['rules/renamed-rul00001/rule.yaml'],
    });
    expect(batches).toHaveLength(1);
    expect(batches[0].batch.mutations[0].body).toMatchObject({
      kind: 'setField',
      type: 'rule',
      path: 'path',
      value: 'rules/renamed-rul00001',
    });
  });

  it('a leaf moved across parents transfers its items slot and writes the path', () => {
    const colA = { schemaVersion: 5, uid: 'col0000a', path: 'rules/col-a-col0000a', name: 'A' } as never;
    const colB = { schemaVersion: 5, uid: 'col0000b', path: 'rules/col-b-col0000b', name: 'B' } as never;
    const atA = { ...baseRule, path: 'rules/col-a-col0000a/probe-rul00001' } as Rule;
    const atB = { ...baseRule, path: 'rules/col-b-col0000b/probe-rul00001' } as Rule;
    const batches = delta({
      prev: emptyState({ collections: [colA, colB], rules: [atA] }),
      next: emptyState({ collections: [colA, colB], rules: [atB] }),
      changed: ['rules/col-b-col0000b/probe-rul00001/rule.yaml'],
    });
    expect(batches).toHaveLength(1);
    expect(batches[0].batch.mutations.map((m) => m.body)).toMatchObject([
      { kind: 'removeFromSet', type: 'collection', id: 'col0000a', path: FOLDER_ITEMS_PATH, itemId: 'rul00001' },
      {
        kind: 'addToSet',
        type: 'collection',
        id: 'col0000b',
        path: FOLDER_ITEMS_PATH,
        itemId: 'rul00001',
        item: { uid: 'rul00001', type: 'rule' },
      },
      { kind: 'setField', type: 'rule', id: 'rul00001', path: 'path', value: 'rules/col-b-col0000b/probe-rul00001' },
    ]);
  });

  it('a leaf whose ancestor renamed in place keeps its slot and only writes the path', () => {
    const colA = { schemaVersion: 5, uid: 'col0000a', path: 'rules/col-a-col0000a', name: 'A' } as never;
    const colRenamed = { schemaVersion: 5, uid: 'col0000a', path: 'rules/renamed-col0000a', name: 'A' } as never;
    const before = { ...baseRule, path: 'rules/col-a-col0000a/probe-rul00001' } as Rule;
    const after = { ...baseRule, path: 'rules/renamed-col0000a/probe-rul00001' } as Rule;
    const batches = delta({
      prev: emptyState({ collections: [colA], rules: [before] }),
      next: emptyState({ collections: [colRenamed], rules: [after] }),
      changed: ['rules/renamed-col0000a/probe-rul00001/rule.yaml'],
    });
    const move = batches.find((b) => b.label === 'rule:rul00001 (move)');
    expect(move?.batch.mutations.map((m) => m.body.kind)).toEqual(['setField']);
  });

  it("a folder moved across parents is one slot transfer on the parents' folders sets", () => {
    const colA = { schemaVersion: 5, uid: 'col0000a', path: 'rules/col-a-col0000a', name: 'A' } as never;
    const colB = { schemaVersion: 5, uid: 'col0000b', path: 'rules/col-b-col0000b', name: 'B' } as never;
    const folderAtA = {
      schemaVersion: 5,
      uid: 'fol00001',
      path: 'rules/col-a-col0000a/sub-fol00001',
      name: 'Sub',
    } as never;
    const folderAtB = {
      schemaVersion: 5,
      uid: 'fol00001',
      path: 'rules/col-b-col0000b/sub-fol00001',
      name: 'Sub',
    } as never;
    const batches = delta({
      prev: emptyState({ collections: [colA, colB], folders: [folderAtA] }),
      next: emptyState({ collections: [colA, colB], folders: [folderAtB] }),
      changed: ['rules/col-b-col0000b/sub-fol00001/_folder.yaml'],
    });
    // The folder's path is a projection — nothing else to write; every
    // leaf beneath it re-projects from the new slot.
    expect(batches.map((b) => b.label)).toEqual(['folder:fol00001 (move)']);
    expect(batches[0].batch.mutations.map((m) => m.body)).toMatchObject([
      { kind: 'removeFromSet', type: 'collection', id: 'col0000a', path: FOLDER_CHILDREN_PATH, itemId: 'fol00001' },
      {
        kind: 'addToSet',
        type: 'collection',
        id: 'col0000b',
        path: FOLDER_CHILDREN_PATH,
        itemId: 'fol00001',
        item: { uid: 'fol00001' },
      },
    ]);
  });

  it('a folder whose ancestor renamed in place keeps its slot and only writes the path', () => {
    const colA = { schemaVersion: 5, uid: 'col0000a', path: 'rules/col-a-col0000a', name: 'A' } as never;
    const colRenamed = { schemaVersion: 5, uid: 'col0000a', path: 'rules/renamed-col0000a', name: 'A' } as never;
    const before = {
      schemaVersion: 5,
      uid: 'fol00001',
      path: 'rules/col-a-col0000a/sub-fol00001',
      name: 'Sub',
    } as never;
    const after = {
      schemaVersion: 5,
      uid: 'fol00001',
      path: 'rules/renamed-col0000a/sub-fol00001',
      name: 'Sub',
    } as never;
    const batches = delta({
      prev: emptyState({ collections: [colA], folders: [before] }),
      next: emptyState({ collections: [colRenamed], folders: [after] }),
      changed: ['rules/renamed-col0000a/sub-fol00001/_folder.yaml'],
    });
    const move = batches.find((b) => b.label === 'folder:fol00001 (move)');
    expect(move?.batch.mutations.map((m) => m.body.kind)).toEqual(['setField']);
  });
});

describe('synthesizeWorkspaceTreeDelta — order:', () => {
  const COL_PATH = 'rules/col-a-col0000a';
  const collection = (order?: string[]): Collection => ({
    schemaVersion: 5,
    uid: 'col0000a',
    path: COL_PATH,
    name: 'A',
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
    ...(order ? { order } : {}),
  });
  const ruleAt = (uid: string, slug: string, parentPath = COL_PATH): Rule =>
    ({ ...baseRule, uid, path: `${parentPath}/${slug}-${uid}` }) as Rule;
  const a = ruleAt('rul0000a', 'a');
  const b = ruleAt('rul0000b', 'b');
  const c = ruleAt('rul0000c', 'c');
  const manifestOf = (rule: Rule): string => `${rule.path}/rule.yaml`;
  const liveOrder = (store: InMemoryDocumentStore, type = 'collection', id = 'col0000a', setPath = FOLDER_ITEMS_PATH) =>
    store.liveOrderedSetItems(type, id, setPath).map((entry) => entry.itemId);

  /** A store holding the collection with a, b, c slotted in that order. */
  function seeded(): InMemoryDocumentStore {
    const store = new InMemoryDocumentStore();
    applyTo(
      store,
      delta({
        prev: emptyState(),
        next: emptyState({ collections: [collection()], rules: [a, b, c] }),
        changed: [`${COL_PATH}/_collection.yaml`, manifestOf(a), manifestOf(b), manifestOf(c)],
        store,
      }),
    );
    expect(liveOrder(store)).toEqual(['rul0000a', 'rul0000b', 'rul0000c']);
    return store;
  }

  it('a touched manifest whose order: moved one member re-keys only that member', () => {
    const store = seeded();
    const batches = delta({
      prev: emptyState({ collections: [collection()], rules: [a, b, c] }),
      next: emptyState({ collections: [collection(['c-rul0000c', 'a-rul0000a', 'b-rul0000b'])], rules: [a, b, c] }),
      changed: [`${COL_PATH}/_collection.yaml`],
      store,
    });
    expect(batches.map((batch) => batch.label)).toEqual(['collection:col0000a (reorder)']);
    expect(batches[0].batch.mutations.map((m) => m.body)).toMatchObject([
      { kind: 'moveBefore', type: 'collection', id: 'col0000a', path: FOLDER_ITEMS_PATH, itemId: 'rul0000c' },
    ]);
    applyTo(store, batches);
    expect(liveOrder(store)).toEqual(['rul0000c', 'rul0000a', 'rul0000b']);
  });

  it('a touched manifest without order: keeps the engine order', () => {
    const store = seeded();
    const renamed = { ...collection(), name: 'A (vim)' };
    const batches = delta({
      prev: emptyState({ collections: [collection()], rules: [a, b, c] }),
      next: emptyState({ collections: [renamed], rules: [a, b, c] }),
      changed: [`${COL_PATH}/_collection.yaml`],
      store,
    });
    expect(batches.map((batch) => batch.label)).toEqual(['collection:col0000a (update)']);
    expect(batches[0].batch.mutations.map((m) => m.body.kind)).toEqual(['setField']);
  });

  it("a touched manifest never unsets the sets the engine's stored collection projects", () => {
    const store = seeded();
    // The engine's collection as its storage holds it: both sets beside the fields.
    const held = {
      ...collection(),
      folders: [],
      items: [{ uid: 'rul0000a' }, { uid: 'rul0000b' }, { uid: 'rul0000c' }],
    };
    const batches = delta({
      prev: emptyState({ collections: [held], rules: [a, b, c] }),
      next: emptyState({ collections: [{ ...collection(), name: 'A (vim)' }], rules: [a, b, c] }),
      changed: [`${COL_PATH}/_collection.yaml`],
      store,
    });
    expect(batches.flatMap((batch) => batch.batch.mutations.map((m) => m.body))).toEqual([
      { kind: 'setField', type: 'collection', id: 'col0000a', path: 'name', value: 'A (vim)' },
    ]);
    applyTo(store, batches);
    expect(liveOrder(store)).toEqual(['rul0000a', 'rul0000b', 'rul0000c']);
  });

  it('an order: that matches the engine emits nothing, and order never becomes a field write', () => {
    const store = seeded();
    const batches = delta({
      prev: emptyState({ collections: [collection()], rules: [a, b, c] }),
      next: emptyState({ collections: [collection(['a-rul0000a', 'b-rul0000b', 'c-rul0000c'])], rules: [a, b, c] }),
      changed: [`${COL_PATH}/_collection.yaml`],
      store,
    });
    expect(batches).toHaveLength(0);
  });

  it('unknown names are ignored; unlisted directories follow in name order', () => {
    const store = seeded();
    const batches = delta({
      prev: emptyState({ collections: [collection()], rules: [a, b, c] }),
      next: emptyState({ collections: [collection(['ghost-gho00000', 'c-rul0000c'])], rules: [a, b, c] }),
      changed: [`${COL_PATH}/_collection.yaml`],
      store,
    });
    applyTo(store, batches);
    expect(liveOrder(store)).toEqual(['rul0000c', 'rul0000a', 'rul0000b']);
  });

  it('a fresh clone seeds the listed order across folders and items', () => {
    const store = new InMemoryDocumentStore();
    const folder = {
      schemaVersion: 5,
      uid: 'fol00001',
      path: `${COL_PATH}/sub-fol00001`,
      name: 'Sub',
      order: ['b-rul0000b', 'a-rul0000a'],
    } as Folder;
    const inFolderA = ruleAt('rul0000a', 'a', folder.path);
    const inFolderB = ruleAt('rul0000b', 'b', folder.path);
    const batches = delta({
      prev: emptyState(),
      next: emptyState({
        collections: [collection(['sub-fol00001', 'c-rul0000c'])],
        folders: [folder],
        rules: [inFolderA, inFolderB, c],
      }),
      changed: [
        `${COL_PATH}/_collection.yaml`,
        `${folder.path}/_folder.yaml`,
        manifestOf(inFolderA),
        manifestOf(inFolderB),
        manifestOf(c),
      ],
      store,
    });
    expect(batches.some((batch) => batch.label.endsWith('(reorder)'))).toBe(false);
    applyTo(store, batches);
    expect(liveOrder(store, 'folder', 'fol00001')).toEqual(['rul0000b', 'rul0000a']);
    expect(liveOrder(store, 'collection', 'col0000a', FOLDER_CHILDREN_PATH)).toEqual(['fol00001']);
  });

  it('a mixed order: lands a folder between two leaves — one merged sequence over both sets', () => {
    const store = seeded();
    const folder = { schemaVersion: 5, uid: 'fol00001', path: `${COL_PATH}/sub-fol00001`, name: 'Sub' } as Folder;
    const batches = delta({
      prev: emptyState({ collections: [collection()], rules: [a, b, c] }),
      next: emptyState({
        collections: [collection(['a-rul0000a', 'sub-fol00001', 'b-rul0000b', 'c-rul0000c'])],
        folders: [folder],
        rules: [a, b, c],
      }),
      changed: [`${COL_PATH}/_collection.yaml`, `${folder.path}/_folder.yaml`],
      store,
    });
    expect(batches.some((batch) => batch.label.endsWith('(reorder)'))).toBe(false);
    applyTo(store, batches);
    const merged = [
      ...store.liveOrderedSetItems('collection', 'col0000a', FOLDER_CHILDREN_PATH),
      ...store.liveOrderedSetItems('collection', 'col0000a', FOLDER_ITEMS_PATH),
    ]
      .sort((x, y) => (x.key < y.key ? -1 : x.key > y.key ? 1 : 0))
      .map((entry) => entry.itemId);
    expect(merged).toEqual(['rul0000a', 'fol00001', 'rul0000b', 'rul0000c']);
  });

  it('a leaf moved into a container whose order: lists it lands at the listed position', () => {
    const store = seeded();
    const colB: Collection = {
      schemaVersion: 5,
      uid: 'col0000b',
      path: 'rules/col-b-col0000b',
      name: 'B',
      variables: [],
      pinnedEnvironmentIds: [],
      defaultEnvironmentId: null,
    };
    const d = ruleAt('rul0000d', 'd', colB.path);
    applyTo(
      store,
      delta({
        prev: emptyState({ collections: [collection()], rules: [a, b, c] }),
        next: emptyState({ collections: [collection(), colB], rules: [a, b, c, d] }),
        changed: [`${colB.path}/_collection.yaml`, manifestOf(d)],
        store,
      }),
    );
    const movedD = ruleAt('rul0000d', 'd');
    const batches = delta({
      prev: emptyState({ collections: [collection(), colB], rules: [a, b, c, d] }),
      next: emptyState({
        collections: [collection(['a-rul0000a', 'd-rul0000d', 'b-rul0000b', 'c-rul0000c']), colB],
        rules: [a, b, c, movedD],
      }),
      changed: [`${COL_PATH}/_collection.yaml`, manifestOf(movedD)],
      store,
    });
    expect(batches.map((batch) => batch.label)).toEqual(['rule:rul0000d (move)']);
    applyTo(store, batches);
    expect(liveOrder(store)).toEqual(['rul0000a', 'rul0000d', 'rul0000b', 'rul0000c']);
    expect(liveOrder(store, 'collection', 'col0000b')).toEqual([]);
  });

  it('workspace.yaml order: reorders the roots', () => {
    const store = new InMemoryDocumentStore();
    const colB: Collection = {
      schemaVersion: 5,
      uid: 'col0000b',
      path: 'rules/col-b-col0000b',
      name: 'B',
      variables: [],
      pinnedEnvironmentIds: [],
      defaultEnvironmentId: null,
    };
    applyTo(
      store,
      delta({
        prev: emptyState(),
        next: emptyState({ collections: [collection(), colB] }),
        changed: [`${COL_PATH}/_collection.yaml`, `${colB.path}/_collection.yaml`],
        store,
      }),
    );
    const roots = () =>
      liveOrder(store, WORKSPACE_ROOTS_ENTITY_TYPE, WORKSPACE_ROOTS_ID, WORKSPACE_ROOTS_RULE_COLLECTIONS_PATH);
    expect(roots()).toEqual(['col0000a', 'col0000b']);
    const batches = delta({
      prev: emptyState({ collections: [collection(), colB] }),
      next: emptyState({
        workspace: { ...workspace, order: { rules: ['col-b-col0000b', 'col-a-col0000a'] } },
        collections: [collection(), colB],
      }),
      changed: ['workspace.yaml'],
      store,
    });
    expect(batches.map((batch) => batch.label)).toEqual(['workspace-roots:workspace-roots (reorder)']);
    applyTo(store, batches);
    expect(roots()).toEqual(['col0000b', 'col0000a']);
  });

  it('another root file changing leaves the roots alone — only workspace.yaml itself speaks for the manifest', () => {
    const store = new InMemoryDocumentStore();
    const colB: Collection = {
      schemaVersion: 5,
      uid: 'col0000b',
      path: 'rules/col-b-col0000b',
      name: 'B',
      variables: [],
      pinnedEnvironmentIds: [],
      defaultEnvironmentId: null,
    };
    const prev = emptyState({ collections: [collection(), colB] });
    applyTo(
      store,
      delta({
        prev: emptyState(),
        next: prev,
        changed: [`${COL_PATH}/_collection.yaml`, `${colB.path}/_collection.yaml`],
        store,
      }),
    );
    // The engine's roots read A, B; the tree's manifest lists B, A and did not change.
    const next = emptyState({
      workspace: { ...workspace, order: { rules: ['col-b-col0000b', 'col-a-col0000a'] } },
      collections: [collection(), colB],
    });
    for (const rootFile of ['README.md', '.gitignore', 'workspace-vars.yaml', 'trusted-roots.yaml']) {
      expect(delta({ prev, next, changed: [rootFile], store })).toEqual([]);
    }
    expect(delta({ prev, next, changed: ['README.md', 'workspace.yaml'], store }).map((batch) => batch.label)).toEqual([
      'workspace-roots:workspace-roots (reorder)',
    ]);
  });
});

describe('synthesizeWorkspaceTreeDelta — singletons', () => {
  const vaultValue: Vault = {
    schemaVersion: 5,
    secrets: [{ uid: 'sec00001', kind: 'string', name: 'token', value: 's3cr3t' }],
  };

  it('a changed vault file replaces via set-diff', () => {
    const store = new InMemoryDocumentStore();
    applyTo(
      store,
      delta({
        prev: emptyState(),
        next: emptyState({ vault: vaultValue }),
        changed: ['workspace-vars.secret.yaml'],
        store,
      }),
    );
    const batches = delta({
      prev: emptyState({ vault: vaultValue }),
      next: emptyState({ vault: { schemaVersion: 5, secrets: [] } }),
      changed: ['workspace-vars.secret.yaml'],
      store,
    });
    expect(batches.length).toBeGreaterThan(0);
    expect(batches[0].batch.mutations.some((m) => m.body.kind === 'removeFromSet')).toBe(true);
  });

  it('a changed-but-unparseable singleton file never wipes the engine value', () => {
    // Parse failure surfaces as `next.vault === null` + a read issue.
    const batches = delta({
      prev: emptyState({ vault: vaultValue }),
      next: emptyState({ vault: null }),
      changed: ['workspace-vars.secret.yaml'],
    });
    expect(batches).toHaveLength(0);
  });
});

describe("synthesizeWorkspaceTreeDelta — an environment's secret template", () => {
  const host: Variable = { uid: 'varaaaa1', name: 'host', value: 'staging.openheaders.io', type: 'default' };
  const token: Variable = { uid: 'varaaaa2', name: 'token', value: 's3cret', type: 'secret' };
  const staging = (variables: Variable[]): Environment => ({
    schemaVersion: 5,
    uid: 'envaaaaa',
    name: 'Staging',
    variables,
  });
  const DEFAULT_FILE = 'environments/staging-envaaaaa.yaml';
  const TEMPLATE_FILE = 'environments/staging-envaaaaa.secret.yaml.template';

  function seeded(variables: Variable[]): InMemoryDocumentStore {
    const store = new InMemoryDocumentStore();
    applyTo(
      store,
      delta({
        prev: emptyState(),
        next: emptyState({ environments: [staging(variables)] }),
        changed: [DEFAULT_FILE],
        store,
      }),
    );
    return store;
  }

  const bodiesOf = (batches: EmissionBatch[]) => batches.flatMap((entry) => entry.batch.mutations.map((m) => m.body));

  it('a side that changed only the template reaches the environment — an added secret row lands', () => {
    const added: Variable = { uid: 'varaaaa9', name: 'webhookSecret', value: '', type: 'secret' };
    const bodies = bodiesOf(
      delta({
        prev: emptyState({ environments: [staging([host, token])] }),
        next: emptyState({ environments: [staging([host, token, added])] }),
        changed: [TEMPLATE_FILE],
        store: seeded([host, token]),
      }),
    );
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({ kind: 'addToSet', type: 'environment', id: 'envaaaaa', itemId: 'varaaaa9' });
  });

  it('a side that removed the template takes the secret rows with it', () => {
    const bodies = bodiesOf(
      delta({
        prev: emptyState({ environments: [staging([host, token])] }),
        next: emptyState({ environments: [staging([host])] }),
        removed: [TEMPLATE_FILE],
        store: seeded([host, token]),
      }),
    );
    expect(bodies).toEqual([
      { kind: 'removeFromSet', type: 'environment', id: 'envaaaaa', path: 'variables', itemId: 'varaaaa2' },
    ]);
  });

  it('an environment neither file of which moved stays the engine’s', () => {
    const batches = delta({
      prev: emptyState({ environments: [staging([host, token])] }),
      next: emptyState({ environments: [staging([host])] }),
      changed: [],
      store: seeded([host, token]),
    });
    expect(batches).toHaveLength(0);
  });
});

describe('synthesizeWorkspaceTreeDelta — gRPC / WebSocket families', () => {
  const grpc: GrpcRequest = {
    schemaVersion: 5,
    uid: 'grp00001',
    path: 'requests/echo-grp00001',
    name: 'Echo',
    url: 'grpcs://api.openheaders.io',
    metadata: [],
  } as unknown as GrpcRequest;

  const websocket: WebSocketRequest = {
    schemaVersion: 5,
    uid: 'wsr00001',
    path: 'requests/live-wsr00001',
    name: 'Live',
    url: 'wss://events.openheaders.io/live',
    flavor: 'raw',
    headers: [],
    params: [],
  } as unknown as WebSocketRequest;

  it('hand-added grpc + websocket manifests seed', () => {
    const batches = delta({
      prev: emptyState(),
      next: emptyState({ grpcRequests: [grpc], websocketRequests: [websocket] }),
      changed: ['requests/echo-grp00001/grpc.yaml', 'requests/live-wsr00001/websocket.yaml'],
    });
    expect(batches.map((b) => b.label).sort()).toEqual([
      'grpc-request:grp00001 (create)',
      'websocket-request:wsr00001 (create)',
    ]);
  });

  it("a hand-added grpc manifest under a known collection takes that collection's items slot", () => {
    const col = { schemaVersion: 5, uid: 'rcol0001', path: 'requests/api-rcol0001', name: 'API' } as never;
    const nested = { ...grpc, path: 'requests/api-rcol0001/echo-grp00001' } as GrpcRequest;
    const batches = delta({
      prev: emptyState({ requestCollections: [col] }),
      next: emptyState({ requestCollections: [col], grpcRequests: [nested] }),
      changed: ['requests/api-rcol0001/echo-grp00001/grpc.yaml'],
    });
    expect(batches).toHaveLength(1);
    const bodies = batches[0].batch.mutations.map((m) => m.body);
    expect(bodies[bodies.length - 1]).toMatchObject({
      kind: 'addToSet',
      type: REQUEST_COLLECTION_ENTITY_TYPE,
      id: 'rcol0001',
      path: REQUEST_FOLDER_ITEMS_PATH,
      itemId: 'grp00001',
      item: { uid: 'grp00001', type: GRPC_REQUEST_ENTITY_TYPE },
    });
  });

  it('a hand-edit on a websocket manifest emits a scalar update', () => {
    const store = new InMemoryDocumentStore();
    applyTo(
      store,
      delta({
        prev: emptyState(),
        next: emptyState({ websocketRequests: [websocket] }),
        changed: ['requests/live-wsr00001/websocket.yaml'],
        store,
      }),
    );
    const edited = { ...websocket, name: 'Live (vim)' } as WebSocketRequest;
    const batches = delta({
      prev: emptyState({ websocketRequests: [websocket] }),
      next: emptyState({ websocketRequests: [edited] }),
      changed: ['requests/live-wsr00001/websocket.yaml'],
      store,
    });
    expect(batches).toHaveLength(1);
    applyTo(store, batches);
    const data = store.materializeOne('websocketRequest', 'wsr00001')?.data as WebSocketRequest;
    expect(data.name).toBe('Live (vim)');
  });
});
