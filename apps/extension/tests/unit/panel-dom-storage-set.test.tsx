// @vitest-environment jsdom
/**
 * The joined Local / Session storage list — the page's stores listed
 * and chosen (`useStorageScopes`, `useStoreScope`) and one DOM storage
 * area read across them as one set (`useDomStorageSet`).
 *
 * Every re-list and every read returns FRESH objects from the RPC; the
 * hooks compare them structurally, so an unchanged page neither
 * re-renders nor restarts a read loop.
 */

import type { HostNavigation } from '@openheaders/core/navigation';
import { setHostNavigation } from '@openheaders/core/navigation';
import { subscribeDomStorageWrites } from '@openheaders/ui/panel/data/storage/dom-storage-write-notifier';
import { type StoredDomEntry, useDomStorageSet } from '@openheaders/ui/panel/data/storage/use-dom-storage-set';
import { useStorageScopes } from '@openheaders/ui/panel/data/storage/use-storage-scopes';
import { useStoreScope } from '@openheaders/ui/panel/data/storage/use-store-scope';
import type {
  DomStorageArea,
  DomStorageFullValue,
  DomStorageSnapshot,
  StorageInspectorHost,
  StorageScope,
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

const APP = 'https://app.openheaders.io';
const AUTH = 'https://auth.openheaders.io';
const EMBEDDED = { topLevelSite: 'https://openheaders.io', crossSite: true };
const SAME_SITE = { topLevelSite: 'https://openheaders.io', crossSite: false };

const PAGE_SCOPE: StorageScope = { frameId: 0, origin: APP, url: `${APP}/`, isMainFrame: true, partition: SAME_SITE };
const AUTH_SCOPE: StorageScope = {
  frameId: 4,
  origin: AUTH,
  url: `${AUTH}/silent`,
  isMainFrame: false,
  partition: SAME_SITE,
};
/** The page's own origin again, inside another site's frame — a store of its own. */
const NESTED_SCOPE: StorageScope = {
  frameId: 8,
  origin: APP,
  url: `${APP}/nested`,
  isMainFrame: false,
  partition: EMBEDDED,
};

let scopes: StorageScope[];
/** What each frame's area holds; `null` is a read that fails. */
let held: Record<number, Partial<Record<DomStorageArea, DomStorageSnapshot | null>>>;

function snapshot(entries: Record<string, string>): DomStorageSnapshot {
  return {
    entries: Object.entries(entries).map(([key, value]) => ({ key, value, valueLength: value.length })),
    truncated: false,
  };
}

function installHost() {
  // Fresh arrays + fresh objects on every call — exactly what the wire
  // produces; the hooks own deduplication.
  const listScopes = vi.fn(() => Promise.resolve(scopes.map((scope) => ({ ...scope }))));
  const readDomStorage = vi.fn((_tabId: number, frameId: number, area: DomStorageArea) => {
    const areas = held[frameId] ?? {};
    const value = area in areas ? areas[area] : snapshot({});
    return Promise.resolve(value == null ? null : structuredClone(value));
  });
  const writeDomStorage = vi.fn(() => Promise.resolve(true));
  const removeDomStorage = vi.fn(() => Promise.resolve(true));
  const clearDomStorage = vi.fn(() => Promise.resolve(true));
  const readDomStorageValue = vi.fn(
    (): Promise<StoreRead<DomStorageFullValue>> =>
      Promise.resolve({ reached: true, entry: { value: 'full', tooLarge: false } }),
  );
  const host: StorageInspectorHost = {
    listScopes,
    readDomStorage,
    readDomStorageValue,
    writeDomStorage,
    renameDomStorage: vi.fn(() => Promise.resolve({ ok: true })),
    removeDomStorage,
    clearDomStorage,
    listIndexedDb: vi.fn(() => Promise.resolve(null)),
    readIndexedDbRecords: vi.fn(() => Promise.resolve(null)),
    readIndexedDbRecordDocument: vi.fn(() => Promise.resolve(UNREACHED)),
    writeIndexedDbRecord: vi.fn(() => Promise.resolve({ ok: true })),
    deleteIndexedDbRecord: vi.fn(() => Promise.resolve(true)),
    clearIndexedDbStore: vi.fn(() => Promise.resolve(true)),
    deleteIndexedDbDatabase: vi.fn(() => Promise.resolve(true)),
    listCaches: vi.fn(() => Promise.resolve(null)),
    readCacheEntries: vi.fn(() => Promise.resolve(null)),
    readCacheEntryDocument: vi.fn(() => Promise.resolve(UNREACHED)),
    readQuota: vi.fn(() => Promise.resolve(null)),
    clearSiteData: vi.fn(() => Promise.resolve(true)),
    setQuotaOverride: vi.fn(() => Promise.resolve(true)),
    deleteCache: vi.fn(() => Promise.resolve(true)),
    deleteCacheEntry: vi.fn(() => Promise.resolve(true)),
    subscribeStorageInvalidations: () => () => {},
  };
  setStorageInspectorHost(host);
  return { listScopes, readDomStorage, readDomStorageValue, writeDomStorage, removeDomStorage, clearDomStorage };
}

/** The Storage window's own wiring of the three hooks. */
function useJoinedArea(area: DomStorageArea, active: boolean) {
  const listing = useStorageScopes();
  const stores = useStoreScope(listing.scopes);
  const set = useDomStorageSet(area, stores.roster, stores.selected, active);
  return { listing, stores, set };
}

async function flush(ms = 1): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

const rows = (entries: readonly StoredDomEntry[] | null) =>
  entries?.map((entry) => `${entry.store.scope.frameId}:${entry.key}=${entry.value}`) ?? null;

beforeEach(() => {
  vi.useFakeTimers();
  setHostNavigation(NAV);
  scopes = [PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE];
  held = {
    0: { local: snapshot({ theme: 'dark', token: 'app-token' }), session: snapshot({ step: '2' }) },
    4: { local: snapshot({ token: 'auth-token' }) },
    8: { local: snapshot({ token: 'nested-token' }) },
  };
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useStorageScopes', () => {
  it('lists once at mount, re-lists on its own cadence, and keeps the list’s identity while nothing changed', async () => {
    const { listScopes } = installHost();
    const { result } = renderHook(() => useStorageScopes());

    await flush();
    expect(result.current.available).toBe(true);
    expect(result.current.scopes).toHaveLength(3);
    const first = result.current.scopes;

    // Well past mount: an identity loop would re-list on every cycle.
    await flush(500);
    expect(listScopes).toHaveBeenCalledTimes(1);

    await flush(10_000);
    expect(listScopes).toHaveBeenCalledTimes(2);
    expect(result.current.scopes).toBe(first);
  });

  it('adopts a re-list whose only change is where the browser puts a frame’s stores', async () => {
    installHost();
    const { result } = renderHook(() => useStorageScopes());
    await flush();
    const first = result.current.scopes;

    scopes = [PAGE_SCOPE, { ...AUTH_SCOPE, partition: EMBEDDED }, NESTED_SCOPE];
    await flush(10_000);
    expect(result.current.scopes).not.toBe(first);
    expect(result.current.scopes[1].partition).toEqual(EMBEDDED);
  });
});

describe('useStoreScope', () => {
  it('offers one store per scope — the page’s own origin twice when a frame of it is embedded by another site', async () => {
    installHost();
    const { result } = renderHook(() => useJoinedArea('local', true));
    await flush();

    const { roster } = result.current.stores;
    expect(roster.map((store) => [store.label, store.relation, store.partitioned])).toEqual([
      [APP, 'page', false],
      [AUTH, 'frame', false],
      [APP, 'frame', true],
    ]);
    expect(new Set(roster.map((store) => store.key)).size).toBe(3);
    expect(result.current.stores.page).toBe(roster[0]);
  });

  it('lists every store by default; unticking "All" leaves the page’s; a store ticked by name joins it', async () => {
    installHost();
    const { result } = renderHook(() => useJoinedArea('local', true));
    await flush();
    const [page, auth] = result.current.stores.roster;
    expect(result.current.stores.selection.kind).toBe('all');
    expect(result.current.stores.sole).toBeNull();

    act(() => result.current.stores.toggleAll());
    expect(result.current.stores.selected).toEqual([page]);
    expect(result.current.stores.sole).toBe(page);

    act(() => result.current.stores.toggleStore(auth.key));
    expect(result.current.stores.selected).toEqual([page, auth]);
  });

  it('starts over at "all" when the page moves to another origin', async () => {
    installHost();
    const { result } = renderHook(() => useJoinedArea('local', true));
    await flush();
    act(() => result.current.stores.toggleAll());
    expect(result.current.stores.selection.kind).toBe('only');

    scopes = [
      { frameId: 0, origin: 'https://docs.openheaders.io', url: 'https://docs.openheaders.io/', isMainFrame: true },
    ];
    await flush(10_000);
    expect(result.current.stores.selection.kind).toBe('all');
    expect(result.current.stores.page?.label).toBe('https://docs.openheaders.io');
  });
});

describe('useDomStorageSet', () => {
  it('joins the listed stores’ entries in the roster’s order, each row keeping the store it came from', async () => {
    installHost();
    const { result } = renderHook(() => useJoinedArea('local', true));

    await flush();
    await flush();
    expect(rows(result.current.set.entries)).toEqual([
      '0:theme=dark',
      '0:token=app-token',
      '4:token=auth-token',
      '8:token=nested-token',
    ]);
    const { roster } = result.current.stores;
    expect([...result.current.set.counts]).toEqual([
      [roster[0].key, 2],
      [roster[1].key, 1],
      [roster[2].key, 1],
    ]);
  });

  it('reads every store once a round — listed or not — and nothing while the area is not wanted', async () => {
    const { readDomStorage } = installHost();
    const { result, rerender } = renderHook(({ active }: { active: boolean }) => useJoinedArea('local', active), {
      initialProps: { active: false },
    });
    await flush();
    await flush(4000);
    expect(readDomStorage).not.toHaveBeenCalled();
    expect(result.current.set.entries).toBeNull();

    rerender({ active: true });
    await flush();
    await flush();
    const afterMount = readDomStorage.mock.calls.length;
    expect(afterMount % 3).toBe(0);

    // Narrowed to the page: its rows alone are listed, the menu still
    // counts what the others hold.
    act(() => result.current.stores.toggleAll());
    expect(rows(result.current.set.entries)).toEqual(['0:theme=dark', '0:token=app-token']);
    await flush(2000);
    expect(readDomStorage.mock.calls.length).toBe(afterMount + 3);
    expect(result.current.set.counts.size).toBe(3);
  });

  it('keeps the list’s identity across polls that read the same entries, and adopts a change', async () => {
    installHost();
    const { result } = renderHook(() => useJoinedArea('local', true));
    await flush();
    await flush();
    const first = result.current.set.entries;

    await flush(6000);
    expect(result.current.set.entries).toBe(first);

    held[4] = { local: snapshot({ token: 'rotated' }) };
    await flush(2000);
    expect(rows(result.current.set.entries)).toContain('4:token=rotated');
  });

  it('keeps a store’s last entries when its read fails, and says so', async () => {
    installHost();
    const { result } = renderHook(() => useJoinedArea('local', true));
    await flush();
    await flush();
    expect(result.current.set.readFailed).toBe(false);

    held[4] = { local: null };
    await flush(2000);
    expect(result.current.set.readFailed).toBe(true);
    expect(result.current.set.unreadable).toBe(false);
    expect(rows(result.current.set.entries)).toContain('4:token=auth-token');

    held[4] = { local: snapshot({ token: 'back' }) };
    await flush(2000);
    expect(result.current.set.readFailed).toBe(false);
    expect(rows(result.current.set.entries)).toContain('4:token=back');
  });

  it('is unreadable only when no listed store could be read at all', async () => {
    scopes = [PAGE_SCOPE];
    held = { 0: { local: null } };
    installHost();
    const { result } = renderHook(() => useJoinedArea('local', true));
    await flush();
    await flush();
    expect(result.current.set.entries).toEqual([]);
    expect(result.current.set.unreadable).toBe(true);
  });

  it('reads a store that appears with a new frame at once, keeping what the others hold', async () => {
    scopes = [PAGE_SCOPE];
    installHost();
    const { result } = renderHook(() => useJoinedArea('local', true));
    await flush();
    await flush();
    expect(rows(result.current.set.entries)).toEqual(['0:theme=dark', '0:token=app-token']);

    scopes = [PAGE_SCOPE, AUTH_SCOPE];
    await flush(10_000);
    await flush();
    expect(result.current.set.entries).not.toBeNull();
    expect(rows(result.current.set.entries)).toEqual(['0:theme=dark', '0:token=app-token', '4:token=auth-token']);
  });

  it('writes each row back to its own store’s frame and taps the write notifier so open documents catch up', async () => {
    const { writeDomStorage, removeDomStorage, readDomStorageValue } = installHost();
    const { result } = renderHook(() => useJoinedArea('local', true));
    await flush();
    await flush();
    const [page, auth, nested] = result.current.stores.roster;
    const notified = vi.fn();
    const unsubscribe = subscribeDomStorageWrites(notified);

    await act(async () => {
      expect(await result.current.set.applyEdit(nested, null, 'k', 'v')).toBe(true);
    });
    expect(writeDomStorage).toHaveBeenLastCalledWith(42, 8, 'local', 'k', 'v', NESTED_SCOPE.origin);

    // A changed key is a rename: the new entry first, then the old one.
    await act(async () => {
      await result.current.set.applyEdit(auth, 'token', 'token2', 'auth-token');
    });
    expect(writeDomStorage).toHaveBeenLastCalledWith(42, 4, 'local', 'token2', 'auth-token', AUTH_SCOPE.origin);
    expect(removeDomStorage).toHaveBeenLastCalledWith(42, 4, 'local', 'token', AUTH_SCOPE.origin);

    await act(async () => {
      await result.current.set.removeEntry(page, 'theme');
    });
    expect(removeDomStorage).toHaveBeenLastCalledWith(42, 0, 'local', 'theme', PAGE_SCOPE.origin);

    await act(async () => {
      await result.current.set.fetchFullValue(auth, 'token');
    });
    expect(readDomStorageValue).toHaveBeenLastCalledWith(42, 4, 'local', 'token', AUTH_SCOPE.origin);

    expect(notified).toHaveBeenCalledTimes(3);
    unsubscribe();
  });

  it('flags a failed write, cleared by the next one that succeeds', async () => {
    const { writeDomStorage } = installHost();
    const { result } = renderHook(() => useJoinedArea('local', true));
    await flush();
    await flush();
    const [page] = result.current.stores.roster;

    writeDomStorage.mockResolvedValueOnce(false);
    await act(async () => {
      expect(await result.current.set.applyEdit(page, null, 'k', 'v')).toBe(false);
    });
    expect(result.current.set.writeFailed).toBe(true);

    await act(async () => {
      await result.current.set.applyEdit(page, null, 'k', 'v');
    });
    expect(result.current.set.writeFailed).toBe(false);
  });

  it('clears what is listed — each listed store’s area, and no other', async () => {
    const { clearDomStorage } = installHost();
    const { result } = renderHook(() => useJoinedArea('session', true));
    await flush();
    await flush();
    const [, auth] = result.current.stores.roster;
    act(() => result.current.stores.toggleAll());
    act(() => result.current.stores.toggleStore(auth.key));

    await act(async () => {
      expect(await result.current.set.clearListed()).toBe(true);
    });
    expect(clearDomStorage.mock.calls).toEqual([
      [42, 0, 'session', PAGE_SCOPE.origin],
      [42, 4, 'session', AUTH_SCOPE.origin],
    ]);
  });
});
