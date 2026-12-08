/**
 * `inspector-window` — the panel in a window of its own, held on one tab.
 *
 * "Inspect this tab" opens the panel page in a window and the background
 * keeps the HOLD: which window it opened, on which tab. The hold is the
 * background's own record of its own act — the panel page sends nothing to
 * get it, so a panel address typed by hand, or opened by any page, holds
 * nothing.
 *
 * While it stands the hold is one more DevTools session of its tab: it is
 * fanned through `onSessions` with its token, so under the scopes that
 * count DevTools the tab is debugged, and a Cancel on the browser's bar,
 * the paused state and Resume are the ones every session has. A new hold
 * also starts a fresh watch of its tab (`onSessionStart`), as DevTools
 * opening does.
 *
 * One window: a press on another tab moves the hold there, and the window's
 * page — which reads the hold's record (`panel/held-tab`) — points itself at
 * that tab without loading again. The hold ends when either tab closes or
 * the window leaves the panel's address; when the inspected tab closes the
 * window closes with it. It is kept for the browser session, so a woken
 * background finds it — and checks it against the tabs that are really
 * there.
 *
 * Following the tab in front is the window's own choice, kept with the
 * hold: off in every new window, taken only from the tab that shows the
 * window, and gone with it. It is no setting — nothing synced and nothing
 * remote turns it on.
 *
 * Offered where the browser can debug a tab, and only on a page it may
 * enter; nothing remote reaches {@link InspectorWindow.open}.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import type { TabLifecycleBus } from '@openheaders/oracle/tab-lifecycle-bus';
import { INSPECTED_TAB_PARAM } from '@/host/inspected-tab-id';
import {
  INSPECTOR_WINDOW_HOLD_KEY,
  type InspectorWindowHold,
  isInspectorWindowHold,
} from '@/shared/inspector-window-hold';
import { getBrowserAPI } from '@/types/browser';
import { isTrackableUrl } from '../modules/url-utils';

const PANEL_PAGE = 'panel.html';
const WINDOW_SIZE = { width: 1100, height: 700 } as const;

export type InspectorWindowOpenResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'unavailable' | 'not-inspectable' | 'failed' };

export interface InspectorWindowOptions {
  readonly bus: Pick<TabLifecycleBus, 'subscribe'>;
  /** The window's sessions of a tab changed (`[]` = it holds the tab no more). */
  onSessions(tabId: number, sessions: readonly string[]): void;
  /** A new hold began on the tab: its watch starts over. */
  onSessionStart(tabId: number, token: string, openedAtWallMs: number): void;
}

export interface InspectorWindow {
  /** Open the window on a tab, or bring the one that is open to it. */
  open(tabId: number): Promise<InspectorWindowOpenResult>;
  /**
   * Turn following the tab in front on or off. Taken only when the tab that
   * asks is the one that shows the held window; says whether it was taken.
   */
  setFollow(askingTabId: number | undefined, follow: boolean): Promise<boolean>;
}

/** The panel's address for a tab, as the window loads it. */
function panelUrlFor(tabId: number): string {
  return `${getBrowserAPI().runtime.getURL(PANEL_PAGE)}?${INSPECTED_TAB_PARAM}=${tabId}`;
}

/** Whether a window's tab still shows the panel for the tab it is held on. */
function showsPanelFor(url: string | undefined, tabId: number): boolean {
  return url !== undefined && url.split('#')[0] === panelUrlFor(tabId);
}

export function startInspectorWindow(options: InspectorWindowOptions): InspectorWindow {
  const { bus, onSessions, onSessionStart } = options;
  const api = getBrowserAPI();
  let hold: InspectorWindowHold | null = null;

  const tabAt = async (tabId: number): Promise<chrome.tabs.Tab | null> => {
    try {
      return (await api.tabs.get(tabId)) ?? null;
    } catch {
      return null;
    }
  };

  const keep = (next: InspectorWindowHold | null): void => {
    const area = api.storage?.session;
    if (!area) return;
    const write = next ? area.set({ [INSPECTOR_WINDOW_HOLD_KEY]: next }) : area.remove(INSPECTOR_WINDOW_HOLD_KEY);
    void write.catch(() => {});
  };

  /** Replace the hold; the sessions of the tabs it leaves and takes follow. */
  const setHold = (next: InspectorWindowHold | null): void => {
    const previous = hold;
    hold = next;
    keep(next);
    if (previous && previous.tabId !== next?.tabId) onSessions(previous.tabId, []);
    if (next) onSessions(next.tabId, [next.token]);
  };

  const begin = (next: InspectorWindowHold): void => {
    setHold(next);
    onSessionStart(next.tabId, next.token, Date.now());
  };

  /** A woken background: the kept hold stands only if both its tabs do. */
  const ready = (async () => {
    try {
      const stored: unknown = (await api.storage?.session?.get(INSPECTOR_WINDOW_HOLD_KEY))?.[INSPECTOR_WINDOW_HOLD_KEY];
      if (!isInspectorWindowHold(stored)) return;
      const [windowTab, tab] = await Promise.all([tabAt(stored.windowTabId), tabAt(stored.tabId)]);
      if (showsPanelFor(windowTab?.url, stored.tabId) && tab) setHold(stored);
      else keep(null);
    } catch {
      // Storage unavailable — a hold lives for this run of the background.
    }
  })();

  bus.subscribe((event) => {
    if (event.kind !== 'tab-forgotten' || !hold) return;
    if (event.tabId === hold.windowTabId) {
      setHold(null);
      return;
    }
    if (event.tabId !== hold.tabId) return;
    const { windowTabId } = hold;
    setHold(null);
    void api.tabs.remove(windowTabId).catch(() => {});
  });

  api.tabs.onUpdated?.addListener((tabId, changeInfo) => {
    if (!hold || tabId !== hold.windowTabId || changeInfo.url === undefined) return;
    if (!showsPanelFor(changeInfo.url, hold.tabId)) setHold(null);
  });

  const focus = async (windowId: number): Promise<void> => {
    try {
      await api.windows.update(windowId, { focused: true });
    } catch {
      // The window is there; bringing it forward is a courtesy.
    }
  };

  return {
    async open(tabId) {
      if (!hasCapability('cdpInspection')) return { ok: false, reason: 'unavailable' };
      await ready;
      const tab = await tabAt(tabId);
      if (!tab?.url || !isTrackableUrl(tab.url)) return { ok: false, reason: 'not-inspectable' };

      if (hold && (await tabAt(hold.windowTabId))) {
        const { windowId } = hold;
        // The window's page reads the record and points itself at the tab.
        if (hold.tabId !== tabId) begin({ ...hold, tabId, token: crypto.randomUUID() });
        await focus(windowId);
        return { ok: true };
      }
      try {
        const created = await api.windows.create({ url: panelUrlFor(tabId), type: 'popup', ...WINDOW_SIZE });
        const windowTabId = created?.tabs?.[0]?.id;
        if (created?.id === undefined || windowTabId === undefined) return { ok: false, reason: 'failed' };
        begin({ windowId: created.id, windowTabId, tabId, token: crypto.randomUUID(), follow: false });
        return { ok: true };
      } catch {
        return { ok: false, reason: 'failed' };
      }
    },

    async setFollow(askingTabId, follow) {
      await ready;
      if (!hold || askingTabId !== hold.windowTabId) return false;
      if (hold.follow !== follow) {
        // The same hold of the same tab: no session of it changes.
        hold = { ...hold, follow };
        keep(hold);
      }
      return true;
    },
  };
}
