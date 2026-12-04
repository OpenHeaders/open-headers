/**
 * Storage-scope discovery for the DevTools panel's Storage tool window.
 *
 * A "scope" is one store of the inspected tab — see `frame-stores.ts`
 * for what makes two frames share one. This module gathers what the
 * browser knows of each frame: the frame tree, the origin each frame's
 * document reports, and the partition the browser puts it in.
 *
 * Non-http(s) frames (about:blank, blob:, chrome-extension:) carry no
 * store of their own and are dropped.
 */

import type { StorageScopeWire } from '@openheaders/core/bridge';
import { logger } from '@utils/logger';
import { armStorageTracking, stampStorageKeys } from './cdp-tier';
import { framePartition } from './frame-partition';
import { type FrameFact, frameStores } from './frame-stores';

/** Runs INSIDE each frame — `chrome.scripting` serializes it. */
export function reportOriginInPage(): string {
  return self.origin;
}

/** Each frame's own word on its origin; empty when the page refuses scripts. */
async function reportedOrigins(tabId: number): Promise<Map<number, string>> {
  const origins = new Map<number, string>();
  if (!chrome.scripting?.executeScript) return origins;
  try {
    const results = await chrome.scripting.executeScript({
      target: { tabId, allFrames: true },
      func: reportOriginInPage,
    });
    for (const { frameId, result } of results) {
      if (typeof result === 'string') origins.set(frameId, result);
    }
  } catch (e) {
    logger.info('StorageScopes', `origin report ✗ tab ${tabId}: ${(e as Error).message}`);
  }
  return origins;
}

export async function listStorageScopes(tabId: number): Promise<{ scopes: StorageScopeWire[] | null }> {
  if (typeof tabId !== 'number' || !chrome.webNavigation?.getAllFrames) return { scopes: null };

  let frames: chrome.webNavigation.GetAllFrameResultDetails[] | null;
  try {
    frames = await chrome.webNavigation.getAllFrames({ tabId });
  } catch (e) {
    logger.info('StorageScopes', `getAllFrames threw: ${(e as Error).message}`);
    return { scopes: null };
  }
  if (!frames) return { scopes: null };

  const live = frames.filter((frame) => !frame.errorOccurred);
  const [origins, partitions] = await Promise.all([
    reportedOrigins(tabId),
    Promise.all(live.map((frame) => framePartition(tabId, frame.frameId))),
  ]);
  const facts: FrameFact[] = live.map((frame, i) => ({
    frameId: frame.frameId,
    url: frame.url,
    reportedOrigin: origins.get(frame.frameId),
    partition: partitions[i],
  }));

  const stamped = await stampStorageKeys(tabId, frameStores(facts));
  // Arm storage change tracking for the stamped keys off the listing's
  // critical path — the response never waits on the arm commands.
  void armStorageTracking(tabId, stamped);
  return { scopes: stamped };
}
