/**
 * Where a row stands, as its face carries it: a face is the row's place
 * and name with what draws it added.
 */

import type { TreeRow } from '../rows/tree-row';
import type { TreeNode } from '../types';

export function placeOf(row: TreeRow): Pick<TreeNode, 'id' | 'kind' | 'label' | 'depth' | 'expandable' | 'parentId'> {
  return {
    id: row.id,
    kind: row.kind,
    label: row.label,
    depth: row.depth,
    expandable: row.expandable,
    ...(row.parentId === undefined ? {} : { parentId: row.parentId }),
  };
}
