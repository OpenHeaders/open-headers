/**
 * The stores a tab's frames hold, out of what is known of each frame.
 * Pure.
 *
 * A store is what the browser keeps apart: an origin, and whether the
 * frame holding it sits under another site than the page. Frames of one
 * origin share a store unless one of them is embedded by another site —
 * that one has a store of its own. Both facts come from the browser
 * (`self.origin` asked in the frame, `cookies.getPartitionKey`); nothing
 * here derives a site from a host name.
 *
 * A frame with no origin of its own (a sandboxed one) holds no store. A
 * frame that could not be asked is taken at its address, as a frame of
 * a page that refuses scripts is.
 */

import type { StoragePartitionWire, StorageScopeWire } from '@openheaders/core/bridge';

export interface FrameFact {
  frameId: number;
  url: string;
  /** What the frame's document says its origin is; absent when the
   *  frame could not be asked. A sandboxed frame says `null`. */
  reportedOrigin?: string;
  /** Absent on a browser that does not say. */
  partition?: StoragePartitionWire;
}

function httpOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : null;
  } catch {
    return null;
  }
}

/** The key two frames share exactly when they share their stores. */
export function storeKey(origin: string, partition: StoragePartitionWire | undefined): string {
  return partition?.crossSite ? `${origin} ^${partition.topLevelSite}` : origin;
}

/**
 * One scope per store, the page's own first, then the stores of the
 * page's site, then the ones embedded by another site — each group by
 * origin. A store's frame is the one it is read through: the main frame
 * when it holds the store, else the frame with the lowest id.
 */
export function frameStores(frames: readonly FrameFact[]): StorageScopeWire[] {
  const stores = new Map<string, StorageScopeWire>();
  for (const frame of frames) {
    if (httpOrigin(frame.url) === null) continue;
    const origin = httpOrigin(frame.reportedOrigin ?? frame.url);
    if (origin === null) continue;
    const isMainFrame = frame.frameId === 0;
    const key = storeKey(origin, frame.partition);
    const held = stores.get(key);
    if (held === undefined || isMainFrame || (!held.isMainFrame && frame.frameId < held.frameId)) {
      stores.set(key, {
        frameId: frame.frameId,
        origin,
        url: frame.url,
        isMainFrame,
        ...(frame.partition ? { partition: frame.partition } : {}),
      });
    }
  }
  const rank = (scope: StorageScopeWire): number => (scope.isMainFrame ? 0 : scope.partition?.crossSite ? 2 : 1);
  return [...stores.values()].sort((a, b) => rank(a) - rank(b) || a.origin.localeCompare(b.origin));
}
