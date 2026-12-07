/**
 * Debug mode paused on a tab — the read and the way back, shared by every
 * surface that speaks of a tab's Debug mode.
 *
 * A tab is paused when the user pressed Cancel on the browser's debugging
 * bar while something still asks for the tab (DevTools open on it, or the
 * scope following the focused tab). The background derives it and ships it
 * in the live `cdp` Status entry; nothing is kept here. Resume takes the
 * Cancel back for one tab — the tab is attached again and the browser's
 * bar returns.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { type CdpRosterTab, readCdpPausedRoster } from '@openheaders/core/types';
import { useStatus } from '../hooks/useStatus';

/** Every paused tab, as the background last reported them. */
export function usePausedTabs(): readonly CdpRosterTab[] {
  const { snapshot } = useStatus();
  return readCdpPausedRoster(snapshot.cdp?.context);
}

/** Whether Debug mode is paused on the tab a surface acts on. */
export function useTabPaused(tabId: number | null): boolean {
  const paused = usePausedTabs();
  return tabId != null && paused.some((tab) => tab.tabId === tabId);
}

/** Take the Cancel back for one tab. */
export function resumeDebugMode(tabId: number): void {
  void hostBridge.call('resumeCdpTab', { tabId }).catch(() => {});
}
