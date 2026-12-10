// @vitest-environment jsdom
/**
 * Storage tool window — reveals into the Cookies section. Two gestures
 * land here: an editor tab's "Reveal in Storage" (its document is the
 * active row — the section switches AND that row comes into view) and a
 * header row's "Show in Storage" (the jar rows that header names are
 * highlighted, none opened, the first one brought into view, until the
 * scope bar's chip clears them). A search jump names the host its
 * cookie was read through, which joins the listed ones.
 */

import type { HostNavigation } from '@openheaders/core/navigation';
import { setHostNavigation } from '@openheaders/core/navigation';
import { StoragePanel, type StorageRevealRequest } from '@openheaders/ui/panel/components/storage/StoragePanel';
import { jarCookieToKey } from '@openheaders/ui/panel/data/cookies/cookie-edit';
import {
  __resetCookieJarCacheForTests,
  type JarCookie,
  jarCookieRowKey,
  setCookieJarFetcher,
} from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import { cookieTabId } from '@openheaders/ui/panel/data/inspector-tab';
import type { StorageInspectorHost } from '@openheaders/ui/panel/host-storage-inspector';
import { setStorageInspectorHost } from '@openheaders/ui/panel/host-storage-inspector';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

/** No frame answered for the store: nothing is said of the entry. */
const UNREACHED: { reached: false } = { reached: false };

const scrolled: Element[] = [];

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
  // jsdom has no layout — record which element a reveal brought into view.
  Element.prototype.scrollIntoView = function scrollIntoView(this: Element): void {
    scrolled.push(this);
  };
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
    readDomStorage: vi.fn(() => Promise.resolve({ entries: [], truncated: false })),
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

function makeCookie(over: Partial<JarCookie> = {}): JarCookie {
  return {
    name: 'session',
    value: 'abc123',
    domain: 'openheaders.io',
    path: '/',
    hostOnly: true,
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    session: true,
    ...over,
  };
}

const SESSION = makeCookie();
const THEME = makeCookie({ name: 'theme', value: 'dark' });
const TZ = makeCookie({ name: 'tz', value: 'Europe%2FMadrid' });

async function flush(ms = 20): Promise<void> {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
}

const onOpenCookie = vi.fn();

/** The panel shell's half of the seam: a reveal is handed down once and
 *  dropped as soon as the panel reports it consumed; a new one follows
 *  the same way. */
function RevealHarness({ initial, activeTabId }: { initial: StorageRevealRequest; activeTabId?: string }) {
  const [reveal, setReveal] = useState<StorageRevealRequest | null>(initial);
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setReveal(initial);
  }
  return (
    <StoragePanel
      onHide={vi.fn()}
      onOpenIdbRecord={vi.fn()}
      onOpenDomEntry={vi.fn()}
      onOpenCookie={onOpenCookie}
      onOpenCacheEntry={vi.fn()}
      reveal={reveal}
      onRevealConsumed={() => setReveal(null)}
      activeStorageTabId={activeTabId ?? null}
    />
  );
}

async function renderReveal(initial: StorageRevealRequest, activeTabId?: string) {
  const view = render(<RevealHarness initial={initial} activeTabId={activeTabId} />);
  for (let i = 0; i < 6; i++) await flush();
  return view;
}

function rowOf(name: string): HTMLElement {
  return screen.getByText(name).closest('.dt-storage-row') as HTMLElement;
}

beforeEach(() => {
  vi.useFakeTimers();
  setHostNavigation(NAV);
  __resetCookieJarCacheForTests();
  installHost();
  setCookieJarFetcher(() => Promise.resolve([SESSION, THEME, TZ]));
  scrolled.length = 0;
  onOpenCookie.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  __resetCookieJarCacheForTests();
});

describe('an editor tab reveals its cookie', () => {
  it('switches to Cookies and brings the tab’s own row into view', async () => {
    await renderReveal({ kind: 'cookies' }, cookieTabId(jarCookieToKey(THEME)));

    const row = rowOf('theme');
    expect(row.className).toContain('dt-storage-row--active');
    expect(scrolled).toEqual([row]);
  });

  it('scrolls nowhere when no row is the active document', async () => {
    await renderReveal({ kind: 'cookies' });

    expect(screen.getByText('theme')).toBeTruthy();
    expect(scrolled).toEqual([]);
  });
});

describe('a search jump lands on a cookie', () => {
  const apiOnly = makeCookie({ name: 'api_token', domain: 'api.openheaders.io' });

  it('lists the host the cookie was read through and opens its row, though the page has no frame there', async () => {
    setCookieJarFetcher((url) =>
      Promise.resolve(url.startsWith('https://api.openheaders.io') ? [apiOnly] : [SESSION, THEME, TZ]),
    );
    await renderReveal({ kind: 'cookies', origin: 'https://api.openheaders.io', row: jarCookieRowKey(apiOnly) });

    expect(screen.getByText('api_token')).toBeTruthy();
    expect(onOpenCookie).toHaveBeenCalledTimes(1);
    expect(onOpenCookie.mock.calls[0][0].cookie.name).toBe('api_token');
    expect(onOpenCookie.mock.calls[0][0].scopeUrl).toBe('https://api.openheaders.io/');
  });

  it('waits for the named host’s jar when the section already lists the page’s', async () => {
    let release: (cookies: JarCookie[]) => void = () => {};
    setCookieJarFetcher((url) =>
      url.startsWith('https://api.openheaders.io')
        ? new Promise<JarCookie[]>((resolve) => {
            release = resolve;
          })
        : Promise.resolve([SESSION, THEME, TZ]),
    );
    const view = await renderReveal({ kind: 'cookies' });
    expect(screen.getByText('theme')).toBeTruthy();

    // The jump names a host the section has not read yet.
    view.rerender(
      <RevealHarness
        initial={{ kind: 'cookies', origin: 'https://api.openheaders.io', row: jarCookieRowKey(apiOnly) }}
      />,
    );
    for (let i = 0; i < 4; i++) await flush();
    // The page's cookies are still listed; the jump is parked.
    expect(screen.getByText('theme')).toBeTruthy();
    expect(onOpenCookie).not.toHaveBeenCalled();

    release([apiOnly]);
    for (let i = 0; i < 4; i++) await flush();
    expect(onOpenCookie).toHaveBeenCalledTimes(1);
    expect(onOpenCookie.mock.calls[0][0].cookie.name).toBe('api_token');
  });

  it('a jump that names no host lands on one of the page’s own', async () => {
    await renderReveal({ kind: 'cookies', row: jarCookieRowKey(TZ) });

    expect(onOpenCookie).toHaveBeenCalledTimes(1);
    expect(onOpenCookie.mock.calls[0][0].cookie.name).toBe('tz');
  });
});

describe('a header row shows its cookies', () => {
  const highlight = { rows: [jarCookieRowKey(THEME), jarCookieRowKey(TZ)], origin: SCOPE.origin };

  it('marks the named rows, opens none, and brings the first into view', async () => {
    await renderReveal({ kind: 'cookies', highlight });

    expect(rowOf('theme').className).toContain('dt-storage-row--highlighted');
    expect(rowOf('tz').className).toContain('dt-storage-row--highlighted');
    expect(rowOf('session').className).not.toContain('dt-storage-row--highlighted');
    expect(rowOf('theme').getAttribute('aria-selected')).toBe('false');
    expect(onOpenCookie).not.toHaveBeenCalled();
    expect(scrolled).toEqual([rowOf('theme')]);
  });

  it('counts them in the scope bar, and the chip clears the highlight', async () => {
    await renderReveal({ kind: 'cookies', highlight });

    fireEvent.click(screen.getByRole('button', { name: /Highlighted: 2/ }));

    expect(rowOf('theme').className).not.toContain('dt-storage-row--highlighted');
    expect(screen.queryByRole('button', { name: /Highlighted/ })).toBeNull();
  });

  it('lists the request’s own host and marks every cookie it names, though the page has no frame there', async () => {
    const apiOnly = makeCookie({ name: 'api_token', domain: 'api.openheaders.io' });
    setCookieJarFetcher((url) =>
      Promise.resolve(url.startsWith('https://api.openheaders.io') ? [apiOnly, THEME] : [SESSION, THEME, TZ]),
    );
    await renderReveal({
      kind: 'cookies',
      highlight: { rows: [jarCookieRowKey(apiOnly), jarCookieRowKey(THEME)], origin: 'https://api.openheaders.io' },
    });

    expect(rowOf('api_token').className).toContain('dt-storage-row--highlighted');
    expect(rowOf('theme').className).toContain('dt-storage-row--highlighted');
    expect(rowOf('session').className).not.toContain('dt-storage-row--highlighted');
    expect(screen.getByRole('button', { name: /Highlighted: 2/ })).toBeTruthy();
  });

  it('says "Not in the jar" for a header that names no cookie the jar holds, and marks no row', async () => {
    await renderReveal({ kind: 'cookies', highlight: { rows: [], origin: SCOPE.origin } });

    expect(screen.queryByRole('button', { name: /Highlighted/ })).toBeNull();
    expect(document.querySelectorAll('.dt-storage-row--highlighted')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: /Not in the jar/ }));
    expect(screen.queryByRole('button', { name: /Not in the jar/ })).toBeNull();
  });

  it('says it for a cookie gone from the jar since the header was read', async () => {
    const gone = jarCookieRowKey(makeCookie({ name: 'dropped', domain: 'app.openheaders.io' }));
    await renderReveal({ kind: 'cookies', highlight: { rows: [gone], origin: SCOPE.origin } });

    expect(screen.getByRole('button', { name: /Not in the jar/ })).toBeTruthy();
  });

  it('counts only the rows this scope holds', async () => {
    const elsewhere = jarCookieRowKey(makeCookie({ name: 'other', domain: 'docs.openheaders.io' }));
    await renderReveal({ kind: 'cookies', highlight: { rows: [jarCookieRowKey(THEME), elsewhere], origin: '' } });

    expect(screen.getByRole('button', { name: /Highlighted: 1/ })).toBeTruthy();
  });
});
