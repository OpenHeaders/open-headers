/**
 * `tab-in-front` — the one tab the person is on: the active tab of the
 * browser window last focused. One tab for the whole browser, not one a
 * window.
 *
 * Every event that can move it — a tab switch, a window focus change, an
 * active tab changing its address, a tab closing — asks the browser the
 * same question, and the answer is reported with the event that asked. An
 * event never names the tab in front by itself: a tab that changes its
 * address in a window the person is not in is active there, and still not
 * in front.
 *
 * Focus leaving the browser says nothing — the window last focused stands.
 * The tab is reported as the browser names it; what a reader does with a
 * tab it cannot use is the reader's rule.
 *
 * Inert when `tabs` is unavailable: nothing is ever reported.
 */

import { tabs, windows } from '@utils/browser-api.js';
import { logger } from '@utils/logger';

export interface TabInFront {
  readonly tabId: number;
  /** Its address — empty where the browser withholds it. */
  readonly url: string;
  /** The browser window it is in. */
  readonly windowId: number;
  /** Whether that window is a private one. */
  readonly incognito: boolean;
}

/** What made the question be asked. */
export type TabInFrontEvent =
  /** A tab or a window came in front, or the observer started. */
  | { readonly kind: 'front' }
  /** A tab that is active in its window changed its address. */
  | { readonly kind: 'address'; readonly tabId: number; readonly url: string }
  | { readonly kind: 'closed'; readonly tabId: number };

export interface TabInFrontSource {
  /** Detach the listeners. Tests / SW shutdown only. */
  dispose(): void;
}

export interface TabInFrontOptions {
  /** The tab in front as the browser names it now (`null` = none), and the event that asked. */
  onEvent(front: TabInFront | null, event: TabInFrontEvent): void;
}

export function startTabInFront(options: TabInFrontOptions): TabInFrontSource {
  if (!tabs?.query) {
    logger.info('TabInFront', 'tabs API unavailable — the tab in front is not followed');
    return { dispose: () => {} };
  }

  const ask = (event: TabInFrontEvent): void => {
    tabs.query({ active: true, lastFocusedWindow: true }, (list: chrome.tabs.Tab[]) => {
      const tab = list?.[0];
      options.onEvent(
        typeof tab?.id === 'number'
          ? { tabId: tab.id, url: tab.url ?? '', windowId: tab.windowId, incognito: tab.incognito }
          : null,
        event,
      );
    });
  };

  const onActivated = (): void => ask({ kind: 'front' });
  const onFocusChanged = (windowId: number): void => {
    if (windows && windowId === windows.WINDOW_ID_NONE) return;
    ask({ kind: 'front' });
  };
  const onUpdated = (tabId: number, changeInfo: chrome.tabs.OnUpdatedInfo, tab: chrome.tabs.Tab): void => {
    if (!changeInfo.url || !tab.active) return;
    ask({ kind: 'address', tabId, url: changeInfo.url });
  };
  const onRemoved = (tabId: number): void => ask({ kind: 'closed', tabId });

  tabs.onActivated?.addListener(onActivated);
  tabs.onUpdated?.addListener(onUpdated);
  tabs.onRemoved?.addListener(onRemoved);
  windows?.onFocusChanged?.addListener(onFocusChanged);

  // Whatever is in front right now (SW wake / install).
  ask({ kind: 'front' });

  return {
    dispose: () => {
      try {
        tabs.onActivated?.removeListener(onActivated);
        tabs.onUpdated?.removeListener(onUpdated);
        tabs.onRemoved?.removeListener(onRemoved);
        windows?.onFocusChanged?.removeListener(onFocusChanged);
      } catch {
        /* already gone — SW shutdown */
      }
    },
  };
}
