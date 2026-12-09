/**
 * Shared cache + persistence sink for folder-tree entities.
 *
 * Three caches (`folder-cache`, `request-folder-cache`,
 * `template-folder-cache`) share the same broadcast → re-project →
 * persist → notify pipeline plus a depth-first seed that mints one
 * `createX` batch per persisted folder — the one-time migration's and
 * the import path's mechanism; the boot pass re-projects from the
 * replayed oracle and seeds only when the log holds no folder row.
 * They differ only in:
 *
 *  - the collection / folder entity-type pair + children-path slot,
 *  - the `buildCreateXBatch` factory + parent ref shape,
 *  - the `projectAllX` adapter (already shared in
 *    `folder-tree-post-state.ts`),
 *  - the storage key and logger tag.
 *
 * This module hosts the pipeline once; per-entity files become thin
 * adapters.
 */

import { CollectionSchema } from '@openheaders/core/schemas';
import { type MutationBatch, type MutatorContext, newBatchId, type ParentRefShape } from '@openheaders/core/sync';
import { createTailTracker } from '@openheaders/core/sync-builders/mutations/workspace-import-emission';
import type { Collection, Folder } from '@openheaders/core/types';
import { logger } from '@openheaders/core/utils';
import { hostStorage, type PersistedLocalFolder, type StorageKey } from '@openheaders/oracle/storage';
import type { BroadcastEvent, InMemoryBroadcast } from '../broadcast';
import type { EntityOracle } from '../oracle';
import { driftRecorder } from '../storage-drift';
import type { SwMutatorContextFactory } from '../sw-context';
import { createBatchedProjection } from './batched-projection';
import { loadTreeOrderRanks } from './tree-order-cache';

/**
 * Input shape for `buildCreateBatch`. Per-entity factories accept the
 * same field set with their typed `parent` discriminator.
 */
export interface FolderTreeCreateInput<P extends ParentRefShape> {
  folderUid: string;
  parent: P;
  name: string;
  pathSegment?: string;
  orderKey?: string;
}

export interface FolderTreeCacheConfig<P extends ParentRefShape> {
  collectionType: string;
  folderType: string;
  childrenPath: string;
  loggerTag: string;
  /** Resolves the chrome.storage key the projection persists to. */
  storageKey: (workspaceId: string) => StorageKey<PersistedLocalFolder[]>;
  /**
   * Resolves the chrome.storage key for the collection list this folder
   * tree's parents are anchored against (rules-collections /
   * request-collections / template-collections). Used by
   * {@link FolderTreeCacheCore.hydrateFromStorage} to read the
   * collection list as a peer projection alongside the folder list,
   * since folder hydration needs collections to compute parent refs.
   */
  collectionStorageKey: (workspaceId: string) => StorageKey<Collection[]>;
  /** Prefix for the boot-time hydration batch id (e.g. "boot-folders"). */
  hydrationBatchPrefix: string;
  /** Project every folder under this tree off the oracle. */
  projectAllFolders: (oracle: EntityOracle) => Folder[];
  /** Build a `createFolder` batch for hydration. */
  buildCreateBatch: (input: FolderTreeCreateInput<P>, ctx: MutatorContext) => { batch: MutationBatch };
  /** Lift a `(type, uid)` pair into the entity's typed parent ref. */
  parentFor: (type: string, uid: string) => P;
}

export interface FolderTreeCacheCore {
  readonly workspaceId: string;
  getFolders(): Folder[];
  seedFromPersisted(folders: PersistedLocalFolder[], collections: Collection[]): Promise<void>;
  hydrateFromStorage(): Promise<void>;
  onChange(listener: () => void): () => void;
  dispose(): void;
}

export function createFolderTreeCache<P extends ParentRefShape>(
  workspaceId: string,
  oracle: EntityOracle,
  broadcast: InMemoryBroadcast,
  contextFactory: SwMutatorContextFactory,
  config: FolderTreeCacheConfig<P>,
): FolderTreeCacheCore {
  let seeding = false;
  const listeners = new Set<() => void>();

  // Re-made, persisted and announced once per applied batch — never per
  // envelope (`batched-projection.ts`).
  const projection = createBatchedProjection<Folder[]>(
    [],
    () => config.projectAllFolders(oracle),
    (folders) => {
      void persist(workspaceId, folders, config);
      for (const l of listeners) {
        try {
          l();
        } catch (err) {
          logger.info(config.loggerTag, 'listener threw:', (err as Error).message);
        }
      }
    },
  );
  const refreshFromOracle = projection.refresh;

  const unsubscribe = broadcast.subscribe((event: BroadcastEvent) => {
    // A bulk seed applies one batch a folder; its end-of-loop refresh
    // covers everything applied meanwhile (it projects the whole
    // oracle), so the batches in between mark nothing.
    if (seeding) return;
    if (!affectsFolders(event, config)) return;
    projection.invalidate();
  });
  const unsubscribeSettled = broadcast.subscribeSettled(projection.settle);
  const unsubscribeRemade = broadcast.subscribeRemade(refreshFromOracle);

  const seedFromPersisted = async (
    persistedFolders: PersistedLocalFolder[],
    collections: Collection[],
  ): Promise<void> => {
    // Sort folders so a parent always seeds before any of its
    // descendants. Depth derived from `/` separators is total-ordered
    // with parents-before-children — cheaper than a full topo sort.
    // Within a depth the persisted tree-order record ranks siblings,
    // array position ranks the rest (the sort is stable).
    const ordered = sortByDepth(persistedFolders, await loadTreeOrderRanks(workspaceId));
    const parentByPath = buildParentLookup(collections, persistedFolders, config);
    const batchId = `${config.hydrationBatchPrefix}-${newBatchId()}`;
    // Sibling order is the persisted array order: every slot appends
    // strictly after its parent's live tail, so a restart replays the
    // same order instead of collapsing it to the uid tie-break.
    const tail = createTailTracker((type, id, setPath) =>
      oracle
        .liveOrderedSetItems(type, id, setPath)
        .map((entry) => ({ itemId: entry.itemId, item: entry.item, orderKey: entry.key })),
    );

    seeding = true;
    try {
      for (const folder of ordered) {
        const parentPath = parentPathOf(folder.path);
        const parent = parentPath ? parentByPath.get(parentPath) : undefined;
        if (!parent) {
          logger.info(
            config.loggerTag,
            `seed: skipping folder ${folder.uid} — parent for path ${folder.path} not resolvable`,
          );
          continue;
        }
        const segment = lastSegmentOf(folder.path);
        const ctx = { ...contextFactory(), batchId };
        const intent = config.buildCreateBatch(
          {
            folderUid: folder.uid,
            parent,
            name: folder.name,
            orderKey: tail(parent, config.childrenPath, folder.uid),
            ...(segment ? { pathSegment: segment } : {}),
          },
          ctx,
        );
        const result = await oracle.apply(intent.batch, 'inbound');
        if (!result.ok) {
          logger.info(
            config.loggerTag,
            `seed: folder ${folder.uid} failed (${result.failure?.status} — ${result.failure?.detail ?? 'no detail'})`,
          );
        }
      }
    } finally {
      seeding = false;
    }
    refreshFromOracle();
    logger.info(config.loggerTag, `Seeded ${persistedFolders.length} folders for ws=${workspaceId}`);
  };

  return {
    workspaceId,
    getFolders: projection.read,
    seedFromPersisted,

    async hydrateFromStorage(): Promise<void> {
      try {
        if (oracle.hasEntityOfType(config.folderType)) {
          refreshFromOracle();
          return;
        }
        const collectionStorage = config.collectionStorageKey(workspaceId);
        const folderStorage = config.storageKey(workspaceId);
        const [collections, persistedFolders] = await Promise.all([
          hostStorage.getValidatedArray(collectionStorage, CollectionSchema, {
            onError: driftRecorder({
              subsystem: 'rule-engine',
              storageKey: collectionStorage.key,
              workspaceId,
            }),
          }),
          hostStorage.get(folderStorage),
        ]);
        const folderList = persistedFolders ?? [];
        if (folderList.length === 0) {
          refreshFromOracle();
          return;
        }
        await seedFromPersisted(folderList, [...collections]);
      } catch (err) {
        logger.info(config.loggerTag, `hydrateFromStorage failed (ws=${workspaceId}):`, (err as Error).message);
      }
    },

    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    dispose() {
      unsubscribe();
      unsubscribeSettled();
      unsubscribeRemade();
      listeners.clear();
    },
  };
}

function affectsFolders<P extends ParentRefShape>(event: BroadcastEvent, config: FolderTreeCacheConfig<P>): boolean {
  const body = event.envelope.body;
  if (body.type === config.folderType) return true;
  if (body.type === config.collectionType || body.type === config.folderType) {
    if ('path' in body && body.path === config.childrenPath) return true;
  }
  return false;
}

async function persist<P extends ParentRefShape>(
  workspaceId: string,
  folders: Folder[],
  config: FolderTreeCacheConfig<P>,
): Promise<void> {
  try {
    // The projected folders whole — the collection cache's posture. A
    // request folder's ancestor fields (the script slots, the auth
    // pool, the inheritable settings) ride the slot the renderer
    // mirrors read; a slot trimmed to the identity fields left every
    // container editor blind to what its folder carried.
    const persisted: PersistedLocalFolder[] = folders;
    await hostStorage.set(config.storageKey(workspaceId), persisted);
  } catch (err) {
    logger.info(config.loggerTag, `persist failed (ws=${workspaceId}):`, (err as Error).message);
  }
}

function buildParentLookup<P extends ParentRefShape>(
  collections: readonly Collection[],
  folders: readonly PersistedLocalFolder[],
  config: FolderTreeCacheConfig<P>,
): Map<string, P> {
  const out = new Map<string, P>();
  for (const collection of collections) {
    out.set(collection.path, config.parentFor(config.collectionType, collection.uid));
  }
  for (const folder of folders) {
    out.set(folder.path, config.parentFor(config.folderType, folder.uid));
  }
  return out;
}

function sortByDepth(
  folders: readonly PersistedLocalFolder[],
  ranks: ReadonlyMap<string, number>,
): PersistedLocalFolder[] {
  const depth = (f: PersistedLocalFolder): number => f.path.split('/').length;
  const rank = (f: PersistedLocalFolder): number => ranks.get(f.uid) ?? Number.POSITIVE_INFINITY;
  return [...folders].sort((a, b) => depth(a) - depth(b) || rank(a) - rank(b));
}

function parentPathOf(path: string): string | null {
  const idx = path.lastIndexOf('/');
  if (idx <= 0) return null;
  return path.slice(0, idx);
}

function lastSegmentOf(path: string): string | null {
  const idx = path.lastIndexOf('/');
  if (idx < 0) return path || null;
  const tail = path.slice(idx + 1);
  return tail.length > 0 ? tail : null;
}
