/**
 * Shared contract for the editor-groups hook family — the tree-state
 * model, the persisted-session codec, the pure helpers used by more
 * than one action cluster, and the composed API surface
 * `useEditorGroups` returns.
 */

import type { PersistedTabSession } from '@openheaders/core/storage';
import {
  activateTabInLeaf,
  type EditorLeaf,
  type EditorNode,
  findLeaf,
  findLeafContainingTab,
  findOppositeLeaf,
  findParentSplit,
  insertTabIntoLeaf,
  makeLeaf,
  type TabLike,
  unsplitLeaf,
} from '../editor-groups';
import type { ClosedTab, WorkbenchTab } from '../types';

const ROOT_LEAF_ID = 'leaf-root';

export interface EditorGroupsState {
  root: EditorNode;
  focusedLeafId: string;
  nextId: number;
}

/** The id of the tab a rule collection's variables had to themselves, before they became a section of its own tab. */
const RETIRED_RULE_VARIABLES_TAB_PREFIX = 'coll-vars-';

/**
 * A saved session, with the tab a rule collection's variables once had
 * (`coll-vars-<uid>`) read as what it is today: the collection's tab,
 * at its Variables section. Where the collection's tab is open too, the
 * two are one — that tab, at Variables.
 */
function withoutRetiredTabs(session: PersistedTabSession<WorkbenchTab>): PersistedTabSession<WorkbenchTab> {
  // Each retired tab's collection, by the tab's id.
  const collectionOf = new Map<string, string>();
  for (const tab of session.tabs) {
    if (tab.id.startsWith(RETIRED_RULE_VARIABLES_TAB_PREFIX)) {
      collectionOf.set(tab.id, tab.collectionUid ?? tab.id.slice(RETIRED_RULE_VARIABLES_TAB_PREFIX.length));
    }
  }
  if (collectionOf.size === 0) return session;
  const tabIdOf = (collectionUid: string): string => `col-${collectionUid}`;
  const open = new Set(session.tabs.map((tab) => tab.id));
  const reached = new Set([...collectionOf.values()].map(tabIdOf));
  const tabs: WorkbenchTab[] = [];
  for (const tab of session.tabs) {
    const collectionUid = collectionOf.get(tab.id);
    if (collectionUid === undefined) {
      tabs.push(reached.has(tab.id) ? { ...tab, containerSection: 'variables' } : tab);
    } else if (!open.has(tabIdOf(collectionUid))) {
      tabs.push({
        id: tabIdOf(collectionUid),
        label: tab.label,
        ruleType: '',
        dirty: false,
        mode: 'collection-overview',
        entityId: collectionUid,
        containerSection: 'variables',
      });
    }
  }
  const activeCollection = session.activeTabId === null ? undefined : collectionOf.get(session.activeTabId);
  return { tabs, activeTabId: activeCollection === undefined ? session.activeTabId : tabIdOf(activeCollection) };
}

export function stateFromTabSession(saved: PersistedTabSession<WorkbenchTab>): EditorGroupsState {
  const session = withoutRetiredTabs(saved);
  const clean = session.tabs.map((t) => ({ ...t, dirty: false }));
  const rootLeaf = makeLeaf(ROOT_LEAF_ID);
  const filled = clean.reduce<EditorNode>((acc, tab) => insertTabIntoLeaf(acc, ROOT_LEAF_ID, tab), rootLeaf);
  const activeId =
    session.activeTabId && clean.some((t) => t.id === session.activeTabId)
      ? session.activeTabId
      : (clean[0]?.id ?? null);
  const root = activeId ? activateTabInLeaf(filled, ROOT_LEAF_ID, activeId) : filled;
  return { root, focusedLeafId: ROOT_LEAF_ID, nextId: 1 };
}

export function locateTab(root: EditorNode, tabId: string): EditorLeaf | null {
  return findLeafContainingTab(root, tabId);
}

/**
 * When a leaf is collapsed (all tabs closed) and it has a sibling, fold
 * the split away so we don't leave empty panes in the grid. Returns the
 * new root and the leaf id that should take focus after the fold.
 */
export function maybeCollapseEmpty<T extends TabLike>(
  root: EditorNode<T>,
  leafId: string,
): { root: EditorNode<T>; focusLeafId: string } {
  const leaf = findLeaf(root, leafId);
  if (!leaf || leaf.tabs.length > 0) return { root, focusLeafId: leafId };
  // Root leaf stays even if empty.
  const parent = findParentSplit(root, leafId);
  if (!parent) return { root, focusLeafId: leafId };

  // Pick the sibling's first leaf as the new focus target.
  const opposite = findOppositeLeaf(root, leafId);
  const survivingId = opposite?.id ?? leafId;
  const next = unsplitLeaf(root, leafId);
  return { root: next, focusLeafId: survivingId };
}

/** Atomically mutate the tree via a transform, optionally changing focus — the shared spine every action cluster funnels through. */
export type EditorGroupsTransform = (fn: (prev: EditorGroupsState) => EditorGroupsState) => void;

export interface UseEditorGroupsApi {
  // Tree state
  root: EditorNode;
  focusedLeafId: string;
  focusedLeaf: EditorLeaf;

  // Flat views (derived)
  /** All tabs across every leaf — used for "is this rule already open" lookups. */
  allTabs: WorkbenchTab[];
  /** The focused leaf's tab strip. */
  tabs: WorkbenchTab[];
  /** The focused leaf's active tab id. */
  activeTabId: string | null;

  // Global state
  recentlyClosed: ClosedTab[];
  dirtyMap: React.MutableRefObject<Map<string, boolean>>;
  saveRefMap: React.MutableRefObject<Map<string, () => void>>;

  // Lookups
  findTabLeafId: (tabId: string) => string | null;

  // Basic tab operations — route automatically to the containing leaf.
  addTab: (tab: WorkbenchTab) => void;
  closeTab: (tabId: string, force?: boolean) => void;
  switchTab: (tabId: string) => void;
  updateTab: (tabId: string, updates: Partial<WorkbenchTab>) => void;
  replaceTab: (oldId: string, newTab: WorkbenchTab) => void;
  reorderTab: (fromId: string, toId: string) => void;
  reopenTab: (closed: ClosedTab) => void;

  // Focus
  focusLeaf: (leafId: string) => void;

  // Batch close helpers — scoped to whichever leaf owns the anchor tab.
  closeOtherTabs: (tabId: string) => void;
  closeAllTabs: () => void;
  closeUnmodifiedTabs: () => void;
  closeTabsToLeft: (tabId: string) => void;
  closeTabsToRight: (tabId: string) => void;

  // Split operations (driven by context menu). "Split and move <dir>" —
  // our tabs are editor instances, not filesystem files, so duplicating
  // the same tab across groups is meaningless. Every split action moves
  // the tab into the freshly-created group rather than cloning it.
  splitAndMoveRight: (leafId: string, tabId: string) => void;
  splitAndMoveLeft: (leafId: string, tabId: string) => void;
  splitAndMoveDown: (leafId: string, tabId: string) => void;
  splitAndMoveUp: (leafId: string, tabId: string) => void;
  moveToOppositeGroup: (leafId: string, tabId: string) => void;
  /**
   * Stand the tab an opener just showed beside the tab it was opened
   * from: where that tab's group is focused and shows another tab, the
   * shown tab goes to the group on the other side of its split — a new
   * group split off in `direction` where it has none — and the anchor is
   * its own group's shown tab again. A tab the opener showed in another
   * group stays there.
   */
  moveShownTabBeside: (anchorTabId: string, direction: 'right' | 'bottom') => void;
  changeSplitterOrientation: (leafId: string) => void;
  unsplit: (leafId: string) => void;
  unsplitAll: () => void;

  // Cross-leaf DnD primitive
  moveTabToLeaf: (fromLeafId: string, toLeafId: string, tabId: string, insertAt?: number) => void;
  splitLeafWithDrop: (
    targetLeafId: string,
    direction: 'left' | 'right' | 'top' | 'bottom',
    fromLeafId: string,
    tabId: string,
  ) => void;
}
