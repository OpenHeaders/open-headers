/**
 * A sidebar tree as a suite reads it: every row's face, in the list's
 * order — what the sidebar draws, made here for all of them at once.
 */

import type { SidebarTree } from '@openheaders/ui/workbench/components/sidebar/rows/tree-row';
import type { TreeNode } from '@openheaders/ui/workbench/components/sidebar/types';

export function facesOf(tree: SidebarTree): TreeNode[] {
  const faces: TreeNode[] = [];
  for (const row of tree.rows) {
    const face = tree.faceOf(row);
    if (face !== null) faces.push(face);
  }
  return faces;
}
