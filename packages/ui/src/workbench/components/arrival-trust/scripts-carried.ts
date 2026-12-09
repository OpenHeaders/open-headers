/**
 * How many scripts a trust target carries, read off the collection
 * trees (the containment projection): a collection's own slots, its
 * folders' and its requests' of every kind; a workspace's is the sum
 * over its collections. A slot counts when its source is not blank —
 * the reading the send's chain composes by.
 */

import { presentScriptSlots, type ScriptSlotCarrier } from '@openheaders/core/scripts';
import type { CollectionTree, TreeNode } from '@openheaders/core/types';
import type { TrustTarget } from './trust-target';

type UidCarrier = ScriptSlotCarrier & { uid: string };

/** The folders and the requests of every kind, by uid. */
export type ScriptCarriers = ReadonlyMap<string, ScriptSlotCarrier>;

export function scriptCarriersOf(...lists: ReadonlyArray<readonly UidCarrier[]>): ScriptCarriers {
  const carriers = new Map<string, ScriptSlotCarrier>();
  for (const list of lists) {
    for (const carrier of list) carriers.set(carrier.uid, carrier);
  }
  return carriers;
}

function carriedUnder(nodes: readonly TreeNode[], carriers: ScriptCarriers): number {
  let count = 0;
  for (const node of nodes) {
    const carrier = carriers.get(node.uid);
    if (carrier !== undefined) count += presentScriptSlots(carrier).length;
    if (node.type === 'folder') count += carriedUnder(node.children, carriers);
  }
  return count;
}

function carriedByCollection(tree: CollectionTree, carriers: ScriptCarriers): number {
  return presentScriptSlots(tree).length + carriedUnder(tree.tree, carriers);
}

export function scriptsCarriedBy(
  target: TrustTarget,
  trees: readonly CollectionTree[],
  carriers: ScriptCarriers,
): number {
  const held = target.kind === 'workspace' ? trees : trees.filter((tree) => tree.uid === target.uid);
  return held.reduce((count, tree) => count + carriedByCollection(tree, carriers), 0);
}
