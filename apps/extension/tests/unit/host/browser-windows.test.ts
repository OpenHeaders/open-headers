/**
 * The browser's windows and tabs as an extension page reads them for a
 * drawing of the browser: read only while someone listens, read again at
 * every event that can change them, without the Inspect window, each tab
 * with its name cut to length and its site's icon from the browser's own
 * store.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBrowserWindows } from '@/host/browser-windows';
import { chrome as chromeMock } from '../../__mocks__/chrome';

const HOLD_KEY = 'oh.inspectorWindow';

interface BrowserTab {
  id?: number;
  title?: string;
  url?: string;
  favIconUrl?: string;
  active: boolean;
}
interface BrowserWindow {
  id?: number;
  tabs?: BrowserTab[];
}
type Listener = (...args: unknown[]) => void;

const EVENTS = [
  'tabs.onCreated',
  'tabs.onRemoved',
  'tabs.onMoved',
  'tabs.onActivated',
  'tabs.onAttached',
  'tabs.onDetached',
  'tabs.onReplaced',
  'tabs.onUpdated',
  'windows.onCreated',
  'windows.onRemoved',
  'storage.onChanged',
] as const;
type EventName = (typeof EVENTS)[number];

let windows: BrowserWindow[];
let stored: Record<string, unknown>;
let heard: Map<EventName, Set<Listener>>;
let getAll: ReturnType<typeof vi.fn<(query: { populate?: boolean }) => Promise<BrowserWindow[]>>>;

function event(name: EventName) {
  const listeners = heard.get(name) ?? new Set<Listener>();
  heard.set(name, listeners);
  return {
    addListener: (fn: Listener): void => void listeners.add(fn),
    removeListener: (fn: Listener): void => void listeners.delete(fn),
  };
}

function installBrowser(options: { siteIcons?: boolean } = {}): void {
  getAll = vi.fn<(query: { populate?: boolean }) => Promise<BrowserWindow[]>>(async () => windows);
  vi.stubGlobal('chrome', {
    ...chromeMock,
    runtime: {
      ...chromeMock.runtime,
      getURL: (path: string) => `chrome-extension://test-id${path}`,
      getManifest: () => ({
        version: '4.0.0',
        permissions: options.siteIcons === false ? ['tabs'] : ['tabs', 'favicon'],
      }),
    },
    tabs: {
      ...chromeMock.tabs,
      onCreated: event('tabs.onCreated'),
      onRemoved: event('tabs.onRemoved'),
      onMoved: event('tabs.onMoved'),
      onActivated: event('tabs.onActivated'),
      onAttached: event('tabs.onAttached'),
      onDetached: event('tabs.onDetached'),
      onReplaced: event('tabs.onReplaced'),
      onUpdated: event('tabs.onUpdated'),
    },
    windows: {
      ...chromeMock.windows,
      getAll,
      onCreated: event('windows.onCreated'),
      onRemoved: event('windows.onRemoved'),
    },
    storage: {
      ...chromeMock.storage,
      session: {
        ...chromeMock.storage.session,
        get: vi.fn(async (key: string) => (key in stored ? { [key]: stored[key] } : {})),
      },
      onChanged: event('storage.onChanged'),
    },
  });
}

/** The browser says something happened. */
function fire(name: EventName, ...args: unknown[]): void {
  for (const fn of [...(heard.get(name) ?? [])]) fn(...args);
}

const listening = (): number => [...heard.values()].reduce((count, listeners) => count + listeners.size, 0);
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

const tab = (id: number, title: string, over: Partial<BrowserTab> = {}): BrowserTab => ({
  id,
  title,
  url: `https://app.openheaders.io/${id}`,
  favIconUrl: 'https://app.openheaders.io/favicon.ico',
  active: false,
  ...over,
});

const iconOf = (id: number): string =>
  `chrome-extension://test-id/_favicon/?pageUrl=${encodeURIComponent(`https://app.openheaders.io/${id}`)}&size=32`;

beforeEach(() => {
  heard = new Map();
  stored = {};
  windows = [
    { id: 1, tabs: [tab(5, 'Workspace'), tab(7, 'Dashboard', { active: true })] },
    { id: 2, tabs: [tab(9, 'Docs', { active: true })] },
  ];
  installBrowser();
});

afterEach(() => {
  vi.stubGlobal('chrome', chromeMock);
});

describe('reading the browser only while someone listens', () => {
  it('reads nothing and hears nothing until the first listener', async () => {
    const browser = createBrowserWindows();
    await settled();

    expect(getAll).not.toHaveBeenCalled();
    expect(listening()).toBe(0);
    expect(browser.get()).toEqual([]);
  });

  it('reads the windows with their tabs for the first listener, and tells it', async () => {
    const browser = createBrowserWindows();
    const onChange = vi.fn();
    browser.subscribe(onChange);
    await settled();

    expect(getAll).toHaveBeenCalledWith({ populate: true });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(browser.get()).toEqual([
      {
        windowId: 1,
        tabs: [
          { tabId: 5, title: 'Workspace', iconUrl: iconOf(5), active: false },
          { tabId: 7, title: 'Dashboard', iconUrl: iconOf(7), active: true },
        ],
      },
      { windowId: 2, tabs: [{ tabId: 9, title: 'Docs', iconUrl: iconOf(9), active: true }] },
    ]);
  });

  it('hears every event that can change the list while it is listened to, and none once the last listener left', async () => {
    const browser = createBrowserWindows();
    const leaveFirst = browser.subscribe(() => {});
    const leaveSecond = browser.subscribe(() => {});
    await settled();
    expect(EVENTS.map((name) => heard.get(name)?.size)).toEqual(EVENTS.map(() => 1));
    expect(getAll).toHaveBeenCalledTimes(1);

    leaveFirst();
    expect(listening()).toBe(EVENTS.length);

    leaveSecond();
    leaveSecond();
    expect(listening()).toBe(0);
  });

  it('reads again for a listener that comes after all had left', async () => {
    const browser = createBrowserWindows();
    browser.subscribe(() => {})();
    await settled();
    windows = [{ id: 2, tabs: [tab(9, 'Docs', { active: true })] }];

    const onChange = vi.fn();
    browser.subscribe(onChange);
    await settled();
    expect(browser.get()).toHaveLength(1);
    expect(onChange).toHaveBeenCalledTimes(1);
  });
});

describe('keeping the list as the browser changes', () => {
  it.each([
    'tabs.onCreated',
    'tabs.onRemoved',
    'tabs.onMoved',
    'tabs.onActivated',
    'tabs.onAttached',
    'tabs.onDetached',
    'tabs.onReplaced',
    'windows.onCreated',
    'windows.onRemoved',
  ] as const)('reads again at %s', async (name) => {
    const browser = createBrowserWindows();
    const onChange = vi.fn();
    browser.subscribe(onChange);
    await settled();

    windows = [{ id: 1, tabs: [tab(5, 'Workspace', { active: true })] }];
    fire(name);
    await settled();
    expect(browser.get()).toEqual([
      { windowId: 1, tabs: [{ tabId: 5, title: 'Workspace', iconUrl: iconOf(5), active: true }] },
    ]);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('reads again when a tab changes its name, its address or its icon, and not for another change', async () => {
    const browser = createBrowserWindows();
    browser.subscribe(() => {});
    await settled();

    fire('tabs.onUpdated', 5, { status: 'loading' });
    await settled();
    expect(getAll).toHaveBeenCalledTimes(1);

    fire('tabs.onUpdated', 5, { title: 'Workspace, page two' });
    await settled();
    fire('tabs.onUpdated', 5, { url: 'https://app.openheaders.io/5' });
    await settled();
    fire('tabs.onUpdated', 5, { favIconUrl: 'https://app.openheaders.io/favicon.ico' });
    await settled();
    expect(getAll).toHaveBeenCalledTimes(4);
  });

  it('is the same list, and tells no one, when a read changes nothing', async () => {
    const browser = createBrowserWindows();
    const onChange = vi.fn();
    browser.subscribe(onChange);
    await settled();
    const before = browser.get();

    fire('tabs.onActivated');
    await settled();
    expect(browser.get()).toBe(before);
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('answers a burst of events with one more read, not one each', async () => {
    const browser = createBrowserWindows();
    browser.subscribe(() => {});
    await settled();
    let answer: (list: BrowserWindow[]) => void = () => {};
    getAll.mockImplementationOnce(
      () =>
        new Promise<BrowserWindow[]>((resolve) => {
          answer = resolve;
        }),
    );
    // The browser is still answering the first of them when the others arrive.
    fire('tabs.onCreated');
    fire('tabs.onActivated');
    fire('tabs.onMoved');
    fire('tabs.onRemoved');
    await settled();
    expect(getAll).toHaveBeenCalledTimes(2);

    windows = [{ id: 2, tabs: [tab(9, 'Docs', { active: true })] }];
    answer([{ id: 1, tabs: [] }]);
    await settled();
    expect(getAll).toHaveBeenCalledTimes(3);
    expect(browser.get()).toEqual([
      { windowId: 2, tabs: [{ tabId: 9, title: 'Docs', iconUrl: iconOf(9), active: true }] },
    ]);
  });

  it('keeps the list it has when the browser does not answer, and reads at the next event', async () => {
    const browser = createBrowserWindows();
    browser.subscribe(() => {});
    await settled();
    const before = browser.get();

    getAll.mockRejectedValueOnce(new Error('no browser'));
    fire('tabs.onCreated');
    await settled();
    expect(browser.get()).toBe(before);

    windows = [];
    fire('tabs.onRemoved');
    await settled();
    expect(browser.get()).toEqual([]);
  });

  it('tells no one of an answer that arrives after the last listener left', async () => {
    const browser = createBrowserWindows();
    const onChange = vi.fn();
    const leave = browser.subscribe(onChange);
    await settled();

    windows = [];
    fire('windows.onRemoved');
    leave();
    await settled();
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(browser.get()).toHaveLength(2);
  });
});

describe('the Inspect window', () => {
  const HOLD = {
    windowId: 2,
    windowTabId: 9,
    tabId: 7,
    token: 'held',
    follow: false,
    followId: null,
    followFrom: null,
    incognito: false,
    unsaved: false,
  };

  it('is left out of the list: the hold’s record names it', async () => {
    stored[HOLD_KEY] = HOLD;
    const browser = createBrowserWindows();
    browser.subscribe(() => {});
    await settled();

    expect(browser.get().map((window) => window.windowId)).toEqual([1]);
  });

  it('is left out from the moment the hold is kept, and listed no differently from any window once it ends', async () => {
    const browser = createBrowserWindows();
    browser.subscribe(() => {});
    await settled();
    expect(browser.get()).toHaveLength(2);

    stored[HOLD_KEY] = HOLD;
    fire('storage.onChanged', { [HOLD_KEY]: { newValue: HOLD } }, 'session');
    await settled();
    expect(browser.get().map((window) => window.windowId)).toEqual([1]);

    delete stored[HOLD_KEY];
    fire('storage.onChanged', { [HOLD_KEY]: { oldValue: HOLD } }, 'session');
    await settled();
    expect(browser.get()).toHaveLength(2);
  });

  it('reads nothing again for another record, or another storage area', async () => {
    const browser = createBrowserWindows();
    browser.subscribe(() => {});
    await settled();

    fire('storage.onChanged', { 'oh.inspectorWindow.stays': { newValue: 'cannot-show' } }, 'session');
    fire('storage.onChanged', { [HOLD_KEY]: { newValue: HOLD } }, 'local');
    await settled();
    expect(getAll).toHaveBeenCalledTimes(1);
  });

  it('takes nothing that is not a hold as naming a window', async () => {
    stored[HOLD_KEY] = { windowId: 2 };
    const browser = createBrowserWindows();
    browser.subscribe(() => {});
    await settled();

    expect(browser.get()).toHaveLength(2);
  });
});

describe('what is shown of a tab', () => {
  it('cuts a long name to length, and shows no name the browser withholds', async () => {
    windows = [{ id: 1, tabs: [tab(5, 'x'.repeat(5000)), { id: 6, active: true }] }];
    const browser = createBrowserWindows();
    browser.subscribe(() => {});
    await settled();

    const [first, second] = browser.get()[0].tabs;
    expect(first.title).toBe('x'.repeat(200));
    expect(second).toEqual({ tabId: 6, title: '', iconUrl: null, active: true });
  });

  it('has no icon for a tab whose site has none', async () => {
    windows = [{ id: 1, tabs: [tab(5, 'New Tab', { url: 'chrome://newtab/', favIconUrl: undefined, active: true })] }];
    const browser = createBrowserWindows();
    browser.subscribe(() => {});
    await settled();

    expect(browser.get()[0].tabs[0].iconUrl).toBeNull();
  });

  it('has no icon for any tab where the browser offers no store of them', async () => {
    installBrowser({ siteIcons: false });
    const browser = createBrowserWindows();
    browser.subscribe(() => {});
    await settled();

    expect(browser.get().flatMap((window) => window.tabs.map((each) => each.iconUrl))).toEqual([null, null, null]);
  });

  it('leaves out a window, and a tab, the browser gives no id', async () => {
    windows = [{ tabs: [tab(5, 'Workspace')] }, { id: 2, tabs: [{ title: 'Docs', active: true }, tab(9, 'Docs')] }];
    const browser = createBrowserWindows();
    browser.subscribe(() => {});
    await settled();

    expect(browser.get()).toEqual([
      { windowId: 2, tabs: [{ tabId: 9, title: 'Docs', iconUrl: iconOf(9), active: false }] },
    ]);
  });
});
