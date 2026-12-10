/**
 * State + fetch loop for the Storage tool window's Cache Storage
 * section across the page's stores: every store's caches read and
 * re-read as one set, the listed stores' caches as one list — each
 * keeping the store it was read from — and the opened cache's paged
 * entries. Mounted alongside `useStorageScopes` and gated by `active`
 * (hooks can't be conditional); inactive means no fetches and no
 * polling.
 *
 * The caches ride the stores' round reader (`use-store-reads.ts`). The
 * host arbitrates transports (CDP when attached, injection otherwise)
 * invisibly; on tracked tabs it also pushes invalidation notes, which
 * coalesce into a refetch through the SAME read callbacks the poll
 * uses. Polling stays the fallback tier. Same poll-loop discipline as
 * the IDB browser: token-guarded fetches, structural dedupe before
 * every `setState` (RPCs return fresh identities), callbacks keyed on
 * primitives. Mutations (cache delete, entry delete) go to the store
 * their row came from and refetch through the read path — never trust
 * the local outcome. Every read and delete names its store's origin: a
 * frame that holds another origin by now answers nothing and deletes
 * nothing.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInspectedTabId } from '../inspected-tab-context';
import type { CacheEntriesPage, CacheSummary } from './storage-inspector-host';
import { getStorageInspectorHost } from './storage-inspector-host';
import type { StorageStore } from './storage-stores';
import { notifyStoreUnanswered } from './store-unanswered-notifier';
import { countStoreReads, joinListedReads, listedUnreadable, useStoreReads } from './use-store-reads';

const CACHE_POLL_MS = 5000;
const CACHE_PAGE_SIZE = 50;
/** Host invalidation notes can burst; coalesce the refetch. */
const CACHE_INVALIDATION_COALESCE_MS = 250;

function cachesEqual(a: ReadonlyArray<CacheSummary>, b: ReadonlyArray<CacheSummary>): boolean {
  if (a.length !== b.length) return false;
  return a.every((c, i) => c.name === b[i].name);
}

function cacheEntriesPageEqual(a: CacheEntriesPage, b: CacheEntriesPage): boolean {
  if (a.truncated !== b.truncated || a.entries.length !== b.entries.length) return false;
  return a.entries.every((e, i) => {
    const o = b.entries[i];
    return (
      e.url === o.url &&
      e.method === o.method &&
      e.headersPreview === o.headersPreview &&
      e.contentLength === o.contentLength &&
      e.responseTimeMs === o.responseTimeMs
    );
  });
}

/** A cache of the joined list — it keeps the store it was read from,
 *  the one its entries and its deletes go back to. */
export interface StoredCache extends CacheSummary {
  store: StorageStore;
}

/** What names one cache of the joined list: two stores may hold a
 *  cache of one name. */
export function cacheRowId(cache: StoredCache): string {
  return `${cache.store.key}\n${cache.name}`;
}

/** The opened cache, and the store of the page it lives in — its
 *  entries are read through that store's frame. */
export interface CacheSelection {
  store: StorageStore;
  cache: string;
}

interface OpenedCache {
  storeKey: string;
  cache: string;
}

/** A read page with what it was read for — a page is never shown under
 *  another cache or page number than its own. */
interface EntriesRead {
  target: string;
  page: CacheEntriesPage;
}

export interface CacheBrowserState {
  /** The listed stores' caches as one list, in the roster's order;
   *  `null` until a listed store's first enumeration has settled. */
  caches: ReadonlyArray<StoredCache> | null;
  /** How many caches each store holds; a store is absent until read. */
  counts: ReadonlyMap<string, number>;
  /** No listed store has Cache Storage reach (non-secure context or the
   *  frame can't be read). */
  unreadable: boolean;
  /** The opened cache, `null` on the cache list. */
  selection: CacheSelection | null;
  /** Open a cache of one of the page's stores, named by its key. */
  selectCache: (storeKey: string, cache: string) => void;
  closeCache: () => void;
  page: number;
  setPage: (page: number) => void;
  /** `null` while the opened cache's page is in flight. */
  entriesPage: CacheEntriesPage | null;
  /** Read again; settles when the read is in. */
  refresh: () => Promise<void>;
  /** Last delete failed — cleared by the next successful one. */
  mutationFailed: boolean;
  /** Each delete answers whether it went in. */
  deleteCache: (cache: StoredCache) => Promise<boolean>;
  /** Delete one entry of the OPENED cache by its request URL + method. */
  deleteEntry: (url: string, method: string) => Promise<boolean>;
  /** Clears what is listed: every listed store's caches. */
  clearListed: () => Promise<boolean>;
}

/**
 * @param roster the page's stores
 * @param listed the stores the section lists
 * @param active whether the section's data is wanted — idle, nothing is read
 */
export function useCacheBrowser(
  roster: readonly StorageStore[],
  listed: readonly StorageStore[],
  active: boolean,
): CacheBrowserState {
  const host = getStorageInspectorHost();
  const tabId = useInspectedTabId();

  const [opened, setOpened] = useState<OpenedCache | null>(null);
  const [page, setPage] = useState(0);
  const [entriesRead, setEntriesRead] = useState<EntriesRead | null>(null);
  const [mutationFailed, setMutationFailed] = useState(false);
  const tokenRef = useRef(0);

  const listStore = useMemo(
    () =>
      host === null || tabId === null
        ? null
        : (store: StorageStore) => host.listCaches(tabId, store.scope.frameId, store.scope.origin),
    [host, tabId],
  );
  const { reads, readAll } = useStoreReads(roster, active, CACHE_POLL_MS, listStore, cachesEqual);

  // Activation or another tab → drop the drill-in with the old reads.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the read identity is the reset trigger
  useEffect(() => {
    tokenRef.current++;
    setOpened(null);
    setPage(0);
    setEntriesRead(null);
    setMutationFailed(false);
  }, [active, listStore]);

  const caches = useMemo<ReadonlyArray<StoredCache> | null>(
    () => joinListedReads(reads, listed, (list, store) => list.map((cache) => ({ ...cache, store }))),
    [reads, listed],
  );
  const counts = useMemo(() => countStoreReads(reads, (list) => list.length), [reads]);
  const unreadable = listedUnreadable(reads, listed);

  // The opened cache belongs to a LISTED store: unticked in the scope
  // menu, or gone from the page, its entries view closes.
  const openedStore = opened === null ? null : (listed.find((store) => store.key === opened.storeKey) ?? null);
  const cache = opened?.cache ?? null;
  const selection = useMemo<CacheSelection | null>(
    () => (openedStore === null || cache === null ? null : { store: openedStore, cache }),
    [openedStore, cache],
  );
  const frameId = openedStore?.scope.frameId ?? null;
  const origin = openedStore?.scope.origin;
  const target = openedStore === null ? null : JSON.stringify([openedStore.key, frameId, cache, page]);

  const readEntries = useCallback(async () => {
    if (!active || !host || tabId === null || frameId === null || cache === null || target === null) return;
    const token = tokenRef.current;
    const result = await host.readCacheEntries(tabId, frameId, cache, page, CACHE_PAGE_SIZE, origin);
    if (token !== tokenRef.current) return;
    if (result === null) return; // transient failure — keep the last page
    setEntriesRead((prev) =>
      prev && prev.target === target && cacheEntriesPageEqual(prev.page, result) ? prev : { target, page: result },
    );
  }, [active, host, tabId, frameId, origin, cache, page, target]);
  const entriesPage = entriesRead !== null && entriesRead.target === target ? entriesRead.page : null;

  // Selection or page change → read immediately; the page held for the
  // old target is not shown under the new one.
  useEffect(() => {
    void readEntries();
  }, [readEntries]);

  // The opened cache's store can leave the listed ones, and a re-list
  // can drop the cache itself (deleted page-side).
  useEffect(() => {
    if (opened === null) return;
    const list = reads.get(opened.storeKey)?.value ?? null;
    if (openedStore !== null && list === null) return; // its store is not read yet
    if (openedStore === null || !list?.some((c) => c.name === opened.cache)) {
      setOpened(null);
      setPage(0);
    }
  }, [opened, openedStore, reads]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void readEntries();
    }, CACHE_POLL_MS);
    return () => clearInterval(timer);
  }, [active, readEntries]);

  // Host-pushed invalidations (CDP tracking, attached tabs) — refetch
  // through the SAME read paths the poll uses, coalesced against event
  // bursts. Purely additive over the poll.
  useEffect(() => {
    if (!active || !host || tabId === null) return;
    let coalesce: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = host.subscribeStorageInvalidations(tabId, 'cachestorage', () => {
      if (coalesce !== null) return;
      coalesce = setTimeout(() => {
        coalesce = null;
        void readAll();
        void readEntries();
      }, CACHE_INVALIDATION_COALESCE_MS);
    });
    return () => {
      unsubscribe();
      if (coalesce !== null) clearTimeout(coalesce);
    };
  }, [active, host, tabId, readAll, readEntries]);

  const selectCache = useCallback((storeKey: string, cacheName: string) => {
    setOpened({ storeKey, cache: cacheName });
    setPage(0);
  }, []);

  const closeCache = useCallback(() => {
    setOpened(null);
    setPage(0);
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    await Promise.all([readAll(), readEntries()]);
  }, [readAll, readEntries]);

  const settleMutation = useCallback((ok: boolean): boolean => {
    setMutationFailed(!ok);
    if (!ok) notifyStoreUnanswered();
    return ok;
  }, []);

  // Mutations refetch through the same read path (invalidation
  // discipline) — the grid never trusts a delete's local outcome.
  const deleteCache = useCallback(
    async (target: StoredCache): Promise<boolean> => {
      if (!host || tabId === null) return false;
      const ok = settleMutation(
        await host.deleteCache(tabId, target.store.scope.frameId, target.name, target.store.scope.origin),
      );
      // The stale-selection effect closes an entries view inside the
      // deleted cache once the re-list lands.
      void readAll();
      return ok;
    },
    [host, tabId, readAll, settleMutation],
  );

  const deleteEntry = useCallback(
    async (url: string, method: string): Promise<boolean> => {
      if (!host || tabId === null || frameId === null || cache === null) return false;
      const ok = settleMutation(await host.deleteCacheEntry(tabId, frameId, cache, url, method, origin));
      void readEntries();
      return ok;
    },
    [host, tabId, frameId, origin, cache, readEntries, settleMutation],
  );

  const clearListed = useCallback(async (): Promise<boolean> => {
    if (!host || tabId === null) return false;
    let ok = true;
    for (const target of caches ?? []) {
      ok = (await host.deleteCache(tabId, target.store.scope.frameId, target.name, target.store.scope.origin)) && ok;
    }
    settleMutation(ok);
    void readAll();
    return ok;
  }, [host, tabId, caches, readAll, settleMutation]);

  return {
    caches,
    counts,
    unreadable,
    selection,
    selectCache,
    closeCache,
    page,
    setPage,
    entriesPage,
    refresh,
    mutationFailed,
    deleteCache,
    deleteEntry,
    clearListed,
  };
}
