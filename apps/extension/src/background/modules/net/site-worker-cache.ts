/**
 * The copies a site's service worker keeps, read and deleted from a tab's own
 * page by the Storage clear's transport: its main frame sees its origin's
 * Cache Storage, and nothing of another's.
 *
 * One responsibility: list the copies' addresses, and delete the ones named.
 * Never a whole cache, never the worker's registration. Which copies go is
 * decided in the background, by the rules' own matcher.
 */

import { runInFrame } from '../storage-inspector/standard-plane';

export interface WorkerCopy {
  /** The cache that holds it, by its name. */
  cache: string;
  url: string;
}

export interface WorkerCopyList {
  /** The origin whose copies these are: the page that answered. */
  origin: string;
  copies: WorkerCopy[];
}

/** The most addresses one page hands over; a site's worker can keep many thousands. */
export const MOST_COPIES = 5_000;

const MAIN_FRAME = 0;

/**
 * Runs INSIDE the tab's frame, serialized by `chrome.scripting`: it can name
 * nothing of this module's. A page with no Cache Storage (not a secure
 * context) has no answer.
 */
export async function listCopiesInPage(most: number): Promise<{ origin: string; copies: WorkerCopy[] } | null> {
  if (typeof caches === 'undefined') return null;
  const copies: WorkerCopy[] = [];
  try {
    for (const name of await caches.keys()) {
      // A cache deleted since it was listed is not made again by opening it.
      if (!(await caches.has(name))) continue;
      const cache = await caches.open(name);
      for (const request of await cache.keys()) {
        if (copies.length >= most) return { origin: self.origin, copies };
        copies.push({ cache: name, url: request.url });
      }
    }
  } catch {
    return null;
  }
  return { origin: self.origin, copies };
}

/**
 * Runs INSIDE the tab's frame. `origin` names the site the copies were listed
 * for: a frame that holds another by now deletes nothing. Hands back the
 * addresses that were there and are gone.
 */
export async function deleteCopiesInPage(origin: string, copies: WorkerCopy[]): Promise<string[]> {
  if (typeof caches === 'undefined' || self.origin !== origin) return [];
  const deleted: string[] = [];
  const opened = new Map<string, Cache | null>();
  for (const { cache: name, url } of copies) {
    try {
      if (!opened.has(name)) opened.set(name, (await caches.has(name)) ? await caches.open(name) : null);
      // Every variant kept under the address: a rule is matched by address alone.
      if (await opened.get(name)?.delete(url, { ignoreVary: true })) deleted.push(url);
    } catch {
      // A copy that cannot be deleted stays, and is not counted.
    }
  }
  return deleted;
}

export async function listWorkerCopies(tabId: number): Promise<WorkerCopyList | null> {
  return runInFrame(tabId, MAIN_FRAME, listCopiesInPage, [MOST_COPIES]);
}

export async function deleteWorkerCopies(tabId: number, origin: string, copies: WorkerCopy[]): Promise<string[]> {
  return (await runInFrame(tabId, MAIN_FRAME, deleteCopiesInPage, [origin, copies])) ?? [];
}
