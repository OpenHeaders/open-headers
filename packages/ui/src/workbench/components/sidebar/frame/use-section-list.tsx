/**
 * useSectionList — what every list of a view shares: how one row is
 * drawn, and what its section's list needs of the frame (the pinned
 * rows, the reveal door, the selection a drag takes along).
 *
 * A row itself stands still (`SidebarRow.tsx`): it is handed its place
 * in the list, its tree's face, its own marks and one set of gestures
 * made once for every row, so a render here draws again only the rows
 * whose marks moved. `renderRow` is made anew at each render, like the
 * marks it reads; the lists call it for the rows they mount.
 */

import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import type React from 'react';
import type { TreeRow } from '../rows/tree-row';
import type { PillFace } from '../tree-dnd/DragPill';
import { faceFor, faceOfRow, type TreeFaces } from '../trees/tree-faces';
import type { TreeNode } from '../types';
import type { OpenMenuRows } from './open-menu-rows';
import { type RowGestures, SidebarRow } from './SidebarRow';
import type { RowReveal } from './use-row-reveal';

interface UseSectionListParams {
  /** The faces of the trees the view shows: a row is drawn by its own tree's. */
  faces: TreeFaces;
  isSelected: (id: string) => boolean;
  isFocused: (id: string) => boolean;
  isMultiSelected: (id: string) => boolean;
  handleItemClick: (node: TreeNode, e: React.MouseEvent) => void;
  handleItemDoubleClick: (node: TreeNode) => void;
  renamingId: string | null;
  setRenamingId: React.Dispatch<React.SetStateAction<string | null>>;
  /** Reveal-aware expansion: the caret agrees with what the trees list, a live filter or search included. */
  isExpandedKey: (id: string) => boolean;
  /** Speed-search (search mode): the live query rows highlight, and the active match's row id. */
  searchHighlightQuery: string;
  activeSearchMatchId: string | null;
  /** A filter-mode query is live: a section with no row has no match, and invites no creation. */
  filterActive: boolean;
  /** The multi-selection a dragged member takes along, and its clear once a drop has moved rows. */
  selectedIds: ReadonlySet<string>;
  clearSelection: () => void;
  openMenus: OpenMenuRows;
  reveal: RowReveal;
}

export interface SectionList {
  renderRow: (row: TreeRow) => React.ReactElement;
  /** What a drag's pill shows of a row. */
  pillOf: (row: TreeRow) => PillFace | null;
  renamingId: string | null;
  openMenus: OpenMenuRows;
  reveal: RowReveal;
  selectedIds: ReadonlySet<string>;
  clearSelection: () => void;
  filterActive: boolean;
}

export function useSectionList({
  faces,
  isSelected,
  isFocused,
  isMultiSelected,
  handleItemClick,
  handleItemDoubleClick,
  renamingId,
  setRenamingId,
  isExpandedKey,
  searchHighlightQuery,
  activeSearchMatchId,
  filterActive,
  selectedIds,
  clearSelection,
  openMenus,
  reveal,
}: UseSectionListParams): SectionList {
  const gestures: RowGestures = useSteadyActions({
    click: handleItemClick,
    doubleClick: handleItemDoubleClick,
    toggleRename: (id: string) => setRenamingId((renaming) => (renaming === id ? null : id)),
    menuOpen: openMenus.tell,
  });

  const renderRow = (row: TreeRow) => (
    <SidebarRow
      key={row.id}
      row={row}
      faceOf={faceFor(faces, row)}
      isSelected={isSelected(row.id)}
      isFocused={isFocused(row.id)}
      isRenaming={renamingId === row.id}
      isExpanded={row.expandable ? isExpandedKey(row.id) : undefined}
      isMultiSelected={isMultiSelected(row.id)}
      highlightQuery={searchHighlightQuery}
      isSearchActive={activeSearchMatchId === row.id}
      gestures={gestures}
    />
  );

  return {
    renderRow,
    pillOf: (row) => faceOfRow(faces, row),
    renamingId,
    openMenus,
    reveal,
    selectedIds,
    clearSelection,
    filterActive,
  };
}
