/**
 * HeldWindowStrip — in the Inspect window, the line above the toolbar that
 * holds the Follow switch first, names the tab the window is on and says
 * one sentence about following at a time; nothing on a page the host does
 * not hold, and nothing on a host with no such window. The switch's label
 * opens a card that says how following stands and draws the browser.
 */

import '../../helpers/resize-observer';
import '@openheaders/ui/workbench/settings/schema/inspection';
import {
  type BrowserWindowView,
  type HeldInspectorWindowApi,
  type HeldInspectorWindowView,
  registerCapability,
  unregisterCapability,
} from '@openheaders/core/capabilities';
import { type HostNavigation, setHostNavigation } from '@openheaders/core/navigation';
import { HeldWindowStrip } from '@openheaders/ui/panel/components/HeldWindowStrip';
import type { DictStorage, SettingScope } from '@openheaders/ui/workbench/settings/storage/adapter';
import {
  __resetStoreForTests,
  configureSettingsStorage,
  initSettingsStore,
  set,
} from '@openheaders/ui/workbench/settings/store';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const FOLLOW = 'Follow the focused tab';
const STILL_ON = 'Still on';
const STAYS = 'The focused tab can’t be inspected.';
const DEBUGGED = 'Debug mode is on: each tab it follows is debugged.';
const UNSAVED = 'An unsaved edit keeps the window on this tab.';
const NO_TAB = 'No tab to inspect';
const HELD_TAB = 7;
const onTab = (title: string, host: string) => ({ id: HELD_TAB, title, host, iconUrl: null });
const ON_DASHBOARD: HeldInspectorWindowView = {
  tab: onTab('Dashboard', 'app.openheaders.io'),
  follow: false,
  stays: null,
  focusedWindowId: null,
};
const FOLLOWING: HeldInspectorWindowView = { ...ON_DASHBOARD, follow: true };
const ON_NONE: HeldInspectorWindowView = { tab: null, follow: true, stays: null, focusedWindowId: null };

const { mockCall, mockSubscribe } = vi.hoisted(() => ({
  mockCall: vi.fn(),
  mockSubscribe: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: mockSubscribe, broadcast: vi.fn(), presence: vi.fn() },
  };
});

class NoopDictStorage implements DictStorage {
  async load(_scope: SettingScope): Promise<Record<string, unknown>> {
    return {};
  }
  async save(): Promise<void> {}
  subscribe(): () => void {
    return () => {};
  }
}

/** The tabs the user's Cancel on the browser's bar keeps out, as the background reports them. */
function installPaused(tabIds: number[]): void {
  const pausedTabs = tabIds.map((tabId) => ({
    tabId,
    windowId: 1,
    index: 0,
    title: '',
    url: 'https://app.openheaders.io',
    pinned: false,
  }));
  mockCall.mockResolvedValue({ snapshot: { cdp: { context: { tabs: [], pausedTabs } } } });
}

/** The page is on this tab. */
function installNavigation(tabId: number): void {
  const nav: HostNavigation = {
    switchViewMode: () => Promise.resolve({ opened: false }),
    currentWindowId: () => Promise.resolve(undefined),
    activeTabUrl: () => Promise.resolve(undefined),
    openUrl: () => {},
    openShortcutSettings: () => {},
    getActiveTab: () => Promise.resolve({ id: tabId }),
    observeActiveTabContext: () => () => {},
    inspectedTabId: () => tabId,
    reloadInspectedTab: () => {},
    getInspectedHar: () => Promise.resolve(null),
    openResource: () => {},
  };
  setHostNavigation(nav);
}

/** A host that holds the page as an Inspect window, with the view it says now. */
function holdPage(initial: HeldInspectorWindowView | null) {
  let view = initial;
  const listeners = new Set<() => void>();
  const setFollow = vi.fn<HeldInspectorWindowApi['setFollow']>(async () => ({ ok: true }));
  const api: HeldInspectorWindowApi = {
    get: () => view,
    subscribe(onChange) {
      listeners.add(onChange);
      return () => {
        listeners.delete(onChange);
      };
    },
    setFollow,
    setUnsaved: async () => ({ ok: true }),
  };
  registerCapability('heldInspectorWindow', () => api);
  return {
    setFollow,
    /** The host's record changed. */
    say(next: HeldInspectorWindowView | null): void {
      view = next;
      act(() => {
        for (const listener of [...listeners]) listener();
      });
    },
  };
}

/** The background's report of Debug mode has reached the page. */
async function statusRead(): Promise<void> {
  await waitFor(() => expect(mockCall).toHaveBeenCalledWith('getStatusSnapshot'));
  await act(async () => {});
}

beforeEach(async () => {
  __resetStoreForTests();
  configureSettingsStorage(new NoopDictStorage());
  await initSettingsStore();
  mockCall.mockReset();
  mockSubscribe.mockReset();
  mockSubscribe.mockReturnValue(() => {});
  installPaused([]);
  installNavigation(HELD_TAB);
  // Debug mode reads on only where the browser can debug a tab.
  registerCapability('cdpInspection', () => true);
});

afterEach(() => {
  cleanup();
  unregisterCapability('heldInspectorWindow');
  unregisterCapability('browserWindows');
  unregisterCapability('cdpInspection');
  __resetStoreForTests();
});

describe('HeldWindowStrip', () => {
  it('names the tab the window is on and its host, with the Follow switch off', () => {
    holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);

    const tab = screen.getByTestId('held-window-tab');
    expect(tab.textContent).toBe('Dashboardapp.openheaders.io');
    expect(screen.getByText(FOLLOW)).toBeTruthy();
    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('false');
  });

  it('shows the switch on while the window follows', () => {
    holdPage(FOLLOWING);
    render(<HeldWindowStrip />);

    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('true');
  });

  it('a press asks the host, and the switch turns when the host says so', () => {
    const host = holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);

    fireEvent.click(screen.getByRole('switch', { name: FOLLOW }));
    expect(host.setFollow).toHaveBeenCalledWith(true);
    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('false');

    host.say(FOLLOWING);
    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('true');

    fireEvent.click(screen.getByRole('switch', { name: FOLLOW }));
    expect(host.setFollow).toHaveBeenLastCalledWith(false);
  });

  it('keeps the switch as it is when the host does not take the ask', async () => {
    const host = holdPage(ON_DASHBOARD);
    host.setFollow.mockRejectedValueOnce(new Error('no background'));
    render(<HeldWindowStrip />);

    fireEvent.click(screen.getByRole('switch', { name: FOLLOW }));
    await act(async () => {});
    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('false');
  });

  it('names the tab the window moves to', () => {
    const host = holdPage(FOLLOWING);
    render(<HeldWindowStrip />);

    host.say({ ...FOLLOWING, tab: onTab('Docs', 'docs.openheaders.io') });
    expect(screen.getByTestId('held-window-tab').textContent).toBe('Docsdocs.openheaders.io');
  });

  it('shows the page’s name as text, whatever it holds', () => {
    holdPage({ ...ON_DASHBOARD, tab: onTab('<img src=x onerror=alert(1)>', 'app.openheaders.io') });
    render(<HeldWindowStrip />);

    const tab = screen.getByTestId('held-window-tab');
    expect(tab.querySelector('img')).toBeNull();
    expect(tab.textContent).toContain('<img src=x onerror=alert(1)>');
  });

  it('shows the host alone for a page with no name', () => {
    holdPage({ ...ON_DASHBOARD, tab: onTab('', 'app.openheaders.io') });
    render(<HeldWindowStrip />);

    expect(screen.getByTestId('held-window-tab').textContent).toBe('app.openheaders.io');
  });

  it('draws nothing on a page the host does not hold, and appears when it is held', () => {
    const host = holdPage(null);
    render(<HeldWindowStrip />);
    expect(screen.queryByTestId('held-window-strip')).toBeNull();

    host.say(ON_DASHBOARD);
    expect(screen.getByTestId('held-window-strip')).toBeTruthy();
  });

  it('draws nothing on a host with no such window', () => {
    render(<HeldWindowStrip />);

    expect(screen.queryByTestId('held-window-strip')).toBeNull();
    expect(screen.queryByRole('switch')).toBeNull();
  });
});

describe('where the Follow switch stands, and its dot', () => {
  const dotTone = (): string | undefined =>
    screen.getByTestId('held-window-strip').querySelector<HTMLElement>('.dt-held-strip-dot')?.dataset.tone;

  it('stands first on the line, then a divider, then the tab’s name', () => {
    holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);

    const parts = [...screen.getByTestId('held-window-strip').children];
    expect(parts.map((part) => part.className)).toEqual([
      'dt-held-strip-follow',
      'dt-held-strip-divider',
      'dt-held-strip-tab',
    ]);
    expect(parts[0].textContent).toBe(FOLLOW);
    expect(parts[0].querySelector('[role="switch"]')).not.toBeNull();
  });

  it('stands first before the words of a window that holds no tab too', () => {
    holdPage(ON_NONE);
    render(<HeldWindowStrip />);

    const parts = [...screen.getByTestId('held-window-strip').children];
    expect(parts.map((part) => part.className)).toEqual([
      'dt-held-strip-follow',
      'dt-held-strip-divider',
      'dt-held-strip-none',
    ]);
  });

  it('its dot says off, following, and staying for a reason', () => {
    const host = holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);
    expect(dotTone()).toBe('off');

    host.say(FOLLOWING);
    expect(dotTone()).toBe('on');

    host.say({ ...FOLLOWING, stays: 'cannot-show' });
    expect(dotTone()).toBe('stays');

    host.say({ ...ON_DASHBOARD, stays: 'unsaved-edit' });
    expect(dotTone()).toBe('stays');
  });
});

describe('a window that holds no tab', () => {
  it('says so in the name’s place, and keeps the switch', () => {
    holdPage(ON_NONE);
    render(<HeldWindowStrip />);

    expect(screen.queryByTestId('held-window-tab')).toBeNull();
    expect(screen.getByTestId('held-window-no-tab').textContent).toBe(NO_TAB);
    expect(screen.getByRole('switch', { name: FOLLOW }).getAttribute('aria-checked')).toBe('true');
  });

  it('says nothing of the focused tab, and nothing of Debug mode', async () => {
    set('inspection.cdpEnabled', true);
    holdPage({ ...ON_NONE, stays: 'cannot-show' });
    render(<HeldWindowStrip />);
    await statusRead();

    expect(screen.queryByText(STILL_ON)).toBeNull();
    expect(screen.queryByText(STAYS)).toBeNull();
    expect(screen.queryByText(DEBUGGED)).toBeNull();
  });

  it('names the tab it takes, and says no more that it has none', () => {
    const host = holdPage(ON_NONE);
    render(<HeldWindowStrip />);

    host.say(FOLLOWING);
    expect(screen.queryByTestId('held-window-no-tab')).toBeNull();
    expect(screen.getByTestId('held-window-tab').textContent).toBe('Dashboardapp.openheaders.io');
  });
});

describe('a focused tab the window cannot show', () => {
  it('says the window is still on its tab, and why', () => {
    holdPage({ ...FOLLOWING, stays: 'cannot-show' });
    render(<HeldWindowStrip />);

    expect(screen.getByTestId('held-window-tab').textContent).toBe(`${STILL_ON}Dashboardapp.openheaders.io`);
    expect(screen.getByTestId('held-window-stays').textContent).toBe(STAYS);
  });

  it('says neither once the window moves', () => {
    const host = holdPage({ ...FOLLOWING, stays: 'cannot-show' });
    render(<HeldWindowStrip />);

    host.say({ ...FOLLOWING, tab: onTab('Docs', 'docs.openheaders.io') });
    expect(screen.queryByText(STILL_ON)).toBeNull();
    expect(screen.queryByTestId('held-window-stays')).toBeNull();
  });
});

describe('an unsaved edit that keeps the window on its tab', () => {
  it('says the window is still on its tab, and why — whether it follows or not', () => {
    const host = holdPage({ ...ON_DASHBOARD, stays: 'unsaved-edit' });
    render(<HeldWindowStrip />);

    expect(screen.getByTestId('held-window-tab').textContent).toBe(`${STILL_ON}Dashboardapp.openheaders.io`);
    expect(screen.getByTestId('held-window-stays').textContent).toBe(UNSAVED);

    host.say({ ...FOLLOWING, stays: 'unsaved-edit' });
    expect(screen.getByTestId('held-window-stays').textContent).toBe(UNSAVED);
  });

  it('says neither once the edit is saved', () => {
    const host = holdPage({ ...ON_DASHBOARD, stays: 'unsaved-edit' });
    render(<HeldWindowStrip />);

    host.say(ON_DASHBOARD);
    expect(screen.queryByText(STILL_ON)).toBeNull();
    expect(screen.queryByTestId('held-window-stays')).toBeNull();
  });

  it('takes the place of the sentence about Debug mode', async () => {
    set('inspection.cdpEnabled', true);
    holdPage({ ...FOLLOWING, stays: 'unsaved-edit' });
    render(<HeldWindowStrip />);
    await statusRead();

    expect(screen.getByTestId('held-window-stays').textContent).toBe(UNSAVED);
    expect(screen.queryByTestId('held-window-debugged')).toBeNull();
  });
});

describe('following with Debug mode on', () => {
  it('says each tab it follows is debugged', async () => {
    set('inspection.cdpEnabled', true);
    holdPage(FOLLOWING);
    render(<HeldWindowStrip />);
    await statusRead();

    expect(screen.getByTestId('held-window-debugged').textContent).toBe(DEBUGGED);
  });

  it('says it no more once Debug mode is off, and again when it is on', async () => {
    set('inspection.cdpEnabled', true);
    holdPage(FOLLOWING);
    render(<HeldWindowStrip />);
    await statusRead();

    act(() => set('inspection.cdpEnabled', false));
    expect(screen.queryByTestId('held-window-debugged')).toBeNull();

    act(() => set('inspection.cdpEnabled', true));
    expect(screen.getByTestId('held-window-debugged')).toBeTruthy();
  });

  it('says nothing of it while Debug mode is off', async () => {
    holdPage(FOLLOWING);
    render(<HeldWindowStrip />);
    await statusRead();

    expect(screen.queryByTestId('held-window-debugged')).toBeNull();
  });

  it('says nothing of it while the window does not follow', async () => {
    set('inspection.cdpEnabled', true);
    holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);
    await statusRead();

    expect(screen.queryByTestId('held-window-debugged')).toBeNull();
  });

  it('says nothing of it while a Cancel keeps the window’s tab out', async () => {
    set('inspection.cdpEnabled', true);
    installPaused([HELD_TAB]);
    holdPage(FOLLOWING);
    render(<HeldWindowStrip />);
    await statusRead();

    expect(screen.queryByTestId('held-window-debugged')).toBeNull();
  });

  it('still says it while a Cancel keeps another tab out', async () => {
    set('inspection.cdpEnabled', true);
    installPaused([HELD_TAB + 1]);
    holdPage(FOLLOWING);
    render(<HeldWindowStrip />);
    await statusRead();

    expect(screen.getByTestId('held-window-debugged')).toBeTruthy();
  });

  it('gives its place to the sentence about a focused tab the window cannot show', async () => {
    set('inspection.cdpEnabled', true);
    const host = holdPage({ ...FOLLOWING, stays: 'cannot-show' });
    render(<HeldWindowStrip />);
    await statusRead();

    expect(screen.getByTestId('held-window-stays')).toBeTruthy();
    expect(screen.queryByTestId('held-window-debugged')).toBeNull();

    host.say(FOLLOWING);
    expect(screen.queryByTestId('held-window-stays')).toBeNull();
    expect(screen.getByTestId('held-window-debugged')).toBeTruthy();
  });
});

describe('the tab’s icon on the line', () => {
  it('is its site’s icon where the host reads one', () => {
    const icon = 'chrome-extension://test-id/_favicon/?pageUrl=https%3A%2F%2Fapp.openheaders.io%2F&size=32';
    holdPage({ ...ON_DASHBOARD, tab: { id: HELD_TAB, title: 'Dashboard', host: 'app.openheaders.io', iconUrl: icon } });
    render(<HeldWindowStrip />);

    expect(screen.getByTestId('held-window-tab').querySelector('img')?.getAttribute('src')).toBe(icon);
  });

  it('is a globe for a tab with none, and for an icon that does not load', () => {
    const host = holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);
    const tab = screen.getByTestId('held-window-tab');
    expect(tab.querySelector('img')).toBeNull();
    expect(tab.querySelector('.anticon-global')).not.toBeNull();

    host.say({ ...ON_DASHBOARD, tab: { id: HELD_TAB, title: 'Dashboard', host: 'app.openheaders.io', iconUrl: 'x:' } });
    const img = tab.querySelector('img');
    expect(img).not.toBeNull();
    if (img) fireEvent.error(img);
    expect(tab.querySelector('img')).toBeNull();
    expect(tab.querySelector('.anticon-global')).not.toBeNull();
  });
});

describe('the card the Follow label opens', () => {
  const tabOf = (tabId: number, title: string, active = false) => ({ tabId, title, iconUrl: null, active });
  const TWO_WINDOWS: BrowserWindowView[] = [
    { windowId: 1, tabs: [tabOf(5, 'Workspace'), tabOf(HELD_TAB, 'Dashboard', true)] },
    { windowId: 2, tabs: [tabOf(9, 'Docs', true)] },
  ];

  /** A host that reads the browser, with the windows it says now. */
  function readBrowser(initial: readonly BrowserWindowView[]) {
    let windows = initial;
    const listeners = new Set<() => void>();
    registerCapability('browserWindows', () => ({
      get: () => windows,
      subscribe(onChange) {
        listeners.add(onChange);
        return () => {
          listeners.delete(onChange);
        };
      },
    }));
    return {
      listening: (): number => listeners.size,
      say(next: readonly BrowserWindowView[]): void {
        windows = next;
        act(() => {
          for (const listener of [...listeners]) listener();
        });
      },
    };
  }

  async function openCard(): Promise<HTMLElement> {
    fireEvent.click(screen.getByTestId('held-window-follow-label'));
    return screen.findByTestId('held-window-card');
  }

  const now = (): string | null => screen.getByTestId('held-window-card-now').textContent;
  const ringed = (card: HTMLElement): string[] =>
    [...card.querySelectorAll('[data-testid="mini-browser-tab"][data-ring="inspected"]')].map(
      (tab) => tab.textContent ?? '',
    );

  it('is closed until the label is pressed, and reads no browser before that', async () => {
    const browser = readBrowser(TWO_WINDOWS);
    holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);
    expect(screen.queryByTestId('held-window-card')).toBeNull();
    expect(browser.listening()).toBe(0);

    await openCard();
    expect(browser.listening()).toBe(1);
  });

  it('says what following does, and that it is off, naming the tab', async () => {
    readBrowser(TWO_WINDOWS);
    holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);
    const card = await openCard();

    expect(card.textContent).toContain('The window shows the active tab of the browser window you last clicked into.');
    expect(now()).toBe('Off: the window stays on “Dashboard”.');
    expect(screen.getByTestId('held-window-card-now').dataset.tone).toBe('off');
  });

  it('says how following stands as the host’s record changes', async () => {
    readBrowser(TWO_WINDOWS);
    const host = holdPage(FOLLOWING);
    render(<HeldWindowStrip />);
    await openCard();
    expect(now()).toBe('On: the window is on the focused tab, “Dashboard”.');

    host.say({ ...FOLLOWING, stays: 'cannot-show' });
    expect(now()).toBe('Still on “Dashboard”: the focused tab can’t be inspected.');
    expect(screen.getByTestId('held-window-card-now').dataset.tone).toBe('stays');

    host.say({ ...ON_DASHBOARD, stays: 'unsaved-edit' });
    expect(now()).toBe('Still on “Dashboard”: an unsaved edit keeps the window there.');

    host.say(ON_NONE);
    expect(now()).toBe('No tab to inspect. The window takes the next web page that becomes the focused tab.');

    host.say({ ...ON_NONE, follow: false });
    expect(now()).toBe(NO_TAB);
  });

  it('names a page with no name by its host', async () => {
    readBrowser(TWO_WINDOWS);
    holdPage({ ...ON_DASHBOARD, tab: onTab('', 'app.openheaders.io') });
    render(<HeldWindowStrip />);
    await openCard();

    expect(now()).toBe('Off: the window stays on “app.openheaders.io”.');
  });

  it('draws each browser window with its tabs, and rings the tab the window is on', async () => {
    readBrowser(TWO_WINDOWS);
    holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);
    const card = await openCard();

    const windows = [...card.querySelectorAll('[data-testid="mini-browser-window"]')];
    expect(windows.map((window) => window.querySelector('.oh-mini-browser-head')?.textContent)).toEqual([
      'Window 12 tabs',
      'Window 21 tab',
    ]);
    expect(ringed(card)).toEqual(['Dashboard']);
    expect(card.textContent).toContain('active in its window');
    expect(card.textContent).toContain('this window is on it');
  });

  it('marks the browser window last clicked into, and none while none is known', async () => {
    readBrowser(TWO_WINDOWS);
    const host = holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);
    const card = await openCard();
    const marked = (): (string | undefined)[] =>
      [...card.querySelectorAll<HTMLElement>('[data-testid="mini-browser-window"]')].map(
        (window) => window.dataset.front,
      );
    expect(marked()).toEqual([undefined, undefined]);
    expect(card.querySelectorAll('.oh-mini-browser-front')).toHaveLength(0);

    host.say({ ...ON_DASHBOARD, focusedWindowId: 2 });
    expect(marked()).toEqual([undefined, 'true']);
    expect([...card.querySelectorAll('.oh-mini-browser-front')].map((mark) => mark.textContent)).toEqual([
      'last clicked into',
    ]);
  });

  it('draws the browser as it changes, and moves the ring with the window', async () => {
    const browser = readBrowser(TWO_WINDOWS);
    const host = holdPage(FOLLOWING);
    render(<HeldWindowStrip />);
    const card = await openCard();

    browser.say([TWO_WINDOWS[0], { windowId: 2, tabs: [tabOf(9, 'Docs'), tabOf(11, 'Changelog', true)] }]);
    expect(card.textContent).toContain('Changelog');

    host.say({ ...FOLLOWING, tab: { id: 11, title: 'Changelog', host: 'docs.openheaders.io', iconUrl: null } });
    expect(ringed(card)).toEqual(['Changelog']);
  });

  it('shows a tab’s name as text, whatever it holds', async () => {
    readBrowser([{ windowId: 1, tabs: [tabOf(HELD_TAB, '<img src=x onerror=alert(1)>', true)] }]);
    holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);
    const card = await openCard();

    expect(card.querySelector('img')).toBeNull();
    expect(ringed(card)).toEqual(['<img src=x onerror=alert(1)>']);
  });

  it('keeps its sentences and draws no browser on a host that reads none, or before the first read', async () => {
    holdPage(ON_DASHBOARD);
    render(<HeldWindowStrip />);
    const card = await openCard();
    expect(now()).toBe('Off: the window stays on “Dashboard”.');
    expect(card.querySelector('[data-testid="mini-browser"]')).toBeNull();
    expect(card.textContent).not.toContain('active in its window');
  });
});

describe('the sentence on the line', () => {
  const parts = (): string[] => [...screen.getByTestId('held-window-strip').children].map((part) => part.className);
  const BEHIND_A_DIVIDER = [
    'dt-held-strip-follow',
    'dt-held-strip-divider',
    'dt-held-strip-tab',
    'dt-held-strip-divider',
    'dt-held-strip-note',
  ];

  it('stands behind a divider of its own when it says why the window stays', () => {
    holdPage({ ...FOLLOWING, stays: 'cannot-show' });
    render(<HeldWindowStrip />);

    expect(parts()).toEqual(BEHIND_A_DIVIDER);
  });

  it('stands behind a divider of its own when it says each tab is debugged, in the line’s plain colour', async () => {
    set('inspection.cdpEnabled', true);
    holdPage(FOLLOWING);
    render(<HeldWindowStrip />);
    await statusRead();

    expect(parts()).toEqual(BEHIND_A_DIVIDER);
    expect(screen.getByTestId('held-window-debugged').getAttribute('style')).toBeNull();
    expect(screen.queryByTestId('held-window-stays')).toBeNull();
  });

  it('leaves no divider behind when there is nothing to say', () => {
    holdPage(FOLLOWING);
    render(<HeldWindowStrip />);

    expect(parts()).toEqual(['dt-held-strip-follow', 'dt-held-strip-divider', 'dt-held-strip-tab']);
  });
});
