/**
 * SidebarRow — one row of a sidebar tree, held still while nothing it
 * shows changed.
 *
 * A row is handed its place in the list and makes its own face from it:
 * the icon, the badge, the menus and what a press does are made here,
 * for this row, and made again only when the row or what its tree draws
 * with changed. It is drawn again for its own row, its own marks
 * (selected, focused, renamed, open, matched) and the query it
 * highlights — never for a gesture on another row or a render above. Its
 * gestures arrive as ONE object for every row, made once: each is handed
 * the row it happened on.
 *
 * A row is mounted while its list's window holds it and unmounted when
 * it does not: mounting writes no state. What must outlive a scroll away
 * — an open menu — is told to the list, which keeps the row
 * (`open-menu-rows.ts`).
 */

import type React from 'react';
import { memo, useMemo } from 'react';
import type { FaceOf, TreeRow } from '../rows/tree-row';
import { TreeNodeRow } from '../TreeNodeRow';
import type { TreeNode } from '../types';
import { useRowMenus } from './open-menu-rows';

/** What a press on a row does, the same functions for every row. */
export interface RowGestures {
  click: (node: TreeNode, event: React.MouseEvent) => void;
  doubleClick: (node: TreeNode) => void;
  /** Start a row's inline rename, or leave the one it is in. */
  toggleRename: (id: string) => void;
  /** A row has a menu open, or has none any more. */
  menuOpen: (id: string, open: boolean) => void;
}

interface SidebarRowProps {
  row: TreeRow;
  /** The face of a row of this row's tree. */
  faceOf: FaceOf;
  isSelected: boolean;
  isFocused: boolean;
  isRenaming: boolean;
  isExpanded: boolean | undefined;
  isMultiSelected: boolean;
  highlightQuery: string;
  isSearchActive: boolean;
  gestures: RowGestures;
}

export const SidebarRow = memo(function SidebarRow({ row, faceOf, gestures, ...marks }: SidebarRowProps) {
  const node = useMemo(() => faceOf(row), [faceOf, row]);
  const menuChanged = useRowMenus(row.id, gestures.menuOpen);
  if (node === null) return null;
  return (
    <TreeNodeRow
      node={node}
      {...marks}
      onClick={(event) => gestures.click(node, event)}
      onDoubleClick={() => gestures.doubleClick(node)}
      onStartRename={() => gestures.toggleRename(node.id)}
      onMenuOpenChange={menuChanged}
    />
  );
});
