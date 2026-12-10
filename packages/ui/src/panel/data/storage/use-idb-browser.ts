/**
 * State + fetch loop for the Storage tool window's IndexedDB section
 * across the page's stores: every store's databases read and re-read as
 * one set, the listed stores' databases as one list — each keeping the
 * store it was read from — the opened object store's cursor-paged
 * records, and the delete ops (record / object-store clear / database),
 * each against the store its row came from. Mounted alongside
 * `useStorageScopes` and gated by `active` (hooks can't be conditional);
 * inactive means no fetches and no polling.
 *
 * The databases ride the stores' round reader (`use-store-reads.ts`).
 * Standard-plane IDB has no change events, so the records poll while
 * active too — both on a slower cadence than DOM storage (enumeration
 * opens every database). Same poll-loop discipline as the rest of the
 * tool window: token-guarded fetches, structural dedupe before every
 * `setState` (RPCs return fresh identities), callbacks keyed on
 * primitives. Every read and delete names its store's origin: a frame
 * that holds another origin by now answers nothing and deletes nothing.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInspectedTabId } from '../inspected-tab-context';
import type { IdbDatabase, IdbRecordsPage } from './storage-inspector-host';
import { getStorageInspectorHost } from './storage-inspector-host';
import type { StorageStore } from './storage-stores';
import { notifyStoreUnanswered } from './store-unanswered-notifier';
import { countStoreReads, joinListedReads, listedUnreadable, useStoreReads } from './use-store-reads';

const IDB_POLL_MS = 5000;
const IDB_PAGE_SIZE = 50;
/** Host invalidation notes can burst (one per write); coalesce the refetch. */
const IDB_INVALIDATION_COALESCE_MS = 250;

function idbDatabasesEqual(a: ReadonlyArray<IdbDatabase>, b: ReadonlyArray<IdbDatabase>): boolean {
  if (a.length !== b.length) return false;
  return a.every((db, i) => {
    const o = b[i];
    return (
      db.name === o.name &&
      db.version === o.version &&
      db.objectStores.length === o.objectStores.length &&
      db.objectStores.every((s, j) => {
        const os = o.objectStores[j];
        return (
          s.name === os.name &&
          s.keyPath === os.keyPath &&
          s.autoIncrement === os.autoIncrement &&
          s.indexNames.length === os.indexNames.length &&
          s.indexNames.every((n, k) => n === os.indexNames[k])
        );
      })
    );
  });
}

function idbRecordsPageEqual(a: IdbRecordsPage, b: IdbRecordsPage): boolean {
  if (a.truncated !== b.truncated || a.records.length !== b.records.length) return false;
  return a.records.every((r, i) => {
    const o = b.records[i];
    return (
      r.keyPreview === o.keyPreview && r.primaryKeyPreview === o.primaryKeyPreview && r.valuePreview === o.valuePreview
    );
  });
}

/** A database of the joined list — it keeps the store it was read
 *  from, the one its records and its deletes go back to. */
export interface StoredIdbDatabase extends IdbDatabase {
  store: StorageStore;
}

/** What names one database of the joined list: two stores may hold a
 *  database of one name. */
export function idbDatabaseRowId(database: StoredIdbDatabase): string {
  return `${database.store.key}\n${database.name}`;
}

/** The opened object store, and the store of the page its database
 *  lives in — its records are read through that store's frame. */
export interface IdbSelection {
  store: StorageStore;
  database: string;
  objectStore: string;
}

interface OpenedObjectStore {
  storeKey: string;
  database: string;
  objectStore: string;
}

/** A read page with what it was read for — a page is never shown under
 *  another object store, index or page number than its own. */
interface RecordsRead {
  target: string;
  page: IdbRecordsPage;
}

export interface IdbBrowserState {
  /** The listed stores' databases as one list, in the roster's order;
   *  `null` until a listed store's first enumeration has settled. */
  databases: ReadonlyArray<StoredIdbDatabase> | null;
  /** How many databases each store holds; a store is absent until read. */
  counts: ReadonlyMap<string, number>;
  /** No listed store's IndexedDB could be read at all. */
  unreadable: boolean;
  selection: IdbSelection | null;
  /** Open an object store of one of the page's stores, named by its key. */
  selectStore: (storeKey: string, database: string, objectStore: string) => void;
  closeStore: () => void;
  /** Index the records view is scoped to; `null` = the primary cursor. */
  index: string | null;
  setIndex: (index: string | null) => void;
  page: number;
  setPage: (page: number) => void;
  /** `null` while the selected object store's page is in flight. */
  recordsPage: IdbRecordsPage | null;
  /** Read again; settles when the read is in. */
  refresh: () => Promise<void>;
  /** Last delete/clear failed — cleared by the next successful one. */
  mutationFailed: boolean;
  /** Delete one record of the SELECTED object store by its opaque wire
   *  key. Each delete answers whether it went in. */
  deleteRecord: (primaryKeyWire: string) => Promise<boolean>;
  clearStore: (database: StoredIdbDatabase, objectStore: string) => Promise<boolean>;
  deleteDatabase: (database: StoredIdbDatabase) => Promise<boolean>;
  /** Clears what is listed: every listed store's databases. */
  clearListed: () => Promise<boolean>;
}

/**
 * @param roster the page's stores
 * @param listed the stores the section lists
 * @param active whether the section's data is wanted — idle, nothing is read
 */
export function useIdbBrowser(
  roster: readonly StorageStore[],
  listed: readonly StorageStore[],
  active: boolean,
): IdbBrowserState {
  const host = getStorageInspectorHost();
  const tabId = useInspectedTabId();

  const [opened, setOpened] = useState<OpenedObjectStore | null>(null);
  const [index, setIndexState] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [recordsRead, setRecordsRead] = useState<RecordsRead | null>(null);
  const [mutationFailed, setMutationFailed] = useState(false);
  const tokenRef = useRef(0);

  const listStore = useMemo(
    () =>
      host === null || tabId === null
        ? null
        : (store: StorageStore) => host.listIndexedDb(tabId, store.scope.frameId, store.scope.origin),
    [host, tabId],
  );
  const { reads, readAll } = useStoreReads(roster, active, IDB_POLL_MS, listStore, idbDatabasesEqual);

  // Activation or another tab → drop the drill-in with the old reads.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the read identity is the reset trigger
  useEffect(() => {
    tokenRef.current++;
    setOpened(null);
    setIndexState(null);
    setPage(0);
    setRecordsRead(null);
    setMutationFailed(false);
  }, [active, listStore]);

  const databases = useMemo<ReadonlyArray<StoredIdbDatabase> | null>(
    () => joinListedReads(reads, listed, (list, store) => list.map((database) => ({ ...database, store }))),
    [reads, listed],
  );
  const counts = useMemo(() => countStoreReads(reads, (list) => list.length), [reads]);
  const unreadable = listedUnreadable(reads, listed);

  // The opened object store belongs to a LISTED store: unticked in the
  // scope menu, or gone from the page, its records view closes.
  const openedStore = opened === null ? null : (listed.find((store) => store.key === opened.storeKey) ?? null);
  const database = opened?.database ?? null;
  const objectStore = opened?.objectStore ?? null;
  const selection = useMemo<IdbSelection | null>(
    () =>
      openedStore === null || database === null || objectStore === null
        ? null
        : { store: openedStore, database, objectStore },
    [openedStore, database, objectStore],
  );

  // Keyed on the selection PRIMITIVES so a databases re-list never mints
  // a new callback (and thereby resets the records grid) while the same
  // object store stays selected.
  const frameId = openedStore?.scope.frameId ?? null;
  const origin = openedStore?.scope.origin;
  const target =
    openedStore === null ? null : JSON.stringify([openedStore.key, frameId, database, objectStore, index, page]);

  const readRecords = useCallback(async () => {
    if (!active || !host || tabId === null || frameId === null || database === null || objectStore === null) return;
    if (target === null) return;
    const token = tokenRef.current;
    const result = await host.readIndexedDbRecords(
      tabId,
      frameId,
      database,
      objectStore,
      page,
      IDB_PAGE_SIZE,
      index ?? undefined,
      origin,
    );
    if (token !== tokenRef.current) return;
    if (result === null) return; // transient failure — keep the last page
    setRecordsRead((prev) =>
      prev && prev.target === target && idbRecordsPageEqual(prev.page, result) ? prev : { target, page: result },
    );
  }, [active, host, tabId, frameId, origin, database, objectStore, index, page, target]);
  const recordsPage = recordsRead !== null && recordsRead.target === target ? recordsRead.page : null;

  // Selection or page change → read immediately; the page held for the
  // old target is not shown under the new one.
  useEffect(() => {
    void readRecords();
  }, [readRecords]);

  // The opened object store's store can leave the listed ones, and a
  // re-list can drop its database or object store — or the scoped index
  // (schema change page-side).
  useEffect(() => {
    if (opened === null) return;
    const drop = (): void => {
      setOpened(null);
      setIndexState(null);
      setPage(0);
    };
    if (openedStore === null) {
      drop();
      return;
    }
    const list = reads.get(opened.storeKey)?.value ?? null;
    if (list === null) return; // its store is not read yet
    const shape = list
      .find((db) => db.name === opened.database)
      ?.objectStores.find((s) => s.name === opened.objectStore);
    if (!shape) {
      drop();
      return;
    }
    if (index !== null && !shape.indexNames.includes(index)) {
      setIndexState(null);
      setPage(0);
    }
  }, [opened, openedStore, reads, index]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      void readRecords();
    }, IDB_POLL_MS);
    return () => clearInterval(timer);
  }, [active, readRecords]);

  // Host-pushed invalidations (CDP tracking, attached tabs) — refetch
  // through the SAME read paths the poll uses, coalesced against event
  // bursts. Purely additive over the poll; a host that never pushes
  // just leaves this idle.
  useEffect(() => {
    if (!active || !host || tabId === null) return;
    let coalesce: ReturnType<typeof setTimeout> | null = null;
    const unsubscribe = host.subscribeStorageInvalidations(tabId, 'indexeddb', () => {
      if (coalesce !== null) return;
      coalesce = setTimeout(() => {
        coalesce = null;
        void readAll();
        void readRecords();
      }, IDB_INVALIDATION_COALESCE_MS);
    });
    return () => {
      unsubscribe();
      if (coalesce !== null) clearTimeout(coalesce);
    };
  }, [active, host, tabId, readAll, readRecords]);

  const selectStore = useCallback((storeKey: string, db: string, objectStoreName: string) => {
    setOpened({ storeKey, database: db, objectStore: objectStoreName });
    setIndexState(null);
    setPage(0);
  }, []);

  const closeStore = useCallback(() => {
    setOpened(null);
    setIndexState(null);
    setPage(0);
  }, []);

  const setIndex = useCallback((next: string | null) => {
    setIndexState(next);
    setPage(0);
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    await Promise.all([readAll(), readRecords()]);
  }, [readAll, readRecords]);

  const settleMutation = useCallback((ok: boolean): boolean => {
    setMutationFailed(!ok);
    if (!ok) notifyStoreUnanswered();
    return ok;
  }, []);

  // Every mutation refetches through the same read path (invalidation
  // discipline) — the grid never trusts a delete's local outcome.
  const deleteRecord = useCallback(
    async (primaryKeyWire: string): Promise<boolean> => {
      if (!host || tabId === null || frameId === null || database === null || objectStore === null) return false;
      const ok = settleMutation(
        await host.deleteIndexedDbRecord(tabId, frameId, database, objectStore, primaryKeyWire, origin),
      );
      void readRecords();
      return ok;
    },
    [host, tabId, frameId, origin, database, objectStore, readRecords, settleMutation],
  );

  const clearStore = useCallback(
    async (db: StoredIdbDatabase, objectStoreName: string): Promise<boolean> => {
      if (!host || tabId === null) return false;
      const { frameId: storeFrame, origin: storeOrigin } = db.store.scope;
      const ok = settleMutation(
        await host.clearIndexedDbStore(tabId, storeFrame, db.name, objectStoreName, storeOrigin),
      );
      void readRecords();
      return ok;
    },
    [host, tabId, readRecords, settleMutation],
  );

  const deleteDatabase = useCallback(
    async (db: StoredIdbDatabase): Promise<boolean> => {
      if (!host || tabId === null) return false;
      const ok = settleMutation(
        await host.deleteIndexedDbDatabase(tabId, db.store.scope.frameId, db.name, db.store.scope.origin),
      );
      // The stale-selection effect prunes a selection inside the
      // deleted database once the re-list lands.
      void readAll();
      return ok;
    },
    [host, tabId, readAll, settleMutation],
  );

  const clearListed = useCallback(async (): Promise<boolean> => {
    if (!host || tabId === null) return false;
    let ok = true;
    for (const db of databases ?? []) {
      ok = (await host.deleteIndexedDbDatabase(tabId, db.store.scope.frameId, db.name, db.store.scope.origin)) && ok;
    }
    settleMutation(ok);
    void readAll();
    return ok;
  }, [host, tabId, databases, readAll, settleMutation]);

  return {
    databases,
    counts,
    unreadable,
    selection,
    selectStore,
    closeStore,
    index,
    setIndex,
    page,
    setPage,
    recordsPage,
    refresh,
    mutationFailed,
    deleteRecord,
    clearStore,
    deleteDatabase,
    clearListed,
  };
}
