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
 * hold and taken only from the tab that shows the window. A new window
 * follows unless the person last turned following off: each turn of the
 * switch is kept on this device (`inspector-window-follow-choice`), and the
 * next window opens as they left it. It is no setting — nothing synced and
 * nothing remote turns it on. A window that opens following is under an ask
 * of its own from its first tab, as one whose switch was turned on there.
 * While it is on, the hold moves to a tab that stays in
 * front (`inspector-window-follow` names it) as a press moves it, without
 * bringing the window forward; and the window outlives its tab — it holds
 * none until one comes in front. A tab it comes back to under the same
 * turn-on is the session it left (`followedSession`), so the tab's watch
 * goes on and its list comes back. For Debug mode its tab is then no session
 * of its own but stands under one ask, that turn-on of following
 * (`onFollowed`), so a Cancel answers for every tab the window moves to.
 * Turned off, the tab the window is left on stays under that ask; a press
 * with following off holds its tab anew, as a session.
 *
 * Its page can hold an edit not yet saved, and says so (`setUnsaved`,
 * taken only from the tab that shows the window, kept with the hold). While
 * it does the window stays on its tab: following does not move it, and a
 * press on another tab only brings it forward — a move would drop the edit.
 *
 * In a record beside the hold it says why it stays where it is though
 * another tab is in front (`whyStays`): a tab it cannot show, or an
 * unsaved edit. Its page tells the person.
 *
 * In a third record it names the browser window the person was last in
 * (`focusedWindow`), whose active tab is the one that counts as focused:
 * its page marks that window in its drawing of the browser. A new window
 * starts with the one its press came from.
 *
 * Offered where the browser can debug a tab, and only on a page it may
 * enter; nothing remote reaches {@link InspectorWindow.open}.
 */

import { hasCapability } from '@openheaders/core/capabilities';
import type { TabLifecycleBus } from '@openheaders/oracle/tab-lifecycle-bus';
import { INSPECTED_TAB_PARAM } from '@/host/inspected-tab-id';
import {
  INSPECTOR_WINDOW_FOCUSED_KEY,
  INSPECTOR_WINDOW_HOLD_KEY,
  INSPECTOR_WINDOW_STAYS_KEY,
  type InspectorWindowHold,
  type InspectorWindowStays,
  type InspectorWindowTabHold,
  isInspectorWindowFocused,
  isInspectorWindowHold,
  isInspectorWindowStays,
} from '@/shared/inspector-window-hold';
import { getBrowserAPI } from '@/types/browser';
import { isTrackableUrl } from '../modules/url-utils';
import type { FollowedTab } from './cdp-asks';
import { focusedWindow, followedSession, heldByEdit, tabToFollow, whyStays } from './inspector-window-follow';
import { keepFollowChoice, readFollowChoice } from './inspector-window-follow-choice';
import type { TabInFront } from './tab-in-front';

const PANEL_PAGE = 'panel.html';
const WINDOW_SIZE = { width: 1100, height: 700 } as const;
/** How long a tab stays in front before a following window moves to it. */
const FOLLOW_SETTLE_MS = 300;

export type InspectorWindowOpenResult =
  | { readonly ok: true }
  | { readonly ok: false; readonly reason: 'unavailable' | 'not-inspectable' | 'failed' };

export interface InspectorWindowOptions {
  readonly bus: Pick<TabLifecycleBus, 'subscribe'>;
  /** The window's sessions of a tab changed (`[]` = it is a session of the tab no more). */
  onSessions(tabId: number, sessions: readonly string[]): void;
  /** The tab the window holds under an ask of following changed (`null` = none). */
  onFollowed(followed: FollowedTab | null): void;
  /** The hold took the tab as this session: a new one starts its watch over, one the tab has goes on. */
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
  /**
   * Say whether the window's page holds an edit not yet saved. Taken only
   * when the tab that says so is the one that shows the held window; says
   * whether it was taken.
   */
  setUnsaved(askingTabId: number | undefined, unsaved: boolean): Promise<boolean>;
  /** The tab in front as `tab-in-front` reports it now (`null` = none). */
  noteTabInFront(front: TabInFront | null): void;
}

function panelUrl(): string {
  return getBrowserAPI().runtime.getURL(PANEL_PAGE);
}

/** The panel's address for a tab, as the window loads it. */
function panelUrlFor(tabId: number): string {
  return `${panelUrl()}?${INSPECTED_TAB_PARAM}=${tabId}`;
}

/**
 * Whether a window's tab still shows the panel, whichever tab its address
 * names. The page moves that address a moment after each move of the hold,
 * and keeps to the hold's tab by reading the record — so an address that
 * names a tab the hold has left, or has not reached yet, ends nothing.
 */
function showsPanel(url: string | undefined): boolean {
  return url !== undefined && url.split(/[?#]/)[0] === panelUrl();
}

/** The hold as a session of its tab: none while an ask of following speaks for the tab. */
function sessionOf(hold: InspectorWindowHold | null): { readonly tabId: number; readonly token: string } | null {
  return hold && hold.tabId !== null && hold.followId === null ? hold : null;
}

/** The tab the hold asks for under an ask of following. */
function followedBy(hold: InspectorWindowHold | null): FollowedTab | null {
  return hold && hold.tabId !== null && hold.followId !== null ? { tabId: hold.tabId, turnOn: hold.followId } : null;
}

export function startInspectorWindow(options: InspectorWindowOptions): InspectorWindow {
  const { bus, onSessions, onFollowed, onSessionStart } = options;
  const api = getBrowserAPI();
  let hold: InspectorWindowHold | null = null;
  let front: TabInFront | null = null;
  /** The move that waits for its tab to stay in front. */
  let settling: { readonly tabId: number; readonly timer: ReturnType<typeof setTimeout> } | null = null;
  /** Why the record beside the hold says the window stays where it is (`null` = it says nothing). */
  let stays: InspectorWindowStays | null = null;
  /** The browser window the record beside the hold names as the one the person was last in (`null` = none). */
  let focused: number | null = null;
  /** Whether the kept records were read back: nothing is said beside the hold before that. */
  let restored = false;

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

  /** The wait before a following window's move: started, kept or dropped as the rule says now. */
  const settle = (): void => {
    const tabId = hold ? tabToFollow(front, hold) : null;
    if (settling?.tabId === tabId) return;
    if (settling) clearTimeout(settling.timer);
    settling =
      tabId === null
        ? null
        : {
            tabId,
            timer: setTimeout(() => {
              settling = null;
              void move(tabId);
            }, FOLLOW_SETTLE_MS),
          };
  };

  /** Keep in the record beside the hold, when it changed, why the window stays where it is. */
  const keepStays = (next: InspectorWindowStays | null): void => {
    if (next === stays) return;
    stays = next;
    const area = api.storage?.session;
    if (!area) return;
    const write = next ? area.set({ [INSPECTOR_WINDOW_STAYS_KEY]: next }) : area.remove(INSPECTOR_WINDOW_STAYS_KEY);
    void write.catch(() => {});
  };

  /** Keep in its record beside the hold, when it changed, the browser window the person was last in. */
  const keepFocused = (next: number | null): void => {
    if (next === focused) return;
    focused = next;
    const area = api.storage?.session;
    if (!area) return;
    const write =
      next === null ? area.remove(INSPECTOR_WINDOW_FOCUSED_KEY) : area.set({ [INSPECTOR_WINDOW_FOCUSED_KEY]: next });
    void write.catch(() => {});
  };

  /** Say beside the hold, as it and the tab in front stand now, why the window stays and where the person was last. */
  const sayBeside = (): void => {
    if (!restored) return;
    keepStays(hold ? whyStays(front, hold, stays) : null);
    keepFocused(hold ? focusedWindow(front, hold, focused) : null);
  };

  /** Replace the hold; what it asks of Debug mode for the tabs it leaves and takes follows. */
  const setHold = (next: InspectorWindowHold | null): void => {
    const left = sessionOf(hold);
    const taken = sessionOf(next);
    hold = next;
    keep(next);
    if (left && left.tabId !== taken?.tabId) onSessions(left.tabId, []);
    if (taken) onSessions(taken.tabId, [taken.token]);
    onFollowed(followedBy(next));
    settle();
    sayBeside();
  };

  const begin = (next: InspectorWindowTabHold): void => {
    setHold(next);
    onSessionStart(next.tabId, next.token, Date.now());
  };

  /** The tab stayed in front: the hold moves to it, as a press moves it. */
  const move = async (tabId: number): Promise<void> => {
    if (!(await tabAt(tabId))) return;
    // The hold and the tab in front may have changed while the browser answered.
    if (hold?.follow && tabToFollow(front, hold) === tabId) {
      // An edit its page spoke of was on the tab it leaves.
      begin({ ...hold, tabId, token: followedSession(hold, tabId), unsaved: false });
    }
  };

  /** A woken background: the kept hold stands only if its window does, and its tab. */
  const ready = (async () => {
    try {
      const area = api.storage?.session;
      const stored: unknown = (await area?.get(INSPECTOR_WINDOW_HOLD_KEY))?.[INSPECTOR_WINDOW_HOLD_KEY];
      const said: unknown = (await area?.get(INSPECTOR_WINDOW_STAYS_KEY))?.[INSPECTOR_WINDOW_STAYS_KEY];
      stays = isInspectorWindowStays(said) ? said : null;
      const last: unknown = (await area?.get(INSPECTOR_WINDOW_FOCUSED_KEY))?.[INSPECTOR_WINDOW_FOCUSED_KEY];
      focused = isInspectorWindowFocused(last) ? last : null;
      if (!isInspectorWindowHold(stored)) return;
      const [windowTab, tab] = await Promise.all([
        tabAt(stored.windowTabId),
        stored.tabId === null ? null : tabAt(stored.tabId),
      ]);
      if (!showsPanel(windowTab?.url)) keep(null);
      else if (stored.tabId === null || tab) setHold(stored);
      // A following window outlives a tab that closed while the background slept too.
      else if (stored.follow) setHold({ ...stored, tabId: null, token: null });
      else keep(null);
    } catch {
      // Storage unavailable — a hold lives for this run of the background.
    } finally {
      // What was kept is known: from here the records beside the hold say what stands.
      restored = true;
      sayBeside();
    }
  })();

  bus.subscribe((event) => {
    if (event.kind !== 'tab-forgotten' || !hold) return;
    if (event.tabId === hold.windowTabId) {
      setHold(null);
      return;
    }
    if (event.tabId !== hold.tabId) return;
    if (hold.follow) {
      setHold({ ...hold, tabId: null, token: null });
      return;
    }
    const { windowTabId } = hold;
    setHold(null);
    void api.tabs.remove(windowTabId).catch(() => {});
  });

  api.tabs.onUpdated?.addListener((tabId, changeInfo) => {
    if (!hold || tabId !== hold.windowTabId || changeInfo.url === undefined) return;
    if (!showsPanel(changeInfo.url)) setHold(null);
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
      const { incognito } = tab;

      if (hold && (await tabAt(hold.windowTabId))) {
        const { windowId } = hold;
        // The window's page reads the record and points itself at the tab.
        if (hold.tabId !== tabId) {
          if (heldByEdit(hold)) {
            // An unsaved edit keeps the window on its tab: the press brings it forward, and it says why.
            keepStays('unsaved-edit');
          } else {
            // Following, a press moves as the tab in front does. With following off it holds its tab anew:
            // a new session, under no ask made before it. An edit its page spoke of was on the tab it leaves.
            const onTab = { tabId, incognito, unsaved: false };
            begin(
              hold.follow
                ? { ...hold, ...onTab, token: followedSession(hold, tabId) }
                : { ...hold, ...onTab, token: crypto.randomUUID(), followId: null, followFrom: null },
            );
          }
        }
        await focus(windowId);
        return { ok: true };
      }
      const follows = await readFollowChoice();
      try {
        const created = await api.windows.create({ url: panelUrlFor(tabId), type: 'popup', ...WINDOW_SIZE });
        const windowTabId = created?.tabs?.[0]?.id;
        if (created?.id === undefined || windowTabId === undefined) return { ok: false, reason: 'failed' };
        const token = crypto.randomUUID();
        const onTab = { windowId: created.id, windowTabId, tabId, token, incognito, unsaved: false };
        // A window that follows opens under its own ask, made on the tab it opens on.
        begin(
          follows
            ? { ...onTab, follow: true, followId: crypto.randomUUID(), followFrom: { tabId, token } }
            : { ...onTab, follow: false, followId: null, followFrom: null },
        );
        // Until the person is in a browser window again, the one the press came from is where they were last.
        if (focused === null) keepFocused(tab.windowId);
        return { ok: true };
      } catch {
        return { ok: false, reason: 'failed' };
      }
    },

    async setFollow(askingTabId, follow) {
      await ready;
      if (!hold || askingTabId !== hold.windowTabId) return false;
      if (hold.follow !== follow) {
        // Each turn-on is a new ask, and names every tab's session anew but that of the tab it finds the
        // window on; turned off, the tab it is left on stays under the ask it had.
        const followFrom = hold.tabId === null ? null : { tabId: hold.tabId, token: hold.token };
        setHold(
          follow ? { ...hold, follow: true, followId: crypto.randomUUID(), followFrom } : { ...hold, follow: false },
        );
        // The next window opens as the person left this one.
        await keepFollowChoice(follow);
      }
      return true;
    },

    async setUnsaved(askingTabId, unsaved) {
      await ready;
      if (!hold || askingTabId !== hold.windowTabId) return false;
      if (hold.unsaved !== unsaved) setHold({ ...hold, unsaved });
      return true;
    },

    noteTabInFront(next) {
      front = next;
      settle();
      sayBeside();
    },
  };
}
