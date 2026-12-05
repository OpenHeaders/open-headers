/**
 * Where the browser puts a frame's stores — `cookies.getPartitionKey`,
 * the browser's own word on the page's site and on whether the frame is
 * embedded by another site. `undefined` on a browser that does not say
 * and for a frame that is gone.
 */

import type { StoragePartitionWire } from '@openheaders/core/bridge';

export async function framePartition(tabId: number, frameId: number): Promise<StoragePartitionWire | undefined> {
  if (!chrome.cookies?.getPartitionKey) return undefined;
  try {
    const { partitionKey } = await chrome.cookies.getPartitionKey({ tabId, frameId });
    if (typeof partitionKey?.topLevelSite !== 'string') return undefined;
    return { topLevelSite: partitionKey.topLevelSite, crossSite: partitionKey.hasCrossSiteAncestor === true };
  } catch {
    return undefined;
  }
}

/** The site a tab's page is of — the one every partitioned cookie of the
 *  page is kept under, whichever frame holds it. */
export async function tabPartitionSite(tabId: number): Promise<string | undefined> {
  return (await framePartition(tabId, 0))?.topLevelSite;
}
