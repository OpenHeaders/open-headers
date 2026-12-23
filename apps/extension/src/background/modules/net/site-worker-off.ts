/**
 * The person's word for one site: leave its service worker alone. There a tab
 * under the debugger starts not sent past the worker, and no copy is cleared
 * until a press. A site is the origin of a tab's page, where a worker can keep
 * copies for it.
 *
 * One responsibility: which sites that is, kept for good, and who hears when
 * the word for one changes. What each mode does about it is its own module's.
 */

import { getBrowserAPI } from '@/types/browser';
import { tellSiteWorkerStateChanged } from './site-worker-told';

/** `tabIds` are the open tabs of the site. */
type Listener = (site: string, off: boolean, tabIds: readonly number[]) => void;

/** The sites kept; the one turned off longest ago goes first. */
const MOST_SITES = 300;

const STORAGE_KEY = 'siteWorkerOff.sites';

/** When each site was turned off, by its origin. */
let sites: Promise<Map<string, number>> | null = null;
const listeners = new Set<Listener>();

/** A page's site, where a worker can keep copies for it. */
export function siteOf(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const { protocol, origin } = new URL(url);
    return protocol === 'http:' || protocol === 'https:' ? origin : null;
  } catch {
    return null;
  }
}

function loadSites(): Promise<Map<string, number>> {
  sites ??= getBrowserAPI()
    .storage.local.get(STORAGE_KEY)
    .then(
      (items) => {
        const kept: unknown = items[STORAGE_KEY];
        const read = new Map<string, number>();
        if (typeof kept !== 'object' || kept === null) return read;
        for (const [site, at] of Object.entries(kept)) {
          if (typeof at === 'number') read.set(site, at);
        }
        return read;
      },
      () => new Map<string, number>(),
    );
  return sites;
}

export async function isSiteWorkerOff(site: string | null): Promise<boolean> {
  return site !== null && (await loadSites()).has(site);
}

async function siteOfTab(tabId: number): Promise<string | null> {
  try {
    return siteOf((await getBrowserAPI().tabs.get(tabId)).url);
  } catch {
    // The tab is gone.
    return null;
  }
}

export async function isSiteWorkerOffForTab(tabId: number): Promise<boolean> {
  return isSiteWorkerOff(await siteOfTab(tabId));
}

/** Heard before the site's tabs are told: what a listener changes is in what they then ask for. */
export function onSiteWorkerOffChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * The person's word, said on one tab, for that tab's site. Hands back whether
 * the tab has a site to say it for.
 */
export async function setSiteWorkerOffForTab(tabId: number, off: boolean): Promise<boolean> {
  const site = await siteOfTab(tabId);
  if (site === null) return false;
  const kept = await loadSites();
  if (kept.has(site) === off) return true;
  if (off) kept.set(site, Date.now());
  else kept.delete(site);
  const latest = [...kept].sort(([, a], [, b]) => b - a).slice(0, MOST_SITES);
  if (latest.length < kept.size) sites = Promise.resolve(new Map(latest));
  void getBrowserAPI()
    .storage.local.set({ [STORAGE_KEY]: Object.fromEntries(latest) })
    .catch(() => undefined);

  const open = await getBrowserAPI()
    .tabs.query({})
    .catch(() => []);
  const tabIds = open.flatMap((tab) => (typeof tab.id === 'number' && siteOf(tab.url) === site ? [tab.id] : []));
  for (const listener of listeners) listener(site, off, tabIds);
  for (const id of tabIds) tellSiteWorkerStateChanged(id);
  return true;
}

/** Test-only. */
export function __resetSiteWorkerOffForTests(): void {
  sites = null;
  listeners.clear();
}
