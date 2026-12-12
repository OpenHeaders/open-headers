// @vitest-environment jsdom
/**
 * Storage tool window — where its grids' dragged column widths are kept.
 * The tool mounts no holder of its own: the widths are its host's, so a
 * host that holds them above the tool has them through the tool's own
 * unmount — the panel mounts the tool again for each tab it inspects —
 * and a tool drawn under no holder loses them with the section's mount.
 *
 * Its section, filter line and switches are the window's own choices
 * (`window-view-choices`): the window's holder has them the same way,
 * under the tool's own names.
 */

import path from 'node:path';
import type { HostNavigation } from '@openheaders/core/navigation';
import { setHostNavigation } from '@openheaders/core/navigation';
import { ColumnWidthsProvider } from '@openheaders/ui/panel/components/held-column-widths';
import { paneGridTemplate } from '@openheaders/ui/panel/components/pane-grid-columns';
import { StoragePanel } from '@openheaders/ui/panel/components/storage/StoragePanel';
import { DOM_GRID } from '@openheaders/ui/panel/components/storage/storage-grid-columns';
import { __resetCookieJarCacheForTests } from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import { DEFAULT_TEXT_MATCH_CONFIG } from '@openheaders/ui/panel/data/text-match';
import { WindowViewChoicesProvider } from '@openheaders/ui/panel/data/window-view-choices';
import type { StorageInspectorHost } from '@openheaders/ui/panel/host-storage-inspector';
import { setStorageInspectorHost } from '@openheaders/ui/panel/host-storage-inspector';
import '@openheaders/ui/workbench/settings/schema';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeldChoicesByName, heldChoices, NOTHING_SET } from '../helpers/held-window-choices';
import { elementsOf } from '../helpers/stood-elements';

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

async function flush(): Promise<void> {
  for (let i = 0; i < 2; i++) {
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
  }
}

/** The Storage tool as the panel mounts it for one tab. */
function toolOn(tab: string): ReactElement {
  return (
    <StoragePanel
      key={tab}
      onHide={vi.fn()}
      onOpenIdbRecord={vi.fn()}
      onOpenDomEntry={vi.fn()}
      onOpenCookie={vi.fn()}
      onOpenCacheEntry={vi.fn()}
      reveal={null}
      onRevealConsumed={vi.fn()}
    />
  );
}

/** The template the grid hands its header and rows. */
function template(): string {
  return screen.getByRole('grid').style.getPropertyValue('--dt-storage-cols');
}

/** A drag of the Key column's divider by 40, released. */
function dragKey(): void {
  fireEvent(
    screen.getByRole('button', { name: 'Resize Key column' }),
    new MouseEvent('pointerdown', { bubbles: true, clientX: 300 }),
  );
  act(() => {
    window.dispatchEvent(new MouseEvent('pointermove', { clientX: 340 }));
  });
  act(() => {
    window.dispatchEvent(new MouseEvent('pointerup'));
  });
}

async function openSection(name: string): Promise<void> {
  fireEvent.click(screen.getByRole('button', { name }));
  await flush();
}

beforeEach(() => {
  vi.useFakeTimers();
  setHostNavigation(NAV);
  __resetCookieJarCacheForTests();
  installHost();
  // jsdom lays nothing out: every header cell starts 100px wide.
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({
    width: 100,
    height: 22,
    top: 0,
    left: 0,
    right: 100,
    bottom: 22,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  __resetCookieJarCacheForTests();
  document.body.classList.remove('dt-resizing-col');
});

describe('where the Storage tool window’s dragged column widths are kept', () => {
  it('a holder above the tool has them through the tool’s own mount for another tab', async () => {
    const view = render(<ColumnWidthsProvider>{toolOn('first')}</ColumnWidthsProvider>);
    await flush();
    expect(template()).toBe(paneGridTemplate(DOM_GRID, {}));
    dragKey();
    expect(template()).toBe(paneGridTemplate(DOM_GRID, { key: 140 }));
    const first = screen.getByRole('grid');

    view.rerender(<ColumnWidthsProvider>{toolOn('second')}</ColumnWidthsProvider>);
    await flush();
    expect(first.isConnected).toBe(false);
    expect(template()).toBe(paneGridTemplate(DOM_GRID, { key: 140 }));
  });

  it('a holder above the tool has them while another section is shown', async () => {
    render(<ColumnWidthsProvider>{toolOn('first')}</ColumnWidthsProvider>);
    await flush();
    dragKey();

    await openSection('Usage');
    expect(screen.queryByRole('grid')).toBeNull();
    await openSection('Local storage');
    expect(template()).toBe(paneGridTemplate(DOM_GRID, { key: 140 }));
  });

  it('under no holder they are the section’s own, and go with its mount', async () => {
    render(toolOn('first'));
    await flush();
    dragKey();
    expect(template()).toBe(paneGridTemplate(DOM_GRID, { key: 140 }));

    await openSection('Usage');
    await openSection('Local storage');
    expect(template()).toBe(paneGridTemplate(DOM_GRID, {}));
  });
});

describe('where the Storage tool window’s section, filter line and switches are kept', () => {
  const shown = (name: string): string | null =>
    document.querySelector(`.dt-storage-nav-item[title="${name}"]`)?.getAttribute('data-active') ?? null;
  const line = (): HTMLInputElement =>
    screen.getByRole('textbox', { name: 'Filter storage entries' }) as HTMLInputElement;
  const matchCase = (): HTMLElement => screen.getByRole('button', { name: /^Match Case/ });
  /** The tool as the panel mounts it for one tab, under the window's holder. */
  const underHolder = (tab: string): ReactElement => (
    <WindowViewChoicesProvider>
      <HeldChoicesByName />
      {toolOn(tab)}
    </WindowViewChoicesProvider>
  );

  it('the window’s holder has them through the tool’s own mount for another tab, under the tool’s own names', async () => {
    const view = render(underHolder('first'));
    await flush();
    expect(shown('Local storage')).toBe('true');
    await openSection('Session storage');
    fireEvent.change(line(), { target: { value: 'theme' } });
    fireEvent.click(matchCase());
    await flush();
    const first = line();

    view.rerender(underHolder('second'));
    await flush();
    expect(first.isConnected).toBe(false);
    expect(shown('Session storage')).toBe('true');
    expect(shown('Local storage')).toBe('false');
    expect(line().value).toBe('theme');
    expect(matchCase().getAttribute('aria-pressed')).toBe('true');
    // No other tool's line or switches read what the Storage tool's were set to.
    expect(heldChoices()).toEqual({
      ...NOTHING_SET,
      lines: { ...NOTHING_SET.lines, storage: 'theme' },
      switches: { ...NOTHING_SET.switches, storage: { ...DEFAULT_TEXT_MATCH_CONFIG, matchCase: true } },
    });
  });
});

describe('the Workbench’s traffic panel, a host of the Storage tool window', () => {
  const TRAFFIC_PANEL = path.resolve(
    __dirname,
    '../../../../packages/ui/src/workbench/components/panels/TrafficMonitorPanel.tsx',
  );

  it('stands the tool inside a width holder of its own', () => {
    const tool = elementsOf(TRAFFIC_PANEL).filter(({ tag }) => tag === 'StoragePanel');
    expect(tool).toHaveLength(1);
    expect(tool[0].inside).toContain('ColumnWidthsProvider');
  });
});
