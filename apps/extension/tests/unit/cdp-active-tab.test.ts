/**
 * `cdp-active-tab` — the "current attachable tab" rule for the `active` /
 * `both` scope modes, over the tab in front:
 *   - only an *attachable* tab in front is ever taken;
 *   - a `chrome://` / new-tab page in front keeps the prior tab (no
 *     detach/re-attach flutter);
 *   - the held tab is cleared (`null`) when it closes with no attachable
 *     tab in front, or when it itself goes to a non-attachable address;
 *   - a tab in a window the person is not in never takes the scope.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const { tabsMock, setCurrentTabs } = vi.hoisted(() => {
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
  return {
    setCurrentTabs: (t: chrome.tabs.Tab[]): void => {
      current = t;
    },
    tabsMock: {
      query: (_opts: chrome.tabs.QueryInfo, cb: (t: chrome.tabs.Tab[]) => void): void => cb(current),
      onActivated: makeEvent<[]>(),
      onUpdated: makeEvent<[number, chrome.tabs.OnUpdatedInfo, chrome.tabs.Tab]>(),
      onRemoved: makeEvent<[number]>(),
    },
  };
});

vi.mock('@utils/browser-api.js', () => ({ tabs: tabsMock, windows: null }));
vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { type CdpActiveTab, createCdpActiveTab } from '@/background/correlator-host/cdp-active-tab';
import { startTabInFront, type TabInFront, type TabInFrontEvent } from '@/background/correlator-host/tab-in-front';

const FRONT: TabInFrontEvent = { kind: 'front' };
/** What the scope reads of the tab in front. */
type Front = Pick<TabInFront, 'tabId' | 'url'>;

const HTTP_5: Front = { tabId: 5, url: 'https://openheaders.io/' };
const HTTP_6: Front = { tabId: 6, url: 'https://app.openheaders.io/' };
const NEW_TAB: Front = { tabId: 99, url: 'chrome://newtab/' };

describe('createCdpActiveTab', () => {
  let onActiveTab: ReturnType<typeof vi.fn<(tabId: number | null) => void>>;
  let scope: CdpActiveTab;

  /** A scope already holding tab 5. */
  function holding5(): void {
    scope.note(HTTP_5, FRONT);
    onActiveTab.mockClear();
  }

  beforeEach(() => {
    onActiveTab = vi.fn<(tabId: number | null) => void>();
    scope = createCdpActiveTab({ onActiveTab });
  });

  it('takes an attachable tab in front', () => {
    scope.note(HTTP_5, FRONT);
    expect(onActiveTab.mock.calls).toEqual([[5]]);
  });

  it('holds nothing while no attachable tab has been in front', () => {
    scope.note(null, FRONT);
    scope.note(NEW_TAB, FRONT);
    expect(onActiveTab).not.toHaveBeenCalled();
  });

  it('says nothing when the tab in front is the one it holds', () => {
    holding5();
    scope.note(HTTP_5, FRONT);
    scope.note(
      { tabId: 5, url: 'https://openheaders.io/next' },
      { kind: 'address', tabId: 5, url: 'https://openheaders.io/next' },
    );
    expect(onActiveTab).not.toHaveBeenCalled();
  });

  it('keeps the prior tab (no-thrash) when a chrome:// tab comes in front', () => {
    holding5();
    scope.note(NEW_TAB, FRONT);
    expect(onActiveTab).not.toHaveBeenCalled();
  });

  it('keeps the prior tab when the browser names no tab', () => {
    holding5();
    scope.note(null, FRONT);
    expect(onActiveTab).not.toHaveBeenCalled();
  });

  it('follows another attachable tab coming in front', () => {
    holding5();
    scope.note(HTTP_6, FRONT);
    expect(onActiveTab.mock.calls).toEqual([[6]]);
  });

  it('clears (null) when the held tab closes and no attachable tab is in front', () => {
    holding5();
    scope.note(NEW_TAB, { kind: 'closed', tabId: 5 });
    expect(onActiveTab.mock.calls).toEqual([[null]]);
  });

  it('moves to the tab in front when the held tab closes and that tab is attachable', () => {
    holding5();
    scope.note(HTTP_6, { kind: 'closed', tabId: 5 });
    expect(onActiveTab.mock.calls).toEqual([[6]]);
  });

  it('ignores the close of a tab that is not the held one', () => {
    holding5();
    scope.note(HTTP_5, { kind: 'closed', tabId: 123 });
    scope.note(NEW_TAB, { kind: 'closed', tabId: 123 });
    expect(onActiveTab).not.toHaveBeenCalled();
  });

  it('clears (null) when the held tab goes to a non-attachable address', () => {
    holding5();
    scope.note({ tabId: 5, url: 'chrome://settings/' }, { kind: 'address', tabId: 5, url: 'chrome://settings/' });
    expect(onActiveTab.mock.calls).toEqual([[null]]);
  });

  it('keeps the held tab when another tab goes to a non-attachable address', () => {
    holding5();
    scope.note(NEW_TAB, { kind: 'address', tabId: 99, url: 'chrome://newtab/' });
    expect(onActiveTab).not.toHaveBeenCalled();
  });

  it('keeps the held tab when it changes its address while a chrome:// tab is in front', () => {
    holding5();
    scope.note(NEW_TAB, { kind: 'address', tabId: 5, url: 'https://openheaders.io/next' });
    expect(onActiveTab).not.toHaveBeenCalled();
  });

  it('takes the tab in front when it goes to an attachable address', () => {
    scope.note(
      { tabId: 7, url: 'https://openheaders.io/api' },
      { kind: 'address', tabId: 7, url: 'https://openheaders.io/api' },
    );
    expect(onActiveTab.mock.calls).toEqual([[7]]);
  });

  it('keeps the held tab when a tab in another window changes its address', () => {
    holding5();
    scope.note(HTTP_5, { kind: 'address', tabId: 6, url: 'https://app.openheaders.io/next' });
    expect(onActiveTab).not.toHaveBeenCalled();
  });

  it('keeps the held tab when a tab in another window changes its address while a chrome:// tab is in front', () => {
    holding5();
    scope.note(NEW_TAB, { kind: 'address', tabId: 6, url: 'https://app.openheaders.io/next' });
    expect(onActiveTab).not.toHaveBeenCalled();
  });
});

describe('the scope fed by the tab in front, as the background wires them', () => {
  function browserTab(id: number, url: string): chrome.tabs.Tab {
    return { id, url, active: true } as chrome.tabs.Tab;
  }

  it('a tab that changes its address in a window the person is not in does not take the scope', () => {
    const onActiveTab = vi.fn<(tabId: number | null) => void>();
    const scope = createCdpActiveTab({ onActiveTab });
    setCurrentTabs([browserTab(5, 'https://openheaders.io/')]);
    const source = startTabInFront({ onEvent: (front, event) => scope.note(front, event) });
    expect(onActiveTab.mock.calls).toEqual([[5]]);
    onActiveTab.mockClear();

    // Tab 6 is the active tab of another window; the browser still names tab 5.
    tabsMock.onUpdated.emit(
      6,
      { url: 'https://app.openheaders.io/next' },
      browserTab(6, 'https://app.openheaders.io/next'),
    );
    expect(onActiveTab).not.toHaveBeenCalled();

    // The person goes to that window: now it is the tab in front.
    setCurrentTabs([browserTab(6, 'https://app.openheaders.io/next')]);
    tabsMock.onActivated.emit();
    expect(onActiveTab.mock.calls).toEqual([[6]]);
    source.dispose();
  });
});
