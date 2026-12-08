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
 * Beside the hold the background says when the tab in front is one the
 * window cannot show. That record names no window — there is one Inspect
 * window — so it speaks to the page a hold names.
 *
 * The page reads the records rather than being told: one that missed a
 * change — still loading, or loaded again — has them as they stand at its
 * next read.
 */

import { insideDevtools } from '@/host/inspected-tab-id';
import {
  INSPECTOR_WINDOW_HOLD_KEY,
  INSPECTOR_WINDOW_PASSED_OVER_KEY,
  type InspectorWindowHold,
  isInspectorWindowHold,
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

/** Hear whether the tab in front is one the Inspect window cannot show, at the page's start and at every change. */
export function watchPassedOver(onPassedOver: (passedOver: boolean) => void): void {
  watchRecord(INSPECTOR_WINDOW_PASSED_OVER_KEY, (record) => onPassedOver(record === true));
}
