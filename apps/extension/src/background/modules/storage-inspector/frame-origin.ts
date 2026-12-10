/**
 * Frame → its address, and the origin its stores can be addressed by —
 * both derived SW-side via `webNavigation.getFrame`, never trusted from
 * the panel. The browser-level transports (the CDP storage domains)
 * address data per origin, and an origin names its OWN stores: a frame
 * embedded by another site holds stores apart from those, which no
 * origin names. So every by-origin arbitration (Cache Storage, usage,
 * the quota simulation) resolves through `frameSecurityOrigin`, and
 * `null` — a frame embedded by another site, a gone frame, a
 * non-http(s) scheme, a missing API — degrades to the frame's own
 * injection.
 */

import { framePartition } from './frame-partition';

/** The frame's own address; `null` for a gone frame, a non-http(s)
 *  scheme or a missing API. */
export async function frameHttpUrl(tabId: number, frameId: number): Promise<URL | null> {
  if (!chrome.webNavigation?.getFrame) return null;
  try {
    const frame = await chrome.webNavigation.getFrame({ tabId, frameId });
    if (!frame?.url) return null;
    const url = new URL(frame.url);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
}

export async function frameSecurityOrigin(tabId: number, frameId: number): Promise<string | null> {
  const url = await frameHttpUrl(tabId, frameId);
  if (url === null) return null;
  return (await framePartition(tabId, frameId))?.crossSite ? null : url.origin;
}

/**
 * The origin a by-origin transport may address for a call made for the
 * store of `storeOrigin`: the frame's own of the moment, and `null`
 * when that is no longer the store's — the call is then left to the
 * frame, which answers for itself. A caller that names no store takes
 * the frame as it is.
 */
export async function storeSecurityOrigin(
  tabId: number,
  frameId: number,
  storeOrigin: string | null,
): Promise<string | null> {
  const frameOrigin = await frameSecurityOrigin(tabId, frameId);
  return frameOrigin !== null && (storeOrigin === null || frameOrigin === storeOrigin) ? frameOrigin : null;
}
