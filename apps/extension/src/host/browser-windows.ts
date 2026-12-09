/**
 * The browser's windows and their tabs, as an extension page reads them for
 * a drawing of the browser (`browserWindows`).
 *
 * Read only while someone listens: the first listener attaches to the
 * browser's tab and window events and reads the list, the last to leave
 * detaches. Every event that can change the list asks the browser for all
 * of it again; events that arrive while it answers are answered by one more
 * read, not one each.
 *
 * The Inspect window is left out — the hold's record names it — so a
 * drawing shows the browser the person works in, not the window that
 * watches it. A tab's name is the page's own text, cut to length.
 */

import type { BrowserTabView, BrowserWindowsApi, BrowserWindowView } from '@openheaders/core/capabilities';
import { INSPECTOR_WINDOW_HOLD_KEY, isInspectorWindowHold } from '@/shared/inspector-window-hold';
import { getBrowserAPI } from '@/types/browser';
import { createTabIconUrl, TAB_TITLE_MAX } from './tab-words';

export function createBrowserWindows(): BrowserWindowsApi {
  const api = getBrowserAPI();
  const iconUrlOf = createTabIconUrl();
  const listeners = new Set<() => void>();
  let list: readonly BrowserWindowView[] = [];
  /** The list as text, to tell a read that changed nothing. */
  let said = '[]';
  let listening = false;
  let reading = false;
  /** An event arrived while the browser answered: its answer may be old. */
  let stale = false;

  const readOnce = async (): Promise<void> => {
    const [windows, kept] = await Promise.all([
      api.windows.getAll({ populate: true }),
      api.storage.session.get(INSPECTOR_WINDOW_HOLD_KEY),
    ]);
    const hold: unknown = kept[INSPECTOR_WINDOW_HOLD_KEY];
    const inspectWindowId = isInspectorWindowHold(hold) ? hold.windowId : null;
    const next: BrowserWindowView[] = [];
    for (const window of windows) {
      if (window.id === undefined || window.id === inspectWindowId) continue;
      const tabs: BrowserTabView[] = [];
      for (const tab of window.tabs ?? []) {
        if (tab.id === undefined) continue;
        tabs.push({
          tabId: tab.id,
          title: (tab.title ?? '').slice(0, TAB_TITLE_MAX),
          iconUrl: iconUrlOf(tab),
          active: tab.active,
        });
      }
      next.push({ windowId: window.id, tabs });
    }
    const text = JSON.stringify(next);
    if (!listening || text === said) return;
    said = text;
    list = next;
    for (const listener of [...listeners]) listener();
  };

  const read = async (): Promise<void> => {
    if (reading) {
      stale = true;
      return;
    }
    reading = true;
    try {
      do {
        stale = false;
        await readOnce();
      } while (stale && listening);
    } catch {
      // The browser did not answer: the list stands as it was until the next event.
    } finally {
      reading = false;
    }
  };

  const onEvent = (): void => void read();
  const onTabUpdated = (_tabId: number, changeInfo: chrome.tabs.OnUpdatedInfo): void => {
    if (changeInfo.title === undefined && changeInfo.url === undefined && changeInfo.favIconUrl === undefined) return;
    void read();
  };
  const onStored = (changes: Record<string, chrome.storage.StorageChange>, areaName: string): void => {
    if (areaName === 'session' && changes[INSPECTOR_WINDOW_HOLD_KEY]) void read();
  };

  const tabEvents = [
    api.tabs.onCreated,
    api.tabs.onRemoved,
    api.tabs.onMoved,
    api.tabs.onActivated,
    api.tabs.onAttached,
    api.tabs.onDetached,
    api.tabs.onReplaced,
    api.windows.onCreated,
    api.windows.onRemoved,
  ] as const;

  const start = (): void => {
    listening = true;
    for (const event of tabEvents) event.addListener(onEvent);
    api.tabs.onUpdated.addListener(onTabUpdated);
    api.storage.onChanged.addListener(onStored);
    void read();
  };

  const stop = (): void => {
    listening = false;
    for (const event of tabEvents) event.removeListener(onEvent);
    api.tabs.onUpdated.removeListener(onTabUpdated);
    api.storage.onChanged.removeListener(onStored);
  };

  return {
    get: () => list,
    subscribe(onChange) {
      listeners.add(onChange);
      if (listeners.size === 1) start();
      return () => {
        if (!listeners.delete(onChange)) return;
        if (listeners.size === 0) stop();
      };
    },
  };
}
