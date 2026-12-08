/**
 * The Inspect window's page's view of the window it is shown in: the tab the
 * background holds it on, in that page's own words, whether it follows the
 * tab in front, and why it stays where it is though another tab is in front.
 *
 * The view is read, never told: the hold's record (`own-hold`) says the tab
 * and the choice, the record beside it says why the window stays, the
 * browser says the tab's name and address. The name is the page's own text —
 * shown as text, cut to length; of its address only the host is shown,
 * whole.
 *
 * The page asks the background for two things, and the background takes
 * them only from the window it holds: to turn following on or off, and to
 * keep the window on its tab while the page holds an unsaved edit. The view
 * then says what the records say.
 *
 * A page no hold names — a panel address typed by hand, the panel inside the
 * browser's developer tools — has no view.
 */

import { hostBridge } from '@openheaders/core/bridge';
import {
  type HeldInspectorWindowApi,
  type HeldInspectorWindowView,
  registerCapability,
} from '@openheaders/core/capabilities';
import { insideDevtools } from '@/host/inspected-tab-id';
import { watchOwnHold, watchStays } from '@/panel/own-hold';
import type { InspectorWindowHold, InspectorWindowStays } from '@/shared/inspector-window-hold';
import { getBrowserAPI } from '@/types/browser';

/** The longest name shown of a tab: a page can title itself at any length. */
const TITLE_MAX = 200;

/** A tab's name and host, as the browser said them. */
interface TabWords {
  readonly tabId: number;
  readonly title: string;
  readonly host: string;
}

function hostOf(url: string | undefined): string {
  try {
    return url ? new URL(url).host : '';
  } catch {
    return '';
  }
}

function wordsOf(tabId: number, tab: chrome.tabs.Tab): TabWords {
  return { tabId, title: (tab.title ?? '').slice(0, TITLE_MAX), host: hostOf(tab.url) };
}

export function createHeldWindowView(): HeldInspectorWindowApi {
  const api = getBrowserAPI();
  const listeners = new Set<() => void>();
  /** The hold as the record has it now. */
  let hold: InspectorWindowHold | null = null;
  /** The hold the view speaks of: the record's, once the browser has said its tab's words. */
  let shown: InspectorWindowHold | null = null;
  let words: TabWords | null = null;
  let stays: InspectorWindowStays | null = null;
  let view: HeldInspectorWindowView | null = null;

  const publish = (): void => {
    const named = shown && shown.tabId !== null && words?.tabId === shown.tabId ? words : null;
    view = shown ? { tab: named && { title: named.title, host: named.host }, follow: shown.follow, stays } : null;
    for (const listener of [...listeners]) listener();
  };

  /** The hold as it stands now: a tab it newly names is shown once the browser has said its words. */
  const show = async (next: InspectorWindowHold | null): Promise<void> => {
    hold = next;
    let said = words;
    if (next && next.tabId !== null && words?.tabId !== next.tabId) {
      const tabId = next.tabId;
      const tab = await api.tabs.get(tabId).catch(() => null);
      // A later hold took the window while the browser answered.
      if (hold !== next) return;
      said = tab ? wordsOf(tabId, tab) : null;
    }
    words = said;
    shown = next;
    publish();
  };

  watchOwnHold((next) => void show(next));

  watchStays((next) => {
    if (next === stays) return;
    stays = next;
    publish();
  });

  api.tabs.onUpdated?.addListener((tabId, changeInfo, tab) => {
    if (!shown || tabId !== shown.tabId) return;
    if (changeInfo.title === undefined && changeInfo.url === undefined) return;
    words = wordsOf(tabId, tab);
    publish();
  });

  return {
    get: () => view,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    setFollow: (follow) => hostBridge.call('setInspectorWindowFollow', { follow }),
    setUnsaved: (unsaved) => hostBridge.call('setInspectorWindowUnsaved', { unsaved }),
  };
}

/**
 * Offer the page's view of its window to the shared panel — where the
 * browser has such a window, and never inside its developer tools.
 */
export function startHeldWindow(): void {
  if (insideDevtools() || getBrowserAPI().debugger === undefined) return;
  const held = createHeldWindowView();
  registerCapability('heldInspectorWindow', () => held);
}
