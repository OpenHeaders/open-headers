/**
 * Standard-plane clear of ONE store — `chrome.scripting` injection into
 * the store's frame, so what is cleared is exactly what that frame
 * reads: its own Local and Session storage, databases, caches and
 * service workers, and nothing of any other store.
 *
 * The browser's by-origin clear cannot be that exact. Named for an
 * origin it also empties every store embedded under that origin's site,
 * it takes Session storage with Local storage, and it never reaches a
 * store embedded by another site — so the injection is the transport
 * for every store, embedded or not, in both inspection modes.
 *
 * A database the page holds open cannot be deleted while it does. Its
 * object stores are emptied first, so the data is gone either way; the
 * delete itself completes once the page lets go.
 */

import type { SiteDataTypeWire } from '@openheaders/core/bridge';
import { runInFrame } from './standard-plane';

/** The site-data kinds that live in a store — cookies belong to hosts. */
export type StoreDataKind = Exclude<SiteDataTypeWire, 'cookies'>;

/**
 * Runs INSIDE the target frame, serialized by `chrome.scripting` —
 * self-contained by necessity. Exported so tests can exercise each
 * kind's rules directly against stubbed stores. A kind the frame has no
 * API for (Cache Storage and service workers outside a secure context)
 * holds nothing to clear.
 */
export async function clearStoreInPage(kinds: StoreDataKind[], origin?: string | null): Promise<{ ok: boolean }> {
  // `origin` names the store the clear is for: a frame that holds
  // another origin by now clears nothing.
  if (typeof origin === 'string' && self.origin !== origin) return { ok: false };
  let ok = true;

  if (kinds.includes('localStorage')) {
    try {
      window.localStorage.clear();
    } catch {
      ok = false;
    }
  }

  if (kinds.includes('sessionStorage')) {
    try {
      window.sessionStorage.clear();
    } catch {
      ok = false;
    }
  }

  if (kinds.includes('indexedDB')) {
    // Versionless open — never upgrades, never creates.
    const emptyDatabase = (name: string): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        const open = indexedDB.open(name);
        open.onerror = () => resolve(false);
        open.onblocked = () => resolve(false);
        open.onupgradeneeded = () => {
          open.transaction?.abort();
          resolve(false);
        };
        open.onsuccess = () => {
          const db = open.result;
          const settle = (emptied: boolean): void => {
            db.close();
            resolve(emptied);
          };
          const names = Array.from(db.objectStoreNames);
          if (names.length === 0) {
            settle(true);
            return;
          }
          try {
            const tx = db.transaction(names, 'readwrite');
            for (const storeName of names) tx.objectStore(storeName).clear();
            tx.oncomplete = () => settle(true);
            tx.onerror = () => settle(false);
            tx.onabort = () => settle(false);
          } catch {
            settle(false);
          }
        };
      });
    // A blocked delete stays queued and completes when the page closes
    // its connection — the clear has succeeded if the data is gone.
    const deleteDatabase = (name: string, emptied: boolean): Promise<boolean> =>
      new Promise<boolean>((resolve) => {
        const request = indexedDB.deleteDatabase(name);
        request.onsuccess = () => resolve(true);
        request.onerror = () => resolve(false);
        request.onblocked = () => resolve(emptied);
      });
    try {
      if (typeof indexedDB === 'undefined' || typeof indexedDB.databases !== 'function') {
        ok = false;
      } else {
        for (const { name } of await indexedDB.databases()) {
          if (!name) continue;
          const emptied = await emptyDatabase(name);
          if (!(await deleteDatabase(name, emptied))) ok = false;
        }
      }
    } catch {
      ok = false;
    }
  }

  if (kinds.includes('cacheStorage') && typeof caches !== 'undefined') {
    try {
      for (const name of await caches.keys()) await caches.delete(name);
    } catch {
      ok = false;
    }
  }

  if (kinds.includes('serviceWorkers') && typeof navigator !== 'undefined' && navigator.serviceWorker) {
    try {
      for (const registration of await navigator.serviceWorker.getRegistrations()) {
        if (!(await registration.unregister())) ok = false;
      }
    } catch {
      ok = false;
    }
  }

  return { ok };
}

export async function clearFrameStore(
  tabId: number,
  frameId: number,
  kinds: ReadonlyArray<StoreDataKind>,
  origin: string | null,
): Promise<{ ok: boolean }> {
  const result = await runInFrame(tabId, frameId, clearStoreInPage, [[...kinds], origin]);
  return { ok: result?.ok === true };
}
