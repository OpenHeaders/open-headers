/**
 * The Inspect window's page keeps to the tab its hold names.
 *
 * The background keeps the hold — which window it opened, on which tab —
 * and a press on another tab moves it there. The window's page reads that
 * record at its start and on every change, and points itself at the tab the
 * record names without loading again. Only the page whose own tab is the
 * record's window moves: a panel address typed by hand, and a panel inside
 * the browser's developer tools, are held by nothing and moved by nothing.
 * A hold that names no tab — a following window whose tab closed — moves
 * nothing either: the page stays where it was.
 *
 * The page reads the record rather than being told: one that missed a
 * change — still loading, or loaded again — lands on the held tab at its
 * next read.
 */

import { insideDevtools, moveInspectedTabId } from '@/host/inspected-tab-id';
import { INSPECTOR_WINDOW_HOLD_KEY, isInspectorWindowHold } from '@/shared/inspector-window-hold';
import { getBrowserAPI } from '@/types/browser';

export function startHeldTab(): void {
  if (insideDevtools()) return;
  const api = getBrowserAPI();
  const area = api.storage?.session;
  if (!area || !api.tabs?.getCurrent) return;

  const start = async (): Promise<void> => {
    const ownTabId = (await api.tabs.getCurrent())?.id;
    if (ownTabId === undefined) return;
    const take = (record: unknown): void => {
      if (!isInspectorWindowHold(record) || record.windowTabId !== ownTabId) return;
      if (record.tabId !== null) moveInspectedTabId(record.tabId);
    };
    // Heard before the first read, so no change falls between the two.
    api.storage.onChanged.addListener((changes, areaName) => {
      const change = areaName === 'session' ? changes[INSPECTOR_WINDOW_HOLD_KEY] : undefined;
      if (change) take(change.newValue);
    });
    take((await area.get(INSPECTOR_WINDOW_HOLD_KEY))[INSPECTOR_WINDOW_HOLD_KEY]);
  };
  void start().catch(() => {
    // No record to read: the page stays on the tab its address names.
  });
}
