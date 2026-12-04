/**
 * One DOM storage area (Local or Session storage) across the page's
 * stores: every store's entries read and re-read as one set, the listed
 * stores' entries as one list, and the writes — each against the store
 * its row came from.
 *
 * Every store of the roster is read while the area is wanted, listed or
 * not: the scope menu shows what each store holds. Standard-plane reads
 * have no change events to ride, so polling is the live tier; a round
 * reads every store at once and the consumer hears once.
 *
 * A read that fails keeps the store's last entries (the view renders a
 * soft note instead of blanking); a store that has never been read is
 * unreadable. Writes ride the invalidation discipline: commit through
 * the host, then refetch through the SAME read path — the grid never
 * renders data a write pushed, only what the next read observed.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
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

interface StoreRead {
  /** `null` when the store has never been read. */
  snapshot: DomStorageSnapshot | null;
  /** The latest read failed (frame gone / page not injectable). */
  failed: boolean;
}

const NO_READS: ReadonlyMap<string, StoreRead> = new Map();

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
  refresh: () => void;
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
  const [reads, setReads] = useState(NO_READS);
  const [writeFailed, setWriteFailed] = useState(false);

  // What a round reads. A response landing after it changed is dropped.
  const generationRef = useRef(0);
  const rosterRef = useRef(roster);
  rosterRef.current = roster;

  // biome-ignore lint/correctness/useExhaustiveDependencies: the read identity is the reset trigger
  useEffect(() => {
    generationRef.current++;
    setReads(NO_READS);
    setWriteFailed(false);
  }, [active, host, tabId, area]);

  const readAll = useCallback(async () => {
    if (!active || !host || tabId === null) return;
    const generation = generationRef.current;
    const stores = rosterRef.current;
    const results = await Promise.all(stores.map((store) => host.readDomStorage(tabId, store.scope.frameId, area)));
    if (generation !== generationRef.current) return;
    setReads((prev) => {
      let changed = prev.size !== stores.length;
      const next = new Map<string, StoreRead>();
      stores.forEach((store, i) => {
        const held = prev.get(store.key);
        const result = results[i];
        let read: StoreRead;
        if (result === null) {
          read = held?.failed ? held : { snapshot: held?.snapshot ?? null, failed: true };
        } else if (held && !held.failed && held.snapshot !== null && snapshotsEqual(held.snapshot, result)) {
          read = held;
        } else {
          read = { snapshot: result, failed: false };
        }
        if (read !== held) changed = true;
        next.set(store.key, read);
      });
      return changed ? next : prev;
    });
  }, [active, host, tabId, area]);

  // The stores and the frames they are read through — a new one is read
  // at once, without dropping what the others hold.
  const rosterKey = roster.map((store) => `${store.key}@${store.scope.frameId}`).join('\n');
  // biome-ignore lint/correctness/useExhaustiveDependencies: the roster's identity is its joined text
  useEffect(() => {
    if (!active) return;
    void readAll();
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void readAll();
    }, ENTRIES_POLL_MS);
    return () => clearInterval(timer);
  }, [active, readAll, rosterKey]);

  const counts = useMemo(() => {
    const next = new Map<string, number>();
    for (const [key, read] of reads) if (read.snapshot !== null) next.set(key, read.snapshot.entries.length);
    return next;
  }, [reads]);

  const entries = useMemo<readonly StoredDomEntry[] | null>(() => {
    const settled = listed.filter((store) => reads.has(store.key));
    if (settled.length === 0 && listed.length > 0) return null;
    return settled.flatMap((store) =>
      (reads.get(store.key)?.snapshot?.entries ?? []).map((entry) => ({ ...entry, store })),
    );
  }, [reads, listed]);

  const listedReads = listed.map((store) => reads.get(store.key));
  const truncated = listedReads.some((read) => read?.snapshot?.truncated === true);
  const readFailed = listedReads.some((read) => read?.failed === true);
  const unreadable =
    listed.length > 0 && listedReads.every((read) => read !== undefined && read.snapshot === null && read.failed);

  const settleWrite = useCallback(
    (ok: boolean): boolean => {
      setWriteFailed(!ok);
      notifyDomStorageWrite();
      void readAll();
      return ok;
    },
    [readAll],
  );

  const applyEdit = useCallback(
    async (store: StorageStore, originalKey: string | null, key: string, value: string): Promise<boolean> => {
      if (!host || tabId === null) return false;
      const { frameId } = store.scope;
      let ok = await host.writeDomStorage(tabId, frameId, area, key, value);
      if (ok && originalKey !== null && originalKey !== key) {
        ok = await host.removeDomStorage(tabId, frameId, area, originalKey);
      }
      return settleWrite(ok);
    },
    [host, tabId, area, settleWrite],
  );

  const removeEntry = useCallback(
    async (store: StorageStore, key: string): Promise<boolean> => {
      if (!host || tabId === null) return false;
      return settleWrite(await host.removeDomStorage(tabId, store.scope.frameId, area, key));
    },
    [host, tabId, area, settleWrite],
  );

  const clearListed = useCallback(async (): Promise<boolean> => {
    if (!host || tabId === null) return false;
    let ok = true;
    for (const store of listed) ok = (await host.clearDomStorage(tabId, store.scope.frameId, area)) && ok;
    return settleWrite(ok);
  }, [host, tabId, area, listed, settleWrite]);

  const fetchFullValue = useCallback(
    async (store: StorageStore, key: string): Promise<DomStorageFullValue | null> => {
      if (!host || tabId === null) return null;
      return host.readDomStorageValue(tabId, store.scope.frameId, area, key);
    },
    [host, tabId, area],
  );

  const refresh = useCallback(() => {
    void readAll();
  }, [readAll]);

  return {
    entries,
    counts,
    truncated,
    readFailed,
    unreadable,
    writeFailed,
    refresh,
    applyEdit,
    removeEntry,
    clearListed,
    fetchFullValue,
  };
}
