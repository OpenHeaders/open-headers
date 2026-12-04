// @vitest-environment jsdom
/**
 * Storage tool window on a page of several stores — Local storage,
 * Session storage, IndexedDB, Cache Storage and Usage list the chosen
 * stores as one list under one origins menu.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { HostNavigation } from '@openheaders/core/navigation';
import { setHostNavigation } from '@openheaders/core/navigation';
import { StoragePanel, type StorageRevealRequest } from '@openheaders/ui/panel/components/storage/StoragePanel';
import { __resetCookieJarCacheForTests } from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import type {
  DomStorageArea,
  DomStorageSnapshot,
  StorageInspectorHost,
  StorageScope,
} from '@openheaders/ui/panel/host-storage-inspector';
import { setStorageInspectorHost } from '@openheaders/ui/panel/host-storage-inspector';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
  if (typeof Element.prototype.scrollIntoView !== 'function') {
    Element.prototype.scrollIntoView = () => {};
  }
});

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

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
const SAME_SITE = { topLevelSite: 'https://openheaders.io', crossSite: false };
const EMBEDDED = { topLevelSite: 'https://openheaders.io', crossSite: true };

const PAGE_SCOPE: StorageScope = { frameId: 0, origin: APP, url: `${APP}/`, isMainFrame: true, partition: SAME_SITE };
const AUTH_SCOPE: StorageScope = {
  frameId: 4,
  origin: AUTH,
  url: `${AUTH}/silent`,
  isMainFrame: false,
  partition: SAME_SITE,
};
const NESTED_SCOPE: StorageScope = {
  frameId: 8,
  origin: APP,
  url: `${APP}/nested`,
  isMainFrame: false,
  partition: EMBEDDED,
};

function snapshot(entries: Record<string, string>): DomStorageSnapshot {
  return {
    entries: Object.entries(entries).map(([key, value]) => ({ key, value, valueLength: value.length })),
    truncated: false,
  };
}

const LOCAL: Record<number, DomStorageSnapshot> = {
  0: snapshot({ theme: 'dark', token: 'app-token' }),
  4: snapshot({ token: 'auth-token' }),
  8: snapshot({ token: 'nested-token' }),
};

/** What each store uses, by the frame it is read through. */
const USAGE: Record<number, number> = { 0: 4_812_300, 4: 212_400, 8: 9650 };

/** Every store holds a database and a cache of the same names. */
const DATABASE = {
  name: 'oh-app',
  version: 1,
  objectStores: [{ name: 'kv', keyPath: 'id', autoIncrement: false, indexNames: [] }],
};
const RECORD = { keyPreview: '"who"', primaryKeyPreview: '"who"', valuePreview: '{…}', primaryKeyWire: '{"s":"who"}' };

function installHost(scopes: StorageScope[]) {
  const listIndexedDb = vi.fn((_tabId: number, _frameId: number) => Promise.resolve([structuredClone(DATABASE)]));
  const readIndexedDbRecords = vi.fn(() => Promise.resolve({ records: [{ ...RECORD }], truncated: false }));
  const deleteCache = vi.fn(() => Promise.resolve(true));
  const readQuota = vi.fn((_tabId: number, frameId: number) =>
    Promise.resolve({ usage: USAGE[frameId] ?? 0, quota: 120_000_000 }),
  );
  const clearSiteData = vi.fn((_tabId: number, _frameId: number, _types?: ReadonlyArray<string>) =>
    Promise.resolve(true),
  );
  const clearDomStorage = vi.fn(() => Promise.resolve(true));
  const host: StorageInspectorHost = {
    listScopes: vi.fn(() => Promise.resolve(scopes.map((scope) => ({ ...scope })))),
    readDomStorage: vi.fn((_tabId: number, frameId: number, area: DomStorageArea) =>
      Promise.resolve(structuredClone(area === 'local' ? (LOCAL[frameId] ?? snapshot({})) : snapshot({}))),
    ),
    readDomStorageValue: vi.fn(() => Promise.resolve(null)),
    writeDomStorage: vi.fn(() => Promise.resolve(true)),
    renameDomStorage: vi.fn(() => Promise.resolve({ ok: true })),
    removeDomStorage: vi.fn(() => Promise.resolve(true)),
    clearDomStorage,
    listIndexedDb,
    readIndexedDbRecords,
    readIndexedDbRecordDocument: vi.fn(() => Promise.resolve(null)),
    writeIndexedDbRecord: vi.fn(() => Promise.resolve({ ok: true })),
    deleteIndexedDbRecord: vi.fn(() => Promise.resolve(true)),
    clearIndexedDbStore: vi.fn(() => Promise.resolve(true)),
    deleteIndexedDbDatabase: vi.fn(() => Promise.resolve(true)),
    listCaches: vi.fn(() => Promise.resolve([{ name: 'oh-assets' }])),
    readCacheEntries: vi.fn(() => Promise.resolve({ entries: [], truncated: false })),
    readCacheEntryDocument: vi.fn(() => Promise.resolve(null)),
    readQuota,
    clearSiteData,
    setQuotaOverride: vi.fn(() => Promise.resolve(true)),
    deleteCache,
    deleteCacheEntry: vi.fn(() => Promise.resolve(true)),
    subscribeStorageInvalidations: () => () => {},
  };
  setStorageInspectorHost(host);
  return { listIndexedDb, readIndexedDbRecords, deleteCache, readQuota, clearSiteData, clearDomStorage };
}

async function flush(ms = 1): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

const onOpenDomEntry = vi.fn();
const onOpenIdbRecord = vi.fn();

/** The panel shell's half of the reveal seam: handed down once, dropped
 *  when the panel reports it consumed. */
function Harness({ jump }: { jump: StorageRevealRequest | null }) {
  const [reveal, setReveal] = useState(jump);
  const [seen, setSeen] = useState(jump);
  if (jump !== seen) {
    setSeen(jump);
    setReveal(jump);
  }
  return (
    <StoragePanel
      onHide={vi.fn()}
      onOpenIdbRecord={onOpenIdbRecord}
      onOpenDomEntry={onOpenDomEntry}
      onOpenCookie={vi.fn()}
      onOpenCacheEntry={vi.fn()}
      reveal={reveal}
      onRevealConsumed={() => setReveal(null)}
    />
  );
}

async function renderPanel(jump: StorageRevealRequest | null = null) {
  const view = render(<Harness jump={jump} />);
  for (let i = 0; i < 4; i++) await flush();
  return view;
}

function rowTexts(): string[] {
  return [...document.querySelectorAll('.dt-storage-row')].map((row) =>
    [
      row.querySelector('.dt-storage-key')?.textContent,
      row.querySelector('.dt-storage-value')?.textContent,
      row.querySelector('.dt-storage-origin-name')?.textContent ?? '-',
    ].join(' | '),
  );
}

function scopeTrigger(): HTMLElement {
  return document.querySelector('.dt-storage-scope-bar .dt-toolbar-dropdown') as HTMLElement;
}

async function openMenu(): Promise<void> {
  fireEvent.click(scopeTrigger());
  await flush();
}

beforeEach(() => {
  vi.useFakeTimers();
  setHostNavigation(NAV);
  __resetCookieJarCacheForTests();
  onOpenDomEntry.mockClear();
  onOpenIdbRecord.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  __resetCookieJarCacheForTests();
});

describe('Storage window — a page of several stores', () => {
  it('lists every store’s Local storage as one list, each row saying its origin', async () => {
    installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    await renderPanel();

    expect(scopeTrigger().textContent).toContain('All origins');
    expect(rowTexts()).toEqual([
      `theme | dark | ${APP}`,
      `token | app-token | ${APP}`,
      `token | auth-token | ${AUTH}`,
      `token | nested-token | ${APP}`,
    ]);
    // The nested frame's store is the one the browser keeps apart.
    const chips = [...document.querySelectorAll('.dt-storage-row')].map(
      (row) => row.querySelector('.dt-storage-partition-chip') !== null,
    );
    expect(chips).toEqual([false, false, false, true]);
    expect(screen.getByText('4 of 4 items')).toBeTruthy();
  });

  it('has no Origin column on a page of one store', async () => {
    installHost([PAGE_SCOPE]);
    await renderPanel();

    expect(scopeTrigger().textContent).toContain('All origins');
    expect(rowTexts()).toEqual(['theme | dark | -', 'token | app-token | -']);
    expect(screen.queryByRole('columnheader', { name: 'Origin' })).toBeNull();
  });

  it('narrows the list from the origins menu: the page alone, then a store ticked by name', async () => {
    installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    await renderPanel();
    await openMenu();

    // The menu names each store once, with what it holds.
    const names = [...document.querySelectorAll('.dt-scope-menu-name')].map((el) => el.textContent);
    expect(names).toEqual([APP, AUTH, APP]);
    expect([...document.querySelectorAll('.dt-scope-menu-count')].map((el) => el.textContent)).toEqual(['2', '1', '1']);

    fireEvent.click(screen.getByLabelText('All origins'));
    await flush();
    expect(scopeTrigger().textContent).toContain(APP);
    expect(rowTexts()).toEqual(['theme | dark | -', 'token | app-token | -']);

    const authBox = [...document.querySelectorAll('.dt-scope-menu label')]
      .find((label) => label.querySelector('.dt-scope-menu-name')?.textContent === AUTH)
      ?.querySelector('input') as HTMLInputElement;
    fireEvent.click(authBox);
    await flush();
    expect(scopeTrigger().textContent).toContain('Origins: 2');
    expect(rowTexts()).toEqual([`theme | dark | ${APP}`, `token | app-token | ${APP}`, `token | auth-token | ${AUTH}`]);
  });

  it('opens a row’s document through the frame of the store the row came from', async () => {
    installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    await renderPanel();

    const rows = [...document.querySelectorAll('.dt-storage-row')];
    fireEvent.click(rows[3]);
    expect(onOpenDomEntry).toHaveBeenLastCalledWith({ area: 'local', entryKey: 'token', frameId: 8 });
    fireEvent.click(rows[1]);
    expect(onOpenDomEntry).toHaveBeenLastCalledWith({ area: 'local', entryKey: 'token', frameId: 0 });
  });

  it('counts a typed filter’s matches over every listed store', async () => {
    installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    await renderPanel();

    fireEvent.change(screen.getByLabelText('Filter storage entries'), { target: { value: 'token' } });
    for (let i = 0; i < 3; i++) await flush();
    expect(rowTexts()).toHaveLength(3);
    const local = screen.getByRole('button', { name: /Local storage/ });
    expect(local.querySelector('.dt-storage-nav-badge')?.textContent).toBe('3');
  });

  it('clears what is listed — every listed store’s area', async () => {
    const { clearDomStorage } = installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    await renderPanel();

    const clear = screen.getByRole('button', { name: 'Clear local storage' });
    fireEvent.click(clear);
    fireEvent.click(clear);
    for (let i = 0; i < 3; i++) await flush();
    expect(clearDomStorage.mock.calls).toEqual([
      [42, 0, 'local'],
      [42, 4, 'local'],
      [42, 8, 'local'],
    ]);
  });

  it('a search jump lists the page’s store and opens its entry through the page’s frame', async () => {
    installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    const view = await renderPanel();
    // The list is narrowed to another store when the jump lands.
    await openMenu();
    fireEvent.click(screen.getByLabelText('All origins'));
    const boxes = [...document.querySelectorAll<HTMLInputElement>('.dt-scope-menu label input')];
    fireEvent.click(boxes[2]); // the auth store joins
    fireEvent.click(boxes[1]); // the page's store leaves
    await flush();
    expect(rowTexts()).toEqual(['token | auth-token | -']);

    view.rerender(<Harness jump={{ kind: 'dom', area: 'local', row: 'theme' }} />);
    for (let i = 0; i < 4; i++) await flush();
    expect(onOpenDomEntry).toHaveBeenLastCalledWith({ area: 'local', entryKey: 'theme', frameId: 0 });
    expect(rowTexts()).toEqual([`theme | dark | ${APP}`, `token | app-token | ${APP}`, `token | auth-token | ${AUTH}`]);
  });

  it('IndexedDB lists every store’s databases under the same menu, and a record opens through its own store’s frame', async () => {
    const { readIndexedDbRecords } = installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    await renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'IndexedDB' }));
    for (let i = 0; i < 3; i++) await flush();

    expect(scopeTrigger().textContent).toContain('All origins');
    expect(screen.queryByLabelText('Storage origin')).toBeNull();
    const origins = [...document.querySelectorAll('.dt-storage-idb-db-header .dt-storage-origin-name')];
    expect(origins.map((el) => el.textContent)).toEqual([APP, AUTH, APP]);
    expect(screen.getByText('3 databases')).toBeTruthy();
    await openMenu();
    expect([...document.querySelectorAll('.dt-scope-menu-count')].map((el) => el.textContent)).toEqual(['1', '1', '1']);
    fireEvent.click(scopeTrigger());

    // The nested frame's database, of the same name as the page's.
    fireEvent.click(screen.getAllByTitle('Open oh-app › kv')[2]);
    for (let i = 0; i < 3; i++) await flush();
    expect(readIndexedDbRecords).toHaveBeenLastCalledWith(42, 8, 'oh-app', 'kv', 0, 50, undefined);
    const crumb = document.querySelector('.dt-storage-crumb');
    expect(crumb?.querySelector('.dt-storage-origin-name')?.textContent).toBe(APP);
    expect(crumb?.querySelector('.dt-storage-partition-chip')).not.toBeNull();

    fireEvent.click(screen.getByTitle('Open this record in the editor'));
    expect(onOpenIdbRecord).toHaveBeenLastCalledWith({
      database: 'oh-app',
      store: 'kv',
      primaryKeyWire: '{"s":"who"}',
      keyPreview: '"who"',
      frameId: 8,
    });
  });

  it('a reveal of an object store opens it in the page’s store, which joins the listed ones', async () => {
    const { readIndexedDbRecords } = installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    const view = await renderPanel();
    // The list is narrowed to another store when the reveal lands.
    await openMenu();
    fireEvent.click(screen.getByLabelText('All origins'));
    const boxes = [...document.querySelectorAll<HTMLInputElement>('.dt-scope-menu label input')];
    fireEvent.click(boxes[2]); // the auth store joins
    fireEvent.click(boxes[1]); // the page's store leaves
    await flush();

    view.rerender(<Harness jump={{ kind: 'idb', database: 'oh-app', store: 'kv', row: '{"s":"who"}' }} />);
    for (let i = 0; i < 6; i++) await flush();
    expect(readIndexedDbRecords).toHaveBeenLastCalledWith(42, 0, 'oh-app', 'kv', 0, 50, undefined);
    expect(scopeTrigger().textContent).toContain('Origins: 2');
    expect(onOpenIdbRecord).toHaveBeenLastCalledWith({
      database: 'oh-app',
      store: 'kv',
      primaryKeyWire: '{"s":"who"}',
      keyPreview: '"who"',
      frameId: 0,
    });
  });

  it('Cache Storage lists every store’s caches, and its clear deletes what is listed', async () => {
    const { deleteCache } = installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    await renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Cache Storage' }));
    for (let i = 0; i < 3; i++) await flush();

    const origins = [...document.querySelectorAll('.dt-storage-cache-row .dt-storage-origin-name')];
    expect(origins.map((el) => el.textContent)).toEqual([APP, AUTH, APP]);

    // Narrowed to the page and the auth frame: the nested store's cache stays.
    await openMenu();
    fireEvent.click(screen.getByLabelText('All origins'));
    const boxes = [...document.querySelectorAll<HTMLInputElement>('.dt-scope-menu label input')];
    fireEvent.click(boxes[2]);
    await flush();
    const clear = screen.getByRole('button', { name: 'Clear Cache Storage' });
    fireEvent.click(clear);
    fireEvent.click(clear);
    for (let i = 0; i < 3; i++) await flush();
    expect(deleteCache.mock.calls).toEqual([
      [42, 0, 'oh-assets'],
      [42, 4, 'oh-assets'],
    ]);
  });

  it('Usage lists every store under one total, the page’s row open; the menu says what each uses', async () => {
    const { readQuota } = installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    const { container } = await renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'Usage' }));
    for (let i = 0; i < 3; i++) await flush();

    expect(readQuota.mock.calls.map(([, frameId]) => frameId).sort()).toEqual([0, 4, 8]);
    expect(screen.queryByLabelText('Storage origin')).toBeNull();
    expect(screen.getByText('5.0 MB used')).toBeDefined();
    expect(screen.getByText('by 3 origins')).toBeDefined();

    const rows = [...container.querySelectorAll('.dt-storage-quota-store-row')];
    expect(rows.map((row) => row.querySelector('.dt-storage-origin-name')?.textContent)).toEqual([APP, AUTH, APP]);
    expect(rows.map((row) => row.querySelector('.dt-storage-quota-row-size')?.textContent)).toEqual([
      '4.8 MB',
      '212 kB',
      '9.7 kB',
    ]);
    expect(rows.map((row) => row.getAttribute('aria-expanded'))).toEqual(['true', 'false', 'false']);
    expect(rows[2].querySelector('.dt-storage-partition-chip')?.textContent).toBe('partitioned');

    await openMenu();
    expect([...document.querySelectorAll('.dt-scope-menu-count')].map((count) => count.textContent)).toEqual([
      '4.8 MB',
      '212 kB',
      '9.7 kB',
    ]);
  });

  it('Usage narrowed to one store is that store’s card, and Clear everything clears what is listed', async () => {
    const { clearSiteData } = installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    registerCapability('originDataClearing', () => true);
    try {
      const { container } = await renderPanel();
      fireEvent.click(screen.getByRole('button', { name: 'Usage' }));
      for (let i = 0; i < 3; i++) await flush();

      const clear = screen.getByText('Clear everything');
      fireEvent.click(clear);
      fireEvent.click(clear);
      for (let i = 0; i < 3; i++) await flush();
      expect(clearSiteData.mock.calls.map(([, frameId]) => frameId)).toEqual([0, 4, 8]);

      // "All origins" unticked leaves the page's store alone.
      await openMenu();
      fireEvent.click(screen.getByLabelText('All origins'));
      for (let i = 0; i < 3; i++) await flush();
      expect(container.querySelectorAll('.dt-storage-quota-store-row')).toHaveLength(0);
      expect(screen.getByText('4.8 MB used')).toBeDefined();

      clearSiteData.mockClear();
      const clearOne = screen.getByText('Clear everything');
      fireEvent.click(clearOne);
      fireEvent.click(clearOne);
      for (let i = 0; i < 3; i++) await flush();
      expect(clearSiteData.mock.calls.map(([, frameId]) => frameId)).toEqual([0]);
    } finally {
      unregisterCapability('originDataClearing');
    }
  });
});
