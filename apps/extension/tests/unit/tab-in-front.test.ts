/**
 * `tab-in-front` — the one tab the person is on. Drives the captured `tabs`
 * / `windows` listeners and the `tabs.query` callback to prove that every
 * event asks the browser the same question, and that no event names the
 * tab in front by itself.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { tabsMock, windowsMock, setCurrentTabs, asked } = vi.hoisted(() => {
  function makeEvent<A extends unknown[]>() {
    const listeners = new Set<(...a: A) => void>();
    return {
      addListener: (l: (...a: A) => void): void => void listeners.add(l),
      removeListener: (l: (...a: A) => void): void => void listeners.delete(l),
      emit: (...a: A): void => {
        for (const l of [...listeners]) l(...a);
      },
    };
  }
  let current: chrome.tabs.Tab[] = [];
  const asked: chrome.tabs.QueryInfo[] = [];
  return {
    asked,
    setCurrentTabs: (t: chrome.tabs.Tab[]): void => {
      current = t;
    },
    tabsMock: {
      query: (opts: chrome.tabs.QueryInfo, cb: (t: chrome.tabs.Tab[]) => void): void => {
        asked.push(opts);
        cb(current);
      },
      onActivated: makeEvent<[]>(),
      onUpdated: makeEvent<[number, chrome.tabs.OnUpdatedInfo, chrome.tabs.Tab]>(),
      onRemoved: makeEvent<[number]>(),
    },
    windowsMock: {
      WINDOW_ID_NONE: -1,
      onFocusChanged: makeEvent<[number]>(),
    },
  };
});

vi.mock('@utils/browser-api.js', () => ({ tabs: tabsMock, windows: windowsMock }));
vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { startTabInFront, type TabInFront, type TabInFrontEvent } from '@/background/correlator-host/tab-in-front';

function tab(id: number, url: string, active = true): chrome.tabs.Tab {
  return { id, url, active, windowId: 1, incognito: false } as chrome.tabs.Tab;
}

const HTTP_5 = tab(5, 'https://openheaders.io/');
const HTTP_6 = tab(6, 'https://app.openheaders.io/');

describe('startTabInFront', () => {
  let onEvent: ReturnType<typeof vi.fn<(front: TabInFront | null, event: TabInFrontEvent) => void>>;

  beforeEach(() => {
    onEvent = vi.fn<(front: TabInFront | null, event: TabInFrontEvent) => void>();
    setCurrentTabs([]);
    asked.length = 0;
  });

  it('reports the tab in front on start', () => {
    setCurrentTabs([HTTP_5]);
    startTabInFront({ onEvent });
    expect(onEvent.mock.calls).toEqual([
      [{ tabId: 5, url: 'https://openheaders.io/', windowId: 1, incognito: false }, { kind: 'front' }],
    ]);
  });

  it('asks for the active tab of the window last focused', () => {
    startTabInFront({ onEvent });
    expect(asked).toEqual([{ active: true, lastFocusedWindow: true }]);
  });

  it('reports no tab when the browser names none', () => {
    startTabInFront({ onEvent });
    expect(onEvent.mock.calls).toEqual([[null, { kind: 'front' }]]);
  });

  it('reports no tab when the one named has no id', () => {
    setCurrentTabs([{ url: 'https://openheaders.io/', active: true } as chrome.tabs.Tab]);
    startTabInFront({ onEvent });
    expect(onEvent.mock.calls).toEqual([[null, { kind: 'front' }]]);
  });

  it('reports an empty address where the browser withholds it', () => {
    setCurrentTabs([{ id: 5, active: true, windowId: 1, incognito: false } as chrome.tabs.Tab]);
    startTabInFront({ onEvent });
    expect(onEvent.mock.calls).toEqual([[{ tabId: 5, url: '', windowId: 1, incognito: false }, { kind: 'front' }]]);
  });

  it('reports the window the tab is in, and whether that window is a private one', () => {
    setCurrentTabs([{ ...HTTP_5, windowId: 9, incognito: true }]);
    startTabInFront({ onEvent });
    expect(onEvent.mock.calls).toEqual([
      [{ tabId: 5, url: 'https://openheaders.io/', windowId: 9, incognito: true }, { kind: 'front' }],
    ]);

    onEvent.mockClear();
    setCurrentTabs([{ ...HTTP_6, windowId: 3 }]);
    windowsMock.onFocusChanged.emit(3);
    expect(onEvent.mock.calls).toEqual([
      [{ tabId: 6, url: 'https://app.openheaders.io/', windowId: 3, incognito: false }, { kind: 'front' }],
    ]);
  });

  it('asks again on a tab switch', () => {
    setCurrentTabs([HTTP_5]);
    startTabInFront({ onEvent });
    onEvent.mockClear();

    setCurrentTabs([HTTP_6]);
    tabsMock.onActivated.emit();
    expect(onEvent.mock.calls).toEqual([
      [{ tabId: 6, url: 'https://app.openheaders.io/', windowId: 1, incognito: false }, { kind: 'front' }],
    ]);
  });

  it('asks again on a window focus change', () => {
    setCurrentTabs([HTTP_5]);
    startTabInFront({ onEvent });
    onEvent.mockClear();

    setCurrentTabs([HTTP_6]);
    windowsMock.onFocusChanged.emit(7);
    expect(onEvent.mock.calls).toEqual([
      [{ tabId: 6, url: 'https://app.openheaders.io/', windowId: 1, incognito: false }, { kind: 'front' }],
    ]);
  });

  it('says nothing when focus leaves the browser', () => {
    setCurrentTabs([HTTP_5]);
    startTabInFront({ onEvent });
    onEvent.mockClear();

    windowsMock.onFocusChanged.emit(windowsMock.WINDOW_ID_NONE);
    expect(onEvent).not.toHaveBeenCalled();
  });

  it('answers an address change with the tab the browser names, not the tab that changed', () => {
    setCurrentTabs([HTTP_5]);
    startTabInFront({ onEvent });
    onEvent.mockClear();

    // Tab 6 is active in a window the person is not in.
    tabsMock.onUpdated.emit(6, { url: 'https://app.openheaders.io/next' }, tab(6, 'https://app.openheaders.io/next'));
    expect(onEvent.mock.calls).toEqual([
      [
        { tabId: 5, url: 'https://openheaders.io/', windowId: 1, incognito: false },
        { kind: 'address', tabId: 6, url: 'https://app.openheaders.io/next' },
      ],
    ]);
  });

  it('says nothing when a tab that is not active in its window changes its address', () => {
    setCurrentTabs([HTTP_5]);
    startTabInFront({ onEvent });
    onEvent.mockClear();

    tabsMock.onUpdated.emit(
      6,
      { url: 'https://app.openheaders.io/next' },
      tab(6, 'https://app.openheaders.io/next', false),
    );
    expect(onEvent).not.toHaveBeenCalled();
  });

  it('says nothing when a tab changes without changing its address', () => {
    setCurrentTabs([HTTP_5]);
    startTabInFront({ onEvent });
    onEvent.mockClear();

    tabsMock.onUpdated.emit(5, { status: 'complete' }, HTTP_5);
    expect(onEvent).not.toHaveBeenCalled();
  });

  it('asks again when a tab closes, naming the one that closed', () => {
    setCurrentTabs([HTTP_5]);
    startTabInFront({ onEvent });
    onEvent.mockClear();

    setCurrentTabs([HTTP_6]);
    tabsMock.onRemoved.emit(5);
    expect(onEvent.mock.calls).toEqual([
      [
        { tabId: 6, url: 'https://app.openheaders.io/', windowId: 1, incognito: false },
        { kind: 'closed', tabId: 5 },
      ],
    ]);
  });

  it('stops reporting after dispose', () => {
    setCurrentTabs([HTTP_5]);
    const source = startTabInFront({ onEvent });
    onEvent.mockClear();

    source.dispose();
    tabsMock.onActivated.emit();
    tabsMock.onRemoved.emit(5);
    tabsMock.onUpdated.emit(5, { url: 'https://openheaders.io/next' }, tab(5, 'https://openheaders.io/next'));
    windowsMock.onFocusChanged.emit(7);
    expect(onEvent).not.toHaveBeenCalled();
  });
});
