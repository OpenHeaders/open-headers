/**
 * Which tabs of a browser window a small drawing of it shows.
 *
 * A window with few tabs shows them all, each with its name. A crowded one
 * shows its first tabs, its active tab and every tab the drawing marks;
 * only the active and the marked keep their names, the others shrink to
 * their icons — as the browser's own tab strip does — and the rest are
 * counted.
 */

import type { BrowserTabView } from '@openheaders/core/capabilities';

/** The most tabs a window shows with all their names. */
export const NAMED_TABS_MAX = 7;

/** How many of a crowded window's first tabs are drawn. */
export const CROWDED_LEAD_TABS = 10;

export interface DrawnTab {
  readonly tab: BrowserTabView;
  /** Whether it keeps its name beside its icon. */
  readonly named: boolean;
}

export interface DrawnTabs {
  readonly tabs: readonly DrawnTab[];
  /** How many of the window's tabs are not drawn. */
  readonly more: number;
}

export function tabsToDraw(tabs: readonly BrowserTabView[], marked: (tabId: number) => boolean): DrawnTabs {
  if (tabs.length <= NAMED_TABS_MAX) return { tabs: tabs.map((tab) => ({ tab, named: true })), more: 0 };
  const drawn: DrawnTab[] = [];
  tabs.forEach((tab, index) => {
    const named = tab.active || marked(tab.tabId);
    if (named || index < CROWDED_LEAD_TABS) drawn.push({ tab, named });
  });
  return { tabs: drawn, more: tabs.length - drawn.length };
}
