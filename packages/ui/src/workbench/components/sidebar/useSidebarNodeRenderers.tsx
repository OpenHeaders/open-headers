/**
 * useSidebarNodeRenderers — the four shared row/section renderers every
 * sidebar view assembles from: a single tree-row renderer, a section
 * empty-state, and the plain + tree-dnd node-list wrappers.
 *
 * They're closures over interaction state the parent owns — the
 * selection / focus / multi-select predicates, the mouse handlers, the
 * rename cursor, and the expanded-key set — all passed in so the
 * renderers stay pure view-assembly. `theme.useToken()` is read
 * internally: the empty-state is the only consumer of the token here, so
 * it owns that read rather than threading it (matching
 * `SidebarHeaderActions`). Returned as plain functions (recreated each
 * render, like the inline helpers they replace) for the view JSX to call;
 * this is a mild render-prop-via-hook shape, acceptable because each
 * renderer is just a bound component render.
 *
 * A row itself stands still (`frame/SidebarRow.tsx`): it is handed its
 * place in the list, its tree's face, its own marks and one set of
 * gestures made once for every row, so a render here draws again only
 * the rows whose marks moved.
 */

import { PlusOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { type RowGestures, SidebarRow } from './frame/SidebarRow';
import type { TreeRow } from './rows/tree-row';
import { TreeDnd } from './tree-dnd/TreeDnd';
import type { TreeDndConfig } from './tree-dnd/tree-dnd-config';
import { faceFor, faceOfRow, type TreeFaces } from './trees/tree-faces';
import type { TreeNode } from './types';

interface UseSidebarNodeRenderersParams {
  /** The faces of the trees the view shows: a row is drawn by its own tree's. */
  faces: TreeFaces;
  isSelected: (id: string) => boolean;
  isFocused: (id: string) => boolean;
  isMultiSelected: (id: string) => boolean;
  handleItemClick: (node: TreeNode, e: React.MouseEvent) => void;
  handleItemDoubleClick: (node: TreeNode) => void;
  renamingId: string | null;
  setRenamingId: React.Dispatch<React.SetStateAction<string | null>>;
  /** Reveal-aware expansion predicate (see Sidebar) — the caret must
   *  agree with what the tree hooks actually render, including during
   *  a live filter/search reveal. */
  isExpandedKey: (id: string) => boolean;
  /** Speed-search (search mode): the live query rows highlight, and
   *  the active match's row id. Empty/null outside search. */
  searchHighlightQuery: string;
  activeSearchMatchId: string | null;
  /** True while a FILTER-mode query is live — empty-state create
   *  scaffolds are suppressed (a zero-match section must read as "no
   *  matches", not invite creation). */
  filterActive: boolean;
  /** The multi-selection a dragged member takes along, and its clear once a drop has moved rows. */
  selectedIds: ReadonlySet<string>;
  clearSelection: () => void;
}

/** A second link under an empty section's Create — the section's own starting content. */
export interface EmptySectionAction {
  label: string;
  onClick: () => void;
  testId: string;
}

export interface SidebarNodeRenderers {
  renderTreeNodeRow: (row: TreeRow) => React.ReactElement;
  renderEmptyState: (emptyCreate?: () => void, emptyExtra?: EmptySectionAction) => React.ReactNode;
  renderNodes: (rows: readonly TreeRow[], emptyCreate?: () => void) => React.ReactNode;
  /** `config` is null for a tree whose rows the person may not move: the rows are drawn plain. */
  renderTreeDndNodes: (
    rows: readonly TreeRow[],
    config: TreeDndConfig | null,
    emptyCreate?: () => void,
    emptyExtra?: EmptySectionAction,
  ) => React.ReactNode;
}

export function useSidebarNodeRenderers({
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
}: UseSidebarNodeRenderersParams): SidebarNodeRenderers {
  const { token } = theme.useToken();
  const t = useT();

  const gestures: RowGestures = useSteadyActions({
    click: handleItemClick,
    doubleClick: handleItemDoubleClick,
    toggleRename: (id: string) => setRenamingId((renaming) => (renaming === id ? null : id)),
  });

  const renderTreeNodeRow = (row: TreeRow) => (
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

  const renderEmptyState = (emptyCreate?: () => void, emptyExtra?: EmptySectionAction) =>
    filterActive ? null : (
      <div className="rules-sidebar-empty-state">
        <span style={{ color: token.colorTextSecondary, fontSize: 12, fontWeight: 600 }}>
          {t('workbench.sidebar.emptySection')}
        </span>
        {emptyCreate && (
          <button
            type="button"
            className="rules-sidebar-create-btn"
            style={{ color: token.colorText }}
            onClick={emptyCreate}
          >
            <PlusOutlined style={{ fontSize: 10 }} /> {t('workbench.sidebar.emptySectionCreate')}
          </button>
        )}
        {emptyExtra && (
          <button
            type="button"
            className="rules-sidebar-create-btn"
            style={{ color: token.colorText }}
            onClick={emptyExtra.onClick}
            data-testid={emptyExtra.testId}
          >
            <PlusOutlined style={{ fontSize: 10 }} /> {emptyExtra.label}
          </button>
        )}
      </div>
    );

  const renderNodes = (rows: readonly TreeRow[], emptyCreate?: () => void) => {
    if (rows.length === 0) return renderEmptyState(emptyCreate);
    return rows.map(renderTreeNodeRow);
  };

  /** Variant of `renderNodes` that wraps the tree's rows in dnd-kit so
   *  drag gestures emit one move mutation. The per-tree config supplies
   *  the id prefixes, the live order reads and the mutator binding. */
  const renderTreeDndNodes = (
    rows: readonly TreeRow[],
    config: TreeDndConfig | null,
    emptyCreate?: () => void,
    emptyExtra?: EmptySectionAction,
  ) => {
    if (rows.length === 0) return renderEmptyState(emptyCreate, emptyExtra);
    if (config === null) return rows.map(renderTreeNodeRow);
    return (
      <TreeDnd
        nodes={rows}
        renderNode={renderTreeNodeRow}
        pillOf={(row) => faceOfRow(faces, row)}
        config={config}
        selectedIds={selectedIds}
        onMoved={clearSelection}
      />
    );
  };

  return { renderTreeNodeRow, renderEmptyState, renderNodes, renderTreeDndNodes };
}
