/**
 * InspectorTabBar — IDE-style tab strip for the DevTools panel.
 * Same pattern as the workspace TabBar, sharing its antd Dropdown +
 * LayoutMenuIcon context-menu so the two surfaces stay visually aligned.
 *
 * Features:
 *   - dnd-kit drag-to-reorder via SortableContext
 *   - Right-click context menu (Close, Close Other, Split, etc.) with
 *     layout-aware icons from `@openheaders/ui/shared/dock-layout/LayoutMenuIcon`
 *   - Tab search dropdown with keyboard nav
 *   - Horizontal wheel scroll + auto-scroll active tab into view
 *   - Cross-leaf insertion markers via DragIntentContext
 */

import { horizontalListSortingStrategy, SortableContext, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Dropdown } from 'antd';
import type { ItemType } from 'antd/es/menu/interface';
import type React from 'react';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type EditorTabDragData, LayoutMenuIcon } from '@openheaders/ui/shared/dock-layout';
import { useDragIntent } from '../data/drag-intent';
import type { ClosedTab, InspectorTab } from '../data/inspector-tab';
import {
  storeAmbiguousTabIds,
  tabIsDirty,
  tabPillLabel,
  tabSearchText,
  tabStoreKey,
  tabTitle,
} from '../data/inspector-tab';
import { storeKeyParts } from '../data/storage/storage-stores';
import { tabBadge } from './method-color';
import { buildStoreOriginLabels, PartitionMark, type StoreOriginLabels } from './storage/StoreOrigin';
import { TabToolIcon } from './TabToolIcon';

// ── Label helpers ───────────────────────────────────────────────

const TAB_LABEL_MAX = 24;

function truncateMiddle(text: string, max: number): string {
  if (text.length <= max) return text;
  const half = Math.floor((max - 1) / 2);
  return `${text.slice(0, half)}…${text.slice(text.length - half)}`;
}

function originHost(origin: string): string {
  try {
    return new URL(origin).host;
  } catch {
    return origin;
  }
}

/** The store of a storage document, said beside its label where two
 *  open documents of different stores would otherwise read alike. */
function TabStoreHint({ tab, labels }: { tab: InspectorTab; labels: StoreOriginLabels }) {
  const storeKey = tabStoreKey(tab);
  if (storeKey === null) return null;
  const { origin, partitionSite } = storeKeyParts(storeKey);
  return (
    <span className="dt-editor-tab-store">
      <span className="dt-editor-tab-store-name">{truncateMiddle(originHost(origin), TAB_LABEL_MAX)}</span>
      {partitionSite !== null && <PartitionMark site={partitionSite} labels={labels} />}
    </span>
  );
}

// ── Menu icon wrapper ───────────────────────────────────────────
// Tighter than the workspace equivalent — DevTools panels traditionally
// use an 11px compact type scale, so the icons and row gutter shrink to
// match. `MENU_ICON_SIZE` pairs with the padding/font-size tokens on
// `.dt-tab-ctx-menu` in panel.css so the end result reads like Chrome
// DevTools' own context menus rather than a full-app antd menu.

const MENU_ICON_SIZE = 13;

function menuIconWrap(node: React.ReactNode): React.ReactNode {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: 18,
        height: 14,
      }}
    >
      {node}
    </span>
  );
}

// ── Sortable tab pill ──────────────────────────────────────────

interface SortableTabProps {
  leafId: string;
  tab: InspectorTab;
  isActive: boolean;
  /** Set when the pill says its document's store (see `TabStoreHint`). */
  storeLabels: StoreOriginLabels | null;
  contextMenu: { items: ItemType[] };
  onSwitch: (id: string) => void;
  onClose: (id: string) => void;
}

const SortableTab: React.FC<SortableTabProps> = ({
  leafId,
  tab,
  isActive,
  storeLabels,
  contextMenu,
  onSwitch,
  onClose,
}) => {
  const t = useT();
  const dragIntent = useDragIntent();
  const data: EditorTabDragData = { kind: 'editor-tab', leafId, tabId: tab.id };
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: `${leafId}::${tab.id}`,
    data,
  });

  const isOverForeignLeaf = dragIntent.insertion !== null && dragIntent.insertion.leafId !== leafId;
  const hidePlaceholder =
    isDragging && dragIntent.draggingTabId === tab.id && (dragIntent.overDropZone || isOverForeignLeaf);

  const sortableStyle: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    ...(hidePlaceholder ? { visibility: 'hidden' as const } : null),
  };

  const cls = ['dt-editor-tab', isActive ? 'active' : '', isDragging ? 'dragging' : ''].filter(Boolean).join(' ');

  const content = (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      className={cls}
      data-tab-id={tab.id}
      style={sortableStyle}
      role="tab"
      tabIndex={0}
      aria-selected={isActive}
      title={tabTitle(tab)}
      onClick={() => onSwitch(tab.id)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') onSwitch(tab.id);
      }}
    >
      <TabToolIcon tab={tab} />
      <span className="dt-method-badge" style={{ color: tabBadge(tab).color }}>
        {tabBadge(tab).text}
      </span>
      <span className="dt-editor-tab-label">{truncateMiddle(tabPillLabel(tab), TAB_LABEL_MAX)}</span>
      {storeLabels !== null && <TabStoreHint tab={tab} labels={storeLabels} />}
      {tab.kind === 'request' && tab.statusCode != null && (
        <span className={`dt-editor-tab-status${tab.statusCode >= 400 ? ' error' : ''}`}>{tab.statusCode}</span>
      )}
      {/* Unsaved-draft dot — same signal as the workspace tab bar. */}
      {tabIsDirty(tab) && (
        <span className="dt-editor-tab-dirty" aria-label={t('panel.inspector.tabBar.unsavedChanges')} />
      )}
      <button
        type="button"
        className="dt-editor-tab-close"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onClose(tab.id);
        }}
        aria-label={t('panel.inspector.tabBar.closeTab')}
      >
        {'×'}
      </button>
    </div>
  );

  // While dragging, skip the Dropdown wrapper — it would steal pointer
  // capture from dnd-kit's overlay portal.
  if (isDragging) return content;

  return (
    <Dropdown menu={contextMenu} trigger={['contextMenu']} classNames={{ root: 'dt-tab-ctx-menu' }}>
      {content}
    </Dropdown>
  );
};

// ── Cross-leaf insertion marker ─────────────────────────────────

const CrossLeafInsertionMarker: React.FC<{ tab: InspectorTab }> = ({ tab }) => (
  <div aria-hidden="true" className="dt-editor-tab dt-editor-tab-insertion" style={{ pointerEvents: 'none' }}>
    <TabToolIcon tab={tab} style={{ visibility: 'hidden' }} />
    <span className="dt-method-badge" style={{ color: tabBadge(tab).color, visibility: 'hidden' }}>
      {tabBadge(tab).text}
    </span>
    <span className="dt-editor-tab-label" style={{ visibility: 'hidden' }}>
      {truncateMiddle(tabPillLabel(tab), TAB_LABEL_MAX)}
    </span>
  </div>
);

// ── Tab search ─────────────────────────────────────────────────

interface TabSearchProps {
  open: boolean;
  onClose: () => void;
  tabs: InspectorTab[];
  activeTabId: string | null;
  /** The open tabs that say their store, and the words they say it with. */
  storeAmbiguous: ReadonlySet<string>;
  storeLabels: StoreOriginLabels;
  onSwitch: (tabId: string) => void;
  recentlyClosed: ClosedTab[];
  onReopen: (closed: ClosedTab) => void;
}

const TabSearchDropdown: React.FC<TabSearchProps> = ({
  open,
  onClose,
  tabs,
  activeTabId,
  storeAmbiguous,
  storeLabels,
  onSwitch,
  recentlyClosed,
  onReopen,
}) => {
  const t = useT();
  const [search, setSearch] = useState('');
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [closedExpanded, setClosedExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setSearch('');
      setFocusedIndex(0);
      setClosedExpanded(false);
      setTimeout(() => inputRef.current?.focus(), 0);
    }
  }, [open]);

  if (!open) return null;

  const lc = search.toLowerCase();
  const filtered = tabs.filter(
    (t) => t.label.toLowerCase().includes(lc) || tabSearchText(t).toLowerCase().includes(lc),
  );
  const filteredClosed = recentlyClosed.filter(
    (c) => c.tab.label.toLowerCase().includes(lc) || tabSearchText(c.tab).toLowerCase().includes(lc),
  );
  const total = filtered.length + (closedExpanded ? filteredClosed.length : 0);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
      return;
    }
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setFocusedIndex((i) => Math.min(i + 1, total - 1));
      return;
    }
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      setFocusedIndex((i) => Math.max(i - 1, 0));
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault();
      if (focusedIndex < filtered.length) {
        onSwitch(filtered[focusedIndex].id);
        onClose();
      } else if (closedExpanded) {
        const ci = focusedIndex - filtered.length;
        if (filteredClosed[ci]) {
          onReopen(filteredClosed[ci]);
          onClose();
        }
      }
    }
  };

  return (
    <>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: backdrop */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: backdrop */}
      <div className="dt-tab-search-backdrop" onClick={onClose} />
      <div className="dt-tab-search-dropdown">
        <div style={{ padding: '6px 6px 2px' }}>
          <input
            ref={inputRef}
            type="text"
            className="dt-tab-search-input"
            placeholder={t('panel.inspector.tabBar.searchPlaceholder')}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setFocusedIndex(0);
            }}
            onKeyDown={handleKey}
          />
        </div>
        <div className="dt-tab-search-list">
          {filtered.map((tab, idx) => (
            // biome-ignore lint/a11y/useKeyWithClickEvents: handled by input
            // biome-ignore lint/a11y/noStaticElementInteractions: tab search item
            <div
              key={tab.id}
              className={`dt-tab-search-item${idx === focusedIndex ? ' focused' : ''}${tab.id === activeTabId ? ' active' : ''}`}
              onClick={() => {
                onSwitch(tab.id);
                onClose();
              }}
            >
              <TabToolIcon tab={tab} style={{ fontSize: 10 }} />
              <span className="dt-method-badge" style={{ color: tabBadge(tab).color, fontSize: 9 }}>
                {tabBadge(tab).text}
              </span>
              <span className="dt-tab-search-item-label">{tab.label}</span>
              {storeAmbiguous.has(tab.id) && <TabStoreHint tab={tab} labels={storeLabels} />}
              {tabIsDirty(tab) && (
                <span className="dt-editor-tab-dirty" aria-label={t('panel.inspector.tabBar.unsavedChanges')} />
              )}
            </div>
          ))}
          {/* Open-tabs empty state — the region must always answer the
              search, even when only closed tabs (or nothing) match. */}
          {filtered.length === 0 && (
            <div className="dt-tab-search-empty">
              {search ? t('panel.inspector.tabBar.noOpenTabsMatch') : t('panel.inspector.tabBar.noOpenTabs')}
            </div>
          )}
          {recentlyClosed.length > 0 && (
            <>
              {/* biome-ignore lint/a11y/useKeyWithClickEvents: toggle */}
              {/* biome-ignore lint/a11y/noStaticElementInteractions: toggle */}
              <div className="dt-tab-search-section" onClick={() => setClosedExpanded((v) => !v)}>
                {/* While searching, surface the match count in the header so
                    the collapsed section still answers the query. */}
                {closedExpanded ? '▼' : '▶'}{' '}
                {search
                  ? t('panel.inspector.tabBar.recentlyClosedFiltered', {
                      matched: filteredClosed.length,
                      total: recentlyClosed.length,
                    })
                  : t('panel.inspector.tabBar.recentlyClosed', { count: recentlyClosed.length })}
              </div>
              {closedExpanded &&
                filteredClosed.map((closed, idx) => {
                  const gi = filtered.length + idx;
                  return (
                    // biome-ignore lint/a11y/useKeyWithClickEvents: handled by input
                    // biome-ignore lint/a11y/noStaticElementInteractions: item
                    <div
                      key={`closed-${closed.tab.id}-${closed.closedAt}`}
                      className={`dt-tab-search-item${gi === focusedIndex ? ' focused' : ''}`}
                      style={{ opacity: 0.7 }}
                      onClick={() => {
                        onReopen(closed);
                        onClose();
                      }}
                    >
                      <TabToolIcon tab={closed.tab} style={{ fontSize: 10 }} />
                      <span className="dt-method-badge" style={{ color: tabBadge(closed.tab).color, fontSize: 9 }}>
                        {tabBadge(closed.tab).text}
                      </span>
                      <span className="dt-tab-search-item-label">{closed.tab.label}</span>
                    </div>
                  );
                })}
              {/* Closed-region empty state — mirrors the open region's. */}
              {closedExpanded && filteredClosed.length === 0 && (
                <div className="dt-tab-search-empty">{t('panel.inspector.tabBar.noClosedTabsMatch')}</div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
};

// ── Props ────────────────────────────────────────────────────────

interface InspectorTabBarProps {
  leafId: string;
  tabs: InspectorTab[];
  activeTabId: string | null;
  onSwitch: (tabId: string) => void;
  onClose: (tabId: string) => void;
  onCloseOther: (tabId: string) => void;
  onCloseAll: () => void;
  onCloseToLeft: (tabId: string) => void;
  onCloseToRight: (tabId: string) => void;
  recentlyClosed: ClosedTab[];
  onReopenTab: (closed: ClosedTab) => void;
  onSplitAndMoveRight?: (tabId: string) => void;
  onSplitAndMoveLeft?: (tabId: string) => void;
  onSplitAndMoveDown?: (tabId: string) => void;
  onSplitAndMoveUp?: (tabId: string) => void;
  onMoveToOppositeGroup?: (tabId: string) => void;
  onChangeSplitterOrientation?: () => void;
  onUnsplit?: () => void;
  onUnsplitAll?: () => void;
  /** Direction the parent split would travel when "Move to Opposite
   *  Group" fires — drives the direction icon on that menu item. */
  oppositeDirection?: 'right' | 'left' | 'up' | 'down' | null;
  /** Current parent-split orientation — drives the orientation/unsplit
   *  icons so they reflect what the click actually does. */
  parentOrientation?: 'horizontal' | 'vertical' | null;
  canUnsplit?: boolean;
  canUnsplitAll?: boolean;
}

// ── Main component ──────────────────────────────────────────────

const InspectorTabBar: React.FC<InspectorTabBarProps> = ({
  leafId,
  tabs,
  activeTabId,
  onSwitch,
  onClose,
  onCloseOther,
  onCloseAll,
  onCloseToLeft,
  onCloseToRight,
  recentlyClosed,
  onReopenTab,
  onSplitAndMoveRight,
  onSplitAndMoveLeft,
  onSplitAndMoveDown,
  onSplitAndMoveUp,
  onMoveToOppositeGroup,
  onChangeSplitterOrientation,
  onUnsplit,
  onUnsplitAll,
  oppositeDirection,
  parentOrientation,
  canUnsplit = false,
  canUnsplitAll = false,
}) => {
  const t = useT();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [tabSearchOpen, setTabSearchOpen] = useState(false);

  // Auto-scroll active tab into view.
  // Instant, not smooth (workbench TabBar parity): selecting a request in
  // the traffic table should snap the strip to its tab. A smooth scroll
  // across many tabs reads as a sluggish "rubber band" between click and
  // arrival.
  useEffect(() => {
    if (!activeTabId || !scrollRef.current) return;
    const container = scrollRef.current;
    const isLastTab = tabs.length > 0 && tabs[tabs.length - 1].id === activeTabId;
    if (isLastTab) {
      container.scrollTo({ left: container.scrollWidth, behavior: 'instant' });
    } else {
      // CSS.escape (window-qualified — `CSS` here is dnd-kit's utility):
      // storage-record tab ids embed the JSON key wire (quotes,
      // backslashes) — raw interpolation is an invalid selector.
      const el = container.querySelector(`[data-tab-id="${window.CSS.escape(activeTabId)}"]`);
      el?.scrollIntoView({ behavior: 'instant', block: 'nearest', inline: 'nearest' });
    }
  }, [activeTabId, tabs]);

  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (scrollRef.current) scrollRef.current.scrollLeft += e.deltaY;
  }, []);

  const buildContextMenu = useCallback(
    (tab: InspectorTab, tabIndex: number): { items: ItemType[] } => {
      const splitDisabled = tabs.length < 2;
      return {
        items: [
          { key: 'close', label: t('panel.inspector.tabMenu.close'), onClick: () => onClose(tab.id) },
          {
            key: 'close-other',
            label: t('panel.inspector.tabMenu.closeOther'),
            disabled: tabs.length <= 1,
            onClick: () => onCloseOther(tab.id),
          },
          { key: 'close-all', label: t('panel.inspector.tabMenu.closeAll'), onClick: () => onCloseAll() },
          { type: 'divider' as const, key: 'div-1' },
          {
            key: 'close-left',
            label: t('panel.inspector.tabMenu.closeToLeft'),
            icon: menuIconWrap(<LayoutMenuIcon kind="close-tabs-left" size={MENU_ICON_SIZE} />),
            disabled: tabIndex === 0,
            onClick: () => onCloseToLeft(tab.id),
          },
          {
            key: 'close-right',
            label: t('panel.inspector.tabMenu.closeToRight'),
            icon: menuIconWrap(<LayoutMenuIcon kind="close-tabs-right" size={MENU_ICON_SIZE} />),
            disabled: tabIndex === tabs.length - 1,
            onClick: () => onCloseToRight(tab.id),
          },
          { type: 'divider' as const, key: 'div-2' },
          {
            key: 'split-and-move',
            label: t('panel.inspector.tabMenu.splitAndMove'),
            disabled: splitDisabled,
            children: [
              {
                key: 'split-move-right',
                label: t('panel.inspector.tabMenu.right'),
                icon: menuIconWrap(<LayoutMenuIcon kind="split-right" size={MENU_ICON_SIZE} />),
                disabled: splitDisabled,
                onClick: () => onSplitAndMoveRight?.(tab.id),
              },
              {
                key: 'split-move-left',
                label: t('panel.inspector.tabMenu.left'),
                icon: menuIconWrap(<LayoutMenuIcon kind="split-left" size={MENU_ICON_SIZE} />),
                disabled: splitDisabled,
                onClick: () => onSplitAndMoveLeft?.(tab.id),
              },
              {
                key: 'split-move-down',
                label: t('panel.inspector.tabMenu.down'),
                icon: menuIconWrap(<LayoutMenuIcon kind="split-down" size={MENU_ICON_SIZE} />),
                disabled: splitDisabled,
                onClick: () => onSplitAndMoveDown?.(tab.id),
              },
              {
                key: 'split-move-up',
                label: t('panel.inspector.tabMenu.up'),
                icon: menuIconWrap(<LayoutMenuIcon kind="split-up" size={MENU_ICON_SIZE} />),
                disabled: splitDisabled,
                onClick: () => onSplitAndMoveUp?.(tab.id),
              },
            ],
          },
          ...(oppositeDirection
            ? ([
                {
                  key: 'move-opposite',
                  label: t('panel.inspector.tabMenu.moveToOppositeGroup'),
                  icon: menuIconWrap(
                    <LayoutMenuIcon
                      kind={
                        oppositeDirection === 'right'
                          ? 'split-right'
                          : oppositeDirection === 'left'
                            ? 'split-left'
                            : oppositeDirection === 'down'
                              ? 'split-down'
                              : 'split-up'
                      }
                      size={MENU_ICON_SIZE}
                    />,
                  ),
                  onClick: () => onMoveToOppositeGroup?.(tab.id),
                },
              ] satisfies ItemType[])
            : []),
          {
            key: 'flip-orientation',
            label: t('panel.inspector.tabMenu.changeSplitterOrientation'),
            icon: parentOrientation
              ? menuIconWrap(
                  <LayoutMenuIcon
                    kind={parentOrientation === 'horizontal' ? 'split-horizontal' : 'split-vertical'}
                    size={MENU_ICON_SIZE}
                  />,
                )
              : undefined,
            disabled: !canUnsplit,
            onClick: () => onChangeSplitterOrientation?.(),
          },
          {
            key: 'unsplit',
            label: t('panel.inspector.tabMenu.unsplit'),
            icon: parentOrientation
              ? menuIconWrap(
                  <LayoutMenuIcon
                    kind={parentOrientation === 'horizontal' ? 'unsplit-horizontal' : 'unsplit-vertical'}
                    size={MENU_ICON_SIZE}
                  />,
                )
              : undefined,
            disabled: !canUnsplit,
            onClick: () => onUnsplit?.(),
          },
          ...(canUnsplitAll
            ? ([
                {
                  key: 'unsplit-all',
                  label: t('panel.inspector.tabMenu.unsplitAll'),
                  icon: menuIconWrap(<LayoutMenuIcon kind="unsplit-all" size={MENU_ICON_SIZE} />),
                  onClick: () => onUnsplitAll?.(),
                },
              ] satisfies ItemType[])
            : []),
        ],
      };
    },
    [
      t,
      tabs.length,
      onClose,
      onCloseOther,
      onCloseAll,
      onCloseToLeft,
      onCloseToRight,
      onSplitAndMoveRight,
      onSplitAndMoveLeft,
      onSplitAndMoveDown,
      onSplitAndMoveUp,
      onMoveToOppositeGroup,
      oppositeDirection,
      parentOrientation,
      onChangeSplitterOrientation,
      onUnsplit,
      onUnsplitAll,
      canUnsplit,
      canUnsplitAll,
    ],
  );

  const sortableIds = useMemo(() => tabs.map((t) => `${leafId}::${t.id}`), [tabs, leafId]);
  const storeAmbiguous = useMemo(() => storeAmbiguousTabIds(tabs), [tabs]);
  const storeLabels = useMemo(() => buildStoreOriginLabels(t), [t]);

  const dragIntentForBar = useDragIntent();
  const insertionIndex = dragIntentForBar.insertion?.leafId === leafId ? dragIntentForBar.insertion.index : null;
  const insertionTab = insertionIndex !== null ? dragIntentForBar.draggingTab : null;

  return (
    <div className="dt-editor-tab-bar">
      <div className="dt-editor-tabs-scroll" ref={scrollRef} onWheel={handleWheel}>
        <SortableContext items={sortableIds} strategy={horizontalListSortingStrategy}>
          {tabs.map((tab, index) => (
            <Fragment key={tab.id}>
              {insertionIndex === index && insertionTab && <CrossLeafInsertionMarker tab={insertionTab} />}
              <SortableTab
                leafId={leafId}
                tab={tab}
                isActive={tab.id === activeTabId}
                storeLabels={storeAmbiguous.has(tab.id) ? storeLabels : null}
                contextMenu={buildContextMenu(tab, index)}
                onSwitch={onSwitch}
                onClose={onClose}
              />
            </Fragment>
          ))}
          {insertionIndex === tabs.length && insertionTab && <CrossLeafInsertionMarker tab={insertionTab} />}
        </SortableContext>
      </div>

      {/* Tab search chevron */}
      <div style={{ position: 'relative', flexShrink: 0 }}>
        <button
          type="button"
          className="dt-editor-tab-action"
          onClick={() => setTabSearchOpen((v) => !v)}
          aria-label={t('panel.inspector.tabBar.searchTabs')}
          title={t('panel.inspector.tabBar.searchTabs')}
        >
          {'▾'}
        </button>
        <TabSearchDropdown
          open={tabSearchOpen}
          onClose={() => setTabSearchOpen(false)}
          tabs={tabs}
          activeTabId={activeTabId}
          storeAmbiguous={storeAmbiguous}
          storeLabels={storeLabels}
          onSwitch={onSwitch}
          recentlyClosed={recentlyClosed}
          onReopen={onReopenTab}
        />
      </div>
    </div>
  );
};

export default InspectorTabBar;
