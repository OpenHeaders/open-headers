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
import { domStorageEntryTabId } from '@openheaders/ui/panel/data/inspector-tab';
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

/** No frame answered for the store: nothing is said of the entry. */
const UNREACHED: { reached: false } = { reached: false };

// React registers onAnimationIteration under a vendor-prefixed name when
// the window lacks AnimationEvent, as jsdom's does.
vi.hoisted(() => {
  const scope = globalThis as unknown as { AnimationEvent?: typeof Event };
  if (typeof scope.AnimationEvent === 'undefined') scope.AnimationEvent = Event;
});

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
/** The key of the store the nested frame holds: the page's origin, kept apart. */
const NESTED_KEY = `${APP} ^https://openheaders.io`;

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
  // The nested frame again, after the page made it anew.
  19: snapshot({ token: 'nested-token' }),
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
  const readIndexedDbRecords = vi.fn((_tabId: number, _frameId: number, ..._rest: unknown[]) =>
    Promise.resolve({ records: [{ ...RECORD }], truncated: false }),
  );
  const deleteCache = vi.fn(() => Promise.resolve(true));
  /** Every cache holds one entry, addressed on its own frame's origin. */
  const readCacheEntries = vi.fn((_tabId: number, frameId: number, _cache: string, _page: number, _pageSize: number) =>
    Promise.resolve({
      entries: [{ url: `${scopes.find((scope) => scope.frameId === frameId)?.origin}/logo.svg`, method: 'GET' }],
      truncated: false,
    }),
  );
  const readQuota = vi.fn((_tabId: number, frameId: number) =>
    Promise.resolve({ usage: USAGE[frameId] ?? 0, quota: 120_000_000 }),
  );
  const clearSiteData = vi.fn((_tabId: number, _frameId: number, _types?: ReadonlyArray<string>) =>
    Promise.resolve(true),
  );
  const clearDomStorage = vi.fn(() => Promise.resolve(true));
  const removeDomStorage = vi.fn(() => Promise.resolve(true));
  const deleteIndexedDbDatabase = vi.fn(() => Promise.resolve(true));
  const host: StorageInspectorHost = {
    listScopes: vi.fn(() => Promise.resolve(scopes.map((scope) => ({ ...scope })))),
    readDomStorage: vi.fn((_tabId: number, frameId: number, area: DomStorageArea) =>
      Promise.resolve(structuredClone(area === 'local' ? (LOCAL[frameId] ?? snapshot({})) : snapshot({}))),
    ),
    readDomStorageValue: vi.fn(() => Promise.resolve(UNREACHED)),
    writeDomStorage: vi.fn(() => Promise.resolve(true)),
    renameDomStorage: vi.fn(() => Promise.resolve({ ok: true })),
    removeDomStorage,
    clearDomStorage,
    listIndexedDb,
    readIndexedDbRecords,
    readIndexedDbRecordDocument: vi.fn(() => Promise.resolve(UNREACHED)),
    writeIndexedDbRecord: vi.fn(() => Promise.resolve({ ok: true })),
    deleteIndexedDbRecord: vi.fn(() => Promise.resolve(true)),
    clearIndexedDbStore: vi.fn(() => Promise.resolve(true)),
    deleteIndexedDbDatabase,
    listCaches: vi.fn(() => Promise.resolve([{ name: 'oh-assets' }])),
    readCacheEntries,
    readCacheEntryDocument: vi.fn(() => Promise.resolve(UNREACHED)),
    readQuota,
    clearSiteData,
    setQuotaOverride: vi.fn(() => Promise.resolve(true)),
    deleteCache,
    deleteCacheEntry: vi.fn(() => Promise.resolve(true)),
    subscribeStorageInvalidations: () => () => {},
  };
  setStorageInspectorHost(host);
  return {
    listIndexedDb,
    readIndexedDbRecords,
    readCacheEntries,
    deleteCache,
    readQuota,
    clearSiteData,
    clearDomStorage,
    removeDomStorage,
    deleteIndexedDbDatabase,
  };
}

async function flush(ms = 1): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

const onOpenDomEntry = vi.fn();
const onOpenIdbRecord = vi.fn();
const onOpenCacheEntry = vi.fn();

/** The panel shell's half of the reveal seam: handed down once, dropped
 *  when the panel reports it consumed. */
function Harness({ jump, activeTabId = null }: { jump: StorageRevealRequest | null; activeTabId?: string | null }) {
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
      onOpenCacheEntry={onOpenCacheEntry}
      reveal={reveal}
      onRevealConsumed={() => setReveal(null)}
      activeStorageTabId={activeTabId}
    />
  );
}

async function renderPanel(jump: StorageRevealRequest | null = null, activeTabId: string | null = null) {
  const view = render(<Harness jump={jump} activeTabId={activeTabId} />);
  for (let i = 0; i < 4; i++) await flush();
  return view;
}

/** The scope bar's Clear button — the question's own confirming button
 *  carries the same word, so the control is found by what it is. */
function clearButton(): HTMLButtonElement {
  const button = document.querySelector<HTMLButtonElement>('button.dt-storage-clear');
  if (button === null) throw new Error('no Clear button is drawn');
  return button;
}

/** Press Clear, then answer its question with the confirming button.
 *  The suite's clock is its own: the question opens on a turn of it. */
async function clearAndConfirm(): Promise<void> {
  fireEvent.click(clearButton());
  await flush(50);
  const asked = document.querySelectorAll<HTMLButtonElement>('.dt-confirm-popover .ant-btn-dangerous');
  if (asked.length === 0) throw new Error('no question is open');
  fireEvent.click(asked[asked.length - 1]);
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

/** Several places listed: the trigger says their noun, and their number
 *  in its badge. */
function listedCount(): string | null {
  return scopeTrigger().querySelector('.dt-toolbar-dropdown-count')?.textContent ?? null;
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
  onOpenCacheEntry.mockClear();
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
    expect(scopeTrigger().textContent).toContain('Origins');
    expect(listedCount()).toBe('2');
    expect(rowTexts()).toEqual([`theme | dark | ${APP}`, `token | app-token | ${APP}`, `token | auth-token | ${AUTH}`]);
  });

  it('opens a row’s document through the frame of the store the row came from', async () => {
    installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    await renderPanel();

    const rows = [...document.querySelectorAll('.dt-storage-row')];
    fireEvent.click(rows[3]);
    expect(onOpenDomEntry).toHaveBeenLastCalledWith({
      area: 'local',
      entryKey: 'token',
      storeKey: NESTED_KEY,
      frameId: 8,
    });
    fireEvent.click(rows[1]);
    expect(onOpenDomEntry).toHaveBeenLastCalledWith({ area: 'local', entryKey: 'token', storeKey: APP, frameId: 0 });
  });

  it('an open document’s row lights by its store, and still does once the page has made the store’s frame again', async () => {
    const scopes = [PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE];
    installHost(scopes);
    // The nested store's `token` is the open document — not the page's of the same key.
    await renderPanel(null, domStorageEntryTabId(NESTED_KEY, 'local', 'token'));
    const active = (): boolean[] =>
      [...document.querySelectorAll('.dt-storage-row')].map((row) => row.classList.contains('dt-storage-row--active'));
    expect(active()).toEqual([false, false, false, true]);

    // A reload: the same store, read through a frame of another id.
    scopes[2] = { ...NESTED_SCOPE, frameId: 19 };
    await flush(10_000);
    for (let i = 0; i < 3; i++) await flush();
    expect(active()).toEqual([false, false, false, true]);

    // Opened again from its row, the document is handed the frame the row was read through.
    fireEvent.click(document.querySelectorAll('.dt-storage-row')[3]);
    expect(onOpenDomEntry).toHaveBeenLastCalledWith({
      area: 'local',
      entryKey: 'token',
      storeKey: NESTED_KEY,
      frameId: 19,
    });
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

    expect(clearButton().textContent).toBe('Clear local storage');
    await clearAndConfirm();
    for (let i = 0; i < 3; i++) await flush();
    expect(clearDomStorage.mock.calls).toEqual([
      [42, 0, 'local', PAGE_SCOPE.origin],
      [42, 4, 'local', AUTH_SCOPE.origin],
      [42, 8, 'local', NESTED_SCOPE.origin],
    ]);
  });

  it('a jump that names no store lists the page’s and opens its entry through the page’s frame', async () => {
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
    expect(onOpenDomEntry).toHaveBeenLastCalledWith({ area: 'local', entryKey: 'theme', storeKey: APP, frameId: 0 });
    expect(rowTexts()).toEqual([`theme | dark | ${APP}`, `token | app-token | ${APP}`, `token | auth-token | ${AUTH}`]);
  });

  it('a search jump lands in the store it names: that store joins the listed ones and its entry opens through its frame', async () => {
    installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    const view = await renderPanel();
    // The page's store alone is listed when the jump lands.
    await openMenu();
    fireEvent.click(screen.getByLabelText('All origins'));
    await flush();
    expect(rowTexts()).toEqual(['theme | dark | -', 'token | app-token | -']);

    // The same key in the page's own store is not the one asked for.
    view.rerender(<Harness jump={{ kind: 'dom', area: 'local', storeKey: NESTED_KEY, row: 'token' }} />);
    for (let i = 0; i < 4; i++) await flush();
    expect(onOpenDomEntry).toHaveBeenCalledTimes(1);
    expect(onOpenDomEntry).toHaveBeenLastCalledWith({
      area: 'local',
      entryKey: 'token',
      storeKey: NESTED_KEY,
      frameId: 8,
    });
    expect(scopeTrigger().textContent).toContain('Origins');
    expect(listedCount()).toBe('2');
    expect(rowTexts()).toEqual([
      `theme | dark | ${APP}`,
      `token | app-token | ${APP}`,
      `token | nested-token | ${APP}`,
    ]);
  });

  it('a jump whose store has left the page lands on the section alone: nothing opens, the list stays', async () => {
    installHost([PAGE_SCOPE, AUTH_SCOPE]);
    const view = await renderPanel();
    await openMenu();
    fireEvent.click(screen.getByLabelText('All origins'));
    await flush();

    view.rerender(<Harness jump={{ kind: 'dom', area: 'session', storeKey: NESTED_KEY, row: 'token' }} />);
    for (let i = 0; i < 4; i++) await flush();
    expect(screen.getByRole('button', { name: /Session storage/ }).getAttribute('data-active')).toBe('true');
    expect(onOpenDomEntry).not.toHaveBeenCalled();
    expect(scopeTrigger().textContent).toContain(APP);
  });

  it('an editor tab’s reveal lists its entry’s store, whatever the menu was narrowed to', async () => {
    installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    const view = await renderPanel();
    await openMenu();
    fireEvent.click(screen.getByLabelText('All origins'));
    await flush();
    expect(rowTexts()).toHaveLength(2);

    // No row named: the tab's document is the active row, and no document opens.
    view.rerender(<Harness jump={{ kind: 'dom', area: 'local', storeKey: AUTH }} />);
    for (let i = 0; i < 4; i++) await flush();
    expect(onOpenDomEntry).not.toHaveBeenCalled();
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
    expect(readIndexedDbRecords).toHaveBeenLastCalledWith(42, 8, 'oh-app', 'kv', 0, 50, undefined, NESTED_SCOPE.origin);
    const crumb = document.querySelector('.dt-storage-crumb');
    expect(crumb?.querySelector('.dt-storage-origin-name')?.textContent).toBe(APP);
    expect(crumb?.querySelector('.dt-storage-partition-chip')).not.toBeNull();

    fireEvent.click(screen.getByTitle('Open this record in the editor'));
    expect(onOpenIdbRecord).toHaveBeenLastCalledWith({
      database: 'oh-app',
      store: 'kv',
      primaryKeyWire: '{"s":"who"}',
      keyPreview: '"who"',
      storeKey: NESTED_KEY,
      frameId: 8,
    });
  });

  it('a reveal of an object store that names no store opens it in the page’s, which joins the listed ones', async () => {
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
    expect(readIndexedDbRecords).toHaveBeenLastCalledWith(42, 0, 'oh-app', 'kv', 0, 50, undefined, PAGE_SCOPE.origin);
    expect(scopeTrigger().textContent).toContain('Origins');
    expect(listedCount()).toBe('2');
    expect(onOpenIdbRecord).toHaveBeenLastCalledWith({
      database: 'oh-app',
      store: 'kv',
      primaryKeyWire: '{"s":"who"}',
      keyPreview: '"who"',
      storeKey: APP,
      frameId: 0,
    });
  });

  it('a search jump on a record opens the object store of the store it names, not the page’s of the same names', async () => {
    const { readIndexedDbRecords } = installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    const view = await renderPanel();
    // The page's store alone is listed when the jump lands.
    await openMenu();
    fireEvent.click(screen.getByLabelText('All origins'));
    await flush();

    view.rerender(
      <Harness jump={{ kind: 'idb', database: 'oh-app', store: 'kv', storeKey: NESTED_KEY, row: '{"s":"who"}' }} />,
    );
    for (let i = 0; i < 6; i++) await flush();
    expect(readIndexedDbRecords).toHaveBeenLastCalledWith(42, 8, 'oh-app', 'kv', 0, 50, undefined, NESTED_SCOPE.origin);
    expect(readIndexedDbRecords.mock.calls.some(([, frameId]) => frameId === 0)).toBe(false);
    expect(scopeTrigger().textContent).toContain('Origins');
    expect(listedCount()).toBe('2');
    const crumb = document.querySelector('.dt-storage-crumb');
    expect(crumb?.querySelector('.dt-storage-partition-chip')).not.toBeNull();
    expect(onOpenIdbRecord).toHaveBeenCalledTimes(1);
    expect(onOpenIdbRecord).toHaveBeenLastCalledWith({
      database: 'oh-app',
      store: 'kv',
      primaryKeyWire: '{"s":"who"}',
      keyPreview: '"who"',
      storeKey: NESTED_KEY,
      frameId: 8,
    });
  });

  it('a jump on a cache entry opens the cache of the store it names', async () => {
    const { readCacheEntries } = installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    const view = await renderPanel();
    await openMenu();
    fireEvent.click(screen.getByLabelText('All origins'));
    await flush();

    view.rerender(
      <Harness jump={{ kind: 'cache', cache: 'oh-assets', storeKey: AUTH, row: `GET ${AUTH}/logo.svg` }} />,
    );
    for (let i = 0; i < 6; i++) await flush();
    expect(readCacheEntries).toHaveBeenLastCalledWith(42, 4, 'oh-assets', 0, 50, AUTH_SCOPE.origin);
    expect(onOpenCacheEntry).toHaveBeenLastCalledWith({
      cache: 'oh-assets',
      url: `${AUTH}/logo.svg`,
      method: 'GET',
      storeKey: AUTH,
      frameId: 4,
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
    expect(clearButton().textContent).toBe('Clear Cache Storage');
    await clearAndConfirm();
    for (let i = 0; i < 3; i++) await flush();
    expect(deleteCache.mock.calls).toEqual([
      [42, 0, 'oh-assets', PAGE_SCOPE.origin],
      [42, 4, 'oh-assets', AUTH_SCOPE.origin],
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

      expect(clearButton().textContent).toBe('Clear everything');
      await clearAndConfirm();
      for (let i = 0; i < 3; i++) await flush();
      expect(clearSiteData.mock.calls.map(([, frameId]) => frameId)).toEqual([0, 4, 8]);

      // "All origins" unticked leaves the page's store alone.
      await openMenu();
      fireEvent.click(screen.getByLabelText('All origins'));
      for (let i = 0; i < 3; i++) await flush();
      expect(container.querySelectorAll('.dt-storage-quota-store-row')).toHaveLength(0);
      expect(screen.getByText('4.8 MB used')).toBeDefined();

      clearSiteData.mockClear();
      await clearAndConfirm();
      for (let i = 0; i < 3; i++) await flush();
      expect(clearSiteData.mock.calls.map(([, frameId]) => frameId)).toEqual([0]);
    } finally {
      unregisterCapability('originDataClearing');
    }
  });
});

describe('Storage window — a write the person pressed for', () => {
  /** The window's working line: its phase and the tone it landed on. */
  const line = (): HTMLElement | null => document.querySelector<HTMLElement>('[data-testid="oh-send-pulse"]');
  const landed = (): string => `${line()?.getAttribute('data-phase')} ${line()?.getAttribute('data-tone')}`;
  const rowDelete = (row: number): HTMLButtonElement =>
    document
      .querySelectorAll('.dt-storage-row')
      [row].querySelectorAll<HTMLButtonElement>('button.dt-storage-action')[1];

  it('a row’s delete plays the window’s line, which lands on success', async () => {
    const { removeDomStorage } = installHost([PAGE_SCOPE]);
    await renderPanel();
    expect(line()).toBeNull();

    fireEvent.click(rowDelete(0));
    expect(line()?.getAttribute('data-phase')).toBe('inflight');
    for (let i = 0; i < 3; i++) await flush();
    expect(removeDomStorage).toHaveBeenCalledWith(42, 0, 'local', 'theme', PAGE_SCOPE.origin);
    expect(landed()).toBe('settled success');
  });

  it('a delete that did not go in lands on error, and the next one that does lands on success', async () => {
    const { removeDomStorage } = installHost([PAGE_SCOPE]);
    removeDomStorage.mockImplementationOnce(() => Promise.resolve(false));
    await renderPanel();

    fireEvent.click(rowDelete(0));
    for (let i = 0; i < 3; i++) await flush();
    expect(landed()).toBe('settled error');

    fireEvent.click(rowDelete(0));
    for (let i = 0; i < 3; i++) await flush();
    expect(landed()).toBe('settled success');
  });

  it('a section’s Clear lands on the line too', async () => {
    const { clearDomStorage } = installHost([PAGE_SCOPE]);
    await renderPanel();

    await clearAndConfirm();
    for (let i = 0; i < 3; i++) await flush();
    expect(clearDomStorage).toHaveBeenCalledTimes(1);
    expect(landed()).toBe('settled success');
  });

  it('a database’s delete, armed and pressed, lands on the line', async () => {
    const { deleteIndexedDbDatabase } = installHost([PAGE_SCOPE]);
    await renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'IndexedDB' }));
    for (let i = 0; i < 3; i++) await flush();

    const bin = document.querySelector<HTMLButtonElement>('.dt-storage-idb-db-header button.dt-storage-action');
    if (bin === null) throw new Error('no database is listed');
    fireEvent.click(bin);
    expect(line()).toBeNull();
    fireEvent.click(bin);
    for (let i = 0; i < 3; i++) await flush();
    expect(deleteIndexedDbDatabase).toHaveBeenCalledWith(42, 0, 'oh-app', PAGE_SCOPE.origin);
    expect(landed()).toBe('settled success');
  });

  it('Refresh after a write plays its sweep and no line: a read lands on nothing', async () => {
    installHost([PAGE_SCOPE]);
    await renderPanel();
    fireEvent.click(rowDelete(0));
    for (let i = 0; i < 3; i++) await flush();
    const settled = line();
    if (settled === null) throw new Error('the write played no line');
    fireEvent.animationEnd(settled);
    expect(line()).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh storage' }));
    expect(line()?.getAttribute('data-phase')).toBe('inflight');
    for (let i = 0; i < 3; i++) await flush();
    const sweep = line();
    if (sweep === null) throw new Error('the read played no sweep');
    fireEvent.animationIteration(sweep);
    expect(line()).toBeNull();
  });
});
