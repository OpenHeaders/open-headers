/**
 * Frame → the origin its stores can be addressed by, derived SW-side
 * via `webNavigation.getFrame` — never trusted from the panel. The
 * browser-level transports (the CDP storage domains, `browsingData`)
 * address data per origin, and an origin names its OWN stores: a frame
 * embedded by another site holds stores apart from those, which no
 * origin names. So every by-origin arbitration (Cache Storage, quota,
 * clear) resolves through this one helper, and `null` — a frame
 * embedded by another site, a gone frame, a non-http(s) scheme, a
 * missing API — degrades to the frame's own injection.
 */

import { framePartition } from './frame-partition';

export async function frameSecurityOrigin(tabId: number, frameId: number): Promise<string | null> {
  if (!chrome.webNavigation?.getFrame) return null;
  try {
    const frame = await chrome.webNavigation.getFrame({ tabId, frameId });
    if (!frame?.url) return null;
    const url = new URL(frame.url);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return (await framePartition(tabId, frameId))?.crossSite ? null : url.origin;
  } catch {
    return null;
  }
}
