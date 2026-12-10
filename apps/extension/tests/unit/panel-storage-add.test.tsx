// @vitest-environment jsdom
/**
 * Storage tool window — the scope bar's Add button. Adding is a named
 * button beside the section's Clear: "Add item" on the DOM areas (it
 * opens the grid's add row), "Add cookie" on a writable jar — there on
 * an empty jar too, where Clear is not — and no button at all on the
 * sections that take no new row.
 */

import type { HostNavigation } from '@openheaders/core/navigation';
import { setHostNavigation } from '@openheaders/core/navigation';
import { StoragePanel } from '@openheaders/ui/panel/components/storage/StoragePanel';
import {
  __resetCookieJarCacheForTests,
  setCookieJarFetcher,
  setCookieJarWriter,
} from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import type { StorageInspectorHost } from '@openheaders/ui/panel/host-storage-inspector';
import { setStorageInspectorHost } from '@openheaders/ui/panel/host-storage-inspector';
// The Add cookie form's save chord reads `keyboard.save` from the
// settings registry — import the schema barrel for its side effects.
import '@openheaders/ui/workbench/settings/schema';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

/** No frame answered for the store: nothing is said of the entry. */
const UNREACHED: { reached: false } = { reached: false };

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

const SCOPE = { frameId: 0, origin: 'https://openheaders.io', url: 'https://openheaders.io/', isMainFrame: true };

function installHost(): void {
  const host: StorageInspectorHost = {
    listScopes: vi.fn(() => Promise.resolve([{ ...SCOPE }])),
    readDomStorage: vi.fn(() =>
      Promise.resolve({ entries: [{ key: 'theme', value: 'dark', valueLength: 4 }], truncated: false }),
    ),
    readDomStorageValue: vi.fn(() => Promise.resolve(UNREACHED)),
    writeDomStorage: vi.fn(() => Promise.resolve(true)),
    renameDomStorage: vi.fn(() => Promise.resolve({ ok: true })),
    removeDomStorage: vi.fn(() => Promise.resolve(true)),
    clearDomStorage: vi.fn(() => Promise.resolve(true)),
    listIndexedDb: vi.fn(() => Promise.resolve([])),
    readIndexedDbRecords: vi.fn(() => Promise.resolve({ records: [], truncated: false })),
    readIndexedDbRecordDocument: vi.fn(() => Promise.resolve(UNREACHED)),
    writeIndexedDbRecord: vi.fn(() => Promise.resolve({ ok: true })),
    deleteIndexedDbRecord: vi.fn(() => Promise.resolve(true)),
    clearIndexedDbStore: vi.fn(() => Promise.resolve(true)),
    deleteIndexedDbDatabase: vi.fn(() => Promise.resolve(true)),
    listCaches: vi.fn(() => Promise.resolve([])),
    readCacheEntries: vi.fn(() => Promise.resolve({ entries: [], truncated: false })),
    readCacheEntryDocument: vi.fn(() => Promise.resolve(UNREACHED)),
    readQuota: vi.fn(() => Promise.resolve({ usage: 4096, quota: 120_000_000, breakdown: [] })),
    clearSiteData: vi.fn(() => Promise.resolve(true)),
    setQuotaOverride: vi.fn(() => Promise.resolve(true)),
    deleteCache: vi.fn(() => Promise.resolve(true)),
    deleteCacheEntry: vi.fn(() => Promise.resolve(true)),
    subscribeStorageInvalidations: () => () => {},
  };
  setStorageInspectorHost(host);
}

async function flush(ms = 1): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

async function renderPanel(): Promise<void> {
  render(
    <StoragePanel
      onHide={vi.fn()}
      onOpenIdbRecord={vi.fn()}
      onOpenDomEntry={vi.fn()}
      onOpenCookie={vi.fn()}
      onOpenCacheEntry={vi.fn()}
      reveal={null}
      onRevealConsumed={vi.fn()}
    />,
  );
  await flush();
  await flush();
}

async function openSection(name: string): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name }));
  await flush();
  await flush();
}

beforeEach(() => {
  vi.useFakeTimers();
  setHostNavigation(NAV);
  __resetCookieJarCacheForTests();
  installHost();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  __resetCookieJarCacheForTests();
});

describe('Storage scope bar — Add', () => {
  it('names the gesture on a DOM area and opens the add row', async () => {
    await renderPanel();

    expect(screen.queryByLabelText('New entry key')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Add item' }));
    expect(screen.getByLabelText('New entry key')).toBeTruthy();
  });

  it('keeps Add item on session storage', async () => {
    await renderPanel();
    await openSection('Session storage');

    expect(screen.getByRole('button', { name: 'Add item' })).toBeTruthy();
  });

  it('offers Add cookie on a writable jar — an empty one too, where Clear is not', async () => {
    setCookieJarFetcher(() => Promise.resolve([]));
    setCookieJarWriter({
      set: vi.fn().mockResolvedValue({ cookie: null }),
      remove: vi.fn().mockResolvedValue(false),
      clearSite: vi.fn().mockResolvedValue(true),
    });
    await renderPanel();
    await openSection('Cookies');

    expect(screen.getByText('No cookies for openheaders.io.')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Add cookie' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Clear cookies' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add item' })).toBeNull();
  });

  it('hides Add cookie on a jar the host cannot write', async () => {
    setCookieJarFetcher(() => Promise.resolve([]));
    await renderPanel();
    await openSection('Cookies');

    expect(screen.getByText('No cookies for openheaders.io.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add cookie' })).toBeNull();
  });

  it.each(['IndexedDB', 'Cache Storage', 'Usage'])('has no add button on %s', async (section) => {
    await renderPanel();
    await openSection(section);

    expect(screen.queryByRole('button', { name: /^Add / })).toBeNull();
  });
});

describe('Storage → Cookies — a cookie saved for a host the section does not list', () => {
  // Another site: the page's own jar holds every cookie of its subdomains.
  const OTHER = 'https://cdn-openheaders.io';
  const SAVED = {
    name: 'probe',
    value: '1',
    domain: '.cdn-openheaders.io',
    path: '/',
    hostOnly: false,
    httpOnly: false,
    secure: true,
    session: true,
  };

  it('joins the listed hosts, so the save is read back and never lands out of sight', async () => {
    const fetcher = vi.fn((url: string) => Promise.resolve(new URL(url).origin === OTHER ? [SAVED] : []));
    const set = vi.fn().mockResolvedValue({ cookie: SAVED });
    setCookieJarFetcher(fetcher);
    setCookieJarWriter({ set, remove: vi.fn().mockResolvedValue(false) });
    await renderPanel();
    await openSection('Cookies');
    const askedOf = (): string[] => fetcher.mock.calls.map(([url]) => new URL(url).origin);
    expect(askedOf()).not.toContain(OTHER);

    fireEvent.click(screen.getByRole('button', { name: 'Add cookie' }));
    await flush();
    fireEvent.paste(screen.getByLabelText('Paste a cookie header or code'), {
      clipboardData: { getData: () => 'probe=1; Domain=cdn-openheaders.io; Path=/; Secure' },
    });
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));
    for (let i = 0; i < 4; i++) await flush();

    expect(set).toHaveBeenCalledTimes(1);
    expect(set.mock.calls[0][0]).toMatchObject({ name: 'probe', domain: 'cdn-openheaders.io', hostOnly: false });
    expect(askedOf()).toContain(OTHER);
    expect(screen.getByText('probe')).toBeTruthy();
  });
});
