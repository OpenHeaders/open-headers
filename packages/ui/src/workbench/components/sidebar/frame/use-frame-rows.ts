/**
 * useFrameRows — what every sidebar view derives AFTER its trees are
 * built, from the one flat list of the rows it shows: the selection and
 * the keyboard cursor, the speed-search matches, the keys that move a
 * row, and what its sections' lists draw their rows with.
 *
 * The flat list is the view's own lists end to end: rows as their trees
 * list them, each drawn by its own tree's face. It is the same array
 * for as long as they are, so nothing here is derived again at a render
 * that changed no row.
 */

import type { TreeNode as CoreTreeNode } from '@openheaders/core/types';
import type React from 'react';
import { useCallback, useEffect } from 'react';
import type { SidebarExportEntity } from '../../workspace-export/build-export-scope';
import type { TreeRow } from '../rows/tree-row';
import type { TreeDndConfig } from '../tree-dnd/tree-dnd-config';
import type { TreeFaces } from '../trees/tree-faces';
import type { SidebarView } from '../types';
import { type SidebarInteraction, useSidebarInteraction } from '../useSidebarInteraction';
import { useTreeKeyboardMoves } from '../useTreeKeyboardMoves';
import { type SidebarSearchHandle, type TreeSearchMatches, useTreeSearchMatches } from '../useTreeSearch';
import type { FrameState } from './use-frame-state';
import { type SectionList, useSectionList } from './use-section-list';

type CollectionTrees = readonly { uid: string; tree: CoreTreeNode[] }[];

/** The trees of a family a view does not show. */
export const NO_TREES: CollectionTrees = [];

/** A saved response's parent request, by the example's uid; null while the example is not known. */
type ExampleParent = (exampleUid: string) => string | null;

interface UseFrameRowsParams {
  frame: FrameState;
  view: SidebarView;
  activeTabId?: string | null;
  /** The rows the view shows, in display order. */
  flatItems: readonly TreeRow[];
  /** The faces of the trees the view shows, by tree. */
  faces: TreeFaces;
  /** The drag configs of the trees the view shows — the keys that move a row find its tree among them. */
  dndConfigs: readonly TreeDndConfig[];
  /** Where an opened tab's row is looked for, to open the rows above it. */
  localCollectionTrees: CollectionTrees;
  templateCollectionTrees: CollectionTrees;
  requestCollectionTrees: CollectionTrees;
  resolveResponseExampleParent?: ExampleParent;
  resolveGrpcResponseExampleParent?: ExampleParent;
  resolveWsResponseExampleParent?: ExampleParent;
  resolveMqttResponseExampleParent?: ExampleParent;
  setExpandedKeys: React.Dispatch<React.SetStateAction<Set<string>>>;
  setSectionsExpanded: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  onExportSelection?: (entities: SidebarExportEntity[]) => void;
  /** Hands the host the view's speed-search, and takes it back with null. */
  takeSearchHandle: (handle: SidebarSearchHandle | null) => void;
}

export interface FrameRows {
  /** What every section's list of the view shares. */
  list: SectionList;
  interaction: SidebarInteraction;
  searchMatches: TreeSearchMatches;
  /** A live filter that leaves no row. */
  filterNoMatch: boolean;
  /** Filter-mode ArrowDown/Enter: the cursor on the first visible row, the keys on the tree. */
  jumpToTree: () => void;
  closeSearch: () => void;
  /** The panel root's keys: Cmd/Ctrl+F opens the bar, Esc closes an open one. */
  handleRootKeyDown: (event: React.KeyboardEvent) => void;
  /** The tree's keys: a move of the focused row first, the cursor and the row's own keys otherwise. */
  handleKeyDown: (event: React.KeyboardEvent) => void;
}

export function useFrameRows({
  frame,
  view,
  activeTabId,
  flatItems,
  faces,
  dndConfigs,
  localCollectionTrees,
  templateCollectionTrees,
  requestCollectionTrees,
  resolveResponseExampleParent,
  resolveGrpcResponseExampleParent,
  resolveWsResponseExampleParent,
  resolveMqttResponseExampleParent,
  setExpandedKeys,
  setSectionsExpanded,
  onExportSelection,
  takeSearchHandle,
}: UseFrameRowsParams): FrameRows {
  const { search, filterText, containerRef, flags, reveal } = frame;

  const interaction = useSidebarInteraction({
    allFlatItems: flatItems,
    faces,
    activeTabId,
    view,
    filterText,
    alwaysSelectOpened: flags.alwaysSelectOpened,
    openWithSingleClick: flags.openWithSingleClick,
    openCollectionsWithSingleClick: flags.openCollectionsWithSingleClick,
    openFoldersWithSingleClick: flags.openFoldersWithSingleClick,
    isExpandedKey: frame.isExpandedKey,
    localCollectionTrees,
    templateCollectionTrees,
    requestCollectionTrees,
    resolveResponseExampleParent,
    resolveGrpcResponseExampleParent,
    resolveWsResponseExampleParent,
    resolveMqttResponseExampleParent,
    containerRef,
    reveal,
    toggleExpand: frame.toggleExpand,
    setRenamingId: frame.setRenamingId,
    setExpandedKeys,
    setSectionsExpanded,
    onExportSelection,
  });
  const { setFocusedId } = interaction;

  // Match derivation runs after the flat list (search lands on the
  // revealed rows); the state machine ran before the trees.
  const searchMatches = useTreeSearchMatches({
    search,
    allFlatItems: flatItems,
    faces,
    revealRow: reveal.ask,
    setFocusedId,
  });

  const openBar = search.openBar;
  useEffect(() => {
    takeSearchHandle({ focus: openBar });
    return () => takeSearchHandle(null);
  }, [takeSearchHandle, openBar]);

  const jumpToTree = useCallback(() => {
    const first = flatItems[0];
    if (!first) return;
    setFocusedId(first.id);
    containerRef.current?.focus();
    reveal.ask(first.id);
  }, [flatItems, setFocusedId, containerRef, reveal]);

  const closeBar = search.closeBar;
  const closeSearch = useCallback(() => {
    closeBar();
    containerRef.current?.focus();
  }, [closeBar, containerRef]);

  // Cmd/Ctrl+F opens the bar — bound on the panel root so it fires
  // only while DOM focus is inside THIS panel (keydown bubbles up from
  // the focused descendant). The editor's find is Monaco-scoped and
  // the window shortcut bus carries no mod+f, so nothing global is
  // intercepted.
  const searchOpen = search.open;
  const handleRootKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && !event.altKey && !event.shiftKey && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        openBar();
        return;
      }
      // Esc anywhere in the tree closes an open bar. Inputs are exempt:
      // the search input and the inline-rename input own their Esc
      // (cancel/close) and events bubble here without stopPropagation.
      if (event.key === 'Escape' && searchOpen) {
        const target = event.target as HTMLElement | null;
        if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)) {
          return;
        }
        event.preventDefault();
        closeSearch();
      }
    },
    [openBar, searchOpen, closeSearch],
  );

  const list = useSectionList({
    faces,
    isSelected: interaction.isSelected,
    isFocused: interaction.isFocused,
    isMultiSelected: interaction.isMultiSelected,
    handleItemClick: interaction.handleItemClick,
    handleItemDoubleClick: interaction.handleItemDoubleClick,
    renamingId: frame.renamingId,
    setRenamingId: frame.setRenamingId,
    isExpandedKey: frame.isExpandedKey,
    searchHighlightQuery: search.highlightQuery,
    activeSearchMatchId: searchMatches.activeMatchId,
    filterActive: filterText !== '',
    selectedIds: interaction.selectedIds,
    clearSelection: interaction.clearSelection,
    openMenus: frame.openMenus,
    reveal,
  });

  const handleTreeMoveKey = useTreeKeyboardMoves({
    allFlatItems: flatItems,
    focusedId: interaction.focusedId,
    configs: dndConfigs,
  });
  const handleRowKeyDown = interaction.handleKeyDown;
  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (!handleTreeMoveKey(event)) handleRowKeyDown(event);
    },
    [handleTreeMoveKey, handleRowKeyDown],
  );

  return {
    list,
    interaction,
    searchMatches,
    filterNoMatch: filterText !== '' && flatItems.length === 0,
    jumpToTree,
    closeSearch,
    handleRootKeyDown,
    handleKeyDown,
  };
}
