/**
 * `inspector-window` — the panel in a window of its own, held on one tab
 * by the background: opened only on a page the browser may enter, one
 * window whose hold a press elsewhere moves to another tab — its page is
 * not loaded again — a hold that is a session of its tab and ends with
 * either tab. Following the tab in front is the window's own choice, kept
 * with the hold and taken only from the tab that shows the window: a new
 * window follows unless the person last turned following off; while it
 * is on the hold moves to a tab that stays in front, and the window outlives
 * its tab, holding none until one comes in front. A tab it comes back to
 * under the same turn-on is the session it left. Beside the hold it says
 * why it stays where it is though another tab is in front: a tab it cannot
 * show, or an unsaved edit in its page, which keeps it on its tab. In a
 * third record it names the browser window the person was last in.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { TabLifecycleBus } from '@openheaders/oracle/tab-lifecycle-bus';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { FollowedTab } from '@/background/correlator-host/cdp-asks';
import { type InspectorWindow, startInspectorWindow } from '@/background/correlator-host/inspector-window';
import type { TabInFront } from '@/background/correlator-host/tab-in-front';

const KEY = 'oh.inspectorWindow';
const STAYS_KEY = 'oh.inspectorWindow.stays';
const FOCUSED_KEY = 'oh.inspectorWindow.focused';
const CHOICE_KEY = 'oh.inspectorWindow.followChoice';
const PANEL = 'chrome-extension://test-id/panel.html?ohInspectTabId=';
const PAGE = 'https://app.openheaders.io/dashboard';
/** How long a tab stays in front before a following window moves to it. */
const SETTLE_MS = 300;

type UpdatedListener = (tabId: number, changeInfo: { url?: string }) => void;

interface Browser {
  /** The tabs that are really there, by id. */
  tabs: Map<number, { id: number; url: string; incognito: boolean; windowId?: number }>;
  stored: Record<string, unknown>;
  /** What the extension keeps on this device, across browser sessions. */
  local: Record<string, unknown>;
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
let onFollowed: ReturnType<typeof vi.fn<(followed: FollowedTab | null) => void>>;
let onSessionStart: ReturnType<typeof vi.fn<(tabId: number, token: string, openedAtWallMs: number) => void>>;

function installBrowser(): void {
  browser = {
    tabs: new Map([
      [5, { id: 5, url: PAGE, incognito: false, windowId: 1 }],
      [6, { id: 6, url: 'https://docs.openheaders.io/', incognito: false, windowId: 1 }],
      [7, { id: 7, url: 'https://private.openheaders.io/', incognito: true }],
      [8, { id: 8, url: 'https://api.openheaders.io/', incognito: false }],
      [9, { id: 9, url: 'chrome://extensions/', incognito: false }],
    ]),
    stored: {},
    // The person last turned following off: a window opens on its tab and stays there.
    local: { [CHOICE_KEY]: false },
    nextWindow: 100,
    updated: new Set(),
    create: vi.fn(async ({ url }: { url: string }) => {
      const windowId = browser.nextWindow++;
      const tabId = windowId + 1000;
      browser.tabs.set(tabId, { id: tabId, url, incognito: false });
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
    storage: { session: Record<string, unknown>; local: Record<string, unknown> };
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
  api.storage.local.get = vi.fn(async (key: string) => (key in browser.local ? { [key]: browser.local[key] } : {}));
  api.storage.local.set = vi.fn(async (items: Record<string, unknown>) => {
    Object.assign(browser.local, items);
  });
}

/** The browser closes a tab: it is gone, and the background's tab bus says so. */
function closeTab(tabId: number): void {
  browser.tabs.delete(tabId);
  bus.notifyTabForgotten(tabId);
}

function start(): InspectorWindow {
  return startInspectorWindow({ bus, onSessions, onFollowed, onSessionStart });
}

const heldToken = (): string => (browser.stored[KEY] as { token: string }).token;
const heldFollow = (): boolean | undefined => (browser.stored[KEY] as { follow?: boolean } | undefined)?.follow;
const heldFollowId = (): string | null | undefined =>
  (browser.stored[KEY] as { followId: string | null } | undefined)?.followId;
const heldTab = (): number | null | undefined => (browser.stored[KEY] as { tabId: number | null } | undefined)?.tabId;
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

/** A hold as the background kept it: the window on tab 5. */
const kept = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  windowId: 100,
  windowTabId: 1100,
  tabId: 5,
  token: 'kept',
  follow: false,
  followId: null,
  followFrom: null,
  incognito: false,
  unsaved: false,
  ...over,
});

/** What a turn-on made on tab 5 keeps of it. */
const fromFive = { tabId: 5, token: expect.any(String) };

/** A tab the browser names as the one in front, in a browser window that is not the Inspect window. */
const inFront = (tabId: number, over: Partial<TabInFront> = {}): TabInFront => {
  const tab = browser.tabs.get(tabId);
  return { tabId, url: tab?.url ?? '', windowId: 1, incognito: tab?.incognito ?? false, ...over };
};

/** The Inspect window open on tab 5, with following on. */
async function following(): Promise<InspectorWindow> {
  const window = start();
  await window.open(5);
  await window.setFollow(1100, true);
  return window;
}

beforeEach(() => {
  bus = new TabLifecycleBus();
  onSessions = vi.fn<(tabId: number, sessions: readonly string[]) => void>();
  onFollowed = vi.fn<(followed: FollowedTab | null) => void>();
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
    expect(browser.stored[KEY]).toEqual(kept({ token }));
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
    expect(browser.stored[KEY]).toEqual(kept({ tabId: 6, token: second }));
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

  it('the window’s page naming a tab the hold has already left keeps the hold', async () => {
    const window = start();
    await window.open(5);
    await window.open(6);
    await window.open(8);
    const calls = onSessions.mock.calls.length;

    // The page's address for the first move lands after the second move.
    for (const fn of [...browser.updated]) fn(1100, { url: `${PANEL}6` });
    expect(onSessions).toHaveBeenCalledTimes(calls);
    expect(browser.stored[KEY]).toMatchObject({ tabId: 8 });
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

describe('a new window, by the person’s last choice', () => {
  /** A device where the switch was never turned. */
  beforeEach(() => {
    browser.local = {};
  });

  it('follows where no choice was kept: under an ask of its own from the tab it opens on, no session of the tab', async () => {
    expect(await start().open(5)).toEqual({ ok: true });

    const token = heldToken();
    const turnOn = heldFollowId();
    expect(turnOn).toEqual(expect.any(String));
    expect(turnOn).not.toBe(token);
    expect(browser.stored[KEY]).toEqual(
      kept({ token, follow: true, followId: turnOn, followFrom: { tabId: 5, token } }),
    );
    expect(onSessions).not.toHaveBeenCalled();
    expect(onFollowed).toHaveBeenLastCalledWith({ tabId: 5, turnOn });
    expect(onSessionStart.mock.calls).toEqual([[5, token, expect.any(Number)]]);
  });

  it('opens under an ask of its own, not the one a window before it followed under', async () => {
    const window = start();
    await window.open(5);
    const first = heldFollowId();
    closeTab(1100);

    expect(await window.open(5)).toEqual({ ok: true });
    expect(heldFollowId()).toEqual(expect.any(String));
    expect(heldFollowId()).not.toBe(first);
  });

  it.each([
    ['an on', true, true],
    ['an off', false, false],
    ['a word that is no choice', 'off', true],
  ])('opens by %s kept on the device', async (_what, choice, follows) => {
    browser.local = { [CHOICE_KEY]: choice };

    await start().open(5);
    expect(heldFollow()).toBe(follows);
  });

  it('follows where the device’s record cannot be read', async () => {
    (chrome.storage.local.get as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('no storage'));

    await start().open(5);
    expect(heldFollow()).toBe(true);
  });

  it('keeps each turn of the window’s switch, and nothing at the opening', async () => {
    const window = start();
    await window.open(5);
    expect(browser.local).toEqual({});

    await window.setFollow(1100, false);
    expect(browser.local).toEqual({ [CHOICE_KEY]: false });

    await window.setFollow(1100, true);
    expect(browser.local).toEqual({ [CHOICE_KEY]: true });
  });

  it('keeps nothing of a switch that was not turned, nor of a turn another tab asks for', async () => {
    const window = start();
    await window.open(5);

    expect(await window.setFollow(1100, true)).toBe(true);
    expect(await window.setFollow(5, false)).toBe(false);
    expect(await window.setFollow(undefined, false)).toBe(false);
    expect(browser.local).toEqual({});
    expect(heldFollow()).toBe(true);
  });

  it('takes a turn of the switch where the device’s record cannot be written', async () => {
    (chrome.storage.local.set as ReturnType<typeof vi.fn>).mockRejectedValueOnce(new Error('no storage'));
    const window = start();
    await window.open(5);

    expect(await window.setFollow(1100, false)).toBe(true);
    expect(heldFollow()).toBe(false);
    expect(browser.local).toEqual({});
  });

  it('opens the next window as the person left the last one', async () => {
    const window = start();
    await window.open(5);
    await window.setFollow(1100, false);
    closeTab(1100);
    expect(browser.stored[KEY]).toBeUndefined();

    await window.open(6);
    expect(browser.stored[KEY]).toEqual(kept({ windowId: 101, windowTabId: 1101, tabId: 6, token: heldToken() }));

    await window.setFollow(1101, true);
    closeTab(1101);
    await window.open(5);
    expect(heldFollow()).toBe(true);
    expect(heldFollowId()).toEqual(expect.any(String));
  });

  describe('once it has opened following', () => {
    beforeEach(() => {
      vi.useFakeTimers();
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    it('moves to a tab that stays in front, and comes back to the session it opened with', async () => {
      const window = start();
      await window.open(5);
      const opened = heldToken();
      const turnOn = heldFollowId();

      window.noteTabInFront(inFront(6));
      await vi.advanceTimersByTimeAsync(SETTLE_MS);
      expect(browser.stored[KEY]).toEqual(
        kept({
          tabId: 6,
          token: `${turnOn}:6`,
          follow: true,
          followId: turnOn,
          followFrom: { tabId: 5, token: opened },
        }),
      );
      expect(onFollowed).toHaveBeenLastCalledWith({ tabId: 6, turnOn });

      window.noteTabInFront(inFront(5));
      await vi.advanceTimersByTimeAsync(SETTLE_MS);
      expect(heldToken()).toBe(opened);
      expect(onSessions).not.toHaveBeenCalled();
    });

    it('turned off, leaves its tab under the ask it opened with', async () => {
      const window = start();
      await window.open(5);
      const turnOn = heldFollowId();

      await window.setFollow(1100, false);
      expect(heldFollow()).toBe(false);
      expect(heldFollowId()).toBe(turnOn);
      expect(onFollowed).toHaveBeenLastCalledWith({ tabId: 5, turnOn });
      expect(onSessions).not.toHaveBeenCalled();
    });
  });
});

describe('following the tab in front', () => {
  it('is off in a new window of a person who last turned it off', async () => {
    await start().open(5);

    expect(heldFollow()).toBe(false);
  });

  it('is turned on by the tab that shows the window, and kept with the hold', async () => {
    const window = start();
    await window.open(5);
    const token = heldToken();

    expect(await window.setFollow(1100, true)).toBe(true);
    expect(browser.stored[KEY]).toEqual(
      kept({ token, follow: true, followId: expect.any(String), followFrom: { tabId: 5, token } }),
    );
    // The tab is no session of the window now: it stands under the turn-on's ask. No new watch.
    expect(onSessions).toHaveBeenLastCalledWith(5, []);
    expect(onFollowed).toHaveBeenLastCalledWith({ tabId: 5, turnOn: heldFollowId() });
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

  it('outlives the window as the person’s choice: a new window opens with it on, under a new ask', async () => {
    const window = start();
    await window.open(5);
    await window.setFollow(1100, true);
    const turnOn = heldFollowId();
    closeTab(1100);

    await window.open(5);
    expect(browser.stored[KEY]).toMatchObject({ windowTabId: 1101, follow: true });
    expect(heldFollowId()).not.toBe(turnOn);
    // The tab that showed the window that is gone is no longer the one that may ask.
    expect(await window.setFollow(1100, false)).toBe(false);
    expect(heldFollow()).toBe(true);
  });
});

describe('what the window asks of Debug mode', () => {
  it('held on a tab with following off, it is a session of the tab and stands under no ask of following', async () => {
    await start().open(5);

    expect(onSessions).toHaveBeenLastCalledWith(5, [heldToken()]);
    expect(onFollowed).toHaveBeenLastCalledWith(null);
  });

  it('following, a press on another tab is the same ask there', async () => {
    const window = await following();
    const turnOn = heldFollowId();

    await window.open(6);
    expect(heldFollowId()).toBe(turnOn);
    expect(onFollowed).toHaveBeenLastCalledWith({ tabId: 6, turnOn });
    expect(onSessions).not.toHaveBeenCalledWith(6, expect.anything());
  });

  it('turned off, the tab it is left on stays under the ask following stood under', async () => {
    const window = await following();
    const turnOn = heldFollowId();
    const sessions = onSessions.mock.calls.length;

    await window.setFollow(1100, false);
    expect(browser.stored[KEY]).toMatchObject({ follow: false, followId: turnOn });
    expect(onFollowed).toHaveBeenLastCalledWith({ tabId: 5, turnOn });
    expect(onSessions).toHaveBeenCalledTimes(sessions);
  });

  it('turned on again, it is a new ask', async () => {
    const window = await following();
    const first = heldFollowId();
    await window.setFollow(1100, false);

    await window.setFollow(1100, true);
    expect(heldFollowId()).not.toBe(first);
    expect(onFollowed).toHaveBeenLastCalledWith({ tabId: 5, turnOn: heldFollowId() });
  });

  it('with following turned off, a press on another tab holds it anew: a session, under no ask made before', async () => {
    const window = await following();
    await window.setFollow(1100, false);

    await window.open(6);
    expect(browser.stored[KEY]).toMatchObject({ tabId: 6, follow: false, followId: null, followFrom: null });
    expect(onFollowed).toHaveBeenLastCalledWith(null);
    expect(onSessions).toHaveBeenLastCalledWith(6, [heldToken()]);
  });

  it('the window closing ends its ask', async () => {
    await following();

    closeTab(1100);
    expect(onFollowed).toHaveBeenLastCalledWith(null);
  });

  it('a woken background finds the ask its tab stood under, and says no session of it', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5`, incognito: false });
    browser.stored[KEY] = kept({ follow: true, followId: 'turn-on' });

    start();
    await settled();
    expect(onFollowed).toHaveBeenLastCalledWith({ tabId: 5, turnOn: 'turn-on' });
    expect(onSessions).not.toHaveBeenCalled();
  });
});

describe('moving with the tab in front', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('moves the hold to a tab that stays in front: the same ask on the other tab, and a new watch of it', async () => {
    const window = await following();
    const first = heldToken();
    const turnOn = heldFollowId();

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS - 1);
    expect(heldTab()).toBe(5);

    await vi.advanceTimersByTimeAsync(1);
    const second = heldToken();
    expect(second).not.toBe(first);
    expect(browser.stored[KEY]).toEqual(
      kept({ tabId: 6, token: second, follow: true, followId: turnOn, followFrom: { tabId: 5, token: first } }),
    );
    expect(onFollowed).toHaveBeenLastCalledWith({ tabId: 6, turnOn });
    expect(onSessions).not.toHaveBeenCalledWith(6, expect.anything());
    expect(onSessionStart).toHaveBeenLastCalledWith(6, second, expect.any(Number));
  });

  it('moves as it stands: no second window, its page not loaded again, the window not brought forward', async () => {
    const window = await following();

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
    expect(heldTab()).toBe(6);
    expect(browser.create).toHaveBeenCalledTimes(1);
    expect(browser.update).not.toHaveBeenCalled();
    expect(browser.focus).not.toHaveBeenCalled();
  });

  it('does not move while following is off', async () => {
    const window = start();
    await window.open(5);

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(heldTab()).toBe(5);
    expect(onSessionStart).toHaveBeenCalledTimes(1);
  });

  it('turned on, takes the tab that is already in front', async () => {
    const window = start();
    await window.open(5);
    window.noteTabInFront(inFront(6));

    await window.setFollow(1100, true);
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
    expect(heldTab()).toBe(6);
  });

  it('turned off while a move waits, stays on its tab', async () => {
    const window = await following();
    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS - 100);

    await window.setFollow(1100, false);
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(heldTab()).toBe(5);
  });

  it('takes only the tab that stays in front when tabs are switched fast', async () => {
    const window = await following();

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS - 100);
    window.noteTabInFront(inFront(8));
    await vi.advanceTimersByTimeAsync(SETTLE_MS - 100);
    expect(heldTab()).toBe(5);

    await vi.advanceTimersByTimeAsync(100);
    expect(heldTab()).toBe(8);
    expect(onSessionStart).toHaveBeenCalledTimes(2);
  });

  it('does not start the wait over when the tab in front is named again', async () => {
    const window = await following();

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS - 100);
    window.noteTabInFront(inFront(6, { url: 'https://docs.openheaders.io/next' }));
    await vi.advanceTimersByTimeAsync(100);
    expect(heldTab()).toBe(6);
  });

  it.each([
    ['a page the browser will not let it enter', (): TabInFront | null => inFront(9)],
    ['the window itself', (): TabInFront | null => inFront(1100, { windowId: 100 })],
    ['a tab across the private line', (): TabInFront | null => inFront(7)],
    ['no tab at all', (): TabInFront | null => null],
  ])('stays on its tab when %s comes in front', async (_name, front) => {
    const window = await following();

    window.noteTabInFront(front());
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(heldTab()).toBe(5);
    expect(onSessionStart).toHaveBeenCalledTimes(1);
  });

  it('drops a move that waits when a page it cannot show comes in front', async () => {
    const window = await following();

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS - 100);
    window.noteTabInFront(inFront(9));
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(heldTab()).toBe(5);
  });

  it('does not take a tab that closed while the move waited', async () => {
    const window = await following();

    window.noteTabInFront(inFront(6));
    browser.tabs.delete(6);
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(heldTab()).toBe(5);
    expect(onSessionStart).toHaveBeenCalledTimes(1);
  });

  it('a press on a private tab takes its side of the line: the window then follows private tabs only', async () => {
    const window = await following();

    await window.open(7);
    expect(browser.stored[KEY]).toMatchObject({ tabId: 7, follow: true, incognito: true });

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(heldTab()).toBe(7);
  });
});

describe('coming back to a tab while following', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  /** A tab stays in front long enough for a following window to move to it. */
  async function staysInFront(window: InspectorWindow, tabId: number): Promise<void> {
    window.noteTabInFront(inFront(tabId));
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
    expect(heldTab()).toBe(tabId);
  }

  it('is the session it left: the tab’s watch goes on under the name it had', async () => {
    const window = await following();
    await staysInFront(window, 6);
    const left = heldToken();
    await staysInFront(window, 8);
    expect(heldToken()).not.toBe(left);

    await staysInFront(window, 6);
    expect(heldToken()).toBe(left);
    expect(onSessionStart).toHaveBeenLastCalledWith(6, left, expect.any(Number));
  });

  it('is the session it had on the tab following was turned on at', async () => {
    const window = start();
    await window.open(5);
    const pressed = heldToken();
    await window.setFollow(1100, true);
    await staysInFront(window, 6);

    await staysInFront(window, 5);
    expect(heldToken()).toBe(pressed);
    expect(onSessionStart).toHaveBeenLastCalledWith(5, pressed, expect.any(Number));
  });

  it('is the same by a press as by the tab coming in front', async () => {
    const window = start();
    await window.open(5);
    const pressed = heldToken();
    await window.setFollow(1100, true);
    await window.open(6);
    const left = heldToken();
    await staysInFront(window, 8);

    await window.open(6);
    expect(heldToken()).toBe(left);
    await window.open(5);
    expect(heldToken()).toBe(pressed);
  });

  it('ends with the turn-on: turned on again, every tab starts over but the one the window is on', async () => {
    const window = await following();
    await staysInFront(window, 6);
    const six = heldToken();
    await staysInFront(window, 8);
    const eight = heldToken();

    await window.setFollow(1100, false);
    await window.setFollow(1100, true);
    expect(heldToken()).toBe(eight);
    expect(browser.stored[KEY]).toMatchObject({ followFrom: { tabId: 8, token: eight } });

    await staysInFront(window, 6);
    expect(heldToken()).not.toBe(six);
    await staysInFront(window, 8);
    expect(heldToken()).toBe(eight);
  });

  it('ends with following turned off: a press on a tab it was on holds it anew', async () => {
    const window = await following();
    await staysInFront(window, 6);
    const six = heldToken();
    await staysInFront(window, 8);
    await window.setFollow(1100, false);

    await window.open(6);
    expect(heldToken()).not.toBe(six);
    expect(browser.stored[KEY]).toMatchObject({ tabId: 6, followId: null, followFrom: null });
  });

  it('ends with the window: a new window’s turn-on names every tab anew', async () => {
    const window = await following();
    await staysInFront(window, 6);
    const six = heldToken();
    closeTab(1100);

    await window.open(5);
    await window.setFollow(1101, true);
    await staysInFront(window, 6);
    expect(heldToken()).not.toBe(six);
  });

  it('is the session it left for a background that slept meanwhile', async () => {
    const window = await following();
    await staysInFront(window, 6);
    const six = heldToken();
    await staysInFront(window, 8);
    // The window's page moved its address to the tab it shows.
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}8`, incognito: false });

    const woken = start();
    await vi.advanceTimersByTimeAsync(0);
    await staysInFront(woken, 6);
    expect(heldToken()).toBe(six);
  });

  it('turned on while the window holds no tab, keeps no session of one', async () => {
    const window = await following();
    closeTab(5);
    await window.setFollow(1100, false);

    await window.setFollow(1100, true);
    expect(browser.stored[KEY]).toMatchObject({ tabId: null, follow: true, followFrom: null });
  });
});

describe('the tab closing while the window follows', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('lets the tab go and keeps the window open, holding none', async () => {
    await following();

    closeTab(5);
    expect(onFollowed).toHaveBeenLastCalledWith(null);
    expect(browser.remove).not.toHaveBeenCalled();
    expect(browser.stored[KEY]).toEqual(
      kept({ tabId: null, token: null, follow: true, followId: expect.any(String), followFrom: fromFive }),
    );
  });

  it('takes the tab in front once one stays there', async () => {
    const window = await following();
    closeTab(5);

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
    const token = heldToken();
    expect(browser.stored[KEY]).toEqual(
      kept({ tabId: 6, token, follow: true, followId: expect.any(String), followFrom: fromFive }),
    );
    expect(onFollowed).toHaveBeenLastCalledWith({ tabId: 6, turnOn: heldFollowId() });
    expect(onSessionStart).toHaveBeenLastCalledWith(6, token, expect.any(Number));
  });

  it('waits on while a page it cannot show is in front', async () => {
    const window = await following();
    closeTab(5);

    window.noteTabInFront(inFront(9));
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(heldTab()).toBeNull();
    expect(onSessionStart).toHaveBeenCalledTimes(1);
  });

  it('does not go back to the tab that closed, though the browser named it last', async () => {
    const window = await following();
    window.noteTabInFront(inFront(5));

    closeTab(5);
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(heldTab()).toBeNull();
    expect(onSessionStart).toHaveBeenCalledTimes(1);
  });

  it('holding none, a press on a tab points it there', async () => {
    const window = await following();
    closeTab(5);

    expect(await window.open(6)).toEqual({ ok: true });
    expect(heldTab()).toBe(6);
    expect(browser.create).toHaveBeenCalledTimes(1);
    expect(browser.focus).toHaveBeenCalledWith(100, { focused: true });
  });

  it('holding none, it stands while its page shows the panel and ends when the page leaves it', async () => {
    await following();
    closeTab(5);

    for (const fn of [...browser.updated]) fn(1100, { url: `${PANEL}5#docs` });
    expect(heldTab()).toBeNull();

    for (const fn of [...browser.updated]) fn(1100, { url: 'chrome-extension://test-id/workbench.html' });
    expect(browser.stored[KEY]).toBeUndefined();
  });

  it('holding none, it stays open when following is turned off', async () => {
    const window = await following();
    closeTab(5);

    expect(await window.setFollow(1100, false)).toBe(true);
    expect(browser.stored[KEY]).toEqual(
      kept({ tabId: null, token: null, followId: expect.any(String), followFrom: fromFive }),
    );
    expect(browser.remove).not.toHaveBeenCalled();
  });

  it('holding none, the window closing ends the hold', async () => {
    await following();
    closeTab(5);
    const calls = onSessions.mock.calls.length;

    closeTab(1100);
    expect(browser.stored[KEY]).toBeUndefined();
    expect(onSessions).toHaveBeenCalledTimes(calls);
  });

  it('closes with its tab again once following is turned off', async () => {
    const window = await following();
    await window.setFollow(1100, false);

    closeTab(5);
    expect(browser.remove).toHaveBeenCalledWith(1100);
    expect(browser.stored[KEY]).toBeUndefined();
  });
});

describe('a following window when the background wakes', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5`, incognito: false });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('still holds none, and takes the tab in front once one stays there', async () => {
    browser.tabs.delete(5);
    browser.stored[KEY] = kept({ tabId: null, token: null, follow: true, followId: 'turn-on' });

    const window = start();
    await vi.advanceTimersByTimeAsync(0);
    expect(onSessions).not.toHaveBeenCalled();
    expect(browser.stored[KEY]).toEqual(kept({ tabId: null, token: null, follow: true, followId: 'turn-on' }));

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
    expect(heldTab()).toBe(6);
  });

  it('holds none when its tab closed while the background slept', async () => {
    browser.tabs.delete(5);
    browser.stored[KEY] = kept({ follow: true, followId: 'turn-on' });

    start();
    await vi.advanceTimersByTimeAsync(0);
    expect(onSessions).not.toHaveBeenCalled();
    expect(browser.remove).not.toHaveBeenCalled();
    expect(browser.stored[KEY]).toEqual(kept({ tabId: null, token: null, follow: true, followId: 'turn-on' }));
  });

  it('takes the tab in front the browser named before the kept hold was read back', async () => {
    browser.stored[KEY] = kept({ follow: true, followId: 'turn-on' });

    const window = start();
    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
    expect(heldTab()).toBe(6);
  });
});

describe('a background that wakes', () => {
  it('finds the choice it kept, and takes the window’s ask even before it has read the hold back', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5`, incognito: false });
    browser.stored[KEY] = kept({ follow: true, followId: 'turn-on' });

    const window = start();
    expect(await window.setFollow(1100, false)).toBe(true);
    // Turned off, the tab it is on stays under the ask following stood under.
    expect(browser.stored[KEY]).toEqual(kept({ followId: 'turn-on' }));
  });

  it('keeps the choice it found through a press on another tab', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5`, incognito: false });
    browser.stored[KEY] = kept({ follow: true, followId: 'turn-on' });

    const window = start();
    await window.open(6);
    expect(browser.stored[KEY]).toMatchObject({ tabId: 6, follow: true });
  });

  it('finds the hold it kept: the tab is a session again, with no new watch', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5`, incognito: false });
    browser.stored[KEY] = kept();

    const window = start();
    await settled();
    expect(onSessions).toHaveBeenCalledWith(5, ['kept']);
    expect(onSessionStart).not.toHaveBeenCalled();

    expect(await window.open(5)).toEqual({ ok: true });
    expect(browser.create).not.toHaveBeenCalled();
  });

  it('drops a kept hold whose window is gone', async () => {
    browser.stored[KEY] = kept();

    start();
    await settled();
    expect(onSessions).not.toHaveBeenCalled();
    expect(browser.stored[KEY]).toBeUndefined();
  });

  it('drops a kept hold whose window shows something else', async () => {
    browser.tabs.set(1100, { id: 1100, url: 'chrome-extension://test-id/workbench.html', incognito: false });
    browser.stored[KEY] = kept();

    start();
    await settled();
    expect(onSessions).not.toHaveBeenCalled();
    expect(browser.stored[KEY]).toBeUndefined();
  });

  it('keeps a kept hold whose window’s page had not yet moved its address to the tab', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}6`, incognito: false });
    browser.stored[KEY] = kept();

    start();
    await settled();
    expect(onSessions).toHaveBeenCalledWith(5, ['kept']);
    expect(browser.stored[KEY]).toEqual(kept());
  });

  it('drops a kept hold whose tab is gone', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}77`, incognito: false });
    browser.stored[KEY] = kept({ tabId: 77 });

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

describe('saying the tab in front is one the window cannot show', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('says so beside the hold while a page the browser will not let it enter is in front, and stays', async () => {
    const window = await following();

    window.noteTabInFront(inFront(9));
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(browser.stored[STAYS_KEY]).toBe('cannot-show');
    expect(heldTab()).toBe(5);
  });

  it('says so for a tab across the private line', async () => {
    const window = await following();

    window.noteTabInFront(inFront(7));
    expect(browser.stored[STAYS_KEY]).toBe('cannot-show');
  });

  it('says it no more once a tab it can show comes in front, before the move and after it', async () => {
    const window = await following();
    window.noteTabInFront(inFront(9));

    window.noteTabInFront(inFront(6));
    expect(browser.stored[STAYS_KEY]).toBeUndefined();

    await vi.advanceTimersByTimeAsync(SETTLE_MS);
    expect(heldTab()).toBe(6);
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
  });

  it('says it no more when the tab it holds comes in front again', async () => {
    const window = await following();
    window.noteTabInFront(inFront(9));

    window.noteTabInFront(inFront(5));
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
  });

  it('goes on saying so while the window itself is in front', async () => {
    const window = await following();
    window.noteTabInFront(inFront(9));

    window.noteTabInFront(inFront(1100, { windowId: 100 }));
    expect(browser.stored[STAYS_KEY]).toBe('cannot-show');
  });

  it('says nothing when the window itself comes in front after a tab it can show', async () => {
    const window = await following();
    window.noteTabInFront(inFront(5));

    window.noteTabInFront(inFront(1100, { windowId: 100 }));
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
  });

  it('never says so while following is off', async () => {
    const window = start();
    await window.open(5);

    window.noteTabInFront(inFront(9));
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
  });

  it('says so at a turn-on for the tab already in front, and no more at the turn-off', async () => {
    const window = start();
    await window.open(5);
    window.noteTabInFront(inFront(9));

    await window.setFollow(1100, true);
    expect(browser.stored[STAYS_KEY]).toBe('cannot-show');

    await window.setFollow(1100, false);
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
  });

  it('goes on saying so for a window whose tab closed', async () => {
    const window = await following();
    window.noteTabInFront(inFront(9));

    closeTab(5);
    expect(heldTab()).toBeNull();
    expect(browser.stored[STAYS_KEY]).toBe('cannot-show');
  });

  it('says it no more once the window is gone', async () => {
    const window = await following();
    window.noteTabInFront(inFront(9));

    closeTab(1100);
    expect(browser.stored[KEY]).toBeUndefined();
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
  });

  it('writes its record only when what it says changes', async () => {
    const window = await following();
    window.noteTabInFront(inFront(9));
    browser.stored[STAYS_KEY] = 'as it was written';

    window.noteTabInFront(inFront(9));
    window.noteTabInFront(inFront(1100, { windowId: 100 }));
    expect(browser.stored[STAYS_KEY]).toBe('as it was written');
  });

  it('leaves the hold’s own record as it was', async () => {
    const window = await following();
    const before = browser.stored[KEY];

    window.noteTabInFront(inFront(9));
    expect(browser.stored[KEY]).toBe(before);
  });
});

describe('what a woken background says of the tab in front', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5`, incognito: false });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('keeps what it had said while the window itself is in front', async () => {
    browser.stored[KEY] = kept({ follow: true, followId: 'turn-on' });
    browser.stored[STAYS_KEY] = 'cannot-show';

    const window = start();
    window.noteTabInFront(inFront(1100, { windowId: 100 }));
    await vi.advanceTimersByTimeAsync(0);
    expect(browser.stored[STAYS_KEY]).toBe('cannot-show');
  });

  it('says it no more when the tab in front is one the window can show', async () => {
    browser.stored[KEY] = kept({ follow: true, followId: 'turn-on' });
    browser.stored[STAYS_KEY] = 'cannot-show';

    const window = start();
    window.noteTabInFront(inFront(5));
    await vi.advanceTimersByTimeAsync(0);
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
  });

  it('says so for a tab in front the browser named before the kept hold was read back', async () => {
    browser.stored[KEY] = kept({ follow: true, followId: 'turn-on' });

    const window = start();
    window.noteTabInFront(inFront(9));
    await vi.advanceTimersByTimeAsync(0);
    expect(browser.stored[STAYS_KEY]).toBe('cannot-show');
  });

  it('says it no more when no hold is left', async () => {
    browser.tabs.delete(1100);
    browser.stored[KEY] = kept({ follow: true, followId: 'turn-on' });
    browser.stored[STAYS_KEY] = 'cannot-show';

    start();
    await vi.advanceTimersByTimeAsync(0);
    expect(browser.stored[KEY]).toBeUndefined();
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
  });
});

describe('an unsaved edit in the window’s page', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('is the window’s own word: taken only from the tab that shows it, and kept with the hold', async () => {
    const window = start();
    await window.open(5);

    expect(await window.setUnsaved(5, true)).toBe(false);
    expect(await window.setUnsaved(undefined, true)).toBe(false);
    expect(browser.stored[KEY]).toMatchObject({ unsaved: false });

    expect(await window.setUnsaved(1100, true)).toBe(true);
    expect(browser.stored[KEY]).toMatchObject({ tabId: 5, unsaved: true });

    expect(await window.setUnsaved(1100, false)).toBe(true);
    expect(browser.stored[KEY]).toMatchObject({ tabId: 5, unsaved: false });
  });

  it('is taken by no window', async () => {
    expect(await start().setUnsaved(1100, true)).toBe(false);
  });

  it('changes nothing of what the window asks of Debug mode, and starts no new watch', async () => {
    const window = start();
    await window.open(5);
    const token = heldToken();

    await window.setUnsaved(1100, true);
    expect(heldToken()).toBe(token);
    expect(onSessions).toHaveBeenLastCalledWith(5, [token]);
    expect(onSessionStart).toHaveBeenCalledTimes(1);
  });

  it('keeps a following window on its tab while a tab it could show stays in front, and says why', async () => {
    const window = await following();
    await window.setUnsaved(1100, true);

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(heldTab()).toBe(5);
    expect(browser.stored[STAYS_KEY]).toBe('unsaved-edit');
    expect(onSessionStart).toHaveBeenCalledTimes(1);
  });

  it('lets the window go to the tab in front once the edit is saved, and says it no more', async () => {
    const window = await following();
    await window.setUnsaved(1100, true);
    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS);

    await window.setUnsaved(1100, false);
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
    expect(heldTab()).toBe(5);

    await vi.advanceTimersByTimeAsync(SETTLE_MS);
    expect(heldTab()).toBe(6);
  });

  it('stops a move that waits when the edit begins', async () => {
    const window = await following();
    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS - 100);

    await window.setUnsaved(1100, true);
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(heldTab()).toBe(5);
    expect(browser.stored[STAYS_KEY]).toBe('unsaved-edit');
  });

  it('says a tab in front it cannot show, not the edit, when both are so', async () => {
    const window = await following();
    await window.setUnsaved(1100, true);

    window.noteTabInFront(inFront(9));
    expect(browser.stored[STAYS_KEY]).toBe('cannot-show');
  });

  it('holds back a press on another tab: the window comes forward, stays on its tab and says why', async () => {
    const window = start();
    await window.open(5);
    const token = heldToken();
    await window.setUnsaved(1100, true);

    expect(await window.open(6)).toEqual({ ok: true });
    expect(browser.stored[KEY]).toMatchObject({ tabId: 5, token, unsaved: true });
    expect(browser.focus).toHaveBeenLastCalledWith(100, { focused: true });
    expect(browser.stored[STAYS_KEY]).toBe('unsaved-edit');
    expect(browser.create).toHaveBeenCalledTimes(1);
    expect(onSessionStart).toHaveBeenCalledTimes(1);
  });

  it('holds back a press while it follows too', async () => {
    const window = await following();
    await window.setUnsaved(1100, true);

    expect(await window.open(6)).toEqual({ ok: true });
    expect(heldTab()).toBe(5);
    expect(browser.stored[STAYS_KEY]).toBe('unsaved-edit');
  });

  it('goes on saying a press was held back while other tabs come in front, following off', async () => {
    const window = start();
    await window.open(5);
    await window.setUnsaved(1100, true);
    await window.open(6);

    window.noteTabInFront(inFront(1100, { windowId: 100 }));
    window.noteTabInFront(inFront(8));
    expect(browser.stored[STAYS_KEY]).toBe('unsaved-edit');
  });

  it('says it no more once the tab it stays on is in front', async () => {
    const window = start();
    await window.open(5);
    await window.setUnsaved(1100, true);
    await window.open(6);

    window.noteTabInFront(inFront(5));
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
  });

  it('takes the press once the edit is saved, and says it no more', async () => {
    const window = start();
    await window.open(5);
    await window.setUnsaved(1100, true);
    await window.open(6);

    await window.setUnsaved(1100, false);
    expect(browser.stored[STAYS_KEY]).toBeUndefined();

    expect(await window.open(6)).toEqual({ ok: true });
    expect(browser.stored[KEY]).toMatchObject({ tabId: 6, unsaved: false });
  });

  it('says nothing for a press on the tab it is on', async () => {
    const window = start();
    await window.open(5);
    await window.setUnsaved(1100, true);

    expect(await window.open(5)).toEqual({ ok: true });
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
  });

  it('keeps no window that holds no tab: it takes the tab in front, and the edit’s word is left behind', async () => {
    const window = await following();
    await window.setUnsaved(1100, true);
    closeTab(5);
    expect(browser.stored[KEY]).toMatchObject({ tabId: null, unsaved: true });

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS);
    expect(browser.stored[KEY]).toMatchObject({ tabId: 6, unsaved: false });
    expect(browser.stored[STAYS_KEY]).toBeUndefined();
  });

  it('is found again by a background that wakes: the window still stays, and still says why', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5`, incognito: false });
    browser.stored[KEY] = kept({ follow: true, followId: 'turn-on', unsaved: true });
    browser.stored[STAYS_KEY] = 'unsaved-edit';

    const window = start();
    window.noteTabInFront(inFront(1100, { windowId: 100 }));
    await vi.advanceTimersByTimeAsync(0);
    expect(browser.stored[STAYS_KEY]).toBe('unsaved-edit');

    window.noteTabInFront(inFront(6));
    await vi.advanceTimersByTimeAsync(SETTLE_MS * 4);
    expect(heldTab()).toBe(5);
    expect(browser.stored[STAYS_KEY]).toBe('unsaved-edit');
  });
});

describe('the browser window the person was last in', () => {
  it('is, for a new window, the one its press came from', async () => {
    await start().open(5);

    expect(browser.stored[FOCUSED_KEY]).toBe(1);
  });

  it('is, for a new window, the one of the tab in front when the browser has named it', async () => {
    const window = start();
    window.noteTabInFront(inFront(6, { windowId: 3 }));
    await window.open(5);

    expect(browser.stored[FOCUSED_KEY]).toBe(3);
  });

  it('is the press’s when the Inspect window was already in front as its hold began', async () => {
    const window = start();
    window.noteTabInFront(inFront(1100, { windowId: 100 }));
    await window.open(5);

    expect(browser.stored[FOCUSED_KEY]).toBe(1);
  });

  it('moves with the tab in front, whether the window follows or not and whatever that tab is', async () => {
    const window = start();
    await window.open(5);

    window.noteTabInFront(inFront(6, { windowId: 3 }));
    expect(browser.stored[FOCUSED_KEY]).toBe(3);

    window.noteTabInFront(inFront(9, { windowId: 4 }));
    expect(browser.stored[FOCUSED_KEY]).toBe(4);
  });

  it('stays as it was while the Inspect window itself is in front, and while the browser names no tab', async () => {
    const window = start();
    await window.open(5);
    window.noteTabInFront(inFront(6, { windowId: 3 }));

    window.noteTabInFront(inFront(1100, { windowId: 100 }));
    expect(browser.stored[FOCUSED_KEY]).toBe(3);

    window.noteTabInFront(null);
    expect(browser.stored[FOCUSED_KEY]).toBe(3);
  });

  it('is said no more once the hold ends', async () => {
    const window = start();
    await window.open(5);
    window.noteTabInFront(inFront(6, { windowId: 3 }));

    closeTab(1100);
    expect(browser.stored[KEY]).toBeUndefined();
    expect(browser.stored[FOCUSED_KEY]).toBeUndefined();
  });

  it('is said of no window while none is held', async () => {
    const window = start();
    window.noteTabInFront(inFront(6, { windowId: 3 }));
    await settled();

    expect(browser.stored[FOCUSED_KEY]).toBeUndefined();
  });

  it('a woken background keeps what it had kept while the Inspect window itself is in front', async () => {
    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5`, incognito: false });
    browser.stored[KEY] = kept();
    browser.stored[FOCUSED_KEY] = 3;

    const window = start();
    window.noteTabInFront(inFront(1100, { windowId: 100 }));
    await settled();
    expect(browser.stored[FOCUSED_KEY]).toBe(3);

    window.noteTabInFront(inFront(6, { windowId: 4 }));
    expect(browser.stored[FOCUSED_KEY]).toBe(4);
  });

  it('a woken background drops what it had kept when no hold is left, and takes nothing that is no window', async () => {
    browser.stored[KEY] = kept();
    browser.stored[FOCUSED_KEY] = 3;
    start();
    await settled();
    expect(browser.stored[FOCUSED_KEY]).toBeUndefined();

    browser.tabs.set(1100, { id: 1100, url: `${PANEL}5`, incognito: false });
    browser.stored[KEY] = kept();
    browser.stored[FOCUSED_KEY] = 'the last one';
    const window = start();
    window.noteTabInFront(inFront(1100, { windowId: 100 }));
    await settled();
    expect(browser.stored[FOCUSED_KEY]).toBe('the last one');
  });
});
