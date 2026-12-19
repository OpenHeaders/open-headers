/**
 * useFrameState — what every sidebar view holds BEFORE its trees are
 * built: the speed-search, the row being renamed, the reveal-aware
 * expansion, the delete confirmation, the ⋯ Options flags, and what its
 * lists read of it — the one ask for a row to be brought into view and
 * the rows with an open menu.
 *
 * The trees are built from what this hands out (the filter text, the
 * expansion predicate); what reads the built rows — the selection, the
 * matches, the keys — comes after them, in `use-frame-rows.ts`.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { Modal } from 'antd';
import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useSettingValue } from '../../../settings/hooks';
import type { SidebarView } from '../types';
import { usePersistedFlag } from '../use-persisted-flag';
import { type TreeSearch, useTreeSearch } from '../useTreeSearch';
import { type OpenMenuRows, useOpenMenuRows } from './open-menu-rows';
import { type RowReveal, useRowReveal } from './use-row-reveal';
import { useViewExpandedKeys } from './use-view-expansion';

type SetFlag = React.Dispatch<React.SetStateAction<boolean>>;

/** The ⋯ Options menu's switches, each with its setter. */
export interface FrameFlags {
  openWithSingleClick: boolean;
  setOpenWithSingleClick: SetFlag;
  openCollectionsWithSingleClick: boolean;
  setOpenCollectionsWithSingleClick: SetFlag;
  openFoldersWithSingleClick: boolean;
  setOpenFoldersWithSingleClick: SetFlag;
  alwaysSelectOpened: boolean;
  setAlwaysSelectOpened: SetFlag;
  showIndentGuides: boolean;
  setShowIndentGuides: SetFlag;
}

export interface FrameState {
  search: TreeSearch;
  /** What the trees hide on — the query only in filter mode. */
  filterText: string;
  renamingId: string | null;
  setRenamingId: React.Dispatch<React.SetStateAction<string | null>>;
  /** The container of the view's sections: the rows' keys land on it. */
  containerRef: React.RefObject<HTMLDivElement | null>;
  /** The one door a row is brought into view through; the list that holds the row serves it. */
  reveal: RowReveal;
  /** The rows with an open menu: their lists keep them in the page. */
  openMenus: OpenMenuRows;
  flags: FrameFlags;
  /**
   * Reveal-aware expansion. A live query force-expands every branch as
   * a DEFAULT the user can override: collapsing while the query is live
   * toggles a transient set instead of the kept keys, so the caret AND
   * the children agree, the kept expansion is never polluted, and
   * clearing or retyping the query re-reveals everything.
   */
  isExpandedKey: (id: string) => boolean;
  toggleExpand: (key: string) => void;
  /** Runs `onConfirm` at once, or behind the dialog where the person asked to be asked. */
  confirmDelete: (name: string, onConfirm: () => void) => void;
}

interface UseFrameStateParams {
  view: SidebarView;
  /** The workbench's one set of expanded keys; the view reads its own slice. */
  expandedKeys: ReadonlySet<string>;
  /** The kept expansion's toggle — what a caret writes while no query is live. */
  toggleExpandPersistent: (key: string) => void;
}

export function useFrameState({ view, expandedKeys, toggleExpandPersistent }: UseFrameStateParams): FrameState {
  const t = useT();
  const search = useTreeSearch();
  const filterText = search.filterText;
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const reveal = useRowReveal();
  const openMenus = useOpenMenuRows();

  const [openWithSingleClick, setOpenWithSingleClick] = usePersistedFlag('openWithSingleClick', true);
  const [openCollectionsWithSingleClick, setOpenCollectionsWithSingleClick] = usePersistedFlag(
    'openCollectionsWithSingleClick',
    true,
  );
  const [openFoldersWithSingleClick, setOpenFoldersWithSingleClick] = usePersistedFlag(
    'openFoldersWithSingleClick',
    true,
  );
  const [alwaysSelectOpened, setAlwaysSelectOpened] = usePersistedFlag('alwaysSelectOpened', true);
  const [showIndentGuides, setShowIndentGuides] = usePersistedFlag('showIndentGuides', true);

  const ownExpandedKeys = useViewExpandedKeys(expandedKeys, view);
  const [revealCollapsedKeys, setRevealCollapsedKeys] = useState<Set<string>>(() => new Set());
  const revealActive = filterText !== '' || search.revealAll;

  // A new query starts from every branch open.
  useEffect(() => {
    setRevealCollapsedKeys((prev) => (prev.size > 0 ? new Set() : prev));
  }, [search.query]);

  const isExpandedKey = useCallback(
    (id: string) => (revealActive ? !revealCollapsedKeys.has(id) : ownExpandedKeys.has(id)),
    [revealActive, revealCollapsedKeys, ownExpandedKeys],
  );

  const toggleExpand = useCallback(
    (key: string) => {
      if (revealActive) {
        setRevealCollapsedKeys((prev) => {
          const next = new Set(prev);
          if (next.has(key)) next.delete(key);
          else next.add(key);
          return next;
        });
        return;
      }
      toggleExpandPersistent(key);
    },
    [revealActive, toggleExpandPersistent],
  );

  const confirmOnDelete = useSettingValue('general.confirmOnDelete');
  const confirmDelete = useCallback(
    (name: string, onConfirm: () => void) => {
      if (!confirmOnDelete) {
        onConfirm();
        return;
      }
      Modal.confirm({
        title: <span style={{ fontSize: 13, fontWeight: 600 }}>{t('workbench.sidebar.confirmDelete.title')}</span>,
        width: 380,
        content: (
          <p style={{ fontSize: 12, margin: '4px 0 0' }}>
            {t('workbench.sidebar.confirmDelete.bodyPrefix')}
            <strong>{name}</strong>
            {t('workbench.sidebar.confirmDelete.bodySuffix')}
          </p>
        ),
        okText: t('workbench.sidebar.confirmDelete.ok'),
        okButtonProps: { danger: true, size: 'small' },
        cancelButtonProps: { size: 'small' },
        onOk: onConfirm,
      });
    },
    [confirmOnDelete, t],
  );

  return {
    search,
    filterText,
    renamingId,
    setRenamingId,
    containerRef,
    reveal,
    openMenus,
    flags: {
      openWithSingleClick,
      setOpenWithSingleClick,
      openCollectionsWithSingleClick,
      setOpenCollectionsWithSingleClick,
      openFoldersWithSingleClick,
      setOpenFoldersWithSingleClick,
      alwaysSelectOpened,
      setAlwaysSelectOpened,
      showIndentGuides,
      setShowIndentGuides,
    },
    isExpandedKey,
    toggleExpand,
    confirmDelete,
  };
}
