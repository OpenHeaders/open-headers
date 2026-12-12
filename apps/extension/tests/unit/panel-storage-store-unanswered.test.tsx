// @vitest-environment jsdom
/**
 * A list reaches a store through a frame, and the page's own frame keeps
 * its id when the tab goes to another site. Every list call names its
 * store's origin, so that frame then answers nothing — and a store's
 * silence, or a write that went nowhere, has the page asked for its
 * stores at once instead of at the listing's own cadence.
 */

import type { HostNavigation } from '@openheaders/core/navigation';
import { setHostNavigation } from '@openheaders/core/navigation';
import { subscribeStoreUnanswered } from '@openheaders/ui/panel/data/storage/store-unanswered-notifier';
import { useDomStorageSet } from '@openheaders/ui/panel/data/storage/use-dom-storage-set';
import {
  SCOPES_POLL_MS,
  SCOPES_SETTLE_ASKS_MS,
  useStorageScopes,
} from '@openheaders/ui/panel/data/storage/use-storage-scopes';
import { useStoreScope } from '@openheaders/ui/panel/data/storage/use-store-scope';
import type {
  DomStorageSnapshot,
  StorageInspectorHost,
  StorageScope,
} from '@openheaders/ui/panel/host-storage-inspector';
import { setStorageInspectorHost } from '@openheaders/ui/panel/host-storage-inspector';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
const OTHER = 'https://other.openheaders.io';
const AUTH = 'https://auth.openheaders.io';

const APP_PAGE: StorageScope = { frameId: 0, origin: APP, url: `${APP}/`, isMainFrame: true };
const AUTH_FRAME: StorageScope = { frameId: 4, origin: AUTH, url: `${AUTH}/embed`, isMainFrame: false };
const OTHER_PAGE: StorageScope = { frameId: 0, origin: OTHER, url: `${OTHER}/`, isMainFrame: true };

/** The page the tab shows: its frames, and what each origin's store holds. */
interface Page {
  scopes: StorageScope[];
  tokens: Record<string, string>;
}

const ON_APP: Page = { scopes: [APP_PAGE, AUTH_FRAME], tokens: { [APP]: 'app-token', [AUTH]: 'auth-token' } };
const ON_OTHER: Page = { scopes: [OTHER_PAGE], tokens: { [OTHER]: 'other-token' } };

function installHost() {
  let page = ON_APP;
  /** A frame answers for the origin it holds now, and for no other. */
  const holds = (frameId: number, origin?: string): boolean =>
    page.scopes.some((scope) => scope.frameId === frameId && scope.origin === origin);
  const listScopes = vi.fn(() => Promise.resolve(page.scopes.map((scope) => ({ ...scope }))));
  const readDomStorage = vi.fn(
    (_tabId: number, frameId: number, _area: string, origin?: string): Promise<DomStorageSnapshot | null> =>
      Promise.resolve(
        holds(frameId, origin) && origin !== undefined
          ? {
              entries: [{ key: 'token', value: page.tokens[origin], valueLength: page.tokens[origin].length }],
              truncated: false,
            }
          : null,
      ),
  );
  const writeDomStorage = vi.fn((_tabId: number, frameId: number, _area: string, _k: string, _v: string, o?: string) =>
    Promise.resolve(holds(frameId, o)),
  );
  const host: StorageInspectorHost = {
    listScopes,
    readDomStorage,
    readDomStorageValue: vi.fn(() => Promise.resolve(UNREACHED)),
    writeDomStorage,
    renameDomStorage: vi.fn(() => Promise.resolve({ ok: true })),
    removeDomStorage: vi.fn(() => Promise.resolve(true)),
    clearDomStorage: vi.fn(() => Promise.resolve(true)),
    listIndexedDb: vi.fn(() => Promise.resolve([])),
    readIndexedDbRecords: vi.fn(() => Promise.resolve(null)),
    readIndexedDbRecordDocument: vi.fn(() => Promise.resolve(UNREACHED)),
    writeIndexedDbRecord: vi.fn(() => Promise.resolve({ ok: true })),
    deleteIndexedDbRecord: vi.fn(() => Promise.resolve(true)),
    clearIndexedDbStore: vi.fn(() => Promise.resolve(true)),
    deleteIndexedDbDatabase: vi.fn(() => Promise.resolve(true)),
    listCaches: vi.fn(() => Promise.resolve([])),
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
  return {
    listScopes,
    readDomStorage,
    writeDomStorage,
    goTo: (next: Page) => {
      page = next;
    },
  };
}

/** The Storage window's own wiring: the page's stores, all of them listed, and Local storage. */
function useLocalStorageList() {
  const { scopes } = useStorageScopes();
  const stores = useStoreScope(scopes);
  const local = useDomStorageSet('local', stores.roster, stores.selected, true);
  return { stores, local };
}

function shown(local: { entries: readonly { store: { label: string }; value: string }[] | null }): string[] {
  return (local.entries ?? []).map((entry) => `${entry.store.label} ${entry.value}`);
}

async function flush(ms = 1): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

let notes = 0;
let stopCounting = (): void => {};

beforeEach(() => {
  vi.useFakeTimers();
  setHostNavigation(NAV);
  notes = 0;
  stopCounting = subscribeStoreUnanswered(() => {
    notes += 1;
  });
});

afterEach(() => {
  stopCounting();
  cleanup();
  vi.useRealTimers();
});

describe('a list names the store each call is for', () => {
  it('reads every store through its frame for its own origin', async () => {
    const host = installHost();
    const { result } = renderHook(() => useLocalStorageList());
    await flush();
    await flush();

    expect(host.readDomStorage).toHaveBeenCalledWith(42, 0, 'local', APP);
    expect(host.readDomStorage).toHaveBeenCalledWith(42, 4, 'local', AUTH);
    expect(shown(result.current.local)).toEqual([`${APP} app-token`, `${AUTH} auth-token`]);
    expect(notes).toBe(0);
  });

  it('never lists another site’s entries under the page’s origin once the tab went there', async () => {
    const host = installHost();
    const { result } = renderHook(() => useLocalStorageList());
    await flush();
    await flush();
    const listed = host.listScopes.mock.calls.length;

    // The tab goes to the other site; the page's frame keeps its id.
    host.goTo(ON_OTHER);
    // The list's next read comes round well inside the listing's own cadence.
    await flush(2000);
    await flush();

    expect(notes).toBe(1);
    expect(host.listScopes.mock.calls.length).toBeGreaterThan(listed);
    expect(shown(result.current.local)).toEqual([`${OTHER} other-token`]);
    expect(result.current.stores.roster.map((store) => store.key)).toEqual([OTHER]);
  });
});

describe('a store’s silence asks the page for its stores', () => {
  it('at once, and again while the page settles — a silence that lasts is not noted again', async () => {
    const host = installHost();
    renderHook(() => useLocalStorageList());
    await flush();
    await flush();
    host.listScopes.mockClear();

    // The frame of the embedded store is gone and the page lists it still.
    host.readDomStorage.mockImplementation((_tabId, frameId, _area, origin) =>
      Promise.resolve(
        frameId === 4 || origin === undefined
          ? null
          : { entries: [{ key: 'token', value: 'app-token', valueLength: 9 }], truncated: false },
      ),
    );
    await flush(2000);
    expect(notes).toBe(1);
    expect(host.listScopes).toHaveBeenCalledTimes(1);

    for (const wait of SCOPES_SETTLE_ASKS_MS) expect(wait).toBeLessThan(SCOPES_POLL_MS);
    await flush(Math.max(...SCOPES_SETTLE_ASKS_MS));
    // Two more reads came round meanwhile, the store unanswered in each: one note stands.
    expect(notes).toBe(1);
    expect(host.listScopes).toHaveBeenCalledTimes(1 + SCOPES_SETTLE_ASKS_MS.length);
  });

  it('a write that went nowhere asks too, and says it failed', async () => {
    const host = installHost();
    const { result } = renderHook(() => useLocalStorageList());
    await flush();
    await flush();
    const [pageStore] = result.current.stores.roster;
    host.listScopes.mockClear();

    // The write alone goes nowhere: the read that follows it is answered.
    host.writeDomStorage.mockResolvedValueOnce(false);
    let ok = true;
    await act(async () => {
      ok = await result.current.local.applyEdit(pageStore, null, 'token', 'stray');
    });
    expect(ok).toBe(false);
    expect(host.writeDomStorage).toHaveBeenLastCalledWith(42, 0, 'local', 'token', 'stray', APP);
    expect(notes).toBe(1);
    expect(host.listScopes).toHaveBeenCalled();
  });

  it('a write that went in asks nothing', async () => {
    const host = installHost();
    const { result } = renderHook(() => useLocalStorageList());
    await flush();
    await flush();
    const [pageStore] = result.current.stores.roster;
    host.listScopes.mockClear();

    await act(async () => {
      await result.current.local.applyEdit(pageStore, null, 'token', 'kept');
    });
    expect(notes).toBe(0);
    expect(host.listScopes).not.toHaveBeenCalled();
  });
});
