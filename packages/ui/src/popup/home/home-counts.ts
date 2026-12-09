/**
 * The numbers the home's two cards say, worked out from what the popup's
 * readers already hold.
 */

import type { ActiveRule, TreeNode } from '@openheaders/core/types';
import type { PausedUids } from '@openheaders/core/utils';

function countLeaves(nodes: readonly TreeNode[]): number {
  let total = 0;
  for (const node of nodes) {
    total += node.type === 'folder' ? countLeaves(node.children) : 1;
  }
  return total;
}

/**
 * The requests of a set of request collections, of every kind, folders
 * walked. Counted off the trees: on a system surface the reader's flat
 * list holds HTTP requests alone.
 */
export function countRequests(collections: readonly { readonly tree: readonly TreeNode[] }[]): number {
  let total = 0;
  for (const collection of collections) total += countLeaves(collection.tree);
  return total;
}

/** The rules of a tab's list that run there: switched on, and not paused by a collection or a folder. */
export function countApplying(rules: readonly Pick<ActiveRule, 'id' | 'isEnabled'>[], pausedUids: PausedUids): number {
  let total = 0;
  for (const rule of rules) {
    if (rule.isEnabled && !pausedUids.has(rule.id)) total += 1;
  }
  return total;
}

const INTERNAL_PAGE = /^(chrome|chrome-extension|edge|moz-extension|about|opera|vivaldi|brave):/;

/** Whether rules can run on a tab at this address: not a browser's own page, nor a tab with no address. */
export function isRulePage(url: string | undefined): boolean {
  if (!url) return false;
  if (INTERNAL_PAGE.test(url)) return false;
  try {
    return new URL(url).hostname !== '';
  } catch {
    return false;
  }
}
