/**
 * One store's clear-site-data — the injected func runs against stubbed
 * stores (fake-indexeddb for real IndexedDB semantics: a delete blocked
 * by a connection the page holds); the RPC surface is exercised over the
 * mocked `chrome.scripting` and the cookie jar's own clear.
 */

import type { SiteDataTypeWire } from '@openheaders/core/bridge';
import { IDBFactory } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearSiteData } from '@/background/modules/storage-inspector/site-data';
import { clearStoreInPage } from '@/background/modules/storage-inspector/standard-plane-site-data';

const executeScriptSpy = (): ReturnType<typeof vi.fn> =>
  chrome.scripting.executeScript as unknown as ReturnType<typeof vi.fn>;
const getFrameSpy = (): ReturnType<typeof vi.fn> =>
  chrome.webNavigation.getFrame as unknown as ReturnType<typeof vi.fn>;
const cookiesGetAllSpy = (): ReturnType<typeof vi.fn> => chrome.cookies.getAll as unknown as ReturnType<typeof vi.fn>;

function areaOf(seed: Record<string, string>): { area: Storage; held: Record<string, string> } {
  const held = { ...seed };
  const area = {
    clear: () => {
      for (const key of Object.keys(held)) delete held[key];
    },
  } as unknown as Storage;
  return { area, held };
}

function installWindow(local: Storage, session: Storage): void {
  Object.defineProperty(globalThis, 'window', {
    value: { localStorage: local, sessionStorage: session },
    configurable: true,
    writable: true,
  });
}

function installCaches(names: string[]): Set<string> {
  const store = new Set(names);
  Object.defineProperty(globalThis, 'caches', {
    value: { keys: () => Promise.resolve([...store]), delete: (name: string) => Promise.resolve(store.delete(name)) },
    configurable: true,
    writable: true,
  });
  return store;
}

function installServiceWorkers(unregister: Array<() => Promise<boolean>>): void {
  Object.defineProperty(globalThis, 'navigator', {
    value: {
      serviceWorker: { getRegistrations: () => Promise.resolve(unregister.map((run) => ({ unregister: run }))) },
    },
    configurable: true,
    writable: true,
  });
}

function seedDb(name: string, records: number): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(name, 1);
    open.onupgradeneeded = () => open.result.createObjectStore('kv');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('kv', 'readwrite');
      for (let i = 0; i < records; i++) tx.objectStore('kv').put({ i }, `key-${i}`);
      tx.oncomplete = () => resolve(db);
      tx.onerror = () => reject(tx.error);
    };
  });
}

async function databaseNames(): Promise<string[]> {
  return (await indexedDB.databases()).map((info) => info.name ?? '').sort();
}

function countRecords(db: IDBDatabase): Promise<number> {
  return new Promise((resolve, reject) => {
    const request = db.transaction('kv').objectStore('kv').count();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

beforeEach(() => {
  Object.defineProperty(globalThis, 'indexedDB', { value: new IDBFactory(), configurable: true, writable: true });
});

afterEach(() => {
  for (const name of ['window', 'caches', 'navigator']) Reflect.deleteProperty(globalThis, name);
});

describe('clearStoreInPage', () => {
  it('clears the kinds asked and leaves the others', async () => {
    const local = areaOf({ token: 'a' });
    const session = areaOf({ step: '2' });
    installWindow(local.area, session.area);

    expect(await clearStoreInPage(['localStorage'])).toEqual({ ok: true });
    expect(local.held).toEqual({});
    expect(session.held).toEqual({ step: '2' });

    expect(await clearStoreInPage(['sessionStorage'])).toEqual({ ok: true });
    expect(session.held).toEqual({});
  });

  it('deletes every database of the store', async () => {
    (await seedDb('orders', 3)).close();
    (await seedDb('drafts', 1)).close();

    expect(await clearStoreInPage(['indexedDB'])).toEqual({ ok: true });
    expect(await databaseNames()).toEqual([]);
  });

  it('empties a database the page holds open, and the database goes once the page lets go', async () => {
    const held = await seedDb('orders', 3);

    expect(await clearStoreInPage(['indexedDB'])).toEqual({ ok: true });
    expect(await countRecords(held)).toBe(0);

    held.close();
    await vi.waitFor(async () => expect(await databaseNames()).toEqual([]));
  });

  it('fails where the frame cannot list its databases', async () => {
    Object.defineProperty(globalThis, 'indexedDB', { value: {}, configurable: true, writable: true });
    expect(await clearStoreInPage(['indexedDB'])).toEqual({ ok: false });
  });

  it('deletes every cache; a frame with no Cache Storage holds none to clear', async () => {
    const store = installCaches(['assets-v1', 'assets-v2']);
    expect(await clearStoreInPage(['cacheStorage'])).toEqual({ ok: true });
    expect([...store]).toEqual([]);

    Reflect.deleteProperty(globalThis, 'caches');
    expect(await clearStoreInPage(['cacheStorage'])).toEqual({ ok: true });
  });

  it('unregisters every service worker, and a refused one fails the clear', async () => {
    const first = vi.fn(() => Promise.resolve(true));
    const second = vi.fn(() => Promise.resolve(true));
    installServiceWorkers([first, second]);
    expect(await clearStoreInPage(['serviceWorkers'])).toEqual({ ok: true });
    expect(first).toHaveBeenCalledTimes(1);
    expect(second).toHaveBeenCalledTimes(1);

    installServiceWorkers([() => Promise.resolve(false)]);
    expect(await clearStoreInPage(['serviceWorkers'])).toEqual({ ok: false });

    // Outside a secure context there is no registry, so nothing to clear.
    Object.defineProperty(globalThis, 'navigator', { value: {}, configurable: true, writable: true });
    expect(await clearStoreInPage(['serviceWorkers'])).toEqual({ ok: true });
  });

  it('fails on a store that refuses, and still clears the kinds after it', async () => {
    const refusing = {
      clear: () => {
        throw new DOMException('denied', 'SecurityError');
      },
    } as unknown as Storage;
    installWindow(refusing, areaOf({}).area);
    const store = installCaches(['assets-v1']);

    expect(await clearStoreInPage(['localStorage', 'cacheStorage'])).toEqual({ ok: false });
    expect([...store]).toEqual([]);
  });
});

describe('clearSiteData', () => {
  beforeEach(() => {
    executeScriptSpy().mockReset();
    executeScriptSpy().mockResolvedValue([{ result: { ok: true } }]);
    getFrameSpy().mockReset();
    getFrameSpy().mockResolvedValue({ url: 'https://app.openheaders.io/dashboard' });
    cookiesGetAllSpy().mockClear();
  });

  it('clears what lives in the store through ONE injection into its frame, and the cookies of the frame’s host', async () => {
    expect(await clearSiteData(1, 0)).toEqual({ ok: true });

    expect(executeScriptSpy()).toHaveBeenCalledTimes(1);
    const injection = executeScriptSpy().mock.calls[0][0];
    expect(injection.target).toEqual({ tabId: 1, frameIds: [0] });
    expect(injection.func).toBe(clearStoreInPage);
    expect(injection.args).toEqual([
      ['cacheStorage', 'indexedDB', 'localStorage', 'serviceWorkers', 'sessionStorage'],
      null,
    ]);
    expect(cookiesGetAllSpy().mock.calls.map(([details]) => details)).toEqual([
      { domain: 'app.openheaders.io' },
      { url: 'https://app.openheaders.io/dashboard' },
    ]);
  });

  it('clears a store embedded by another site in its own frame — the same way as any other', async () => {
    (chrome.cookies.getPartitionKey as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      partitionKey: { topLevelSite: 'https://openheaders.io', hasCrossSiteAncestor: true },
    });
    expect(await clearSiteData(1, 5, ['indexedDB', 'localStorage'])).toEqual({ ok: true });

    expect(executeScriptSpy().mock.calls[0][0].target).toEqual({ tabId: 1, frameIds: [5] });
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual([['indexedDB', 'localStorage'], null]);
    expect(chrome.browsingData.remove).not.toHaveBeenCalled();
  });

  it('never asks the browser’s by-origin clear', async () => {
    await clearSiteData(1, 0);
    expect(chrome.browsingData.remove).not.toHaveBeenCalled();
  });

  it('sends a cookies-only selection to the jar alone', async () => {
    expect(await clearSiteData(1, 0, ['cookies'])).toEqual({ ok: true });
    expect(executeScriptSpy()).not.toHaveBeenCalled();
    expect(cookiesGetAllSpy()).toHaveBeenCalled();
  });

  it('reads the cookies it clears under the page’s site too, where the browser says it', async () => {
    (chrome.cookies.getPartitionKey as unknown as ReturnType<typeof vi.fn>).mockResolvedValueOnce({
      partitionKey: { topLevelSite: 'https://openheaders.io', hasCrossSiteAncestor: false },
    });
    expect(await clearSiteData(1, 5, ['cookies'])).toEqual({ ok: true });

    expect(chrome.cookies.getPartitionKey).toHaveBeenLastCalledWith({ tabId: 1, frameId: 0 });
    const keyed = { partitionKey: { topLevelSite: 'https://openheaders.io' } };
    expect(cookiesGetAllSpy().mock.calls.map(([details]) => details)).toEqual([
      { domain: 'app.openheaders.io' },
      { domain: 'app.openheaders.io', ...keyed },
      { url: 'https://app.openheaders.io/dashboard' },
      { url: 'https://app.openheaders.io/dashboard', ...keyed },
    ]);
  });

  it('leaves the cookies alone when they are not asked for', async () => {
    expect(await clearSiteData(1, 0, ['sessionStorage'])).toEqual({ ok: true });
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual([['sessionStorage'], null]);
    expect(getFrameSpy()).not.toHaveBeenCalled();
    expect(cookiesGetAllSpy()).not.toHaveBeenCalled();
  });

  it('surfaces a frame that cannot be reached, or a leg the frame reports failed, as a failed clear', async () => {
    executeScriptSpy().mockRejectedValue(new Error('No frame with id'));
    expect(await clearSiteData(1, 0, ['localStorage'])).toEqual({ ok: false });

    executeScriptSpy().mockResolvedValue([{ result: { ok: false } }]);
    expect(await clearSiteData(1, 0, ['localStorage'])).toEqual({ ok: false });
  });

  it('fails the cookies leg when the frame’s address cannot be derived', async () => {
    getFrameSpy().mockResolvedValue(null);
    expect(await clearSiteData(1, 0, ['cookies'])).toEqual({ ok: false });
    expect(cookiesGetAllSpy()).not.toHaveBeenCalled();
  });

  it('narrows the clear to a provided types subset, dropping unknown entries', async () => {
    const withUnknown = ['cacheStorage', 'localStorage', 'passwords'] as ReadonlyArray<SiteDataTypeWire>;
    expect(await clearSiteData(1, 0, withUnknown)).toEqual({ ok: true });
    expect(executeScriptSpy().mock.calls[0][0].args).toEqual([['cacheStorage', 'localStorage'], null]);
  });

  it('fails a provided-but-empty selection without touching anything', async () => {
    expect(await clearSiteData(1, 0, [])).toEqual({ ok: false });
    const unknownOnly: ReadonlyArray<string> = ['passwords'];
    expect(await clearSiteData(1, 0, unknownOnly as ReadonlyArray<SiteDataTypeWire>)).toEqual({ ok: false });
    expect(executeScriptSpy()).not.toHaveBeenCalled();
    expect(cookiesGetAllSpy()).not.toHaveBeenCalled();
  });
});
