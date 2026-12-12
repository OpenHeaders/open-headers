// @vitest-environment jsdom
/**
 * Storage tool window — the word of a write that went in. An add, a
 * save and a delete the person pressed for each say their word in the
 * scope bar, left of the section's Clear and in its own colour's name,
 * for four seconds; a write that failed says none. The bar says one
 * outcome at a time: the next write's word takes the last one's place,
 * a Clear takes a write's word away, and a write ends the Clear's.
 */

import type { HostNavigation } from '@openheaders/core/navigation';
import { setHostNavigation } from '@openheaders/core/navigation';
import { StoragePanel } from '@openheaders/ui/panel/components/storage/StoragePanel';
import { OUTCOME_WORD_MS, useWriteWord } from '@openheaders/ui/panel/components/storage/use-write-word';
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
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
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

function installHost() {
  const writeDomStorage = vi.fn(() => Promise.resolve(true));
  const host: StorageInspectorHost = {
    listScopes: vi.fn(() => Promise.resolve([{ ...SCOPE }])),
    readDomStorage: vi.fn(() =>
      Promise.resolve({ entries: [{ key: 'theme', value: 'dark', valueLength: 4 }], truncated: false }),
    ),
    readDomStorageValue: vi.fn(() => Promise.resolve(UNREACHED)),
    writeDomStorage,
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
  return { writeDomStorage };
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

/** The word the bar says now and the act it is drawn as; `null` when it says none. */
function said(): { text: string | null; act: string | undefined } | null {
  const word = document.querySelector<HTMLElement>('.dt-storage-write-word');
  return word === null ? null : { text: word.textContent, act: word.dataset.word };
}

async function addItem(key: string): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name: 'Add item' }));
  fireEvent.change(screen.getByLabelText('New entry key'), { target: { value: key } });
  fireEvent.keyDown(screen.getByLabelText('New entry key'), { key: 'Enter' });
  for (let i = 0; i < 3; i++) await flush();
}

/** Press the section's Clear, then answer its question with the confirming button. */
async function clearAndConfirm(): Promise<void> {
  const clear = document.querySelector<HTMLButtonElement>('button.dt-storage-clear');
  if (clear === null) throw new Error('no Clear button is drawn');
  fireEvent.click(clear);
  await flush(50);
  const asked = document.querySelectorAll<HTMLButtonElement>('.dt-confirm-popover .ant-btn-dangerous');
  if (asked.length === 0) throw new Error('no question is open');
  fireEvent.click(asked[asked.length - 1]);
  for (let i = 0; i < 3; i++) await flush();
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

describe('Storage scope bar — the word of a write that went in', () => {
  it('an added item says "✓ added" left of the section’s Clear, which stays, and the word goes after four seconds', async () => {
    installHost();
    await renderPanel();
    expect(said()).toBeNull();

    await addItem('token');

    expect(said()).toEqual({ text: '✓ added', act: 'added' });
    const word = document.querySelector('.dt-storage-write-word');
    expect(word?.getAttribute('role')).toBe('status');
    expect(word?.nextElementSibling?.classList.contains('dt-storage-clear-group')).toBe(true);
    expect(document.querySelector('button.dt-storage-clear')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Add item' })).toBeTruthy();

    await flush(OUTCOME_WORD_MS - 100);
    expect(said()).not.toBeNull();
    await flush(200);
    expect(said()).toBeNull();
  });

  it('an edited item says "✓ saved" and a deleted one "✓ deleted" — the next word takes the last one’s place', async () => {
    installHost();
    await renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Edit theme' }));
    fireEvent.change(screen.getByLabelText('Entry value'), { target: { value: 'light' } });
    fireEvent.keyDown(screen.getByLabelText('Entry value'), { key: 'Enter' });
    for (let i = 0; i < 3; i++) await flush();
    expect(said()).toEqual({ text: '✓ saved', act: 'saved' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete theme' }));
    for (let i = 0; i < 3; i++) await flush();
    expect(said()).toEqual({ text: '✓ deleted', act: 'deleted' });
    expect(document.querySelectorAll('.dt-storage-write-word')).toHaveLength(1);
  });

  it('a write that failed says no word — the bar’s note says it failed', async () => {
    const { writeDomStorage } = installHost();
    writeDomStorage.mockResolvedValue(false);
    await renderPanel();

    await addItem('token');

    expect(said()).toBeNull();
    expect(document.querySelector('.dt-storage-scope-note')?.textContent).toContain('write failed');
  });

  it('a Clear takes a write’s word away and says its own in the Clear button’s place; a write after it ends the Clear’s', async () => {
    installHost();
    await renderPanel();
    await addItem('token');
    expect(said()?.text).toBe('✓ added');

    await clearAndConfirm();
    expect(said()).toBeNull();
    expect(document.querySelector('.dt-storage-quota-clear-done')?.textContent).toBe('✓ cleared');
    expect(document.querySelector('button.dt-storage-clear')).toBeNull();

    await addItem('again');
    expect(said()?.text).toBe('✓ added');
    expect(document.querySelector('.dt-storage-quota-clear-done')).toBeNull();
    expect(document.querySelector('button.dt-storage-clear')).not.toBeNull();
  });

  it('the word goes with its section', async () => {
    installHost();
    await renderPanel();
    await addItem('token');
    expect(said()).not.toBeNull();

    await openSection('Session storage');
    expect(said()).toBeNull();
  });

  it('a cookie from the Add form says "✓ added", and a row’s bin "✓ deleted"', async () => {
    installHost();
    const SAVED = {
      name: 'probe',
      value: '1',
      domain: 'openheaders.io',
      path: '/',
      hostOnly: true,
      httpOnly: false,
      secure: true,
      session: true,
    };
    setCookieJarFetcher(() => Promise.resolve([SAVED]));
    setCookieJarWriter({
      set: vi.fn().mockResolvedValue({ cookie: { ...SAVED, name: 'fresh' } }),
      remove: vi.fn().mockResolvedValue(true),
    });
    await renderPanel();
    await openSection('Cookies');

    fireEvent.click(screen.getByRole('button', { name: 'Add cookie' }));
    await flush();
    fireEvent.paste(screen.getByLabelText('Paste a cookie header or code'), {
      clipboardData: { getData: () => 'fresh=1; Path=/; Secure' },
    });
    await flush();
    fireEvent.click(screen.getByRole('button', { name: /Save$/ }));
    for (let i = 0; i < 4; i++) await flush();
    expect(said()).toEqual({ text: '✓ added', act: 'added' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete cookie probe' }));
    await flush(50);
    const asked = document.querySelectorAll<HTMLButtonElement>('.dt-cookie-delete-confirm .ant-btn-dangerous');
    expect(asked.length).toBeGreaterThan(0);
    fireEvent.click(asked[asked.length - 1]);
    for (let i = 0; i < 4; i++) await flush();
    expect(said()).toEqual({ text: '✓ deleted', act: 'deleted' });
  });
});

describe('useWriteWord', () => {
  const landed = (): Promise<boolean> => Promise.resolve(true);
  const failed = (): Promise<boolean> => Promise.resolve(false);
  const mount = () => renderHook(() => useWriteWord((write) => write()));

  it('says the word of a write that went in, for four seconds, and answers what the write answered', async () => {
    const { result } = mount();
    let ok = false;
    await act(async () => {
      ok = await result.current.ask('saved', landed);
    });
    expect(ok).toBe(true);
    expect(result.current.word).toBe('saved');

    await flush(OUTCOME_WORD_MS - 1);
    expect(result.current.word).toBe('saved');
    await flush(1);
    expect(result.current.word).toBeNull();
  });

  it('says nothing of a write that failed, and leaves the word that stands', async () => {
    const { result } = mount();
    await act(async () => {
      await result.current.ask('added', landed);
    });
    let ok = true;
    await act(async () => {
      ok = await result.current.ask('deleted', failed);
    });
    expect(ok).toBe(false);
    expect(result.current.word).toBe('added');
  });

  it('the next write’s word starts its own four seconds', async () => {
    const { result } = mount();
    await act(async () => {
      await result.current.ask('added', landed);
    });
    await flush(OUTCOME_WORD_MS - 500);
    await act(async () => {
      await result.current.ask('deleted', landed);
    });
    await flush(OUTCOME_WORD_MS - 500);
    expect(result.current.word).toBe('deleted');
    await flush(500);
    expect(result.current.word).toBeNull();
  });

  it('a drop takes the word away, and a write still out at the drop says nothing when it lands', async () => {
    const { result } = mount();
    await act(async () => {
      await result.current.ask('added', landed);
    });
    act(() => result.current.drop());
    expect(result.current.word).toBeNull();

    let land: (ok: boolean) => void = () => {};
    let asking: Promise<boolean> = Promise.resolve(false);
    act(() => {
      asking = result.current.ask('deleted', () => new Promise<boolean>((resolve) => (land = resolve)));
    });
    act(() => result.current.drop());
    await act(async () => {
      land(true);
      await asking;
    });
    expect(result.current.word).toBeNull();
  });
});
