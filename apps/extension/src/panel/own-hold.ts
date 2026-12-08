/**
 * The hold of the Inspect window this page is shown in, and what the
 * background says beside it.
 *
 * The background keeps the hold — which window it opened, on which tab, and
 * whether it follows the tab in front — in the session area. A panel page
 * reads that record at its start and on every change, and takes it as its
 * own only when its own tab is the record's window: a panel address typed by
 * hand, and a panel inside the browser's developer tools, are held by
 * nothing.
 *
 * Beside the hold the background says why the window stays where it is
 * though another tab is in front. That record names no window — there is one
 * Inspect window — so it speaks to the page a hold names. So does the
 * record of the browser window the person was last in.
 *
 * The page reads the records rather than being told: one that missed a
 * change — still loading, or loaded again — has them as they stand at its
 * next read.
 */

import { insideDevtools } from '@/host/inspected-tab-id';
import {
  INSPECTOR_WINDOW_FOCUSED_KEY,
  INSPECTOR_WINDOW_HOLD_KEY,
  INSPECTOR_WINDOW_STAYS_KEY,
  type InspectorWindowHold,
  type InspectorWindowStays,
  isInspectorWindowFocused,
  isInspectorWindowHold,
  isInspectorWindowStays,
} from '@/shared/inspector-window-hold';
import { getBrowserAPI } from '@/types/browser';

/** Hear one record of the session area, at the page's start and at every change, with the page's own tab. */
function watchRecord(key: string, onRecord: (record: unknown, ownTabId: number) => void): void {
  if (insideDevtools()) return;
  const api = getBrowserAPI();
  const area = api.storage?.session;
  if (!area || !api.tabs?.getCurrent) return;

  const start = async (): Promise<void> => {
    const ownTabId = (await api.tabs.getCurrent())?.id;
    if (ownTabId === undefined) return;
    // Heard before the first read, so no change falls between the two.
    api.storage.onChanged.addListener((changes, areaName) => {
      const change = areaName === 'session' ? changes[key] : undefined;
      if (change) onRecord(change.newValue, ownTabId);
    });
    onRecord((await area.get(key))[key], ownTabId);
  };
  void start().catch(() => {
    // No record to read: nothing is said of the page.
  });
}

/** Hear this page's own hold, at its start and at every change (`null` = no hold names this page). */
export function watchOwnHold(onHold: (hold: InspectorWindowHold | null) => void): void {
  watchRecord(INSPECTOR_WINDOW_HOLD_KEY, (record, ownTabId) =>
    onHold(isInspectorWindowHold(record) && record.windowTabId === ownTabId ? record : null),
  );
}

/** Hear why the Inspect window stays where it is, at the page's start and at every change (`null` = it does not). */
export function watchStays(onStays: (stays: InspectorWindowStays | null) => void): void {
  watchRecord(INSPECTOR_WINDOW_STAYS_KEY, (record) => onStays(isInspectorWindowStays(record) ? record : null));
}

/** Hear the browser window the person was last in, at the page's start and at every change (`null` = none known). */
export function watchFocusedWindow(onFocused: (windowId: number | null) => void): void {
  watchRecord(INSPECTOR_WINDOW_FOCUSED_KEY, (record) => onFocused(isInspectorWindowFocused(record) ? record : null));
}
