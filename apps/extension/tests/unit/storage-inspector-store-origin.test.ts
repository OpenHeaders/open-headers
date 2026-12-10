/**
 * A list's call names the store it is for. A frame is only how a store
 * is reached, and the page's own keeps its id when the tab goes to
 * another site — so each in-page function is handed the store's origin
 * and, in a frame that holds another by now, answers nothing and changes
 * nothing; the by-origin debugger tier is not asked for a store the
 * frame's origin no longer is.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  deleteCacheStorageCache,
  getCacheStorageEntries,
  listCacheStorageCaches,
} from '@/background/modules/storage-inspector/caches';
import {
  __resetStorageCdpAccessForTests,
  registerStorageCdpAccess,
} from '@/background/modules/storage-inspector/cdp-tier';
import { storeSecurityOrigin } from '@/background/modules/storage-inspector/frame-origin';
import { getStorageQuota, setQuotaOverride } from '@/background/modules/storage-inspector/quota';
import { clearSiteData } from '@/background/modules/storage-inspector/site-data';
import {
  deleteCacheInPage,
  listCachesInPage,
  readCacheEntriesInPage,
} from '@/background/modules/storage-inspector/standard-plane-caches';
import {
  clearIdbStoreInPage,
  clearIndexedDbStore,
  deleteIdbDatabaseInPage,
  deleteIdbRecordInPage,
  deleteIndexedDbDatabase,
  deleteIndexedDbRecord,
  getIndexedDbRecords,
  IDB_MAX_DATABASES,
  IDB_VALUE_PREVIEW_MAX,
  listIdbDatabasesInPage,
  listIndexedDbDatabases,
  readIdbRecordsInPage,
} from '@/background/modules/storage-inspector/standard-plane-idb';
import { readStorageEstimateInPage } from '@/background/modules/storage-inspector/standard-plane-quota';
import { clearStoreInPage } from '@/background/modules/storage-inspector/standard-plane-site-data';

const APP = 'https://app.openheaders.io';
const AUTH = 'https://auth.openheaders.io';

const executeScriptSpy = (): ReturnType<typeof vi.fn> =>
  chrome.scripting.executeScript as unknown as ReturnType<typeof vi.fn>;
const getFrameSpy = (): ReturnType<typeof vi.fn> =>
  chrome.webNavigation.getFrame as unknown as ReturnType<typeof vi.fn>;
const cookiesGetAllSpy = (): ReturnType<typeof vi.fn> => chrome.cookies.getAll as unknown as ReturnType<typeof vi.fn>;

/** The last injection's arguments. */
function injectedArgs(): unknown[] {
  return executeScriptSpy().mock.calls.at(-1)?.[0].args;
}

/** Stand a value in for a global for one run. `vi.unstubAllGlobals()`
 *  would take the suite setup's `chrome` with it. */
async function withGlobal(name: 'navigator' | 'window', value: unknown, run: () => Promise<void>): Promise<void> {
  const prev = Object.getOwnPropertyDescriptor(globalThis, name);
  Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
  try {
    await run();
  } finally {
    if (prev === undefined) Reflect.deleteProperty(globalThis, name);
    else Object.defineProperty(globalThis, name, prev);
  }
}

/** The debugger tier, attached: every command asked of it is kept. */
function attachDebugger(): string[] {
  const asked: string[] = [];
  registerStorageCdpAccess({
    isAttached: () => true,
    send: (_tabId, method) => {
      asked.push(method);
      return Promise.reject(new Error('not answered here'));
    },
    subscribeStorageUpdated: () => () => {},
    onDetach: () => () => {},
  });
  return asked;
}

beforeEach(() => {
  executeScriptSpy().mockReset();
  executeScriptSpy().mockResolvedValue([{ result: null }]);
  getFrameSpy().mockReset();
  getFrameSpy().mockResolvedValue({ url: `${APP}/dashboard` });
  cookiesGetAllSpy().mockClear();
});

afterEach(() => {
  __resetStorageCdpAccessForTests();
  vi.restoreAllMocks();
  Reflect.deleteProperty(globalThis, 'caches');
});

describe('in a frame that holds another origin by now', () => {
  it('the IndexedDB functions answer nothing and open nothing', async () => {
    const open = vi.spyOn(indexedDB, 'open');
    const deleteDatabase = vi.spyOn(indexedDB, 'deleteDatabase');

    expect(await listIdbDatabasesInPage(100, AUTH)).toEqual({ databases: null });
    expect(await readIdbRecordsInPage('oh-app', 'kv', 0, 50, 100, null, AUTH)).toEqual({
      records: null,
      truncated: false,
    });
    expect(await deleteIdbRecordInPage('oh-app', 'kv', '{"s":"k"}', AUTH)).toEqual({ ok: false });
    expect(await clearIdbStoreInPage('oh-app', 'kv', AUTH)).toEqual({ ok: false });
    expect(await deleteIdbDatabaseInPage('oh-app', AUTH)).toEqual({ ok: false });

    expect(open).not.toHaveBeenCalled();
    expect(deleteDatabase).not.toHaveBeenCalled();
  });

  it('the Cache Storage functions answer nothing and delete nothing', async () => {
    const held = new Set(['oh-assets']);
    const stub = {
      keys: vi.fn(() => Promise.resolve([...held])),
      has: vi.fn((name: string) => Promise.resolve(held.has(name))),
      delete: vi.fn((name: string) => Promise.resolve(held.delete(name))),
      open: vi.fn(),
    };
    Object.defineProperty(globalThis, 'caches', { value: stub, configurable: true, writable: true });

    expect(await listCachesInPage(100, AUTH)).toEqual({ caches: null });
    expect(await readCacheEntriesInPage('oh-assets', 0, 50, 512, AUTH)).toEqual({ entries: null, truncated: false });
    expect(await deleteCacheInPage('oh-assets', AUTH)).toEqual({ ok: false });
    expect(stub.keys).not.toHaveBeenCalled();
    expect(stub.open).not.toHaveBeenCalled();
    expect([...held]).toEqual(['oh-assets']);

    // Named for the frame's own origin, or for none, the frame answers.
    expect(await listCachesInPage(100, self.origin)).toEqual({ caches: [{ name: 'oh-assets' }] });
    expect(await deleteCacheInPage('oh-assets', null)).toEqual({ ok: true });
  });

  it('usage is not read and a clear empties nothing', async () => {
    const estimate = vi.fn(() => Promise.resolve({ usage: 1, quota: 2 }));
    await withGlobal('navigator', { storage: { estimate } }, async () => {
      expect(await readStorageEstimateInPage(AUTH)).toBeNull();
      expect(estimate).not.toHaveBeenCalled();
      expect(await readStorageEstimateInPage(null)).toEqual({ usage: 1, quota: 2 });
    });

    const local: Record<string, string> = { token: 'of-this-frame' };
    const clear = vi.fn(() => {
      delete local.token;
    });
    await withGlobal('window', { localStorage: { clear }, sessionStorage: { clear } }, async () => {
      expect(await clearStoreInPage(['localStorage', 'sessionStorage'], AUTH)).toEqual({ ok: false });
      expect(clear).not.toHaveBeenCalled();
      expect(local).toEqual({ token: 'of-this-frame' });

      expect(await clearStoreInPage(['localStorage'], self.origin)).toEqual({ ok: true });
      expect(local).toEqual({});
    });
  });
});

describe('the calls hand the store’s origin to the frame', () => {
  it('IndexedDB: the list, a page of records and the three deletes', async () => {
    await listIndexedDbDatabases(1, 0, AUTH);
    expect(injectedArgs()).toEqual([IDB_MAX_DATABASES, AUTH]);

    await getIndexedDbRecords(1, 0, 'oh-app', 'kv', 0, 50, undefined, AUTH);
    expect(injectedArgs()).toEqual(['oh-app', 'kv', 0, 50, IDB_VALUE_PREVIEW_MAX, null, AUTH]);

    expect(await deleteIndexedDbRecord(1, 0, 'oh-app', 'kv', '{"s":"k"}', AUTH)).toEqual({ ok: false });
    expect(injectedArgs()).toEqual(['oh-app', 'kv', '{"s":"k"}', AUTH]);

    expect(await clearIndexedDbStore(1, 0, 'oh-app', 'kv', AUTH)).toEqual({ ok: false });
    expect(injectedArgs()).toEqual(['oh-app', 'kv', AUTH]);

    expect(await deleteIndexedDbDatabase(1, 0, 'oh-app', AUTH)).toEqual({ ok: false });
    expect(injectedArgs()).toEqual(['oh-app', AUTH]);
  });

  it('a clear hands it to the frame and leaves the cookies of a host that is not the store’s', async () => {
    executeScriptSpy().mockResolvedValue([{ result: { ok: true } }]);

    // The frame holds the app's page; the clear is for the auth store.
    expect(await clearSiteData(1, 0, ['localStorage', 'cookies'], AUTH)).toEqual({ ok: false });
    expect(injectedArgs()).toEqual([['localStorage'], AUTH]);
    expect(cookiesGetAllSpy()).not.toHaveBeenCalled();

    // Named for the frame's own origin, the cookie leg runs.
    await clearSiteData(1, 0, ['cookies'], APP);
    expect(cookiesGetAllSpy()).toHaveBeenCalled();
  });
});

describe('the debugger tier reads by the frame’s origin of the moment', () => {
  it('addresses the frame’s origin for its own store and for a caller that names none', async () => {
    expect(await storeSecurityOrigin(1, 0, APP)).toBe(APP);
    expect(await storeSecurityOrigin(1, 0, null)).toBe(APP);
    expect(await storeSecurityOrigin(1, 0, AUTH)).toBeNull();
  });

  it('is not asked for a store the frame’s origin no longer is — the frame answers for itself', async () => {
    const asked = attachDebugger();

    await listCacheStorageCaches(1, 0, AUTH);
    expect(injectedArgs().at(-1)).toBe(AUTH);
    await getCacheStorageEntries(1, 0, 'oh-assets', 0, 50, AUTH);
    expect(injectedArgs().at(-1)).toBe(AUTH);
    await deleteCacheStorageCache(1, 0, 'oh-assets', AUTH);
    expect(injectedArgs()).toEqual(['oh-assets', AUTH]);
    await getStorageQuota(1, 0, AUTH);
    expect(injectedArgs()).toEqual([AUTH]);
    expect(await setQuotaOverride(1, 0, 20_000_000, AUTH)).toEqual({ ok: false });
    expect(asked).toEqual([]);

    // The same calls for the frame's own store go to the debugger first.
    await listCacheStorageCaches(1, 0, APP);
    await getStorageQuota(1, 0, APP);
    await setQuotaOverride(1, 0, 20_000_000, APP);
    expect(asked).toEqual([
      'CacheStorage.requestCacheNames',
      'Storage.getUsageAndQuota',
      'Storage.overrideQuotaForOrigin',
    ]);
  });
});
