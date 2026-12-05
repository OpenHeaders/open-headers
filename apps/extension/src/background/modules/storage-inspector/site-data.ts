/**
 * Clear-site-data for ONE store of the inspected tab — the Usage
 * section's "Clear everything", asked once per listed store.
 *
 * What lives in the store (Local and Session storage, IndexedDB, Cache
 * Storage, service workers) is cleared in the store's own frame
 * (`standard-plane-site-data.ts`). Cookies live with hosts, not stores:
 * their leg clears the frame's host through the jar clear the Cookies
 * section rides — its unpartitioned cookies and the partitioned ones
 * kept under the page's site. The frame's address and the page's site
 * are derived SW-side — never trusted from the panel.
 */

import type { SiteDataTypeWire } from '@openheaders/core/bridge';
import { clearCookiesForSite } from '../net/fetch-cookie-jar';
import { frameHttpUrl } from './frame-origin';
import { tabPartitionSite } from './frame-partition';
import { clearFrameStore, type StoreDataKind } from './standard-plane-site-data';

/** The site-data types one clear can remove (plan §5 row 6). */
const SITE_DATA_TYPES: ReadonlyArray<SiteDataTypeWire> = [
  'cacheStorage',
  'cookies',
  'indexedDB',
  'localStorage',
  'serviceWorkers',
  'sessionStorage',
];

export async function clearSiteData(
  tabId: number,
  frameId: number,
  types?: ReadonlyArray<SiteDataTypeWire>,
): Promise<{ ok: boolean }> {
  // Clamp to the known set; a provided-but-empty selection is a failed
  // clear, never a silent no-op claiming success.
  const selected = types === undefined ? SITE_DATA_TYPES : SITE_DATA_TYPES.filter((type) => types.includes(type));
  if (selected.length === 0) return { ok: false };
  const storeKinds = selected.filter((type): type is StoreDataKind => type !== 'cookies');
  let ok = true;
  if (storeKinds.length > 0) ok = (await clearFrameStore(tabId, frameId, storeKinds)).ok;
  if (selected.includes('cookies')) {
    const url = await frameHttpUrl(tabId, frameId);
    const cookieLeg = url === null ? { ok: false } : await clearCookiesForSite(url.href, await tabPartitionSite(tabId));
    ok = ok && cookieLeg.ok;
  }
  return { ok };
}
