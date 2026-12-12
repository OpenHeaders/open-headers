/**
 * The Inspect window's hold, as it is kept for the browser session: which
 * window the background opened, on which tab, and whether it follows the tab
 * in front.
 *
 * The background alone writes it (`correlator-host/inspector-window`). The
 * window's own page reads it (`panel/held-tab`) to keep to the tab it names
 * when the hold moves. The session area is closed to page scripts, so
 * nothing outside the extension's own pages can write a hold.
 */

import type { HeldInspectorWindowStays } from '@openheaders/core/capabilities';

export const INSPECTOR_WINDOW_HOLD_KEY = 'oh.inspectorWindow';

/**
 * Beside the hold, for as long as it is so: why the window stays where it is
 * though another tab is in front. Removed when it does not. It names no
 * window — there is one Inspect window, and the record goes with its hold.
 * The background alone writes it; the window's page reads it
 * (`panel/own-hold`) to say why it did not move.
 */
export const INSPECTOR_WINDOW_STAYS_KEY = 'oh.inspectorWindow.stays';

/**
 * Why the window stays: the tab in front is one a following window cannot
 * show, or its page holds an unsaved edit that a move would drop.
 */
export type InspectorWindowStays = HeldInspectorWindowStays;

export function isInspectorWindowStays(value: unknown): value is InspectorWindowStays {
  return value === 'cannot-show' || value === 'unsaved-edit';
}

/**
 * Beside the hold, for as long as it stands: the browser window the person
 * was last in — the one whose active tab counts as focused. Never the
 * Inspect window itself: with it in front, the window in front before it
 * stands. The background alone writes it; the window's page reads it
 * (`panel/own-hold`) to mark that window in its drawing of the browser.
 */
export const INSPECTOR_WINDOW_FOCUSED_KEY = 'oh.inspectorWindow.focused';

/** The record under {@link INSPECTOR_WINDOW_FOCUSED_KEY}: a browser window's id. */
export function isInspectorWindowFocused(value: unknown): value is number {
  return Number.isInteger(value);
}

interface HeldWindow {
  /** The browser window the background opened. */
  readonly windowId: number;
  /** The tab inside that window that shows the panel. */
  readonly windowTabId: number;
  /**
   * The side of the private line it stands on: that of the tab it was last
   * pressed on. Following never crosses it.
   */
  readonly incognito: boolean;
  /**
   * Whether its page holds an edit not yet saved — the page's own word,
   * taken only from the tab that shows the window. While it is so the window
   * stays on the tab it holds: a move would drop the edit.
   */
  readonly unsaved: boolean;
}

interface OnTab {
  /** The tab it inspects. */
  readonly tabId: number;
  /**
   * Its identity as a session of that tab: new with every press, and while
   * following the one the turn-on names for the tab, so a tab the window
   * comes back to is the session it left.
   */
  readonly token: string;
}

/** A following window whose tab closed: it holds none until one comes in front. */
interface OnNone {
  readonly tabId: null;
  readonly token: null;
}

/**
 * Whether the window follows the tab in front (`follow`) — the window's own
 * choice, on in a new window unless the person last turned it off — and the
 * turn-on of following its tab is asked for Debug mode under (`followId`):
 * one ask for every tab the window moves to, made when the window opens
 * following or when its switch is turned on. Turned off, the tab the window
 * is left on stays under that ask until a press holds a tab anew.
 */
type Following =
  | { readonly follow: true; readonly followId: string }
  | { readonly follow: false; readonly followId: string | null };

/**
 * The session the window had when following was last turned on — at its
 * opening, for a window that opened following (`null` when it held no tab,
 * and until a first turn-on). That tab keeps it for the
 * turn-on; every other tab's session is named by the turn-on itself.
 */
interface TurnedOnAt {
  readonly followFrom: OnTab | null;
}

/** The window held on a tab. */
export type InspectorWindowTabHold = HeldWindow & OnTab & Following & TurnedOnAt;

export type InspectorWindowHold = HeldWindow & (OnTab | OnNone) & Following & TurnedOnAt;

export function isInspectorWindowHold(value: unknown): value is InspectorWindowHold {
  if (typeof value !== 'object' || value === null) return false;
  const hold = value as Partial<InspectorWindowHold>;
  const onTab = Number.isInteger(hold.tabId) && typeof hold.token === 'string';
  const onNone = hold.tabId === null && hold.token === null;
  const following = hold.follow === true && typeof hold.followId === 'string';
  const notFollowing = hold.follow === false && (hold.followId === null || typeof hold.followId === 'string');
  const from = hold.followFrom;
  const turnedOnAt =
    from === null || (typeof from === 'object' && Number.isInteger(from.tabId) && typeof from.token === 'string');
  return (
    Number.isInteger(hold.windowId) &&
    Number.isInteger(hold.windowTabId) &&
    (onTab || onNone) &&
    (following || notFollowing) &&
    turnedOnAt &&
    typeof hold.incognito === 'boolean' &&
    typeof hold.unsaved === 'boolean'
  );
}
