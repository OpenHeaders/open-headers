/**
 * The Inspect window's page's view of its window: the tab its hold names, in
 * the page's own words and with its site's icon, whether the window follows
 * the tab in front, why it stays where it is though another tab is in front,
 * and the browser window the person was last in — read from the background's
 * records and from the browser, for the held page only.
 */

import { getCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createHeldWindowView, startHeldWindow } from '@/panel/held-window';
import { chrome as chromeMock } from '../../__mocks__/chrome';

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: vi.fn(), broadcast: vi.fn(), presence: vi.fn() },
  };
});

const KEY = 'oh.inspectorWindow';
const STAYS_KEY = 'oh.inspectorWindow.stays';
const FOCUSED_KEY = 'oh.inspectorWindow.focused';
const OWN_TAB = 1100;

interface BrowserTab {
  id: number;
  title?: string;
  url?: string;
  favIconUrl?: string;
}
type TabChange = { title?: string; url?: string; favIconUrl?: string; status?: string };
type Change = { newValue?: unknown; oldValue?: unknown };
type ChangeListener = (changes: Record<string, Change>, areaName: string) => void;
type UpdatedListener = (tabId: number, changeInfo: TabChange, tab: BrowserTab) => void;

let stored: Record<string, unknown>;
let tabs: Map<number, BrowserTab>;
let changed: Set<ChangeListener>;
let updated: Set<UpdatedListener>;
let readTab: ReturnType<typeof vi.fn<(tabId: number) => Promise<BrowserTab>>>;

function installBrowser(options: { devtools?: boolean; debuggable?: boolean; siteIcons?: boolean } = {}): void {
  readTab = vi.fn<(tabId: number) => Promise<BrowserTab>>(async (tabId) => {
    const tab = tabs.get(tabId);
    if (!tab) throw new Error(`No tab with id: ${tabId}`);
    return tab;
  });
  vi.stubGlobal('chrome', {
    ...chromeMock,
    ...(options.devtools ? { devtools: { inspectedWindow: { tabId: -1 } } } : {}),
    debugger: options.debuggable === false ? undefined : {},
    runtime: {
      ...chromeMock.runtime,
      getURL: (path: string) => `chrome-extension://test-id${path}`,
      getManifest: () => ({ version: '4.0.0', permissions: options.siteIcons ? ['tabs', 'favicon'] : ['tabs'] }),
    },
    tabs: {
      ...chromeMock.tabs,
      getCurrent: vi.fn(async () => ({ id: OWN_TAB })),
      get: readTab,
      onUpdated: {
        addListener: (fn: UpdatedListener): void => void updated.add(fn),
        removeListener: (fn: UpdatedListener): void => void updated.delete(fn),
      },
    },
    storage: {
      ...chromeMock.storage,
      session: {
        ...chromeMock.storage.session,
        get: vi.fn(async (key: string) => (key in stored ? { [key]: stored[key] } : {})),
      },
      onChanged: {
        addListener: (fn: ChangeListener): void => void changed.add(fn),
        removeListener: (fn: ChangeListener): void => void changed.delete(fn),
      },
    },
  });
}

const hold = (tabId: number | null, over: Record<string, unknown> = {}) => ({
  windowId: 100,
  windowTabId: OWN_TAB,
  tabId,
  token: tabId === null ? null : 'held',
  follow: false,
  followId: null,
  followFrom: null,
  incognito: false,
  unsaved: false,
  ...over,
});

/** The background writes its record: the session area tells every page. */
function write(record: unknown): void {
  const oldValue = stored[KEY];
  stored[KEY] = record;
  for (const fn of [...changed]) fn({ [KEY]: { newValue: record, oldValue } }, 'session');
}

/** The background says, beside the hold, why the window stays where it is (`null` = it does not). */
function sayStays(stays: 'cannot-show' | 'unsaved-edit' | null): void {
  const oldValue = stored[STAYS_KEY];
  if (stays) stored[STAYS_KEY] = stays;
  else delete stored[STAYS_KEY];
  for (const fn of [...changed]) fn({ [STAYS_KEY]: { newValue: stored[STAYS_KEY], oldValue } }, 'session');
}

/** The background names, beside the hold, the browser window the person was last in (`null` = it names none). */
function sayFocused(windowId: unknown): void {
  const oldValue = stored[FOCUSED_KEY];
  if (windowId === null) delete stored[FOCUSED_KEY];
  else stored[FOCUSED_KEY] = windowId;
  for (const fn of [...changed]) fn({ [FOCUSED_KEY]: { newValue: stored[FOCUSED_KEY], oldValue } }, 'session');
}

/** The browser says a tab changed. */
function tabChanged(tabId: number, changeInfo: TabChange): void {
  const tab = { ...(tabs.get(tabId) ?? { id: tabId }), ...changeInfo };
  tabs.set(tabId, { id: tab.id, title: tab.title, url: tab.url, favIconUrl: tab.favIconUrl });
  for (const fn of [...updated]) fn(tabId, changeInfo, tab);
}

/** A tab's words as the view says them, with no icon. */
const words = (id: number, title: string, host: string) => ({ id, title, host, iconUrl: null });

const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  stored = {};
  changed = new Set();
  updated = new Set();
  tabs = new Map<number, BrowserTab>([
    [5, { id: 5, title: 'Dashboard', url: 'https://app.openheaders.io/dashboard?team=7' }],
    [6, { id: 6, title: 'Docs', url: 'https://docs.openheaders.io/' }],
    [8, { id: 8, title: 'API', url: 'https://api.openheaders.io:8443/v1' }],
  ]);
  mockCall.mockReset();
});

afterEach(() => {
  unregisterCapability('heldInspectorWindow');
  vi.stubGlobal('chrome', chromeMock);
});

describe('the view of the window the page is held in', () => {
  it('says the tab the window is on, in the page’s own words, and that following is off', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()).toEqual({
      tab: words(5, 'Dashboard', 'app.openheaders.io'),
      follow: false,
      stays: null,
      focusedWindowId: null,
    });
  });

  it('says following is on when the record does, and off again', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    write(hold(5, { follow: true, followId: 'turn-on' }));
    await settled();
    expect(view.get()?.follow).toBe(true);

    write(hold(5, { followId: 'turn-on' }));
    await settled();
    expect(view.get()?.follow).toBe(false);
  });

  it('names the tab the hold moves to, once the browser has said its words', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();
    const heard = vi.fn();
    view.subscribe(heard);

    write(hold(8));
    await settled();
    expect(view.get()?.tab).toEqual(words(8, 'API', 'api.openheaders.io:8443'));
    expect(heard).toHaveBeenCalledTimes(1);
  });

  it('keeps to the later hold when the browser answers late for an earlier one', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();
    let answer: (tab: BrowserTab) => void = () => {};
    readTab.mockImplementationOnce(
      () =>
        new Promise<BrowserTab>((resolve) => {
          answer = resolve;
        }),
    );

    write(hold(6));
    write(hold(8));
    await settled();
    expect(view.get()?.tab).toEqual(words(8, 'API', 'api.openheaders.io:8443'));

    answer({ id: 6, title: 'Docs', url: 'https://docs.openheaders.io/' });
    await settled();
    expect(view.get()?.tab).toEqual(words(8, 'API', 'api.openheaders.io:8443'));
  });

  it('hears its tab change its name and its address', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    tabChanged(5, { title: 'Settings' });
    expect(view.get()?.tab).toEqual(words(5, 'Settings', 'app.openheaders.io'));

    tabChanged(5, { url: 'https://accounts.openheaders.io/sign-in' });
    expect(view.get()?.tab).toEqual(words(5, 'Settings', 'accounts.openheaders.io'));
  });

  it('says nothing new for another tab’s change, or for a change of neither name nor address', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();
    const before = view.get();
    const heard = vi.fn();
    view.subscribe(heard);

    tabChanged(6, { title: 'Docs, page two' });
    tabChanged(5, { status: 'loading' });
    expect(heard).not.toHaveBeenCalled();
    expect(view.get()).toBe(before);
  });

  it('is the same view until something changes, and stops telling one who left', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();
    const heard = vi.fn();
    const leave = view.subscribe(heard);

    expect(view.get()).toBe(view.get());
    leave();
    tabChanged(5, { title: 'Settings' });
    expect(heard).not.toHaveBeenCalled();
  });

  it('says no tab while the hold names none, with the choice it keeps', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    write(hold(null, { follow: true, followId: 'turn-on' }));
    await settled();
    expect(view.get()).toEqual({ tab: null, follow: true, stays: null, focusedWindowId: null });
  });

  it('says no tab for one the browser no longer has', async () => {
    stored[KEY] = hold(77);
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()).toEqual({ tab: null, follow: false, stays: null, focusedWindowId: null });
  });

  it('cuts a long name to length, and keeps the host whole', async () => {
    const host = `${'very-long-label.'.repeat(12)}openheaders.io`;
    tabs.set(5, { id: 5, title: 'x'.repeat(5000), url: `https://${host}/` });
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()?.tab?.title).toBe('x'.repeat(200));
    expect(view.get()?.tab?.host).toBe(host);
  });

  it('shows no name and no host the browser withholds', async () => {
    tabs.set(5, { id: 5 });
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()?.tab).toEqual(words(5, '', ''));
  });
});

describe('why the window stays where it is', () => {
  const FOLLOWING = { follow: true, followId: 'turn-on' };
  const DASHBOARD = words(5, 'Dashboard', 'app.openheaders.io');

  it('is said from the record the page starts with', async () => {
    stored[KEY] = hold(5, FOLLOWING);
    stored[STAYS_KEY] = 'cannot-show';
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()).toEqual({ tab: DASHBOARD, follow: true, stays: 'cannot-show', focusedWindowId: null });
  });

  it('is said when the background says so, and no more when it takes it back', async () => {
    stored[KEY] = hold(5, FOLLOWING);
    installBrowser();
    const view = createHeldWindowView();
    await settled();
    const heard = vi.fn();
    view.subscribe(heard);

    sayStays('cannot-show');
    expect(view.get()?.stays).toBe('cannot-show');

    sayStays(null);
    expect(view.get()?.stays).toBeNull();
    expect(heard).toHaveBeenCalledTimes(2);
  });

  it('is an unsaved edit when the background says that, of a window that does not follow too', async () => {
    stored[KEY] = hold(5, { unsaved: true });
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    sayStays('unsaved-edit');
    expect(view.get()).toEqual({ tab: DASHBOARD, follow: false, stays: 'unsaved-edit', focusedWindowId: null });
  });

  it('is nothing for a record that says anything else', async () => {
    stored[KEY] = hold(5, FOLLOWING);
    stored[STAYS_KEY] = true;
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()?.stays).toBeNull();
  });

  it('says nothing new for a record that says the same again', async () => {
    stored[KEY] = hold(5, FOLLOWING);
    installBrowser();
    const view = createHeldWindowView();
    await settled();
    sayStays('cannot-show');
    const heard = vi.fn();
    view.subscribe(heard);

    sayStays('cannot-show');
    expect(heard).not.toHaveBeenCalled();
  });

  it('keeps the tab it names while the window moves on to one whose words the browser has not said yet', async () => {
    stored[KEY] = hold(5, FOLLOWING);
    stored[STAYS_KEY] = 'cannot-show';
    installBrowser();
    const view = createHeldWindowView();
    await settled();
    let answer: (tab: BrowserTab) => void = () => {};
    readTab.mockImplementationOnce(
      () =>
        new Promise<BrowserTab>((resolve) => {
          answer = resolve;
        }),
    );

    write(hold(8, FOLLOWING));
    sayStays(null);
    expect(view.get()).toEqual({ tab: DASHBOARD, follow: true, stays: null, focusedWindowId: null });

    answer({ id: 8, title: 'API', url: 'https://api.openheaders.io:8443/v1' });
    await settled();
    expect(view.get()?.tab).toEqual(words(8, 'API', 'api.openheaders.io:8443'));
  });

  it('is no view for a page no hold names', async () => {
    stored[STAYS_KEY] = 'cannot-show';
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()).toBeNull();
  });
});

describe('the browser window the person was last in', () => {
  it('is said from the record the page starts with', async () => {
    stored[KEY] = hold(5);
    stored[FOCUSED_KEY] = 3;
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()?.focusedWindowId).toBe(3);
  });

  it('is said as the background names another, and none when it names none', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();
    const heard = vi.fn();
    view.subscribe(heard);

    sayFocused(3);
    expect(view.get()?.focusedWindowId).toBe(3);

    sayFocused(4);
    expect(view.get()?.focusedWindowId).toBe(4);

    sayFocused(null);
    expect(view.get()?.focusedWindowId).toBeNull();
    expect(heard).toHaveBeenCalledTimes(3);
  });

  it('says nothing new for a record that names the same window again', async () => {
    stored[KEY] = hold(5);
    stored[FOCUSED_KEY] = 3;
    installBrowser();
    const view = createHeldWindowView();
    await settled();
    const heard = vi.fn();
    view.subscribe(heard);

    sayFocused(3);
    expect(heard).not.toHaveBeenCalled();
  });

  it('is none for a record that is no window', async () => {
    stored[KEY] = hold(5);
    stored[FOCUSED_KEY] = 'the last one';
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()?.focusedWindowId).toBeNull();
  });

  it('is no view for a page no hold names', async () => {
    stored[FOCUSED_KEY] = 3;
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()).toBeNull();
  });
});

describe('the icon of the tab the window is on', () => {
  const ICON =
    'chrome-extension://test-id/_favicon/?pageUrl=https%3A%2F%2Fapp.openheaders.io%2Fdashboard%3Fteam%3D7&size=32';

  it('is read from the browser’s own store, by the page’s address, where the browser offers one', async () => {
    tabs.set(5, { ...tabs.get(5), id: 5, favIconUrl: 'https://app.openheaders.io/favicon.ico' });
    stored[KEY] = hold(5);
    installBrowser({ siteIcons: true });
    const view = createHeldWindowView();
    await settled();

    expect(view.get()?.tab?.iconUrl).toBe(ICON);
  });

  it('is none for a tab whose site has no icon, and appears when the site gets one', async () => {
    stored[KEY] = hold(5);
    installBrowser({ siteIcons: true });
    const view = createHeldWindowView();
    await settled();
    expect(view.get()?.tab?.iconUrl).toBeNull();

    tabChanged(5, { favIconUrl: 'https://app.openheaders.io/favicon.ico' });
    expect(view.get()?.tab?.iconUrl).toBe(ICON);
  });

  it('is none where the browser offers no store, whatever the tab says', async () => {
    tabs.set(5, { ...tabs.get(5), id: 5, favIconUrl: 'https://app.openheaders.io/favicon.ico' });
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()?.tab?.iconUrl).toBeNull();
  });
});

describe('a page no hold names', () => {
  it('has no view with no record', async () => {
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()).toBeNull();
  });

  it('has no view for a hold of another window: a panel address typed by hand', async () => {
    stored[KEY] = hold(5, { windowTabId: 2200 });
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    expect(view.get()).toBeNull();
    expect(readTab).not.toHaveBeenCalled();
  });

  it('has no view once its hold ends', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    const view = createHeldWindowView();
    await settled();

    write(undefined);
    await settled();
    expect(view.get()).toBeNull();
  });
});

describe('turning following on or off', () => {
  it('is an ask to the background, which answers whether it took it', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    mockCall.mockResolvedValue({ ok: true });
    const view = createHeldWindowView();
    await settled();

    expect(await view.setFollow(true)).toEqual({ ok: true });
    expect(mockCall).toHaveBeenCalledWith('setInspectorWindowFollow', { follow: true });
    // The view says what the record says, not what was asked.
    expect(view.get()?.follow).toBe(false);
  });
});

describe('saying the page holds an unsaved edit', () => {
  it('is a word to the background, which answers whether it took it', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    mockCall.mockResolvedValue({ ok: true });
    const view = createHeldWindowView();
    await settled();

    expect(await view.setUnsaved(true)).toEqual({ ok: true });
    expect(mockCall).toHaveBeenCalledWith('setInspectorWindowUnsaved', { unsaved: true });
    expect(await view.setUnsaved(false)).toEqual({ ok: true });
    expect(mockCall).toHaveBeenLastCalledWith('setInspectorWindowUnsaved', { unsaved: false });
  });
});

describe('offering the view to the shared panel', () => {
  it('is done where the browser can debug a tab', () => {
    installBrowser();
    startHeldWindow();

    expect(getCapability('heldInspectorWindow')).toBeDefined();
  });

  it('is not done inside the browser’s developer tools', () => {
    installBrowser({ devtools: true });
    startHeldWindow();

    expect(getCapability('heldInspectorWindow')).toBeUndefined();
    expect(updated.size).toBe(0);
  });

  it('is not done where the browser cannot debug a tab', () => {
    installBrowser({ debuggable: false });
    startHeldWindow();

    expect(getCapability('heldInspectorWindow')).toBeUndefined();
  });
});
