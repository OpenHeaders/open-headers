/**
 * State + fetch loop for the Storage tool window's Usage section across
 * the page's stores: every store's usage read and re-read as one set,
 * the listed stores' as one list — each keeping the store it was read
 * from — and the two gestures over them: clear-site-data for every
 * listed store, and a simulated quota for one. Mounted alongside
 * `useStorageScopes` and gated by `active` (hooks can't be
 * conditional); inactive means no fetches and no polling.
 *
 * The reads ride the stores' round reader (`use-store-reads.ts`). Usage
 * moves slowly, so the poll is gentler than the data sections' — there
 * is no CDP tracking event for usage, polling IS the live tier. Every
 * read, clear and simulation names its store's origin: a frame that
 * holds another origin by now answers nothing and changes nothing.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInspectedTabId } from '../inspected-tab-context';
import type { SiteDataType, StorageQuota } from './storage-inspector-host';
import { getStorageInspectorHost } from './storage-inspector-host';
import type { StorageStore } from './storage-stores';
import { notifyStoreUnanswered } from './store-unanswered-notifier';
import { countStoreReads, joinListedReads, listedUnreadable, useStoreReads } from './use-store-reads';

const USAGE_POLL_MS = 10_000;

function quotaEqual(a: StorageQuota, b: StorageQuota): boolean {
  if (a.usage !== b.usage || a.quota !== b.quota || a.overrideActive !== b.overrideActive) return false;
  const aRows = a.breakdown ?? [];
  const bRows = b.breakdown ?? [];
  if (aRows.length !== bRows.length) return false;
  return aRows.every((row, i) => row.storageType === bRows[i].storageType && row.usage === bRows[i].usage);
}

/** How long the transient "cleared" note stays up after a successful
 *  clear — long enough to register, gone before it reads as state. */
const CLEAR_SUCCESS_NOTE_MS = 4000;

/** One store's usage — it keeps the store it was read from, the one a
 *  simulated quota goes back to. */
export interface StoredUsage {
  store: StorageStore;
  quota: StorageQuota;
}

export interface StorageUsageState {
  /** The listed stores' usage as one list, in the roster's order; `null`
   *  until a listed store's first read has settled. A store whose usage
   *  can't be read (non-secure context, frame gone) is not a row. */
  stores: ReadonlyArray<StoredUsage> | null;
  /** How many bytes each store uses; a store is absent until read. */
  counts: ReadonlyMap<string, number>;
  /** No listed store's usage could be read at all. */
  unreadable: boolean;
  /** Read again; settles when the read is in. */
  refresh: () => Promise<void>;
  /** The last clear failed — cleared by the next successful one. */
  clearFailed: boolean;
  /** The last clear succeeded — transient (auto-dismisses), the Usage
   *  section's only visible outcome since nothing disappears on it. */
  clearSucceeded: boolean;
  /** Clears what is listed: every listed store's site data (optionally
   *  a subset of the types), then re-reads the usage. Answers whether
   *  every store was cleared. */
  clearListed: (types?: ReadonlyArray<SiteDataType>) => Promise<boolean>;
  /** Key of the store whose last quota-override commit failed — cleared
   *  by the next successful one. */
  overrideFailedStore: string | null;
  /** Simulate a custom quota for one store's origin (`null` clears the
   *  simulation), then re-read the usage. Answers whether it was set. */
  setQuotaOverride: (store: StorageStore, quotaBytes: number | null) => Promise<boolean>;
}

/**
 * @param roster the page's stores
 * @param listed the stores the section lists
 * @param active whether the section's data is wanted — idle, nothing is read
 */
export function useStorageUsage(
  roster: readonly StorageStore[],
  listed: readonly StorageStore[],
  active: boolean,
): StorageUsageState {
  const host = getStorageInspectorHost();
  const tabId = useInspectedTabId();

  const [clearFailed, setClearFailed] = useState(false);
  const [clearSucceeded, setClearSucceeded] = useState(false);
  const [overrideFailedStore, setOverrideFailedStore] = useState<string | null>(null);
  const successNoteTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const readStore = useMemo(
    () =>
      host === null || tabId === null
        ? null
        : (store: StorageStore) => host.readQuota(tabId, store.scope.frameId, store.scope.origin),
    [host, tabId],
  );
  const { reads, readAll } = useStoreReads(roster, active, USAGE_POLL_MS, readStore, quotaEqual);

  // Activation or another tab → the outcomes belong to the old reads.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the read identity is the reset trigger
  useEffect(() => {
    setClearFailed(false);
    setClearSucceeded(false);
    setOverrideFailedStore(null);
  }, [active, readStore]);

  useEffect(
    () => () => {
      if (successNoteTimer.current !== null) clearTimeout(successNoteTimer.current);
    },
    [],
  );

  const stores = useMemo<ReadonlyArray<StoredUsage> | null>(
    () => joinListedReads(reads, listed, (quota, store) => [{ store, quota }]),
    [reads, listed],
  );
  const counts = useMemo(() => countStoreReads(reads, (quota) => quota.usage), [reads]);
  const unreadable = listedUnreadable(reads, listed);

  // The clear rides the invalidation discipline: commit through the
  // host, then re-read through the SAME read path — the card only ever
  // shows what the next read observed. The other sections' hooks refetch
  // on their own next activation/poll.
  const clearListed = useCallback(
    async (types?: ReadonlyArray<SiteDataType>): Promise<boolean> => {
      if (!host || tabId === null || listed.length === 0) return false;
      let ok = true;
      for (const store of listed) {
        ok = (await host.clearSiteData(tabId, store.scope.frameId, types, store.scope.origin)) && ok;
      }
      if (!ok) notifyStoreUnanswered();
      setClearFailed(!ok);
      setClearSucceeded(ok);
      if (successNoteTimer.current !== null) clearTimeout(successNoteTimer.current);
      if (ok) successNoteTimer.current = setTimeout(() => setClearSucceeded(false), CLEAR_SUCCESS_NOTE_MS);
      void readAll();
      return ok;
    },
    [host, tabId, listed, readAll],
  );

  const setQuotaOverride = useCallback(
    async (store: StorageStore, quotaBytes: number | null): Promise<boolean> => {
      if (!host || tabId === null) return false;
      const ok = await host.setQuotaOverride(tabId, store.scope.frameId, quotaBytes, store.scope.origin);
      if (!ok) notifyStoreUnanswered();
      setOverrideFailedStore((failed) => (ok ? (failed === store.key ? null : failed) : store.key));
      void readAll();
      return ok;
    },
    [host, tabId, readAll],
  );

  return {
    stores,
    counts,
    unreadable,
    refresh: readAll,
    clearFailed,
    clearSucceeded,
    clearListed,
    overrideFailedStore,
    setQuotaOverride,
  };
}
