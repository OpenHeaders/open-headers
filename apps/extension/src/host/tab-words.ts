/**
 * What an extension page shows of a browser tab that is not its own: its
 * name, cut to length, and its site's icon.
 *
 * The icon is read from the browser's own store of site icons, by the
 * page's address: no request goes to the site, and a page here may load no
 * image from one. Offered only where the browser has that store and the
 * manifest asks for it (the Chromium family); elsewhere a tab has no icon
 * to show.
 */

import { getBrowserAPI } from '@/types/browser';

/** The longest name shown of a tab: a page can title itself at any length. */
export const TAB_TITLE_MAX = 200;

/** The size asked of the store: sharp at the small size a tab is drawn at. */
const ICON_SIZE = 32;

/** Where a tab's site icon is read from (`null` = it has none, or the browser offers no store). */
export type TabIconUrl = (tab: Pick<chrome.tabs.Tab, 'url' | 'favIconUrl'>) => string | null;

export function createTabIconUrl(): TabIconUrl {
  const api = getBrowserAPI();
  if (!api.runtime.getManifest().permissions?.includes('favicon')) return () => null;
  const store = api.runtime.getURL('/_favicon/');
  return (tab) =>
    tab.url && tab.favIconUrl ? `${store}?pageUrl=${encodeURIComponent(tab.url)}&size=${ICON_SIZE}` : null;
}
