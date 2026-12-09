/**
 * Tree-order cache — persists every container's child order of the
 * three sidebar trees to `wsKeys(scope).treeOrder`.
 *
 * The persisted entity arrays are written in tree order, but folders
 * and leaves persist as separate arrays and the four request kinds as
 * four, so neither the interleave of folders with leaves nor that of
 * the request kinds has a home there. This record folds the live
 * `folders` and `items` sets of every collection and folder MERGED by
 * key — child uids of both kinds in one list, the order the container
 * renders — keyed by `<type>:<uid>`, and is what the tree slot
 * reconciler's hydration pass (and a folder migration) ranks siblings
 * by before falling back to the arrays. Containers with no
 * children carry no entry; a stale entry for a container that no
 * longer exists is ignored by every reader. A legacy entry (the two
 * runs listed apart) reads as folders then items and marks a container
 * the hydration pass has yet to key as one order.
 */

import { TreeOrderRecordSchema } from '@openheaders/core/schemas';
import {
  EMPTY_TREE_ORDER,
  type TreeContainerOrder,
  type TreeOrderRecord,
  treeContainerKey,
  treeOrderChildren,
} from '@openheaders/core/types';
import { logger } from '@openheaders/core/utils';
import { hostStorage, wsKeys } from '@openheaders/oracle/storage';
import type { BroadcastEvent, InMemoryBroadcast } from '../broadcast';
import type { EntityCacheLike } from '../entity-registry';
import type { EntityOracle } from '../oracle';
import { RULE_TREE } from '../post-state/folder-post-state';
import { affectsTreeContainment, type FolderTreeKinds, treeMaterialized } from '../post-state/folder-tree-post-state';
import { REQUEST_TREE } from '../post-state/request-folder-post-state';
import { TEMPLATE_TREE } from '../post-state/template-folder-post-state';
import { driftRecorder } from '../storage-drift';
import { mergedChildSlots } from '../tree-child-slots';
import { createBatchedProjection } from './batched-projection';

const TREES: ReadonlyArray<FolderTreeKinds> = [RULE_TREE, REQUEST_TREE, TEMPLATE_TREE];

const CONTAINER_TYPES: ReadonlySet<string> = new Set(TREES.flatMap((tree) => [tree.collectionType, tree.folderType]));

export interface TreeOrderCache extends EntityCacheLike {
  readonly workspaceId: string;
  getTreeOrder(): TreeOrderRecord;
}

/** Fold the merged live children of every container into the record. Pure over the oracle. */
export function projectTreeOrder(oracle: EntityOracle): TreeOrderRecord {
  const containers: Record<string, TreeContainerOrder> = {};
  for (const tree of TREES) {
    for (const m of treeMaterialized(oracle, tree)) {
      if (m.type !== tree.collectionType && m.type !== tree.folderType) continue;
      const children = mergedChildSlots(oracle, tree, m.type, m.id).map((slot) => slot.itemId);
      if (children.length === 0) continue;
      containers[treeContainerKey(m.type, m.id)] = { children };
    }
  }
  return { schemaVersion: 5, containers };
}

/**
 * Child-uid ranks across every container of the record: a child's
 * position among its parent's children (a legacy entry ranks folders
 * before items). Positions of different parents share one map —
 * siblings are only ever compared with each other.
 */
export function treeOrderRanks(record: TreeOrderRecord): ReadonlyMap<string, number> {
  const ranks = new Map<string, number>();
  for (const entry of Object.values(record.containers)) {
    for (const [index, uid] of treeOrderChildren(entry).entries()) ranks.set(uid, index);
  }
  return ranks;
}

/** The persisted record, for a restart re-seed; `null` when nothing valid is persisted. */
export async function loadTreeOrder(workspaceId: string): Promise<TreeOrderRecord | null> {
  const key = wsKeys(workspaceId).treeOrder;
  const record = await hostStorage.getValidated(key, TreeOrderRecordSchema, {
    onError: driftRecorder({ subsystem: 'workspace', storageKey: key.key, workspaceId }),
  });
  return record ?? null;
}

/** The persisted record's ranks; empty when nothing is persisted. */
export async function loadTreeOrderRanks(workspaceId: string): Promise<ReadonlyMap<string, number>> {
  return treeOrderRanks((await loadTreeOrder(workspaceId)) ?? EMPTY_TREE_ORDER);
}

export function createTreeOrderCache(
  workspaceId: string,
  oracle: EntityOracle,
  broadcast: InMemoryBroadcast,
): TreeOrderCache {
  // The persisted record is what THIS boot's re-seed reads; it must
  // not be overwritten by the seeding batches' own slot writes before
  // the reconciler has read it, so the cache stays quiet until its
  // hydrate — which runs after the re-seed.
  let armed = false;

  const persist = async (record: TreeOrderRecord): Promise<void> => {
    try {
      await hostStorage.set(wsKeys(workspaceId).treeOrder, record);
    } catch (err) {
      // A missing or failing host adapter never fails the hydrate — the
      // in-memory record is consistent; the next event writes again.
      logger.info('TreeOrderCache', `persist failed (ws=${workspaceId}):`, (err as Error).message);
    }
  };

  // Re-made and persisted once per applied batch — never per envelope
  // (`batched-projection.ts`).
  const projection = createBatchedProjection<TreeOrderRecord>(
    EMPTY_TREE_ORDER,
    () => projectTreeOrder(oracle),
    (record) => void persist(record),
  );

  const unsubscribe = broadcast.subscribe((event: BroadcastEvent) => {
    if (!armed || !affectsTreeOrder(event)) return;
    projection.invalidate();
  });
  const unsubscribeSettled = broadcast.subscribeSettled(projection.settle);
  const unsubscribeRemade = broadcast.subscribeRemade(() => {
    if (armed) projection.refresh();
  });

  return {
    workspaceId,
    getTreeOrder: projection.read,
    async hydrateFromStorage(): Promise<void> {
      armed = true;
      projection.refresh();
    },
    dispose(): void {
      unsubscribe();
      unsubscribeSettled();
      unsubscribeRemade();
    },
  };
}

/** A slot write on any tree, or a container's own lifecycle (its entry appears or goes). */
function affectsTreeOrder(event: BroadcastEvent): boolean {
  const body = event.envelope.body;
  if (TREES.some((tree) => affectsTreeContainment(body, tree))) return true;
  return (body.kind === 'create' || body.kind === 'delete') && CONTAINER_TYPES.has(body.type);
}
