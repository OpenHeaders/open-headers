/**
 * Who follows the engine's "re-made" word (the Permissions plan,
 * section 5, the refusal): a re-made store announces no envelope, so
 * each cache core projects it whole, the slot reconciler looks again,
 * the Active workspace asks for its recompile, and each scope's service
 * tells the pages through the host's hook, once its caches hold the
 * re-made projection.
 */

import { hostStorage } from '@openheaders/core/storage';
import {
  COLLECTION_ENTITY_TYPE,
  createFolder,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  FOLDER_ITEMS_PATH,
  type MutationBatch,
  setVaultSecret,
  setWorkspaceVar,
} from '@openheaders/core/sync';
import { seedCollection } from '@openheaders/core/sync-builders/projections/collection-projection';
import { seedEnvironment } from '@openheaders/core/sync-builders/projections/env-projection';
import { seedLayoutState } from '@openheaders/core/sync-builders/projections/layout-state-projection';
import { seedLiveFallbackPriority } from '@openheaders/core/sync-builders/projections/live-fallback-priority-projection';
import { seedOAuthBundle } from '@openheaders/core/sync-builders/projections/oauth-bundle-projection';
import { seedPauseMarkers } from '@openheaders/core/sync-builders/projections/pause-markers-projection';
import { seedPeople } from '@openheaders/core/sync-builders/projections/people-projection';
import { seedRule } from '@openheaders/core/sync-builders/projections/rule-projection';
import { seedSpecRules } from '@openheaders/core/sync-builders/projections/spec-rules-projection';
import { seedTrustedRoots } from '@openheaders/core/sync-builders/projections/trusted-roots-projection';
import { seedVault } from '@openheaders/core/sync-builders/projections/vault-projection';
import { seedWorkspaceRoots } from '@openheaders/core/sync-builders/projections/workspace-roots-projection';
import { type Collection, type Environment, type Rule, treeContainerKey } from '@openheaders/core/types';
import { getEnvironmentsForWorkspace } from '@openheaders/oracle/entity/environment-store';
import { wsKeys } from '@openheaders/oracle/storage';
import { setOracleHostHooks } from '@openheaders/oracle/sync';
import { InMemoryBroadcast } from '@openheaders/oracle/sync/broadcast';
import { createCollectionCache } from '@openheaders/oracle/sync/caches/collection-cache';
import { createEnvironmentCache } from '@openheaders/oracle/sync/caches/environment-cache';
import { createFolderCache } from '@openheaders/oracle/sync/caches/folder-cache';
import { createLayoutStateCache } from '@openheaders/oracle/sync/caches/layout-state-cache';
import { createLiveFallbackPriorityCache } from '@openheaders/oracle/sync/caches/live-fallback-priority-cache';
import { createOAuthBundleCache } from '@openheaders/oracle/sync/caches/oauth-bundle-cache';
import { createPauseMarkersCache } from '@openheaders/oracle/sync/caches/pause-markers-cache';
import { createPeopleCache } from '@openheaders/oracle/sync/caches/people-cache';
import { createSpecRulesCache } from '@openheaders/oracle/sync/caches/spec-rules-cache';
import { createTreeOrderCache } from '@openheaders/oracle/sync/caches/tree-order-cache';
import { createTrustedRootsCache } from '@openheaders/oracle/sync/caches/trusted-roots-cache';
import { createVaultCache } from '@openheaders/oracle/sync/caches/vault-cache';
import { createWorkspaceRootsCache } from '@openheaders/oracle/sync/caches/workspace-roots-cache';
import { createWorkspaceVariablesCache } from '@openheaders/oracle/sync/caches/workspace-variables-cache';
import { buildSchemaRegistry, WORKSPACE_REGISTRY } from '@openheaders/oracle/sync/entity-registry';
import {
  __initGlobalSyncServiceForTests,
  disposeGlobal,
  getGlobalOracle,
  initGlobalSyncService,
  whenGlobalHydrated,
} from '@openheaders/oracle/sync/global-service';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { EntityOracle, type LockAcquirer } from '@openheaders/oracle/sync/oracle';
import { InMemoryPendingIntents } from '@openheaders/oracle/sync/pending-intents';
import {
  __initSyncServiceForTests,
  __setGracePeriodMsForTests,
  __setWireDepsFactoryForTests,
  dispose as disposeSyncService,
  getOrCreateWorkspaceService,
  releaseWorkspaceService,
  setRuntimeActive,
} from '@openheaders/oracle/sync/service';
import { productionDepsFactory } from '@openheaders/oracle/sync/service/build';
import { setSyncPersistenceProvider } from '@openheaders/oracle/sync/sync-persistence-provider';
import { createTreeSlotReconciler } from '@openheaders/oracle/sync/tree-slot-reconciler';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage, installHostStorage } from '../../helpers/chrome-storage-backing';

const lock: LockAcquirer = async (_ws, _t, _id, fn) => fn();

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

const makeEnvironment = (uid: string, name: string): Environment => ({
  schemaVersion: 5,
  uid,
  path: `environments/${name.toLowerCase()}-${uid}`,
  name,
  variables: [],
});

const makeCollection = (uid: string): Collection =>
  ({
    schemaVersion: 5,
    uid,
    name: uid,
    path: `rules/api-${uid}`,
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
  }) as unknown as Collection;

const makeRule = (uid: string, path: string): Rule =>
  ({
    schemaVersion: 5,
    uid,
    path,
    type: 'header',
    name: uid,
    enabled: true,
    conditions: [],
    action: { requestHeaders: [], responseHeaders: [] },
  }) as unknown as Rule;

const folderIn = (collectionUid: string, folderUid: string): MutationBatch =>
  createFolder(ctxFactory(), {
    folderUid,
    parent: { type: COLLECTION_ENTITY_TYPE, uid: collectionUid },
    name: folderUid,
  }).batch;

const afterTheDebounce = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 80));
const turn = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

let oracle: EntityOracle;
let broadcast: InMemoryBroadcast;
let log: InMemoryMutationLog;

/** A person's write the server refused: its rows leave the log and the store is re-made. */
async function undo(refused: MutationBatch): Promise<void> {
  await oracle.remakeFromLog(async () => {
    await log.removeMutations(refused.mutations.map((env) => env.mutationId));
  });
}

const A_HOST = '01900000-aaaa-7000-8000-000000000ccc';

/** A singleton cache, the first write of its record, and the read of the key it stores under. */
interface SingletonAndItsFirstWrite {
  readonly name: string;
  readonly build: () => { dispose(): void };
  readonly firstWrite: () => MutationBatch;
  readonly stored: () => Promise<unknown>;
}

/** Every singleton cache that gives a forget but the variables', which has cases of its own. */
const theOtherSingletons = (): SingletonAndItsFirstWrite[] => [
  {
    name: 'layout state',
    build: () => createLayoutStateCache('ws-1', oracle, broadcast, ctxFactory),
    firstWrite: () => seedLayoutState({ sidebarRatio: 0.2, inspectorRatio: 0.25, bottomRatio: 0.3 }, ctxFactory()),
    stored: () => hostStorage.get(wsKeys('ws-1').panelLayout),
  },
  {
    name: 'live fallback priority',
    build: () => createLiveFallbackPriorityCache('ws-1', oracle, broadcast, ctxFactory),
    firstWrite: () =>
      seedLiveFallbackPriority(
        { schemaVersion: 5, members: { [A_HOST]: { principalId: A_HOST, order: 0, label: 'This browser' } } },
        ctxFactory(),
      ),
    stored: () => hostStorage.get(wsKeys('ws-1').liveFallbackPriority),
  },
  {
    name: 'OAuth bundle',
    build: () => createOAuthBundleCache('ws-1', oracle, broadcast, ctxFactory),
    firstWrite: () => seedOAuthBundle({ schemaVersion: 5, tokens: {}, configs: {}, refreshErrors: {} }, ctxFactory()),
    stored: () => hostStorage.get(wsKeys('ws-1').oauth),
  },
  {
    name: 'pause markers',
    build: () => createPauseMarkersCache('ws-1', oracle, broadcast, ctxFactory),
    firstWrite: () => seedPauseMarkers({ markers: {}, entries: [] }, ctxFactory()),
    stored: () => hostStorage.get(wsKeys('ws-1').pauseMarkers),
  },
  {
    name: 'people',
    build: () => createPeopleCache('ws-1', oracle, broadcast, ctxFactory),
    firstWrite: () => seedPeople({ schemaVersion: 5, rows: [] }, ctxFactory()),
    stored: () => hostStorage.get(wsKeys('ws-1').people),
  },
  {
    name: 'spec rules',
    build: () => createSpecRulesCache('ws-1', oracle, broadcast, ctxFactory),
    firstWrite: () => seedSpecRules({ text: 'rules: {}\n' }, ctxFactory()),
    stored: () => hostStorage.get(wsKeys('ws-1').specRules),
  },
  {
    name: 'trusted roots',
    build: () => createTrustedRootsCache('ws-1', oracle, broadcast, ctxFactory),
    firstWrite: () => seedTrustedRoots({ schemaVersion: 5, roots: [] }, ctxFactory()),
    stored: () => hostStorage.get(wsKeys('ws-1').trustedRoots),
  },
  {
    name: 'vault',
    build: () => createVaultCache('ws-1', oracle, broadcast, ctxFactory),
    firstWrite: () =>
      seedVault(
        { schemaVersion: 5, secrets: [{ uid: 'scaxxxxxx', kind: 'string', name: 'A', value: '1' }] },
        ctxFactory(),
      ),
    stored: () => hostStorage.get(wsKeys('ws-1').vault),
  },
  {
    name: 'workspace roots',
    build: () => createWorkspaceRootsCache('ws-1', oracle, broadcast, ctxFactory),
    firstWrite: () =>
      seedWorkspaceRoots(
        { schemaVersion: 5, ruleCollections: ['col00001'], requestCollections: [], templateCollections: [] },
        ctxFactory(),
      ),
    stored: () => hostStorage.get(wsKeys('ws-1').workspaceRoots),
  },
];

beforeEach(async () => {
  installBackingStorage();
  await installHostStorage();
  hlcCounter = 0;
  broadcast = new InMemoryBroadcast();
  log = new InMemoryMutationLog();
  oracle = new EntityOracle({
    workspaceId: 'ws-1',
    lock,
    log,
    intents: new InMemoryPendingIntents(),
    broadcast,
    schemas: buildSchemaRegistry(WORKSPACE_REGISTRY),
  });
  await hostStorage.set(wsKeys('ws-1').rules, []);
  await hostStorage.set(wsKeys('ws-1').collections, []);
});

describe('the cache cores after a re-make', () => {
  it('a flat cache projects the re-made store and tells its listeners once', async () => {
    const cache = createEnvironmentCache('ws-1', oracle, broadcast, ctxFactory);
    const refused = seedEnvironment(makeEnvironment('env00002', 'Production'), ctxFactory());
    await oracle.apply(seedEnvironment(makeEnvironment('env00001', 'Staging'), ctxFactory()), 'inbound');
    await oracle.apply(refused, 'person');
    expect(cache.getEnvironments().map((e) => e.uid)).toEqual(['env00001', 'env00002']);
    let told = 0;
    cache.onChange(() => {
      told += 1;
    });

    await undo(refused);

    expect(cache.getEnvironments().map((e) => e.uid)).toEqual(['env00001']);
    expect(told).toBe(1);
    cache.dispose();
  });

  it('a singleton cache projects the re-made store and tells its listeners once', async () => {
    const cache = createVaultCache('ws-1', oracle, broadcast, ctxFactory);
    await cache.seedFromPersistedVault({
      schemaVersion: 5,
      secrets: [{ uid: 'scaxxxxxx', kind: 'string', name: 'A', value: '1' }],
    });
    const refused = setVaultSecret(ctxFactory(), {
      secret: { uid: 'scbxxxxxx', kind: 'string', name: 'B', value: '2' },
    }).batch;
    await oracle.apply(refused, 'person');
    expect(
      cache
        .getVault()
        .secrets.map((s) => s.name)
        .sort(),
    ).toEqual(['A', 'B']);
    let told = 0;
    cache.onChange(() => {
      told += 1;
    });

    await undo(refused);

    expect(cache.getVault().secrets.map((s) => s.name)).toEqual(['A']);
    expect(told).toBe(1);
    cache.dispose();
  });

  it('a singleton whose only write is undone is stored no longer, as before the write', async () => {
    const cache = createWorkspaceVariablesCache('ws-1', oracle, broadcast, ctxFactory);
    const refused = setWorkspaceVar(ctxFactory(), {
      variable: { uid: 'vrtoken01', name: 'token', value: 'abc', type: 'default' },
    }).batch;
    await oracle.apply(refused, 'person');
    await turn();
    expect((await hostStorage.get(wsKeys('ws-1').workspaceVars))?.variables.map((v) => v.name)).toEqual(['token']);
    let told = 0;
    cache.onChange(() => {
      told += 1;
    });

    await undo(refused);
    await turn();

    expect(await hostStorage.get(wsKeys('ws-1').workspaceVars)).toBeUndefined();
    expect(cache.getWorkspaceVariables().variables).toEqual([]);
    expect(told).toBe(1);
    cache.dispose();
  });

  it('a singleton the log never mentioned is not stored by a re-make', async () => {
    const cache = createWorkspaceVariablesCache('ws-1', oracle, broadcast, ctxFactory);
    const refused = seedEnvironment(makeEnvironment('env00002', 'Production'), ctxFactory());
    await oracle.apply(refused, 'person');

    await undo(refused);
    await turn();

    expect(await hostStorage.get(wsKeys('ws-1').workspaceVars)).toBeUndefined();
    expect(cache.getWorkspaceVariables().variables).toEqual([]);
    cache.dispose();
  });

  it('every other singleton whose only write is undone is stored no longer', async () => {
    for (const { name, build, firstWrite, stored } of theOtherSingletons()) {
      const cache = build();
      const refused = firstWrite();
      expect((await oracle.apply(refused, 'person')).ok, name).toBe(true);
      await turn();
      expect(await stored(), name).toBeDefined();

      await undo(refused);
      await turn();

      expect(await stored(), name).toBeUndefined();
      cache.dispose();
    }
  });

  it('the collection cache projects the re-made store and tells its listeners once', async () => {
    const cache = createCollectionCache('ws-1', oracle, broadcast, ctxFactory);
    const refused = seedCollection(makeCollection('col00002'), ctxFactory());
    await oracle.apply(seedCollection(makeCollection('col00001'), ctxFactory()), 'inbound');
    await oracle.apply(refused, 'person');
    expect(
      cache
        .getCollections()
        .map((c) => c.uid)
        .sort(),
    ).toEqual(['col00001', 'col00002']);
    let told = 0;
    cache.onChange(() => {
      told += 1;
    });

    await undo(refused);

    expect(cache.getCollections().map((c) => c.uid)).toEqual(['col00001']);
    expect(told).toBe(1);
    cache.dispose();
  });

  it('a folder cache projects the re-made store and tells its listeners once', async () => {
    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);
    await oracle.apply(seedCollection(makeCollection('col00001'), ctxFactory()), 'inbound');
    const refused = folderIn('col00001', 'fol00002');
    await oracle.apply(folderIn('col00001', 'fol00001'), 'inbound');
    await oracle.apply(refused, 'person');
    expect(
      cache
        .getFolders()
        .map((f) => f.uid)
        .sort(),
    ).toEqual(['fol00001', 'fol00002']);
    let told = 0;
    cache.onChange(() => {
      told += 1;
    });

    await undo(refused);

    expect(cache.getFolders().map((f) => f.uid)).toEqual(['fol00001']);
    expect(told).toBe(1);
    cache.dispose();
  });

  it('the tree-order cache, once armed, folds the re-made store and persists the record', async () => {
    await oracle.apply(seedCollection(makeCollection('col00001'), ctxFactory()), 'inbound');
    const refused = folderIn('col00001', 'fol00002');
    await oracle.apply(folderIn('col00001', 'fol00001'), 'inbound');
    await oracle.apply(refused, 'person');
    const cache = createTreeOrderCache('ws-1', oracle, broadcast);
    await cache.hydrateFromStorage();
    const key = treeContainerKey(COLLECTION_ENTITY_TYPE, 'col00001');
    expect(cache.getTreeOrder().containers[key]).toEqual({ children: ['fol00001', 'fol00002'] });

    await undo(refused);

    expect(cache.getTreeOrder().containers[key]).toEqual({ children: ['fol00001'] });
    await turn();
    expect((await hostStorage.get(wsKeys('ws-1').treeOrder))?.containers[key]).toEqual({ children: ['fol00001'] });
    cache.dispose();
  });

  it('the tree-order cache stays quiet before its hydrate, as it does for an envelope', async () => {
    const stored = { schemaVersion: 5 as const, containers: {} };
    await hostStorage.set(wsKeys('ws-1').treeOrder, stored);
    await oracle.apply(seedCollection(makeCollection('col00001'), ctxFactory()), 'inbound');
    await oracle.apply(folderIn('col00001', 'fol00001'), 'inbound');
    const cache = createTreeOrderCache('ws-1', oracle, broadcast);

    await oracle.remakeFromLog();
    await turn();

    expect(await hostStorage.get(wsKeys('ws-1').treeOrder)).toEqual(stored);
    cache.dispose();
  });

  it('a disposed flat cache stores its projection no more', async () => {
    const cache = createEnvironmentCache('ws-1', oracle, broadcast, ctxFactory);
    const refused = seedEnvironment(makeEnvironment('env00002', 'Production'), ctxFactory());
    await oracle.apply(seedEnvironment(makeEnvironment('env00001', 'Staging'), ctxFactory()), 'inbound');
    await oracle.apply(refused, 'person');
    await turn();
    cache.dispose();

    await undo(refused);
    await turn();

    expect((await hostStorage.get(wsKeys('ws-1').environments))?.map((e) => e.uid)).toEqual(['env00001', 'env00002']);
  });

  it('a disposed singleton cache stores and forgets no more', async () => {
    const cache = createWorkspaceVariablesCache('ws-1', oracle, broadcast, ctxFactory);
    const refused = setWorkspaceVar(ctxFactory(), {
      variable: { uid: 'vrtoken01', name: 'token', value: 'abc', type: 'default' },
    }).batch;
    await oracle.apply(refused, 'person');
    await turn();
    cache.dispose();

    await undo(refused);
    await turn();

    expect((await hostStorage.get(wsKeys('ws-1').workspaceVars))?.variables.map((v) => v.name)).toEqual(['token']);
  });

  it('the disposed collection cache stores its projection no more', async () => {
    const cache = createCollectionCache('ws-1', oracle, broadcast, ctxFactory);
    const refused = seedCollection(makeCollection('col00002'), ctxFactory());
    await oracle.apply(seedCollection(makeCollection('col00001'), ctxFactory()), 'inbound');
    await oracle.apply(refused, 'person');
    await turn();
    cache.dispose();

    await undo(refused);
    await turn();

    expect((await hostStorage.get(wsKeys('ws-1').collections))?.map((c) => c.uid).sort()).toEqual([
      'col00001',
      'col00002',
    ]);
  });

  it('a disposed folder cache stores its projection no more', async () => {
    const cache = createFolderCache('ws-1', oracle, broadcast, ctxFactory);
    await oracle.apply(seedCollection(makeCollection('col00001'), ctxFactory()), 'inbound');
    const refused = folderIn('col00001', 'fol00002');
    await oracle.apply(folderIn('col00001', 'fol00001'), 'inbound');
    await oracle.apply(refused, 'person');
    await turn();
    cache.dispose();

    await undo(refused);
    await turn();

    expect((await hostStorage.get(wsKeys('ws-1').folders))?.map((f) => f.uid).sort()).toEqual(['fol00001', 'fol00002']);
  });

  it('the disposed tree-order cache stores its record no more', async () => {
    await oracle.apply(seedCollection(makeCollection('col00001'), ctxFactory()), 'inbound');
    const refused = folderIn('col00001', 'fol00002');
    await oracle.apply(folderIn('col00001', 'fol00001'), 'inbound');
    await oracle.apply(refused, 'person');
    const cache = createTreeOrderCache('ws-1', oracle, broadcast);
    await cache.hydrateFromStorage();
    await turn();
    cache.dispose();
    const key = treeContainerKey(COLLECTION_ENTITY_TYPE, 'col00001');

    await undo(refused);
    await turn();

    expect((await hostStorage.get(wsKeys('ws-1').treeOrder))?.containers[key]).toEqual({
      children: ['fol00001', 'fol00002'],
    });
  });
});

describe('the slot reconciler after a re-make', () => {
  const ruleSlots = (collectionUid: string): string[] =>
    oracle.liveOrderedSetItems(COLLECTION_ENTITY_TYPE, collectionUid, FOLDER_ITEMS_PATH).map((s) => s.itemId);

  /** A slot-less rule the store holds with no envelope having said so. */
  async function remadeWithASlotLessRule(): Promise<void> {
    await log.appendAll(seedRule(makeRule('rul00001', 'rules/api-col00001/a-rul00001'), ctxFactory()).mutations);
    await oracle.remakeFromLog();
  }

  it('looks again once armed: a pass follows the word', async () => {
    await oracle.apply(seedCollection(makeCollection('col00001'), ctxFactory()), 'inbound');
    const reconciler = createTreeSlotReconciler('ws-1', oracle, broadcast, ctxFactory);
    await reconciler.hydrateFromStorage();

    await remadeWithASlotLessRule();
    expect(ruleSlots('col00001')).toEqual([]);

    await afterTheDebounce();
    expect(ruleSlots('col00001')).toEqual(['rul00001']);
    reconciler.dispose();
  });

  it('does not look before its hydrate', async () => {
    await oracle.apply(seedCollection(makeCollection('col00001'), ctxFactory()), 'inbound');
    const reconciler = createTreeSlotReconciler('ws-1', oracle, broadcast, ctxFactory);

    await remadeWithASlotLessRule();
    await afterTheDebounce();

    expect(ruleSlots('col00001')).toEqual([]);
    reconciler.dispose();
  });

  it('looks no more once disposed', async () => {
    await oracle.apply(seedCollection(makeCollection('col00001'), ctxFactory()), 'inbound');
    const reconciler = createTreeSlotReconciler('ws-1', oracle, broadcast, ctxFactory);
    await reconciler.hydrateFromStorage();
    reconciler.dispose();

    await remadeWithASlotLessRule();
    await afterTheDebounce();

    expect(ruleSlots('col00001')).toEqual([]);
  });
});

describe('the Active workspace after a re-make', () => {
  const recompile = vi.fn<(reason: string) => void>();

  afterEach(() => {
    disposeSyncService();
  });

  async function hydratedService(workspaceId: string) {
    const svc = getOrCreateWorkspaceService(workspaceId);
    await svc.hydrated;
    recompile.mockClear();
    return svc;
  }

  it('asks for one recompile', async () => {
    __initSyncServiceForTests('ws-1', { recompile });
    const svc = await hydratedService('ws-1');

    await svc.oracle.remakeFromLog();

    expect(recompile.mock.calls).toEqual([['rules']]);
    releaseWorkspaceService('ws-1');
  });

  it('a workspace that is not Active asks for none', async () => {
    __initSyncServiceForTests('ws-1', { recompile });
    const svc = await hydratedService('ws-2');

    await svc.oracle.remakeFromLog();

    expect(recompile).not.toHaveBeenCalled();
    releaseWorkspaceService('ws-2');
  });

  it('a workspace that is Active no longer asks for none', async () => {
    __initSyncServiceForTests('ws-1', { recompile });
    const svc = await hydratedService('ws-1');
    expect(await setRuntimeActive('ws-2')).toEqual({ ok: true });
    recompile.mockClear();

    await svc.oracle.remakeFromLog();

    expect(recompile).not.toHaveBeenCalled();
    releaseWorkspaceService('ws-1');
  });
});

describe('the pages after a re-make', () => {
  let said: string[];

  beforeEach(() => {
    said = [];
    setOracleHostHooks({ broadcastScopeRemade: (workspaceId) => said.push(workspaceId) });
  });

  afterEach(() => {
    disposeSyncService();
    disposeGlobal();
    setOracleHostHooks({});
  });

  /** The stores a host installs at its boot, held in memory. */
  const installHostPersistence = (): void =>
    setSyncPersistenceProvider({
      createMutationLog: () => new InMemoryMutationLog(),
      createPendingIntents: () => new InMemoryPendingIntents(),
    });

  async function globalEngine(start: () => void = __initGlobalSyncServiceForTests): Promise<EntityOracle> {
    start();
    await whenGlobalHydrated();
    const engine = getGlobalOracle();
    if (!engine) throw new Error('the global engine did not start');
    return engine;
  }

  it("a workspace's service says the word once, with its own id", async () => {
    __initSyncServiceForTests('ws-1');
    const svc = getOrCreateWorkspaceService('ws-1');
    await svc.hydrated;

    await svc.oracle.remakeFromLog();

    expect(said).toEqual(['ws-1']);
    releaseWorkspaceService('ws-1');
  });

  it('says it once its caches hold the re-made projection', async () => {
    __initSyncServiceForTests('ws-1');
    const svc = getOrCreateWorkspaceService('ws-1');
    await svc.hydrated;
    const undone = seedEnvironment(makeEnvironment('env00002', 'Production'), ctxFactory());
    await svc.oracle.apply(seedEnvironment(makeEnvironment('env00001', 'Staging'), ctxFactory()), 'inbound');
    await svc.oracle.apply(undone, 'inbound');
    expect(getEnvironmentsForWorkspace('ws-1').map((e) => e.uid)).toEqual(['env00001', 'env00002']);
    const heldAtTheWord: string[][] = [];
    setOracleHostHooks({
      broadcastScopeRemade: (workspaceId) =>
        heldAtTheWord.push(getEnvironmentsForWorkspace(workspaceId).map((e) => e.uid)),
    });

    await svc.oracle.remakeFromLog(async () => {
      await svc.log.removeMutations(undone.mutations.map((env) => env.mutationId));
    });

    expect(heldAtTheWord).toEqual([['env00001']]);
    releaseWorkspaceService('ws-1');
  });

  it("a workspace's service built as a host builds it says the word with its own id", async () => {
    installHostPersistence();
    __setGracePeriodMsForTests(0);
    __setWireDepsFactoryForTests(productionDepsFactory);
    const svc = getOrCreateWorkspaceService('ws-1');
    await svc.hydrated;

    await svc.oracle.remakeFromLog();

    expect(said).toEqual(['ws-1']);
    releaseWorkspaceService('ws-1');
  });

  it('a service that was disposed says nothing', async () => {
    __initSyncServiceForTests('ws-1');
    const svc = getOrCreateWorkspaceService('ws-2');
    await svc.hydrated;
    releaseWorkspaceService('ws-2');

    await svc.oracle.remakeFromLog();

    expect(said).toEqual([]);
  });

  it('the global service says the word with the global scope', async () => {
    const engine = await globalEngine();

    await engine.remakeFromLog();

    expect(said).toEqual([EXTENSION_WORKSPACE_GLOBAL_SCOPE]);
  });

  it('the global service started as a host starts it says the word with the global scope', async () => {
    installHostPersistence();
    const engine = await globalEngine(initGlobalSyncService);

    await engine.remakeFromLog();

    expect(said).toEqual([EXTENSION_WORKSPACE_GLOBAL_SCOPE]);
  });

  it('the global service, once disposed, says nothing', async () => {
    const engine = await globalEngine();
    disposeGlobal();

    await engine.remakeFromLog();

    expect(said).toEqual([]);
  });
});
