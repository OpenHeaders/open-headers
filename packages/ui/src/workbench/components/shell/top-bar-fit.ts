/**
 * top-bar-fit — which face the top bar's own contents leave room for.
 * The left group's width follows what it holds (a long workspace or
 * organization name, a branch), so the bar gives way by measure, never
 * at a fixed window width: first the product title goes, then the
 * search box folds to its icon and shortcut. No React, no DOM.
 */

export type TopBarFit = 'full' | 'no-title' | 'compact';

export interface TopBarMeasure {
  /** The bar's content width. */
  available: number;
  /** The two outer tracks together — the logo's and the settings gear's. */
  rails: number;
  /** The left group as it stands without the title. */
  left: number;
  /** The title with the gap that follows it. */
  title: number;
  /** The right group at its contents' width. */
  right: number;
}

/** The search box at full width — `.rules-topbar-search`'s `max-width`. */
export const TOP_BAR_SEARCH_WIDTH = 280;

/** The least room kept on each side of the search box. */
const SEARCH_CLEARANCE = 12;

export function topBarFit({ available, rails, left, title, right }: TopBarMeasure): TopBarFit {
  const withoutTitle = rails + left + TOP_BAR_SEARCH_WIDTH + 2 * SEARCH_CLEARANCE + right;
  if (available >= withoutTitle + title) return 'full';
  if (available >= withoutTitle) return 'no-title';
  return 'compact';
}
