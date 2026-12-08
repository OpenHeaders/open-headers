/**
 * The hold of the Inspect window this page is shown in.
 *
 * The background keeps the hold — which window it opened, on which tab, and
 * whether it follows the tab in front — in the session area. A panel page
 * reads that record at its start and on every change, and takes it as its
 * own only when its own tab is the record's window: a panel address typed by
 * hand, and a panel inside the browser's developer tools, are held by
 * nothing.
 *
 * The page reads the record rather than being told: one that missed a
 * change — still loading, or loaded again — has the hold as it stands at its
 * next read.
 */

import { insideDevtools } from '@/host/inspected-tab-id';
import {
  INSPECTOR_WINDOW_HOLD_KEY,
  type InspectorWindowHold,
  isInspectorWindowHold,
} from '@/shared/inspector-window-hold';
import { getBrowserAPI } from '@/types/browser';

/** Hear this page's own hold, at its start and at every change (`null` = no hold names this page). */
export function watchOwnHold(onHold: (hold: InspectorWindowHold | null) => void): void {
  if (insideDevtools()) return;
  const api = getBrowserAPI();
  const area = api.storage?.session;
  if (!area || !api.tabs?.getCurrent) return;

  const start = async (): Promise<void> => {
    const ownTabId = (await api.tabs.getCurrent())?.id;
    if (ownTabId === undefined) return;
    const take = (record: unknown): void =>
      onHold(isInspectorWindowHold(record) && record.windowTabId === ownTabId ? record : null);
    // Heard before the first read, so no change falls between the two.
    api.storage.onChanged.addListener((changes, areaName) => {
      const change = areaName === 'session' ? changes[INSPECTOR_WINDOW_HOLD_KEY] : undefined;
      if (change) take(change.newValue);
    });
    take((await area.get(INSPECTOR_WINDOW_HOLD_KEY))[INSPECTOR_WINDOW_HOLD_KEY]);
  };
  void start().catch(() => {
    // No record to read: no hold names the page.
  });
}
