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

export const INSPECTOR_WINDOW_HOLD_KEY = 'oh.inspectorWindow';

interface HeldWindow {
  /** The browser window the background opened. */
  readonly windowId: number;
  /** The tab inside that window that shows the panel. */
  readonly windowTabId: number;
  /**
   * Whether the window follows the tab in front. The window's own choice:
   * off in every new window, and gone with it.
   */
  readonly follow: boolean;
  /**
   * The side of the private line it stands on: that of the tab it was last
   * pressed on. Following never crosses it.
   */
  readonly incognito: boolean;
}

/** The window held on a tab. */
export interface InspectorWindowTabHold extends HeldWindow {
  /** The tab it inspects. */
  readonly tabId: number;
  /** Its identity as a session of that tab, new with every hold. */
  readonly token: string;
}

/** A following window whose tab closed: it holds none until one comes in front. */
export interface InspectorWindowEmptyHold extends HeldWindow {
  readonly tabId: null;
  readonly token: null;
}

export type InspectorWindowHold = InspectorWindowTabHold | InspectorWindowEmptyHold;

export function isInspectorWindowHold(value: unknown): value is InspectorWindowHold {
  if (typeof value !== 'object' || value === null) return false;
  const hold = value as Partial<InspectorWindowHold>;
  const onTab = Number.isInteger(hold.tabId) && typeof hold.token === 'string';
  const onNone = hold.tabId === null && hold.token === null;
  return (
    Number.isInteger(hold.windowId) &&
    Number.isInteger(hold.windowTabId) &&
    (onTab || onNone) &&
    typeof hold.follow === 'boolean' &&
    typeof hold.incognito === 'boolean'
  );
}
