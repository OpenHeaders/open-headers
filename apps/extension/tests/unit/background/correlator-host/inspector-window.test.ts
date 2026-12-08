/**
 * `inspector-window` — the panel in a window of its own, held on one tab
 * by the background: opened only on a page the browser may enter, one
 * window whose hold a press elsewhere moves to another tab — its page is
 * not loaded again — a hold that is a session of its tab and ends with
 * either tab. Following the tab in front is the window's own choice, kept
 * with the hold and taken only from the tab that shows the window.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { TabLifecycleBus } from '@openheaders/oracle/tab-lifecycle-bus';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type InspectorWindow, startInspectorWindow } from '@/background/correlator-host/inspector-window';

const KEY = 'oh.inspectorWindow';
const PANEL = 'chrome-extension://test-id/panel.html?ohInspectTabId=';
const PAGE = 'https://app.openheaders.io/dashboard';

type UpdatedListener = (tabId: number, changeInfo: { url?: string }) => void;

interface Browser {
  /** The tabs that are really there, by id. */
  tabs: Map<number, { id: number; url: string }>;
  stored: Record<string, unknown>;
  nextWindow: number;
  updated: Set<UpdatedListener>;
  create: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  remove: ReturnType<typeof vi.fn>;
  focus: ReturnType<typeof vi.fn>;
}

let browser: Browser;
let bus: TabLifecycleBus;
let onSessions: ReturnType<typeof vi.fn<(tabId: number, sessions: readonly string[]) => void>>;
let onSessionStart: ReturnType<typeof vi.fn<(tabId: number, token: string, openedAtWallMs: number) => void>>;

function installBrowser(): void {
  browser = {
    tabs: new Map([
      [5, { id: 5, url: PAGE }],
      [6, { id: 6, url: 'https://docs.openheaders.io/' }],
      [9, { id: 9, url: 'chrome://extensions/' }],
    ]),
    stored: {},
    nextWindow: 100,
    updated: new Set(),
    create: vi.fn(async ({ url }: { url: string }) => {
      const windowId = browser.nextWindow++;
      const tabId = windowId + 1000;
      browser.tabs.set(tabId, { id: tabId, url });
      return { id: windowId, tabs: [{ id: tabId }] };
    }),
    update: vi.fn(async (tabId: number, { url }: { url: string }) => {
      const tab = browser.tabs.get(tabId);
      if (!tab) throw new Error(`No tab with id: ${tabId}`);
      tab.url = url;
      for (const fn of [...browser.updated]) fn(tabId, { url });
      return tab;
    }),
    remove: vi.fn(async (tabId: number) => {
      closeTab(tabId);
    }),
    focus: vi.fn(async () => ({})),
  };
  const api = chrome as unknown as {
    tabs: Record<string, unknown>;
    windows: Record<string, unknown>;
    storage: { session: Record<string, unknown> };
  };
  api.tabs.get = vi.fn(async (tabId: number) => {
    const tab = browser.tabs.get(tabId);
    if (!tab) throw new Error(`No tab with id: ${tabId}`);
    return tab;
  });
  api.tabs.update = browser.update;
  api.tabs.remove = browser.remove;
  api.tabs.onUpdated = {
    addListener: (fn: UpdatedListener) => browser.updated.add(fn),
    removeListener: (fn: UpdatedListener) => browser.updated.delete(fn),
  };
  api.windows.create = browser.create;
  api.windows.update = browser.focus;
  api.storage.session.get = vi.fn(async (key: string) => (key in browser.stored ? { [key]: browser.stored[key] } : {}));
  api.storage.session.set = vi.fn(async (items: Record<string, unknown>) => {
    Object.assign(browser.stored, items);
  });
  api.storage.session.remove = vi.fn(async (key: string) => {
    delete browser.stored[key];
  });
}

/** The browser closes a tab: it is gone, and the background's tab bus says so. */
function closeTab(tabId: number): void {
  browser.tabs.delete(tabId);
  bus.notifyTabForgotten(tabId);
}

function start(): InspectorWindow {
  return startInspectorWindow({ bus, onSessions, onSessionStart });
}

const heldToken = (): string => (browser.stored[KEY] as { token: string }).token;
const heldFollow = (): boolean | undefined => (browser.stored[KEY] as { follow?: boolean } | undefined)?.follow;
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  bus = new TabLifecycleBus();
  onSessions = vi.fn<(tabId: number, sessions: readonly string[]) => void>();
  onSessionStart = vi.fn<(tabId: number, token: string, openedAtWallMs: number) => void>();
  installBrowser();
  registerCapability('cdpInspection', () => true);
});

afterEach(() => {
  unregisterCapability('cdpInspection');
});

describe('opening the window', () => {
  it('opens the panel for the tab in a window of its own, and holds the tab as a session', async () => {
    const result = await start().open(5);

    expect(result).toEqual({ ok: true });
    expect(browser.create).toHaveBeenCalledTimes(1);
    expect(browser.create.mock.calls[0][0]).toMatchObject({ url: `${PANEL}5`, type: 'popup' });
    const token = heldToken();
    expect(onSessions).toHaveBeenCalledWith(5, [token]);
    expect(onSessionStart).toHaveBeenCalledWith(5, token, expect.any(Number));
    expect(browser.stored[KEY]).toEqual({ windowId: 100, windowTabId: 1100, tabId: 5, token, follow: false });
  });

  it('refuses a page the browser may not enter, and opens nothing', async () => {
    expect(await start().open(9)).toEqual({ ok: false, reason: 'not-inspectable' });
    expect(browser.create).not.toHaveBeenCalled();
    expect(onSessions).not.toHaveBeenCalled();
  });

  it('refuses one of its own pages, the window itself too', async () => {
    const window = start();
    await window.open(5);

    expect(await window.open(1100)).toEqual({ ok: false, reason: 'not-inspectable' });
    expect(browser.create).toHaveBeenCalledTimes(1);
  });

  it('refuses a tab that is not there', async () => {
    expect(await start().open(404)).toEqual({ ok: false, reason: 'not-inspectable' });
    expect(browser.create).not.toHaveBeenCalled();
  });

  it('refuses where the browser cannot debug a tab', async () => {
    unregisterCapability('cdpInspection');

    expect(await start().open(5)).toEqual({ ok: false, reason: 'unavailable' });
    expect(browser.create).not.toHaveBeenCalled();
  });

  it('says so when the browser opens no window, and holds nothing', async () => {
    browser.create.mockRejectedValueOnce(new Error('no window'));

    expect(await start().open(5)).toEqual({ ok: false, reason: 'failed' });
    expect(onSessions).not.toHaveBeenCalled();
    expect(browser.stored[KEY]).toBeUndefined();
  });
});

describe('one window', () => {
  it('a press on the tab it is on brings it forward: no second window, the same session', async () => {
    const window = start();
    await window.open(5);
    const token = heldToken();

    expect(await window.open(5)).toEqual({ ok: true });
    expect(browser.create).toHaveBeenCalledTimes(1);
    expect(browser.focus).toHaveBeenCalledWith(100, { focused: true });
    expect(heldToken()).toBe(token);
    expect(onSessionStart).toHaveBeenCalledTimes(1);
  });

  it('a press on another tab moves the hold there: the first tab is let go, the other held anew', async () => {
    const window = start();
    await window.open(5);
    const first = heldToken();

    expect(await window.open(6)).toEqual({ ok: true });
    expect(browser.create).toHaveBeenCalledTimes(1);
    expect(browser.focus).toHaveBeenCalledWith(100, { focused: true });
    const second = heldToken();
    expect(second).not.toBe(first);
    expect(onSessions).toHaveBeenCalledWith(5, []);
    expect(onSessions).toHaveBeenLastCalledWith(6, [second]);
    expect(onSessionStart).toHaveBeenLastCalledWith(6, second, expect.any(Number));
    expect(browser.stored[KEY]).toEqual({
      windowId: 100,
      windowTabId: 1100,
      tabId: 6,
      token: second,
      follow: false,
    });
  });

  it('a press on another tab does not load the window’s page again: the record is what its page reads', async () => {
    const window = start();
    await window.open(5);

    await window.open(6);
    expect(browser.update).not.toHaveBeenCalled();
    expect(browser.tabs.get(1100)?.url).toBe(`${PANEL}5`);
  });

  it('the window’s page moving its address to the tab now held keeps the hold', async () => {
    const window = start();
    await window.open(5);
    await window.open(6);
    const calls = onSessions.mock.calls.length;

    for (const fn of [...browser.updated]) fn(1100, { url: `${PANEL}6` });
    expect(onSessions).toHaveBeenCalledTimes(calls);
    expect(browser.stored[KEY]).toMatchObject({ tabId: 6 });
  });

  it('a press back on the first tab holds it anew: a new session, a new watch', async () => {
    const window = start();
    await window.open(5);
    const first = heldToken();
    await window.open(6);

    expect(await window.open(5)).toEqual({ ok: true });
    const third = heldToken();
    expect(third).not.toBe(first);
    expect(onSessions).toHaveBeenLastCalledWith(5, [third]);
    expect(onSessionStart).toHaveBeenCalledTimes(3);
    expect(browser.create).toHaveBeenCalledTimes(1);
  });

  it('a press after the window was closed opens a new one', async () => {
    const window = start();
    await window.open(5);
    closeTab(1100);

    expect(await window.open(5)).toEqual({ ok: true });
    expect(browser.create).toHaveBeenCalledTimes(2);
  });
});

describe('the end of the hold', () => {
  it('the window closing lets the tab go', async () => {
    await start().open(5);

    closeTab(1100);
    expect(onSessions).toHaveBeenLastCalledWith(5, []);
    expect(browser.stored[KEY]).toBeUndefined();
    expect(browser.remove).not.toHaveBeenCalled();
  });

  it('the tab closing lets it go and closes the window with it', async () => {
    await start().open(5);

    closeTab(5);
    expect(onSessions).toHaveBeenLastCalledWith(5, []);
    expect(browser.remove).toHaveBeenCalledWith(1100);
    expect(browser.stored[KEY]).toBeUndefined();
  });

  it('the tab closing lets it go even when the browser will not close the window', async () => {
    await start().open(5);
    browser.remove.mockRejectedValueOnce(new Error('No tab with id: 1100'));

    closeTab(5);
    await settled();
    expect(onSessions).toHaveBeenLastCalledWith(5, []);
    expect(browser.stored[KEY]).toBeUndefined();
  });

  it('the window leaving the panel’s address lets the tab go', async () => {
    await start().open(5);

    for (const fn of [...browser.updated]) fn(1100, { url: 'chrome-extension://test-id/workbench.html' });
    expect(onSessions).toHaveBeenLastCalledWith(5, []);
  });

  it('a change inside the panel’s own address keeps the hold', async () => {
    await start().open(5);
    const calls = onSessions.mock.calls.length;

    for (const fn of [...browser.updated]) fn(1100, { url: `${PANEL}5#docs` });
    for (const fn of [...browser.updated]) fn(1100, {});
    expect(onSessions).toHaveBeenCalledTimes(calls);
  });

  it('another tab loading a page changes nothing', async () => {
    await start().open(5);
    const calls = onSessions.mock.calls.length;

    for (const fn of [...browser.updated]) fn(6, { url: 'https://docs.openheaders.io/other' });
    expect(onSessions).toHaveBeenCalledTimes(calls);
    expect(browser.stored[KEY]).toMatchObject({ tabId: 5 });
  });

  it('another tab closing changes nothing', async () => {
    await start().open(5);
    const calls = onSessions.mock.calls.length;

    closeTab(6);
    expect(onSessions).toHaveBeenCalledTimes(calls);
    expect(browser.remove).not.toHaveBeenCalled();
  });
});

describe('following the tab in front', () => {
  it('is off in a new window', async () => {
    await start().open(5);

    expect(heldFollow()).toBe(false);
  });

  it('is turned on by the tab that shows the window, and kept with the hold', async () => {
    const window = start();
    await window.open(5);
    const token = heldToken();
    const sessions = onSessions.mock.calls.length;

    expect(await window.setFollow(1100, true)).toBe(true);
    expect(browser.stored[KEY]).toEqual({ windowId: 100, windowTabId: 1100, tabId: 5, token, follow: true });
    // The choice is no new session of the tab, and no new watch.
    expect(onSessions).toHaveBeenCalledTimes(sessions);
    expect(onSessionStart).toHaveBeenCalledTimes(1);
  });

  it('is turned off again by the same tab', async () => {
    const window = start();
    await window.open(5);
    await window.setFollow(1100, true);

    expect(await window.setFollow(1100, false)).toBe(true);
    expect(heldFollow()).toBe(false);
  });

  it.each([
    ['the inspected tab', 5],
    ['another tab', 6],
    ['a sender with no tab', undefined],
  ])('is not taken from %s', async (_name, asking) => {
    const window = start();
    await window.open(5);

    expect(await window.setFollow(asking, true)).toBe(false);
    expect(heldFollow()).toBe(false);
  });

  it('is not taken while no window is held', async () => {
    const window = start();
    expect(await window.setFollow(1100, true)).toBe(false);
    expect(browser.stored[KEY]).toBeUndefined();

    await window.open(5);
    closeTab(1100);
    expect(await window.setFollow(1100, true)).toBe(false);
    expect(browser.stored[KEY]).toBeUndefined();
  });

  it('stays as chosen when a press moves the window to another tab', async () => {
    const window = start();
    await window.open(5);
    await window.setFollow(1100, true);

    await window.open(6);
    expect(browser.stored[KEY]).toMatchObject({ windowTabId: 1100, tabId: 6, follow: true });
  });

  it('ends with the window: a new window starts with it off', async () => {
    const window = start();
    await window.open(5);
    await window.setFollow(1100, true);
    closeTab(1100);

    await window.open(5);
    expect(browser.stored[KEY]).toMatchObject({ windowTabId: 1101, follow: false });
    // The tab that showed the window that is gone is no longer the one that may ask.
    expect(await window.setFollow(1100, true)).toBe(false);
    expect(heldFollow()).toBe(false);
  });
});

describe('a background that wakes', () => {
  it('finds the choice it kept, and takes the window’s ask even before it has read the hold back', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5` });
    browser.stored[KEY] = { windowId: 100, windowTabId: 1100, tabId: 5, token: 'kept', follow: true };

    const window = start();
    expect(await window.setFollow(1100, false)).toBe(true);
    expect(browser.stored[KEY]).toEqual({ windowId: 100, windowTabId: 1100, tabId: 5, token: 'kept', follow: false });
  });

  it('keeps the choice it found through a press on another tab', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5` });
    browser.stored[KEY] = { windowId: 100, windowTabId: 1100, tabId: 5, token: 'kept', follow: true };

    const window = start();
    await window.open(6);
    expect(browser.stored[KEY]).toMatchObject({ tabId: 6, follow: true });
  });

  it('finds the hold it kept: the tab is a session again, with no new watch', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5` });
    browser.stored[KEY] = { windowId: 100, windowTabId: 1100, tabId: 5, token: 'kept', follow: false };

    const window = start();
    await settled();
    expect(onSessions).toHaveBeenCalledWith(5, ['kept']);
    expect(onSessionStart).not.toHaveBeenCalled();

    expect(await window.open(5)).toEqual({ ok: true });
    expect(browser.create).not.toHaveBeenCalled();
  });

  it('drops a kept hold whose window is gone', async () => {
    browser.stored[KEY] = { windowId: 100, windowTabId: 1100, tabId: 5, token: 'kept', follow: false };

    start();
    await settled();
    expect(onSessions).not.toHaveBeenCalled();
    expect(browser.stored[KEY]).toBeUndefined();
  });

  it('drops a kept hold whose window shows something else', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}6` });
    browser.stored[KEY] = { windowId: 100, windowTabId: 1100, tabId: 5, token: 'kept', follow: false };

    start();
    await settled();
    expect(onSessions).not.toHaveBeenCalled();
    expect(browser.stored[KEY]).toBeUndefined();
  });

  it('drops a kept hold whose tab is gone', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}77` });
    browser.stored[KEY] = { windowId: 100, windowTabId: 1100, tabId: 77, token: 'kept', follow: false };

    start();
    await settled();
    expect(onSessions).not.toHaveBeenCalled();
    expect(browser.stored[KEY]).toBeUndefined();
  });

  it('takes nothing that is not a hold from storage', async () => {
    browser.stored[KEY] = { windowTabId: 'x', tabId: 5 };

    const window = start();
    await settled();
    expect(onSessions).not.toHaveBeenCalled();
    expect(await window.open(5)).toEqual({ ok: true });
    expect(browser.create).toHaveBeenCalledTimes(1);
  });
});
