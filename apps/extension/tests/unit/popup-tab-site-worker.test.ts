/**
 * `useTabSiteWorker` — what the home knows of a site's service worker on
 * the tab the person is on, and the acts it sends for that tab.
 *
 * Pins:
 *   - only where the browser has Debug mode: elsewhere nothing is asked
 *     and nothing is listened to;
 *   - the tab in front is the one asked for, and asked for again when the
 *     background says that tab changed or another tab comes to the front;
 *   - every act names the tab the state was read for.
 */

import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { type HostNavigation, setHostNavigation } from '@openheaders/core/navigation';
import type { SiteWorkerState } from '@openheaders/core/types';
import { useTabSiteWorker } from '@openheaders/ui/popup/home/useTabSiteWorker';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const NONE: SiteWorkerState = { handling: 'none', addresses: [] };
const MADE: SiteWorkerState = {
  handling: 'made',
  addresses: ['https://app.openheaders.io/api/profile'],
  count: 1,
};
const CLEARED: SiteWorkerState = {
  handling: 'cleared',
  addresses: ['https://app.openheaders.io/api/orders'],
  count: 2,
};

/** The tab in front, and what the background knows of each tab. */
const browser: { inFront: number | null; states: Map<number, SiteWorkerState> } = { inFront: 7, states: new Map() };

const call = vi.fn<(type: string, payload?: { tabId: number }) => Promise<unknown>>();
const getActiveTab = vi.fn<HostNavigation['getActiveTab']>();
const told = new Set<(changed: { tabId: number }) => void>();
const tabWatchers = new Set<() => void>();
const subscribe = vi.fn((_type: string, handler: (changed: { tabId: number }) => void) => {
  told.add(handler);
  return () => {
    told.delete(handler);
  };
});

const asksFor = (type: string): unknown[] => call.mock.calls.filter(([sent]) => sent === type).map(([, sent]) => sent);

beforeEach(() => {
  browser.inFront = 7;
  browser.states = new Map([[7, MADE]]);
  told.clear();
  tabWatchers.clear();
  subscribe.mockClear();
  call.mockReset();
  call.mockImplementation(async (type, payload) => {
    if (type === 'getSiteWorkerState' && payload) return { state: browser.states.get(payload.tabId) ?? NONE };
    return { ok: true, success: true };
  });
  getActiveTab.mockReset();
  getActiveTab.mockImplementation(async () =>
    browser.inFront === null ? null : { id: browser.inFront, url: 'https://app.openheaders.io/dashboard' },
  );
  setHostBridge({ call, subscribe, broadcast: () => {}, presence: () => () => {} } as unknown as HostBridge);
  setHostNavigation({
    switchViewMode: () => Promise.resolve({ opened: false }),
    currentWindowId: () => Promise.resolve(undefined),
    activeTabUrl: () => Promise.resolve(undefined),
    openUrl: () => {},
    openShortcutSettings: () => {},
    getActiveTab,
    observeActiveTabContext: (onChange) => {
      tabWatchers.add(onChange);
      return () => {
        tabWatchers.delete(onChange);
      };
    },
    inspectedTabId: () => null,
    reloadInspectedTab: () => {},
    getInspectedHar: () => Promise.resolve(null),
    openResource: () => {},
  });
  registerCapability('cdpInspection', () => true);
});

afterEach(() => {
  cleanup();
  unregisterCapability('cdpInspection');
});

describe('what the home knows of the site’s service worker on the tab in front', () => {
  it('asks for the tab in front and says what the background answers', async () => {
    const { result } = renderHook(() => useTabSiteWorker());

    expect(result.current.state.handling).toBe('none');
    await waitFor(() => expect(result.current.state).toEqual(MADE));
    expect(asksFor('getSiteWorkerState')).toEqual([{ tabId: 7 }]);
  });

  it('asks again when the background says that tab changed, and not when it is another tab', async () => {
    const { result } = renderHook(() => useTabSiteWorker());
    await waitFor(() => expect(result.current.state).toEqual(MADE));

    browser.states.set(7, NONE);
    act(() => {
      for (const tell of told) tell({ tabId: 8 });
    });
    await Promise.resolve();
    expect(asksFor('getSiteWorkerState')).toHaveLength(1);

    act(() => {
      for (const tell of told) tell({ tabId: 7 });
    });
    await waitFor(() => expect(result.current.state).toEqual(NONE));
    expect(asksFor('getSiteWorkerState')).toEqual([{ tabId: 7 }, { tabId: 7 }]);
  });

  it('asks for the new tab when another comes to the front, and its acts go to that tab', async () => {
    browser.states.set(9, CLEARED);
    const { result } = renderHook(() => useTabSiteWorker());
    await waitFor(() => expect(result.current.state).toEqual(MADE));

    browser.inFront = 9;
    act(() => {
      for (const changed of tabWatchers) changed();
    });
    await waitFor(() => expect(result.current.state).toEqual(CLEARED));
    act(() => result.current.reload());

    expect(asksFor('reloadTab')).toEqual([{ tabId: 9 }]);
  });

  it('sends each act for the tab the state was read for', async () => {
    const { result } = renderHook(() => useTabSiteWorker());
    await waitFor(() => expect(result.current.state).toEqual(MADE));

    act(() => {
      result.current.setStopped(true);
      result.current.setStopped(false);
      result.current.reload();
      result.current.reloadPastWorker();
      result.current.clearCopies();
    });

    expect(asksFor('setSiteWorkerBypassStopped')).toEqual([
      { tabId: 7, stopped: true },
      { tabId: 7, stopped: false },
    ]);
    expect(asksFor('reloadTab')).toEqual([{ tabId: 7 }, { tabId: 7, bypassCache: true }]);
    expect(asksFor('clearSiteWorkerCopies')).toEqual([{ tabId: 7 }]);
  });

  it('says nothing with no tab to read, and its acts send nothing', async () => {
    browser.inFront = null;
    const { result } = renderHook(() => useTabSiteWorker());
    await waitFor(() => expect(getActiveTab).toHaveBeenCalledTimes(1));
    await Promise.resolve();

    act(() => {
      result.current.setStopped(true);
      result.current.reload();
      result.current.reloadPastWorker();
      result.current.clearCopies();
    });

    expect(result.current.state.handling).toBe('none');
    expect(call).not.toHaveBeenCalled();
  });

  it('says nothing where the background cannot be asked', async () => {
    call.mockRejectedValue(new Error('context invalidated'));
    const { result } = renderHook(() => useTabSiteWorker());

    await waitFor(() => expect(asksFor('getSiteWorkerState')).toHaveLength(1));
    await Promise.resolve();
    expect(result.current.state.handling).toBe('none');
  });

  it('lets go of both of its listeners when the home goes', async () => {
    const { result, unmount } = renderHook(() => useTabSiteWorker());
    await waitFor(() => expect(result.current.state).toEqual(MADE));
    expect(told.size).toBe(1);
    expect(tabWatchers.size).toBe(1);

    unmount();

    expect(told.size).toBe(0);
    expect(tabWatchers.size).toBe(0);
  });
});

describe('where the browser has no Debug mode', () => {
  it('asks nothing, listens to nothing, and says nothing', async () => {
    unregisterCapability('cdpInspection');
    const { result } = renderHook(() => useTabSiteWorker());
    await Promise.resolve();
    await Promise.resolve();

    expect(result.current.state.handling).toBe('none');
    expect(getActiveTab).not.toHaveBeenCalled();
    expect(call).not.toHaveBeenCalled();
    expect(subscribe).not.toHaveBeenCalled();
    expect(tabWatchers.size).toBe(0);
  });
});
