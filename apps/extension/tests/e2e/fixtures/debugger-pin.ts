/**
 * The debugger's pin on a tab, as a panel-driving spec sets it.
 *
 * The background holds a pin only once its capture pipeline stands. One
 * sent while the background is still starting — right after the
 * extension was restarted — is answered as taken and held by nothing:
 * the tab is never attached. So a spec pins until the tab is in the
 * debugger's roster.
 */

import { expect } from '@playwright/test';

/** What a spec asks the background with: a workbench page, or a spec's own `rpc`. */
export interface BackgroundCaller {
  rpc<T = unknown>(type: string, payload?: Record<string, unknown>): Promise<T>;
}

interface StatusAnswer {
  snapshot?: { cdp?: { context?: { tabs?: Array<{ tabId: number }> } } };
}

/** The tabs the debugger is on now. */
export async function debuggedTabs(caller: BackgroundCaller): Promise<number[]> {
  const res = await caller.rpc<StatusAnswer>('getStatusSnapshot');
  return (res?.snapshot?.cdp?.context?.tabs ?? []).map((tab) => tab.tabId);
}

/** Pin the tab for the debugger, again until the debugger is on it. */
export async function pinUntilAttached(caller: BackgroundCaller, tabId: number): Promise<void> {
  await expect(async () => {
    await caller.rpc('setCdpTabPin', { tabId, pinned: true });
    expect(await debuggedTabs(caller)).toContain(tabId);
  }).toPass({ timeout: 20_000 });
}
