// @vitest-environment jsdom
/**
 * Storage tool window on a page of several stores — Local and Session
 * storage list the chosen stores' entries as one list under an origins
 * menu; IndexedDB, Cache Storage and Usage read one store, picked from
 * the same roster.
 */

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

function installHost(scopes: StorageScope[]) {
  const listIndexedDb = vi.fn(() => Promise.resolve([]));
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
    readIndexedDbRecords: vi.fn(() => Promise.resolve({ records: [], truncated: false })),
    readIndexedDbRecordDocument: vi.fn(() => Promise.resolve(null)),
    writeIndexedDbRecord: vi.fn(() => Promise.resolve({ ok: true })),
    deleteIndexedDbRecord: vi.fn(() => Promise.resolve(true)),
    clearIndexedDbStore: vi.fn(() => Promise.resolve(true)),
    deleteIndexedDbDatabase: vi.fn(() => Promise.resolve(true)),
    listCaches: vi.fn(() => Promise.resolve([])),
    readCacheEntries: vi.fn(() => Promise.resolve({ entries: [], truncated: false })),
    readCacheEntryDocument: vi.fn(() => Promise.resolve(null)),
    readQuota: vi.fn(() => Promise.resolve({ usage: 4096, quota: 120_000_000, breakdown: [] })),
    clearSiteData: vi.fn(() => Promise.resolve(true)),
    setQuotaOverride: vi.fn(() => Promise.resolve(true)),
    deleteCache: vi.fn(() => Promise.resolve(true)),
    deleteCacheEntry: vi.fn(() => Promise.resolve(true)),
    subscribeStorageInvalidations: () => () => {},
  };
  setStorageInspectorHost(host);
  return { listIndexedDb, clearDomStorage };
}

async function flush(ms = 1): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

const onOpenDomEntry = vi.fn();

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
      onOpenIdbRecord={vi.fn()}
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

  it('IndexedDB reads one store — the page’s until another is picked from the same roster', async () => {
    const { listIndexedDb } = installHost([PAGE_SCOPE, AUTH_SCOPE, NESTED_SCOPE]);
    await renderPanel();
    fireEvent.click(screen.getByRole('button', { name: 'IndexedDB' }));
    for (let i = 0; i < 3; i++) await flush();
    expect(listIndexedDb).toHaveBeenLastCalledWith(42, 0);

    const picker = screen.getByLabelText('Storage origin') as HTMLSelectElement;
    expect([...picker.options].map((option) => option.textContent)).toEqual([
      APP,
      `${AUTH} (iframe)`,
      `${APP} (iframe) · partitioned`,
    ]);
    fireEvent.change(picker, { target: { value: picker.options[2].value } });
    for (let i = 0; i < 3; i++) await flush();
    expect(listIndexedDb).toHaveBeenLastCalledWith(42, 8);
  });
});
