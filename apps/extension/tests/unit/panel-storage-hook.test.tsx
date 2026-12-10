// @vitest-environment jsdom
/**
 * Poll-loop stability of the section hooks with a drill-in or a gesture
 * of their own (IndexedDB, Cache Storage, Usage). Every re-list returns FRESH
 * objects from the RPC; a hook must compare them structurally and keep
 * the previous state object when nothing changed — adopting each one
 * would mint new callbacks, re-fire the reset and poll-restart effects,
 * and flash the view between its rows and "Loading…" forever.
 *
 * All three read a SET of the page's stores: each database, cache and
 * usage figure keeps its store, an opened object store or cache is read
 * through its store's frame, a delete goes to the row's store, and
 * Usage's clear goes to every listed store.
 */

import type { HostNavigation } from '@openheaders/core/navigation';
import { setHostNavigation } from '@openheaders/core/navigation';
import { __resetCookieJarCacheForTests } from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import { storageStoreRoster } from '@openheaders/ui/panel/data/storage/storage-stores';
import { useCacheBrowser } from '@openheaders/ui/panel/data/storage/use-cache-browser';
import { useIdbBrowser } from '@openheaders/ui/panel/data/storage/use-idb-browser';
import { useStorageUsage } from '@openheaders/ui/panel/data/storage/use-storage-usage';
import type {
  CacheEntriesPage,
  IdbDatabase,
  IdbRecordDocument,
  IdbRecordsPage,
  StorageInspectorHost,
  StorageQuota,
  StoreRead,
} from '@openheaders/ui/panel/host-storage-inspector';
import { setStorageInspectorHost } from '@openheaders/ui/panel/host-storage-inspector';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** No frame answered for the store: nothing is said of the entry. */
const UNREACHED: { reached: false } = { reached: false };

const NAV: HostNavigation = {
  switchViewMode: () => Promise.resolve({ opened: false }),
  currentWindowId: () => Promise.resolve(undefined),
  activeTabUrl: () => Promise.resolve(undefined),
  openUrl: () => {},
  openShortcutSettings: () => {},
  getActiveTab: () => Promise.resolve(null),
  observeActiveTabContext: () => () => {},
  inspectedTabId: () => 42,
  reloadInspectedTab: () => {},
  getInspectedHar: () => Promise.resolve(null),
  openResource: () => {},
};

const SCOPE = { frameId: 0, origin: 'https://openheaders.io', url: 'https://openheaders.io/', isMainFrame: true };
/** The page's origin again, in a frame under another site: a store of its own. */
const NESTED_SCOPE = {
  frameId: 8,
  origin: 'https://openheaders.io',
  url: 'https://openheaders.io/nested',
  isMainFrame: false,
  partition: { topLevelSite: 'https://openheaders.io', crossSite: true },
};

// Module-level, as the panel hands them: the same arrays across renders.
const ROSTER = storageStoreRoster([SCOPE]);
const [PAGE] = ROSTER;
const TWO_STORES = storageStoreRoster([SCOPE, NESTED_SCOPE]);
const NESTED = TWO_STORES[1];
const PAGE_ALONE = [TWO_STORES[0]];

const IDB_DB: IdbDatabase = {
  name: 'oh-app',
  version: 1,
  objectStores: [{ name: 'kv', keyPath: 'id', autoIncrement: false, indexNames: [] }],
};

const IDB_PAGE: IdbRecordsPage = {
  records: [{ keyPreview: '1', primaryKeyPreview: '1', valuePreview: '{id: 1}' }],
  truncated: false,
};

const CACHE_LIST = [{ name: 'oh-assets-v1' }];

const CACHE_PAGE: CacheEntriesPage = {
  entries: [
    { url: 'https://openheaders.io/asset-0.js', method: 'GET', contentLength: 128, responseTimeMs: 1_770_000_000_500 },
  ],
  truncated: false,
};

const QUOTA: StorageQuota = {
  usage: 4096,
  quota: 120_000_000,
  breakdown: [{ storageType: 'indexeddb', usage: 4096 }],
};

function installHost() {
  // Fresh arrays + fresh objects on every call — exactly what the wire
  // produces; the hooks own deduplication.
  const listScopes = vi.fn(() => Promise.resolve([{ ...SCOPE }]));
  const readDomStorage = vi.fn(() =>
    Promise.resolve({ entries: [{ key: 'theme', value: 'dark', valueLength: 4 }], truncated: false }),
  );
  const listIndexedDb = vi.fn(
    (_tabId: number, _frameId: number): Promise<IdbDatabase[] | null> => Promise.resolve([structuredClone(IDB_DB)]),
  );
  const readIndexedDbRecords = vi.fn(() => Promise.resolve(structuredClone(IDB_PAGE)));
  const readIndexedDbRecordDocument = vi.fn(
    (): Promise<StoreRead<IdbRecordDocument>> =>
      Promise.resolve({ reached: true, entry: { text: '{\n  "id": 1\n}', editable: true } }),
  );
  const deleteIndexedDbRecord = vi.fn(() => Promise.resolve(true));
  const clearIndexedDbStore = vi.fn(() => Promise.resolve(true));
  const deleteIndexedDbDatabase = vi.fn((_tabId: number, _frameId: number, _database: string) => Promise.resolve(true));
  const listCaches = vi.fn(
    (_tabId: number, _frameId: number): Promise<Array<{ name: string }> | null> =>
      Promise.resolve(structuredClone(CACHE_LIST)),
  );
  const readCacheEntries = vi.fn(() => Promise.resolve(structuredClone(CACHE_PAGE)));
  const deleteCache = vi.fn(() => Promise.resolve(true));
  const deleteCacheEntry = vi.fn(() => Promise.resolve(true));
  const readQuota = vi.fn(
    (_tabId: number, _frameId: number): Promise<StorageQuota | null> => Promise.resolve(structuredClone(QUOTA)),
  );
  const clearSiteData = vi.fn((_tabId: number, _frameId: number, _types?: ReadonlyArray<string>) =>
    Promise.resolve(true),
  );
  const setQuotaOverride = vi.fn(() => Promise.resolve(true));
  const invalidationListeners = { indexeddb: new Set<() => void>(), cachestorage: new Set<() => void>() };
  const host: StorageInspectorHost = {
    listScopes,
    readDomStorage,
    readDomStorageValue: vi.fn(() => Promise.resolve(UNREACHED)),
    writeDomStorage: vi.fn(() => Promise.resolve(true)),
    renameDomStorage: vi.fn(() => Promise.resolve({ ok: true })),
    removeDomStorage: vi.fn(() => Promise.resolve(true)),
    clearDomStorage: vi.fn(() => Promise.resolve(true)),
    listIndexedDb,
    readIndexedDbRecords,
    readIndexedDbRecordDocument,
    writeIndexedDbRecord: vi.fn(() => Promise.resolve({ ok: true })),
    deleteIndexedDbRecord,
    clearIndexedDbStore,
    deleteIndexedDbDatabase,
    listCaches,
    readCacheEntries,
    readCacheEntryDocument: vi.fn(() => Promise.resolve(UNREACHED)),
    readQuota,
    clearSiteData,
    setQuotaOverride,
    deleteCache,
    deleteCacheEntry,
    subscribeStorageInvalidations: (_tabId: number, kind: 'indexeddb' | 'cachestorage', listener: () => void) => {
      invalidationListeners[kind].add(listener);
      return () => {
        invalidationListeners[kind].delete(listener);
      };
    },
  };
  setStorageInspectorHost(host);
  return {
    listScopes,
    readDomStorage,
    listIndexedDb,
    readIndexedDbRecords,
    readIndexedDbRecordDocument,
    deleteIndexedDbRecord,
    clearIndexedDbStore,
    deleteIndexedDbDatabase,
    listCaches,
    readCacheEntries,
    readQuota,
    clearSiteData,
    setQuotaOverride,
    deleteCache,
    deleteCacheEntry,
    pushInvalidation: (kind: 'indexeddb' | 'cachestorage') => {
      for (const listener of invalidationListeners[kind]) listener();
    },
  };
}

async function flush(ms = 1): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  setHostNavigation(NAV);
  __resetCookieJarCacheForTests();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  __resetCookieJarCacheForTests();
});

describe('useIdbBrowser poll stability', () => {
  it('does nothing while inactive', async () => {
    const { listIndexedDb, readIndexedDbRecords } = installHost();
    renderHook(() => useIdbBrowser(ROSTER, ROSTER, false));

    await flush(15_000);
    expect(listIndexedDb).not.toHaveBeenCalled();
    expect(readIndexedDbRecords).not.toHaveBeenCalled();
  });

  it('keeps state identities across unchanged re-lists and re-reads', async () => {
    const { listIndexedDb, readIndexedDbRecords } = installHost();
    const { result } = renderHook(() => useIdbBrowser(ROSTER, ROSTER, true));

    await flush();
    await flush();
    const databases = result.current.databases;
    expect(databases).not.toBeNull();

    act(() => {
      result.current.selectStore(PAGE.key, 'oh-app', 'kv');
    });
    await flush();
    const page = result.current.recordsPage;
    expect(page).not.toBeNull();

    // Two poll ticks (5s each) return fresh-but-equal data — identities
    // must hold, and reads must be one per tick, not a reset storm.
    const listsBefore = listIndexedDb.mock.calls.length;
    const readsBefore = readIndexedDbRecords.mock.calls.length;
    await flush(10_000);
    expect(result.current.databases).toBe(databases);
    expect(result.current.recordsPage).toBe(page);
    expect(listIndexedDb.mock.calls.length).toBe(listsBefore + 2);
    expect(readIndexedDbRecords.mock.calls.length).toBe(readsBefore + 2);
  });

  it('coalesces a host invalidation burst into one refetch pass with stable identities', async () => {
    const { listIndexedDb, readIndexedDbRecords, pushInvalidation } = installHost();
    const { result } = renderHook(() => useIdbBrowser(ROSTER, ROSTER, true));

    await flush();
    act(() => {
      result.current.selectStore(PAGE.key, 'oh-app', 'kv');
    });
    await flush();
    const databases = result.current.databases;
    const page = result.current.recordsPage;
    expect(page).not.toBeNull();

    const listsBefore = listIndexedDb.mock.calls.length;
    const readsBefore = readIndexedDbRecords.mock.calls.length;
    act(() => {
      pushInvalidation('indexeddb');
      pushInvalidation('indexeddb');
      pushInvalidation('indexeddb');
    });
    await flush(300);
    expect(listIndexedDb.mock.calls.length).toBe(listsBefore + 1);
    expect(readIndexedDbRecords.mock.calls.length).toBe(readsBefore + 1);
    // Fresh-but-equal payloads must keep their identities (no storm).
    expect(result.current.databases).toBe(databases);
    expect(result.current.recordsPage).toBe(page);
  });

  it('routes deletes through the host and refetches via the same read path', async () => {
    const { readIndexedDbRecords, deleteIndexedDbRecord, clearIndexedDbStore } = installHost();
    const { result } = renderHook(() => useIdbBrowser(ROSTER, ROSTER, true));

    await flush();
    act(() => {
      result.current.selectStore(PAGE.key, 'oh-app', 'kv');
    });
    await flush();
    expect(result.current.recordsPage).not.toBeNull();

    const readsBefore = readIndexedDbRecords.mock.calls.length;
    act(() => {
      result.current.deleteRecord('{"n":1}');
    });
    await flush();
    expect(deleteIndexedDbRecord).toHaveBeenCalledWith(42, 0, 'oh-app', 'kv', '{"n":1}', SCOPE.origin);
    expect(readIndexedDbRecords.mock.calls.length).toBe(readsBefore + 1);
    expect(result.current.mutationFailed).toBe(false);

    const [database] = result.current.databases ?? [];
    act(() => {
      result.current.clearStore(database, 'kv');
    });
    await flush();
    expect(clearIndexedDbStore).toHaveBeenCalledWith(42, 0, 'oh-app', 'kv', SCOPE.origin);
    expect(readIndexedDbRecords.mock.calls.length).toBe(readsBefore + 2);
  });

  it('scopes reads to a selected index and prunes it when the schema drops it', async () => {
    const { listIndexedDb, readIndexedDbRecords } = installHost();
    listIndexedDb.mockImplementation(() =>
      Promise.resolve([
        {
          name: 'oh-app',
          version: 1,
          objectStores: [{ name: 'orders', keyPath: 'id', autoIncrement: false, indexNames: ['by-user'] }],
        },
      ]),
    );
    const { result } = renderHook(() => useIdbBrowser(ROSTER, ROSTER, true));

    await flush();
    act(() => {
      result.current.selectStore(PAGE.key, 'oh-app', 'orders');
    });
    await flush();
    act(() => {
      result.current.setPage(1);
    });
    await flush();
    act(() => {
      result.current.setIndex('by-user');
    });
    await flush();
    // The index change resets the page and the read carries the index.
    expect(result.current.index).toBe('by-user');
    expect(result.current.page).toBe(0);
    expect(readIndexedDbRecords.mock.calls.at(-1)).toEqual([42, 0, 'oh-app', 'orders', 0, 50, 'by-user', SCOPE.origin]);

    // A re-list that drops the index falls back to the primary cursor.
    listIndexedDb.mockImplementation(() =>
      Promise.resolve([
        {
          name: 'oh-app',
          version: 2,
          objectStores: [{ name: 'orders', keyPath: 'id', autoIncrement: false, indexNames: [] }],
        },
      ]),
    );
    await flush(5_000);
    await flush();
    expect(result.current.index).toBeNull();
    expect(readIndexedDbRecords.mock.calls.at(-1)).toEqual([42, 0, 'oh-app', 'orders', 0, 50, undefined, SCOPE.origin]);
  });

  it('flags a failed delete and re-lists after a database delete', async () => {
    const { listIndexedDb, deleteIndexedDbRecord, deleteIndexedDbDatabase } = installHost();
    deleteIndexedDbRecord.mockImplementation(() => Promise.resolve(false));
    const { result } = renderHook(() => useIdbBrowser(ROSTER, ROSTER, true));

    await flush();
    act(() => {
      result.current.selectStore(PAGE.key, 'oh-app', 'kv');
    });
    await flush();

    act(() => {
      result.current.deleteRecord('{"n":1}');
    });
    await flush();
    expect(result.current.mutationFailed).toBe(true);

    const listsBefore = listIndexedDb.mock.calls.length;
    const [database] = result.current.databases ?? [];
    act(() => {
      result.current.deleteDatabase(database);
    });
    await flush();
    expect(deleteIndexedDbDatabase).toHaveBeenCalledWith(42, 0, 'oh-app', SCOPE.origin);
    expect(listIndexedDb.mock.calls.length).toBe(listsBefore + 1);
    expect(result.current.mutationFailed).toBe(false);
  });

  it('drops the selection when a re-list no longer has the store', async () => {
    const { listIndexedDb } = installHost();
    const { result } = renderHook(() => useIdbBrowser(ROSTER, ROSTER, true));

    await flush();
    act(() => {
      result.current.selectStore(PAGE.key, 'oh-app', 'kv');
    });
    await flush();
    expect(result.current.selection).toEqual({ store: PAGE, database: 'oh-app', objectStore: 'kv' });

    listIndexedDb.mockImplementation(() => Promise.resolve([]));
    await flush(5000);
    expect(result.current.selection).toBeNull();
  });
});

describe('useIdbBrowser across the page’s stores', () => {
  it('lists every listed store’s databases as one list, each keeping its store, and counts every store', async () => {
    installHost();
    const { result, rerender } = renderHook(
      ({ listed }: { listed: typeof TWO_STORES }) => useIdbBrowser(TWO_STORES, listed, true),
      { initialProps: { listed: TWO_STORES } },
    );

    await flush();
    await flush();
    // Two stores hold a database of one name — two rows.
    expect(result.current.databases?.map((db) => [db.name, db.store.key])).toEqual([
      ['oh-app', PAGE.key],
      ['oh-app', NESTED.key],
    ]);
    expect([...result.current.counts]).toEqual([
      [PAGE.key, 1],
      [NESTED.key, 1],
    ]);

    // Narrowed to the page: one row, and the menu still counts both.
    rerender({ listed: PAGE_ALONE });
    expect(result.current.databases?.map((db) => db.store.key)).toEqual([PAGE.key]);
    expect(result.current.counts.get(NESTED.key)).toBe(1);
  });

  it('reads an opened object store through its own store’s frame, and deletes there', async () => {
    const { readIndexedDbRecords, deleteIndexedDbRecord, clearIndexedDbStore, deleteIndexedDbDatabase } = installHost();
    const { result } = renderHook(() => useIdbBrowser(TWO_STORES, TWO_STORES, true));

    await flush();
    act(() => {
      result.current.selectStore(NESTED.key, 'oh-app', 'kv');
    });
    await flush();
    expect(result.current.selection?.store).toBe(NESTED);
    expect(readIndexedDbRecords).toHaveBeenLastCalledWith(42, 8, 'oh-app', 'kv', 0, 50, undefined, NESTED_SCOPE.origin);

    act(() => {
      result.current.deleteRecord('{"n":1}');
    });
    await flush();
    expect(deleteIndexedDbRecord).toHaveBeenLastCalledWith(42, 8, 'oh-app', 'kv', '{"n":1}', NESTED_SCOPE.origin);

    // A row's clear and delete go to the row's store, whatever is opened.
    const [pageDb, nestedDb] = result.current.databases ?? [];
    act(() => {
      result.current.clearStore(pageDb, 'kv');
    });
    await flush();
    expect(clearIndexedDbStore).toHaveBeenLastCalledWith(42, 0, 'oh-app', 'kv', SCOPE.origin);
    act(() => {
      result.current.deleteDatabase(nestedDb);
    });
    await flush();
    expect(deleteIndexedDbDatabase).toHaveBeenLastCalledWith(42, 8, 'oh-app', NESTED_SCOPE.origin);
  });

  it('never shows one store’s records under another store’s object store of the same name', async () => {
    const { readIndexedDbRecords } = installHost();
    const { result } = renderHook(() => useIdbBrowser(TWO_STORES, TWO_STORES, true));

    await flush();
    act(() => {
      result.current.selectStore(PAGE.key, 'oh-app', 'kv');
    });
    await flush();
    expect(result.current.recordsPage).not.toBeNull();

    // The same names in the other store: its page is in flight, not the old one.
    let land: (page: IdbRecordsPage) => void = () => {};
    readIndexedDbRecords.mockImplementation(
      () =>
        new Promise<IdbRecordsPage>((resolve) => {
          land = resolve;
        }),
    );
    act(() => {
      result.current.selectStore(NESTED.key, 'oh-app', 'kv');
    });
    expect(result.current.selection?.store).toBe(NESTED);
    expect(result.current.recordsPage).toBeNull();

    await act(async () => {
      land({ records: [{ keyPreview: '9', primaryKeyPreview: '9', valuePreview: '{id: 9}' }], truncated: false });
    });
    expect(result.current.recordsPage?.records[0]?.keyPreview).toBe('9');
  });

  it('closes an opened object store whose store is no longer listed', async () => {
    installHost();
    const { result, rerender } = renderHook(
      ({ listed }: { listed: typeof TWO_STORES }) => useIdbBrowser(TWO_STORES, listed, true),
      { initialProps: { listed: TWO_STORES } },
    );

    await flush();
    act(() => {
      result.current.selectStore(NESTED.key, 'oh-app', 'kv');
    });
    await flush();
    expect(result.current.selection).not.toBeNull();

    rerender({ listed: PAGE_ALONE });
    await flush();
    expect(result.current.selection).toBeNull();
  });

  it('clears what is listed — every listed store’s databases, and no other’s', async () => {
    const { deleteIndexedDbDatabase, listIndexedDb } = installHost();
    listIndexedDb.mockImplementation((_tabId, frameId) =>
      Promise.resolve([{ ...structuredClone(IDB_DB), name: frameId === 0 ? 'oh-app' : 'oh-nested' }]),
    );
    const { result, rerender } = renderHook(
      ({ listed }: { listed: typeof TWO_STORES }) => useIdbBrowser(TWO_STORES, listed, true),
      { initialProps: { listed: PAGE_ALONE } },
    );

    await flush();
    let ok = false;
    await act(async () => {
      ok = await result.current.clearListed();
    });
    expect(ok).toBe(true);
    expect(deleteIndexedDbDatabase.mock.calls).toEqual([[42, 0, 'oh-app', SCOPE.origin]]);

    // One blocked delete fails the sweep; the rest still go.
    rerender({ listed: TWO_STORES });
    deleteIndexedDbDatabase.mockClear();
    deleteIndexedDbDatabase.mockImplementation((_tabId, frameId) => Promise.resolve(frameId !== 0));
    await act(async () => {
      ok = await result.current.clearListed();
    });
    expect(ok).toBe(false);
    expect(deleteIndexedDbDatabase.mock.calls).toEqual([
      [42, 0, 'oh-app', SCOPE.origin],
      [42, 8, 'oh-nested', NESTED_SCOPE.origin],
    ]);
    expect(result.current.mutationFailed).toBe(true);
  });

  it('is unreadable only when no listed store could be read', async () => {
    const { listIndexedDb } = installHost();
    listIndexedDb.mockImplementation((_tabId, frameId) =>
      Promise.resolve(frameId === 0 ? null : [structuredClone(IDB_DB)]),
    );
    const { result, rerender } = renderHook(
      ({ listed }: { listed: typeof TWO_STORES }) => useIdbBrowser(TWO_STORES, listed, true),
      { initialProps: { listed: TWO_STORES } },
    );

    await flush();
    await flush();
    expect(result.current.unreadable).toBe(false);
    expect(result.current.databases?.map((db) => db.store.key)).toEqual([NESTED.key]);

    rerender({ listed: PAGE_ALONE });
    expect(result.current.unreadable).toBe(true);
    expect(result.current.databases).toEqual([]);
  });
});

describe('useCacheBrowser poll stability', () => {
  it('does nothing while inactive', async () => {
    const { listCaches, readCacheEntries } = installHost();
    renderHook(() => useCacheBrowser(ROSTER, ROSTER, false));

    await flush(15_000);
    expect(listCaches).not.toHaveBeenCalled();
    expect(readCacheEntries).not.toHaveBeenCalled();
  });

  it('keeps state identities across unchanged re-lists and re-reads', async () => {
    const { listCaches, readCacheEntries } = installHost();
    const { result } = renderHook(() => useCacheBrowser(ROSTER, ROSTER, true));

    await flush();
    await flush();
    const caches = result.current.caches;
    expect(caches).toEqual([{ name: 'oh-assets-v1', store: PAGE }]);

    act(() => {
      result.current.selectCache(PAGE.key, 'oh-assets-v1');
    });
    await flush();
    const page = result.current.entriesPage;
    expect(page).not.toBeNull();

    // Two poll ticks (5s each) return fresh-but-equal data — identities
    // must hold, and reads must be one per tick, not a reset storm.
    const listsBefore = listCaches.mock.calls.length;
    const readsBefore = readCacheEntries.mock.calls.length;
    await flush(10_000);
    expect(result.current.caches).toBe(caches);
    expect(result.current.entriesPage).toBe(page);
    expect(listCaches.mock.calls.length).toBe(listsBefore + 2);
    expect(readCacheEntries.mock.calls.length).toBe(readsBefore + 2);
  });

  it('adopts a re-read whose only change is a response-metadata column', async () => {
    const { readCacheEntries } = installHost();
    const { result } = renderHook(() => useCacheBrowser(ROSTER, ROSTER, true));

    await flush();
    act(() => {
      result.current.selectCache(PAGE.key, 'oh-assets-v1');
    });
    await flush();
    const page = result.current.entriesPage;
    expect(page?.entries[0]?.contentLength).toBe(128);

    const grown = structuredClone(CACHE_PAGE);
    grown.entries = [{ ...grown.entries[0], contentLength: 256 }];
    readCacheEntries.mockImplementation(() => Promise.resolve(structuredClone(grown)));
    await flush(5000);
    expect(result.current.entriesPage).not.toBe(page);
    expect(result.current.entriesPage?.entries[0]?.contentLength).toBe(256);
  });

  it('is unreadable once the one listed store’s first read fails, and keeps the last list on later failures', async () => {
    const { listCaches } = installHost();
    listCaches.mockImplementation(() => Promise.resolve(null));
    const { result } = renderHook(() => useCacheBrowser(ROSTER, ROSTER, true));

    expect(result.current.caches).toBeNull();
    await flush();
    await flush();
    expect(result.current.caches).toEqual([]);
    expect(result.current.unreadable).toBe(true);

    listCaches.mockImplementation(() => Promise.resolve(structuredClone(CACHE_LIST)));
    await flush(5000);
    expect(result.current.unreadable).toBe(false);
    const caches = result.current.caches;
    expect(caches).toHaveLength(1);

    listCaches.mockImplementation(() => Promise.resolve(null));
    await flush(5000);
    expect(result.current.caches).toEqual(caches);
    expect(result.current.unreadable).toBe(false);
  });

  it('drops the selection when a re-list no longer has the cache', async () => {
    const { listCaches, readCacheEntries } = installHost();
    const { result } = renderHook(() => useCacheBrowser(ROSTER, ROSTER, true));

    await flush();
    act(() => {
      result.current.selectCache(PAGE.key, 'oh-assets-v1');
    });
    await flush();
    expect(readCacheEntries).toHaveBeenCalledWith(42, 0, 'oh-assets-v1', 0, 50, SCOPE.origin);
    expect(result.current.selection).toEqual({ store: PAGE, cache: 'oh-assets-v1' });

    listCaches.mockImplementation(() => Promise.resolve([]));
    await flush(5000);
    expect(result.current.selection).toBeNull();
    expect(result.current.page).toBe(0);
  });

  it('coalesces a cache invalidation burst into one refetch pass, ignoring the idb kind', async () => {
    const { listCaches, readCacheEntries, pushInvalidation } = installHost();
    const { result } = renderHook(() => useCacheBrowser(ROSTER, ROSTER, true));

    await flush();
    act(() => {
      result.current.selectCache(PAGE.key, 'oh-assets-v1');
    });
    await flush();
    const caches = result.current.caches;
    const page = result.current.entriesPage;
    expect(page).not.toBeNull();

    const listsBefore = listCaches.mock.calls.length;
    const readsBefore = readCacheEntries.mock.calls.length;
    act(() => {
      pushInvalidation('cachestorage');
      pushInvalidation('cachestorage');
      pushInvalidation('indexeddb');
    });
    await flush(300);
    expect(listCaches.mock.calls.length).toBe(listsBefore + 1);
    expect(readCacheEntries.mock.calls.length).toBe(readsBefore + 1);
    expect(result.current.caches).toBe(caches);
    expect(result.current.entriesPage).toBe(page);
  });

  it('routes deletes through the host and refetches via the same read path', async () => {
    const { listCaches, readCacheEntries, deleteCache, deleteCacheEntry } = installHost();
    const { result } = renderHook(() => useCacheBrowser(ROSTER, ROSTER, true));

    await flush();
    act(() => {
      result.current.selectCache(PAGE.key, 'oh-assets-v1');
    });
    await flush();
    expect(result.current.entriesPage).not.toBeNull();

    const readsBefore = readCacheEntries.mock.calls.length;
    act(() => {
      result.current.deleteEntry('https://openheaders.io/asset-0.js', 'GET');
    });
    await flush();
    expect(deleteCacheEntry).toHaveBeenCalledWith(
      42,
      0,
      'oh-assets-v1',
      'https://openheaders.io/asset-0.js',
      'GET',
      SCOPE.origin,
    );
    expect(readCacheEntries.mock.calls.length).toBe(readsBefore + 1);
    expect(result.current.mutationFailed).toBe(false);

    const listsBefore = listCaches.mock.calls.length;
    const [target] = result.current.caches ?? [];
    act(() => {
      result.current.deleteCache(target);
    });
    await flush();
    expect(deleteCache).toHaveBeenCalledWith(42, 0, 'oh-assets-v1', SCOPE.origin);
    expect(listCaches.mock.calls.length).toBe(listsBefore + 1);
  });

  it('lists two stores’ caches of one name as two rows, opens each through its own frame and deletes there', async () => {
    const { readCacheEntries, deleteCache, deleteCacheEntry } = installHost();
    const { result, rerender } = renderHook(
      ({ listed }: { listed: typeof TWO_STORES }) => useCacheBrowser(TWO_STORES, listed, true),
      { initialProps: { listed: TWO_STORES } },
    );

    await flush();
    await flush();
    expect(result.current.caches?.map((c) => [c.name, c.store.key])).toEqual([
      ['oh-assets-v1', PAGE.key],
      ['oh-assets-v1', NESTED.key],
    ]);
    expect([...result.current.counts]).toEqual([
      [PAGE.key, 1],
      [NESTED.key, 1],
    ]);

    act(() => {
      result.current.selectCache(NESTED.key, 'oh-assets-v1');
    });
    await flush();
    expect(result.current.selection?.store).toBe(NESTED);
    expect(readCacheEntries).toHaveBeenLastCalledWith(42, 8, 'oh-assets-v1', 0, 50, NESTED_SCOPE.origin);
    act(() => {
      result.current.deleteEntry('https://openheaders.io/asset-0.js', 'GET');
    });
    await flush();
    expect(deleteCacheEntry).toHaveBeenLastCalledWith(
      42,
      8,
      'oh-assets-v1',
      'https://openheaders.io/asset-0.js',
      'GET',
      NESTED_SCOPE.origin,
    );

    const [pageCache] = result.current.caches ?? [];
    act(() => {
      result.current.deleteCache(pageCache);
    });
    await flush();
    expect(deleteCache).toHaveBeenLastCalledWith(42, 0, 'oh-assets-v1', SCOPE.origin);

    // Its store unticked, the opened cache closes; the sweep clears what is listed.
    rerender({ listed: PAGE_ALONE });
    await flush();
    expect(result.current.selection).toBeNull();
    deleteCache.mockClear();
    await act(async () => {
      await result.current.clearListed();
    });
    expect(deleteCache.mock.calls).toEqual([[42, 0, 'oh-assets-v1', SCOPE.origin]]);
  });

  it('flags a failed delete', async () => {
    const { deleteCacheEntry } = installHost();
    deleteCacheEntry.mockImplementation(() => Promise.resolve(false));
    const { result } = renderHook(() => useCacheBrowser(ROSTER, ROSTER, true));

    await flush();
    act(() => {
      result.current.selectCache(PAGE.key, 'oh-assets-v1');
    });
    await flush();

    act(() => {
      result.current.deleteEntry('https://openheaders.io/asset-0.js', 'GET');
    });
    await flush();
    expect(result.current.mutationFailed).toBe(true);
  });
});

/** What the nested store uses — apart from the page's, under one origin. */
const NESTED_QUOTA: StorageQuota = { usage: 2297, quota: 10_737_420_537 };

describe('useStorageUsage — the page’s stores as one set', () => {
  it('does nothing while inactive', async () => {
    const { readQuota } = installHost();
    renderHook(() => useStorageUsage(ROSTER, ROSTER, false));

    await flush(30_000);
    expect(readQuota).not.toHaveBeenCalled();
  });

  it('keeps the list identity across fresh-but-equal polls', async () => {
    const { readQuota } = installHost();
    const { result } = renderHook(() => useStorageUsage(ROSTER, ROSTER, true));

    expect(result.current.stores).toBeNull();
    await flush();
    await flush();
    const stores = result.current.stores;
    expect(stores).toEqual([{ store: PAGE, quota: QUOTA }]);

    // Two poll ticks (10s each) return fresh-but-equal data — the
    // identity must hold and reads must be one per tick.
    const readsBefore = readQuota.mock.calls.length;
    await flush(20_000);
    expect(result.current.stores).toBe(stores);
    expect(readQuota.mock.calls.length).toBe(readsBefore + 2);
  });

  it('adopts a poll whose only change is the override flag', async () => {
    const { readQuota } = installHost();
    const { result } = renderHook(() => useStorageUsage(ROSTER, ROSTER, true));

    await flush();
    await flush();
    const stores = result.current.stores;
    expect(stores).not.toBeNull();

    readQuota.mockImplementation(() => Promise.resolve({ ...structuredClone(QUOTA), overrideActive: true }));
    await flush(10_000);
    expect(result.current.stores).not.toBe(stores);
    expect(result.current.stores?.[0].quota.overrideActive).toBe(true);
  });

  it('lists each listed store’s usage with its store, and counts every store of the roster', async () => {
    const { readQuota } = installHost();
    readQuota.mockImplementation((_tabId, frameId) =>
      Promise.resolve(structuredClone(frameId === NESTED.scope.frameId ? NESTED_QUOTA : QUOTA)),
    );
    const { result, rerender } = renderHook(
      ({ listed }: { listed: typeof TWO_STORES }) => useStorageUsage(TWO_STORES, listed, true),
      { initialProps: { listed: TWO_STORES } },
    );

    await flush();
    await flush();
    expect(result.current.stores).toEqual([
      { store: TWO_STORES[0], quota: QUOTA },
      { store: NESTED, quota: NESTED_QUOTA },
    ]);
    expect([...result.current.counts]).toEqual([
      [TWO_STORES[0].key, 4096],
      [NESTED.key, 2297],
    ]);

    // A store unticked leaves the list; the menu still says what it uses.
    rerender({ listed: PAGE_ALONE });
    expect(result.current.stores).toEqual([{ store: TWO_STORES[0], quota: QUOTA }]);
    expect(result.current.counts.get(NESTED.key)).toBe(2297);
  });

  it('leaves a store whose usage cannot be read out of the list, and says so when none can be', async () => {
    const { readQuota } = installHost();
    readQuota.mockImplementation((_tabId, frameId) =>
      Promise.resolve(frameId === NESTED.scope.frameId ? null : structuredClone(QUOTA)),
    );
    const { result } = renderHook(() => useStorageUsage(TWO_STORES, TWO_STORES, true));

    await flush();
    await flush();
    expect(result.current.stores).toEqual([{ store: TWO_STORES[0], quota: QUOTA }]);
    expect(result.current.unreadable).toBe(false);

    readQuota.mockImplementation(() => Promise.resolve(null));
    await flush(10_000);
    // A later failure keeps the last figure of a store that was read.
    expect(result.current.stores).toEqual([{ store: TWO_STORES[0], quota: QUOTA }]);
    expect(result.current.unreadable).toBe(false);
  });

  it('is unreadable when no listed store’s usage has ever been read', async () => {
    const { readQuota } = installHost();
    readQuota.mockImplementation(() => Promise.resolve(null));
    const { result } = renderHook(() => useStorageUsage(TWO_STORES, TWO_STORES, true));

    await flush();
    await flush();
    expect(result.current.stores).toEqual([]);
    expect(result.current.unreadable).toBe(true);

    readQuota.mockImplementation(() => Promise.resolve(structuredClone(QUOTA)));
    await flush(10_000);
    expect(result.current.stores).toHaveLength(2);
    expect(result.current.unreadable).toBe(false);
  });

  it('clears every listed store through its own frame, then re-reads through the same read path', async () => {
    const { readQuota, clearSiteData } = installHost();
    const { result, rerender } = renderHook(
      ({ listed }: { listed: typeof TWO_STORES }) => useStorageUsage(TWO_STORES, listed, true),
      { initialProps: { listed: TWO_STORES } },
    );

    await flush();
    await flush();
    const readsBefore = readQuota.mock.calls.length;
    act(() => {
      result.current.clearListed();
    });
    await flush();
    expect(clearSiteData.mock.calls).toEqual([
      [42, 0, undefined, SCOPE.origin],
      [42, NESTED.scope.frameId, undefined, NESTED.scope.origin],
    ]);
    expect(readQuota.mock.calls.length).toBe(readsBefore + TWO_STORES.length);
    expect(result.current.clearFailed).toBe(false);
    expect(result.current.clearSucceeded).toBe(true);

    // A store that is not listed is not cleared; a types subset threads
    // through the seam untouched.
    clearSiteData.mockClear();
    rerender({ listed: PAGE_ALONE });
    act(() => {
      result.current.clearListed(['cacheStorage', 'cookies']);
    });
    await flush();
    expect(clearSiteData.mock.calls).toEqual([[42, 0, ['cacheStorage', 'cookies'], SCOPE.origin]]);
  });

  it('flags a failed clear when one listed store’s clear fails, and still clears the others', async () => {
    const { clearSiteData } = installHost();
    clearSiteData.mockImplementation((_tabId, frameId) => Promise.resolve(frameId !== 0));
    const { result } = renderHook(() => useStorageUsage(TWO_STORES, TWO_STORES, true));

    await flush();
    act(() => {
      result.current.clearListed();
    });
    await flush();
    expect(clearSiteData).toHaveBeenCalledTimes(2);
    expect(result.current.clearFailed).toBe(true);
    expect(result.current.clearSucceeded).toBe(false);
  });

  it('routes a quota override to the store it is for, and re-reads through the same read path', async () => {
    const { readQuota, setQuotaOverride } = installHost();
    const { result } = renderHook(() => useStorageUsage(ROSTER, ROSTER, true));

    await flush();
    await flush();
    const readsBefore = readQuota.mock.calls.length;
    act(() => {
      result.current.setQuotaOverride(PAGE, 20_000_000);
    });
    await flush();
    expect(setQuotaOverride).toHaveBeenCalledWith(42, 0, 20_000_000, SCOPE.origin);
    expect(readQuota.mock.calls.length).toBe(readsBefore + 1);
    expect(result.current.overrideFailedStore).toBeNull();

    act(() => {
      result.current.setQuotaOverride(PAGE, null);
    });
    await flush();
    expect(setQuotaOverride).toHaveBeenCalledWith(42, 0, null, SCOPE.origin);
  });

  it('holds a failed override with its store, until that store’s next one succeeds', async () => {
    const { setQuotaOverride } = installHost();
    setQuotaOverride.mockImplementation(() => Promise.resolve(false));
    const { result } = renderHook(() => useStorageUsage(TWO_STORES, TWO_STORES, true));

    await flush();
    act(() => {
      result.current.setQuotaOverride(NESTED, 20_000_000);
    });
    await flush();
    expect(setQuotaOverride).toHaveBeenCalledWith(42, NESTED.scope.frameId, 20_000_000, NESTED.scope.origin);
    expect(result.current.overrideFailedStore).toBe(NESTED.key);

    // Another store's success does not answer for it.
    setQuotaOverride.mockImplementation(() => Promise.resolve(true));
    act(() => {
      result.current.setQuotaOverride(TWO_STORES[0], 20_000_000);
    });
    await flush();
    expect(result.current.overrideFailedStore).toBe(NESTED.key);

    act(() => {
      result.current.setQuotaOverride(NESTED, null);
    });
    await flush();
    expect(result.current.overrideFailedStore).toBeNull();
  });
});
