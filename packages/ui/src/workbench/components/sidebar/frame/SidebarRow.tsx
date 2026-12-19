/**
 * SidebarRow — one row of a sidebar tree, held still while nothing it
 * shows changed.
 *
 * A row is drawn again for its own node, its own marks (selected,
 * focused, renamed, open, matched) and the query it highlights — never
 * for a gesture on another row or a render above. Its three gestures
 * arrive as ONE object for every row, made once: each is handed the row
 * it happened on.
 */

import type React from 'react';
import { memo } from 'react';
import { TreeNodeRow } from '../TreeNodeRow';
import type { TreeNode } from '../types';

/** What a press on a row does, the same functions for every row. */
export interface RowGestures {
  click: (node: TreeNode, event: React.MouseEvent) => void;
  doubleClick: (node: TreeNode) => void;
  /** Start a row's inline rename, or leave the one it is in. */
  toggleRename: (id: string) => void;
}

interface SidebarRowProps {
  node: TreeNode;
  isSelected: boolean;
  isFocused: boolean;
  isRenaming: boolean;
  isExpanded: boolean | undefined;
  isMultiSelected: boolean;
  highlightQuery: string;
  isSearchActive: boolean;
  gestures: RowGestures;
}

export const SidebarRow = memo(function SidebarRow({ node, gestures, ...marks }: SidebarRowProps) {
  return (
    <TreeNodeRow
      node={node}
      {...marks}
      onClick={(event) => gestures.click(node, event)}
      onDoubleClick={() => gestures.doubleClick(node)}
      onStartRename={() => gestures.toggleRename(node.id)}
    />
  );
});
