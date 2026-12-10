/**
 * One DOM storage area (Local or Session storage) across the page's
 * stores: every store's entries read and re-read as one set, the listed
 * stores' entries as one list, and the writes — each against the store
 * its row came from.
 *
 * The reads ride the stores' round reader (`use-store-reads.ts`): every
 * store of the roster while the area is wanted, listed or not. A read
 * that fails keeps the store's last entries (the view renders a soft
 * note instead of blanking); a store that has never been read is
 * unreadable. Every read and write names its store's origin: a frame
 * that holds another origin by now answers nothing and writes nothing.
 * Writes ride the invalidation discipline: commit through
 * the host, then refetch through the SAME read path — the grid never
 * renders data a write pushed, only what the next read observed.
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useInspectedTabId } from '../inspected-tab-context';
import { notifyDomStorageWrite } from './dom-storage-write-notifier';
import type {
  DomStorageArea,
  DomStorageEntry,
  DomStorageFullValue,
  DomStorageSnapshot,
} from './storage-inspector-host';
import { getStorageInspectorHost } from './storage-inspector-host';
import type { StorageStore } from './storage-stores';
import { notifyStoreUnanswered } from './store-unanswered-notifier';
import { countStoreReads, joinListedReads, listedReadFailed, listedUnreadable, useStoreReads } from './use-store-reads';

const ENTRIES_POLL_MS = 2000;

/** An entry of the joined list — it keeps the store it was read from,
 *  the one its edits and its document go back to. */
export interface StoredDomEntry extends DomStorageEntry {
  store: StorageStore;
}

/** What names one row of the joined list: two stores may hold one key. */
export function domEntryRowId(entry: StoredDomEntry): string {
  return `${entry.store.key}\n${entry.key}`;
}

function snapshotsEqual(a: DomStorageSnapshot, b: DomStorageSnapshot): boolean {
  if (a.truncated !== b.truncated || a.entries.length !== b.entries.length) return false;
  return a.entries.every((entry, i) => {
    const other = b.entries[i];
    return entry.key === other.key && entry.value === other.value && entry.valueLength === other.valueLength;
  });
}

export interface DomStorageSetState {
  /** The listed stores' entries as one list, in the roster's order;
   *  `null` until a listed store's first read has settled. */
  entries: readonly StoredDomEntry[] | null;
  /** How many entries each store holds; a store is absent until read. */
  counts: ReadonlyMap<string, number>;
  /** A listed store holds more entries than one read carries. */
  truncated: boolean;
  /** A listed store's latest read failed. */
  readFailed: boolean;
  /** No listed store could be read at all. */
  unreadable: boolean;
  /** The latest write failed (quota / frame gone); cleared by the next success. */
  writeFailed: boolean;
  /** Read again; settles when the read is in. */
  refresh: () => Promise<void>;
  /**
   * Commit an add or edit against one store. `originalKey` is `null`
   * for an add; a changed key is a rename — Storage has no rename, so
   * the new entry is written FIRST and the old key removed only after
   * that write succeeded (a failure never loses the original).
   * Resolves `true` on success, after the refetch was started.
   */
  applyEdit: (store: StorageStore, originalKey: string | null, key: string, value: string) => Promise<boolean>;
  removeEntry: (store: StorageStore, key: string) => Promise<boolean>;
  /** Clears what is listed: each listed store's area. */
  clearListed: () => Promise<boolean>;
  /** Fetch a clipped entry's full value before editing it. */
  fetchFullValue: (store: StorageStore, key: string) => Promise<DomStorageFullValue | null>;
}

/**
 * @param roster the page's stores
 * @param listed the stores the section lists
 * @param active whether the area's data is wanted — idle, nothing is read
 */
export function useDomStorageSet(
  area: DomStorageArea,
  roster: readonly StorageStore[],
  listed: readonly StorageStore[],
  active: boolean,
): DomStorageSetState {
  const host = getStorageInspectorHost();
  const tabId = useInspectedTabId();
  const [writeFailed, setWriteFailed] = useState(false);

  const readStore = useMemo(
    () =>
      host === null || tabId === null
        ? null
        : (store: StorageStore) => host.readDomStorage(tabId, store.scope.frameId, area, store.scope.origin),
    [host, tabId, area],
  );
  const { reads, readAll } = useStoreReads(roster, active, ENTRIES_POLL_MS, readStore, snapshotsEqual);

  // biome-ignore lint/correctness/useExhaustiveDependencies: the read identity is the reset trigger
  useEffect(() => {
    setWriteFailed(false);
  }, [active, readStore]);

  const counts = useMemo(() => countStoreReads(reads, (snapshot) => snapshot.entries.length), [reads]);

  const entries = useMemo<readonly StoredDomEntry[] | null>(
    () => joinListedReads(reads, listed, (snapshot, store) => snapshot.entries.map((entry) => ({ ...entry, store }))),
    [reads, listed],
  );

  const truncated = listed.some((store) => reads.get(store.key)?.value?.truncated === true);
  const readFailed = listedReadFailed(reads, listed);
  const unreadable = listedUnreadable(reads, listed);

  const settleWrite = useCallback(
    (ok: boolean): boolean => {
      setWriteFailed(!ok);
      if (!ok) notifyStoreUnanswered();
      notifyDomStorageWrite();
      void readAll();
      return ok;
    },
    [readAll],
  );

  const applyEdit = useCallback(
    async (store: StorageStore, originalKey: string | null, key: string, value: string): Promise<boolean> => {
      if (!host || tabId === null) return false;
      const { frameId, origin } = store.scope;
      let ok = await host.writeDomStorage(tabId, frameId, area, key, value, origin);
      if (ok && originalKey !== null && originalKey !== key) {
        ok = await host.removeDomStorage(tabId, frameId, area, originalKey, origin);
      }
      return settleWrite(ok);
    },
    [host, tabId, area, settleWrite],
  );

  const removeEntry = useCallback(
    async (store: StorageStore, key: string): Promise<boolean> => {
      if (!host || tabId === null) return false;
      return settleWrite(await host.removeDomStorage(tabId, store.scope.frameId, area, key, store.scope.origin));
    },
    [host, tabId, area, settleWrite],
  );

  const clearListed = useCallback(async (): Promise<boolean> => {
    if (!host || tabId === null) return false;
    let ok = true;
    for (const store of listed) {
      ok = (await host.clearDomStorage(tabId, store.scope.frameId, area, store.scope.origin)) && ok;
    }
    return settleWrite(ok);
  }, [host, tabId, area, listed, settleWrite]);

  const fetchFullValue = useCallback(
    async (store: StorageStore, key: string): Promise<DomStorageFullValue | null> => {
      if (!host || tabId === null) return null;
      const read = await host.readDomStorageValue(tabId, store.scope.frameId, area, key, store.scope.origin);
      return read.reached ? read.entry : null;
    },
    [host, tabId, area],
  );

  return {
    entries,
    counts,
    truncated,
    readFailed,
    unreadable,
    writeFailed,
    refresh: readAll,
    applyEdit,
    removeEntry,
    clearListed,
    fetchFullValue,
  };
}
