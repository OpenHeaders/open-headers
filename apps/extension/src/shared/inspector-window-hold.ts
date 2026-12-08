/**
 * The Inspect window's hold, as it is kept for the browser session: which
 * window the background opened, on which tab, and whether it follows the tab
 * in front.
 *
 * The background alone writes it (`correlator-host/inspector-window`). The
 * window's own page reads it (`panel/held-tab`) to keep to the tab it names
 * when a press moves the hold. The session area is closed to page scripts,
 * so nothing outside the extension's own pages can write a hold.
 */

export const INSPECTOR_WINDOW_HOLD_KEY = 'oh.inspectorWindow';

export interface InspectorWindowHold {
  /** The browser window the background opened. */
  readonly windowId: number;
  /** The tab inside that window that shows the panel. */
  readonly windowTabId: number;
  /** The tab it inspects. */
  readonly tabId: number;
  /** Its identity as a session of that tab, new with every hold. */
  readonly token: string;
  /**
   * Whether the window follows the tab in front. The window's own choice:
   * off in every new window, and gone with it.
   */
  readonly follow: boolean;
}

export function isInspectorWindowHold(value: unknown): value is InspectorWindowHold {
  if (typeof value !== 'object' || value === null) return false;
  const hold = value as Partial<InspectorWindowHold>;
  return (
    Number.isInteger(hold.windowId) &&
    Number.isInteger(hold.windowTabId) &&
    Number.isInteger(hold.tabId) &&
    typeof hold.token === 'string' &&
    typeof hold.follow === 'boolean'
  );
}
