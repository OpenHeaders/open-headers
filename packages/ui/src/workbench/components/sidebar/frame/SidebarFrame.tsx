/**
 * SidebarFrame — the chrome every sidebar view shares: the header row,
 * the on-demand speed-search bar, and the scroll container that holds
 * the keys. A view hands it its sections as children; which sections
 * those are, and what they are built from, is the view's own.
 */

import type { InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import type { MenuProps } from 'antd';
import type React from 'react';
import type { SidebarExportEntity } from '../../workspace-export/build-export-scope';
import SidebarHeaderActions from '../SidebarHeaderActions';
import { TreeSearchBar } from '../TreeSearchBar';
import type { SidebarView } from '../types';
import type { FrameRows } from './use-frame-rows';
import type { FrameState } from './use-frame-state';

interface SidebarFrameProps {
  view: SidebarView;
  /** Title-bar `(i)` popover copy for the view. */
  info: InfoPopoverContent;
  frame: FrameState;
  rows: FrameRows;
  /** Hide the sidebar dock — the header's trailing button. */
  onHide: () => void;
  onExportSelection?: (entities: SidebarExportEntity[]) => void;
  expandAll: () => void;
  collapseAll: () => void;
  /** The header's `+`, per view: each is drawn only by the view that hands it. */
  createMenuItems?: MenuProps['items'];
  requestImportMenuItems?: MenuProps['items'];
  createNewEnvironment?: () => Promise<void>;
  onCreateWorkflow?: () => void;
  /** Beside the tree, outside what holds its keys — a dialog a row opens. */
  beside?: React.ReactNode;
  children: React.ReactNode;
}

export function SidebarFrame({
  view,
  info,
  frame,
  rows,
  onHide,
  onExportSelection,
  expandAll,
  collapseAll,
  createMenuItems,
  requestImportMenuItems,
  createNewEnvironment,
  onCreateWorkflow,
  beside,
  children,
}: SidebarFrameProps): React.ReactElement {
  const { search, flags } = frame;
  const { interaction } = rows;
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: panel-scoped Cmd/Ctrl+F opens the speed-search bar
    <div className="rules-sidebar" onKeyDown={rows.handleRootKeyDown}>
      <SidebarHeaderActions
        view={view}
        info={info}
        onHide={onHide}
        onOpenSearch={search.openBar}
        createMenuItems={createMenuItems}
        requestImportMenuItems={requestImportMenuItems}
        createNewEnvironment={createNewEnvironment}
        onCreateWorkflow={onCreateWorkflow}
        selectedCount={interaction.selectedIds.size}
        exportableSelectedCount={interaction.exportableSelectedCount}
        onExportSelection={onExportSelection}
        handleExportSelectedClick={interaction.handleExportSelectedClick}
        clearSelection={interaction.clearSelection}
        selectOpenedFile={interaction.selectOpenedFile}
        expandAll={expandAll}
        collapseAll={collapseAll}
        openWithSingleClick={flags.openWithSingleClick}
        setOpenWithSingleClick={flags.setOpenWithSingleClick}
        openCollectionsWithSingleClick={flags.openCollectionsWithSingleClick}
        setOpenCollectionsWithSingleClick={flags.setOpenCollectionsWithSingleClick}
        openFoldersWithSingleClick={flags.openFoldersWithSingleClick}
        setOpenFoldersWithSingleClick={flags.setOpenFoldersWithSingleClick}
        alwaysSelectOpened={flags.alwaysSelectOpened}
        setAlwaysSelectOpened={flags.setAlwaysSelectOpened}
        showIndentGuides={flags.showIndentGuides}
        setShowIndentGuides={flags.setShowIndentGuides}
      />
      {search.open && (
        <TreeSearchBar
          search={search}
          matches={rows.searchMatches}
          filterNoMatch={rows.filterNoMatch}
          onJumpToTree={rows.jumpToTree}
          onClose={rows.closeSearch}
        />
      )}

      {/* biome-ignore lint/a11y/noStaticElementInteractions: keyboard navigation container */}
      <div
        ref={frame.containerRef}
        className={`rules-sidebar-content oh-scroll-topline${flags.showIndentGuides ? '' : ' rules-sidebar-content--no-guides'}`}
        onKeyDown={rows.handleKeyDown}
        tabIndex={-1}
        style={{ outline: 'none' }}
      >
        {children}
      </div>
      {beside}
    </div>
  );
}
