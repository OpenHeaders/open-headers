/**
 * row-zone — the band a row offers to the dragged row, by what the two
 * rows are to their tree. The band geometry itself is `tree-dnd-zone`.
 */

import type { TreeNode } from '../types';
import { isDescendantOf } from './tree-dnd-helpers';
import type { TreeDndRole } from './tree-dnd-ids';
import { classifyDropZone, classifySiblingZone, type DropZone, type RowRect } from './tree-dnd-zone';

/**
 * The zone a row offers to the dragged row, `null` when it is no
 * target. Folders and leaves share one order, so a folder row offers
 * the same three bands to both and a leaf row the same two. An
 * EXPANDED folder's bottom band reads as `into`, not `after`: "after"
 * an expanded folder is the spot past its whole subtree — rows away
 * from the pointer, which crosses that band on its way into the row —
 * and that spot is reached from the last descendant's own band.
 */
export function zoneFor(
  active: TreeDndRole | null,
  over: TreeDndRole | null,
  pointerY: number,
  rect: RowRect,
  overExpanded: boolean,
): DropZone | null {
  if (!active || !over) return null;
  if (active.role === 'collection') {
    return over.role === 'collection' ? classifySiblingZone(pointerY, rect) : null;
  }
  if (over.role === 'collection') return 'into';
  if (over.role === 'leaf') return classifySiblingZone(pointerY, rect);
  const zone = classifyDropZone(pointerY, rect);
  return zone === 'after' && overExpanded ? 'into' : zone;
}

/** Whether the row at `index` has its subtree rendered right under it. */
export function isExpanded(nodes: readonly TreeNode[], byId: ReadonlyMap<string, TreeNode>, index: number): boolean {
  const next = nodes[index + 1];
  return next !== undefined && isDescendantOf(nodes[index].id, next, byId);
}
