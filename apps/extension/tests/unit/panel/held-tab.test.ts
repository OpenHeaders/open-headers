/**
 * The Inspect window's page keeps to the tab its hold names: it reads the
 * background's record at its start and on every change, and only the page
 * whose own tab is the record's window moves.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { INSPECTED_TAB_PARAM, inspectedTabId, observeInspectedTabId } from '@/host/inspected-tab-id';
import { startHeldTab } from '@/panel/held-tab';
import { chrome as chromeMock } from '../../__mocks__/chrome';

const KEY = 'oh.inspectorWindow';
const OWN_TAB = 1100;

type Change = { newValue?: unknown; oldValue?: unknown };
type ChangeListener = (changes: Record<string, Change>, areaName: string) => void;

let stored: Record<string, unknown>;
let listeners: Set<ChangeListener>;
let readRecord: ReturnType<typeof vi.fn>;

function installBrowser(options: { ownTab?: { id: number } | null; devtools?: boolean } = {}): void {
  const ownTab = options.ownTab === undefined ? { id: OWN_TAB } : options.ownTab;
  readRecord = vi.fn(async (key: string) => (key in stored ? { [key]: stored[key] } : {}));
  vi.stubGlobal('chrome', {
    ...chromeMock,
    ...(options.devtools ? { devtools: { inspectedWindow: { tabId: -1 } } } : {}),
    tabs: { ...chromeMock.tabs, getCurrent: vi.fn(async () => ownTab ?? undefined) },
    storage: {
      ...chromeMock.storage,
      session: { ...chromeMock.storage.session, get: readRecord },
      onChanged: {
        addListener: (fn: ChangeListener): void => void listeners.add(fn),
        removeListener: (fn: ChangeListener): void => void listeners.delete(fn),
      },
    },
  });
}

const hold = (tabId: number, windowTabId = OWN_TAB) => ({
  windowId: 100,
  windowTabId,
  tabId,
  token: 'held',
  follow: false,
  followId: null,
  followFrom: null,
  incognito: false,
  unsaved: false,
});

/** The background writes its record: the session area tells every page. */
function write(record: unknown): void {
  const oldValue = stored[KEY];
  stored[KEY] = record;
  for (const fn of [...listeners]) fn({ [KEY]: { newValue: record, oldValue } }, 'session');
}

function setPanelSearch(search: string): void {
  window.history.replaceState(null, '', `/panel.html${search}`);
}

const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  stored = {};
  listeners = new Set();
  setPanelSearch(`?${INSPECTED_TAB_PARAM}=5`);
});

afterEach(() => {
  vi.stubGlobal('chrome', chromeMock);
  setPanelSearch('');
});

describe('the Inspect window’s page', () => {
  it('moves to the tab its hold is moved to, without loading again', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    startHeldTab();
    await settled();
    const moved = vi.fn();
    const stop = observeInspectedTabId(moved);

    write(hold(6));
    expect(inspectedTabId()).toBe(6);
    expect(moved).toHaveBeenCalledTimes(1);
    stop();
  });

  it('stays on its tab while the hold names that tab', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    const moved = vi.fn();
    const stop = observeInspectedTabId(moved);
    startHeldTab();
    await settled();

    write({ ...hold(5), token: 'again' });
    expect(inspectedTabId()).toBe(5);
    expect(moved).not.toHaveBeenCalled();
    stop();
  });

  it('lands on the held tab at its start when it missed the change', async () => {
    stored[KEY] = hold(6);
    installBrowser();
    startHeldTab();
    await settled();

    expect(inspectedTabId()).toBe(6);
  });

  it('follows every move of the hold, back to a tab it was on too', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    startHeldTab();
    await settled();

    write(hold(6));
    write(hold(7));
    expect(inspectedTabId()).toBe(7);
    write(hold(5));
    expect(inspectedTabId()).toBe(5);
  });

  it('stays where it is when the hold ends', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    startHeldTab();
    await settled();

    write(undefined);
    expect(inspectedTabId()).toBe(5);
  });

  it('stays where it is while the hold names no tab, and moves again when it names one', async () => {
    stored[KEY] = hold(5);
    installBrowser();
    startHeldTab();
    await settled();
    const moved = vi.fn();
    const stop = observeInspectedTabId(moved);

    write({ ...hold(5), tabId: null, token: null, follow: true, followId: 'turn-on' });
    expect(inspectedTabId()).toBe(5);
    expect(moved).not.toHaveBeenCalled();

    write({ ...hold(6), follow: true, followId: 'turn-on' });
    expect(inspectedTabId()).toBe(6);
    stop();
  });
});

describe('a page the hold does not name', () => {
  it('a panel address typed by hand is moved by no hold: the record’s window is another tab', async () => {
    stored[KEY] = hold(5, 2200);
    installBrowser();
    startHeldTab();
    await settled();

    write(hold(6, 2200));
    expect(inspectedTabId()).toBe(5);
  });

  it('is not moved at its start by a hold of another window', async () => {
    stored[KEY] = hold(6, 2200);
    installBrowser();
    startHeldTab();
    await settled();

    expect(inspectedTabId()).toBe(5);
  });

  it('takes nothing that is not a hold', async () => {
    installBrowser();
    startHeldTab();
    await settled();

    write({ windowTabId: OWN_TAB, tabId: 6 });
    write({ ...hold(6), tabId: '6' });
    expect(inspectedTabId()).toBe(5);
  });

  it('hears only the hold’s own record, in the session area', async () => {
    installBrowser();
    startHeldTab();
    await settled();

    for (const fn of [...listeners]) {
      fn({ 'oh.other': { newValue: hold(6) } }, 'session');
      fn({ [KEY]: { newValue: hold(6) } }, 'local');
    }
    expect(inspectedTabId()).toBe(5);
  });

  it('inside the browser’s developer tools reads no record and hears none', async () => {
    stored[KEY] = hold(6);
    installBrowser({ devtools: true });
    startHeldTab();
    await settled();

    expect(readRecord).not.toHaveBeenCalled();
    expect(listeners.size).toBe(0);
    expect(inspectedTabId()).toBe(5);
  });

  it('with no tab of its own reads no record and hears none', async () => {
    stored[KEY] = hold(6);
    installBrowser({ ownTab: null });
    startHeldTab();
    await settled();

    expect(readRecord).not.toHaveBeenCalled();
    expect(listeners.size).toBe(0);
    expect(inspectedTabId()).toBe(5);
  });
});
