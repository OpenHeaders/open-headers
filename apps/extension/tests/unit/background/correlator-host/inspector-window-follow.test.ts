/**
 * `inspector-window-follow` — the tab a following Inspect window moves to:
 * the tab in front, unless the window cannot show it or an unsaved edit
 * keeps it; why it stays where it is; the browser window the person was
 * last in; and the session it has of that tab, one a tab for a turn-on.
 */

import { describe, expect, it } from 'vitest';

import {
  focusedWindow,
  followedSession,
  tabToFollow,
  whyStays,
} from '@/background/correlator-host/inspector-window-follow';
import type { TabInFront } from '@/background/correlator-host/tab-in-front';
import type { InspectorWindowHold } from '@/shared/inspector-window-hold';

const HOLD: InspectorWindowHold = {
  windowId: 100,
  windowTabId: 1100,
  tabId: 5,
  token: 'held',
  follow: true,
  followId: 'turn-on',
  followFrom: null,
  incognito: false,
  unsaved: false,
};

const front = (over: Partial<TabInFront> = {}): TabInFront => ({
  tabId: 6,
  url: 'https://app.openheaders.io/dashboard',
  windowId: 1,
  incognito: false,
  ...over,
});

describe('the tab a following window moves to', () => {
  it('is the tab in front', () => {
    expect(tabToFollow(front(), HOLD)).toBe(6);
  });

  it('is the tab in front for a window that holds none', () => {
    expect(tabToFollow(front(), { ...HOLD, tabId: null, token: null })).toBe(6);
  });

  it('is none while following is off', () => {
    expect(tabToFollow(front(), { ...HOLD, follow: false })).toBeNull();
  });

  it('is none while the browser names no tab in front', () => {
    expect(tabToFollow(null, HOLD)).toBeNull();
  });

  it('is none when the tab in front is the one it holds', () => {
    expect(tabToFollow(front({ tabId: 5 }), HOLD)).toBeNull();
  });

  it('is none when the window itself is in front, whatever it shows', () => {
    expect(tabToFollow(front({ tabId: 1100, windowId: 100 }), HOLD)).toBeNull();
  });

  it.each([
    ['a browser page', 'chrome://newtab/'],
    ['a page of an extension', 'chrome-extension://test-id/workbench.html'],
    ['a page’s source', 'view-source:https://app.openheaders.io/dashboard'],
    ['an empty tab', 'about:blank'],
    ['an address the browser withholds', ''],
  ])('passes over %s', (_name, url) => {
    expect(tabToFollow(front({ url }), HOLD)).toBeNull();
  });

  it('never crosses the private line, from either side', () => {
    expect(tabToFollow(front({ incognito: true }), HOLD)).toBeNull();
    expect(tabToFollow(front(), { ...HOLD, incognito: true })).toBeNull();
  });

  it('moves among private tabs when it was pressed on one', () => {
    expect(tabToFollow(front({ incognito: true }), { ...HOLD, incognito: true })).toBe(6);
  });

  it('is none while an unsaved edit keeps the window on its tab', () => {
    expect(tabToFollow(front(), { ...HOLD, unsaved: true })).toBeNull();
  });

  it('is the tab in front for a window that holds none, whatever its page said of an edit', () => {
    expect(tabToFollow(front(), { ...HOLD, tabId: null, token: null, unsaved: true })).toBe(6);
  });
});

describe('the session a following window has of a tab', () => {
  const turnOn = { followId: 'turn-on', followFrom: { tabId: 5, token: 'pressed' } };

  it('is one for the tab under a turn-on, however often the window comes to it', () => {
    expect(followedSession(turnOn, 6)).toBe(followedSession({ ...turnOn }, 6));
  });

  it('is another for another tab', () => {
    expect(followedSession(turnOn, 6)).not.toBe(followedSession(turnOn, 8));
  });

  it('is another under another turn-on', () => {
    expect(followedSession({ ...turnOn, followId: 'again' }, 6)).not.toBe(followedSession(turnOn, 6));
  });

  it('is the session the window had on the tab the turn-on found it on', () => {
    expect(followedSession(turnOn, 5)).toBe('pressed');
  });

  it('is named by the turn-on for every tab when it found the window on none', () => {
    const onNone = { followId: 'turn-on', followFrom: null };
    expect(followedSession(onNone, 5)).toBe(followedSession({ ...onNone }, 5));
    expect(followedSession(onNone, 5)).not.toBe(followedSession(onNone, 6));
  });
});

describe('why the window stays where it is though another tab is in front', () => {
  const EDITING: InspectorWindowHold = { ...HOLD, unsaved: true };
  const OWN = front({ tabId: 1100, windowId: 100, url: 'chrome-extension://test-id/panel.html' });

  it.each([
    ['a browser page', 'chrome://newtab/'],
    ['a page of an extension', 'chrome-extension://test-id/workbench.html'],
    ['a page’s source', 'view-source:https://app.openheaders.io/dashboard'],
    ['an address the browser withholds', ''],
  ])('is that it cannot show the tab: %s', (_name, url) => {
    expect(whyStays(front({ url }), HOLD, null)).toBe('cannot-show');
  });

  it('is that it cannot show a tab across the private line, from either side', () => {
    expect(whyStays(front({ incognito: true }), HOLD, null)).toBe('cannot-show');
    expect(whyStays(front(), { ...HOLD, incognito: true }, null)).toBe('cannot-show');
  });

  it('is an unsaved edit, for a tab it would have moved to', () => {
    expect(whyStays(front(), EDITING, null)).toBe('unsaved-edit');
  });

  it('is that it cannot show the tab, when an edit is unsaved too', () => {
    expect(whyStays(front({ url: 'chrome://newtab/' }), EDITING, null)).toBe('cannot-show');
  });

  it('is nothing for the tab it will move to, nor for the one it holds', () => {
    expect(whyStays(front(), HOLD, 'cannot-show')).toBeNull();
    expect(whyStays(front({ tabId: 5 }), HOLD, 'cannot-show')).toBeNull();
    expect(whyStays(front({ tabId: 5 }), EDITING, 'unsaved-edit')).toBeNull();
  });

  it('is said by a window that holds no tab too, of a tab it cannot show', () => {
    expect(whyStays(front({ url: 'chrome://newtab/' }), { ...HOLD, tabId: null, token: null }, null)).toBe(
      'cannot-show',
    );
  });

  it('is never an unsaved edit for a window that holds no tab', () => {
    expect(whyStays(front(), { ...EDITING, tabId: null, token: null }, 'unsaved-edit')).toBeNull();
  });

  it('is never that it cannot show a tab while following is off', () => {
    expect(whyStays(front({ url: 'chrome://newtab/' }), { ...HOLD, follow: false }, 'cannot-show')).toBeNull();
    expect(whyStays(front({ url: 'chrome://newtab/' }), { ...HOLD, follow: false }, null)).toBeNull();
  });

  it('with following off stays an unsaved edit, as a press it held back said, until the edit is saved', () => {
    const off: InspectorWindowHold = { ...EDITING, follow: false };
    expect(whyStays(front(), off, 'unsaved-edit')).toBe('unsaved-edit');
    expect(whyStays(front(), off, null)).toBeNull();
    expect(whyStays(front(), { ...off, unsaved: false }, 'unsaved-edit')).toBeNull();
    expect(whyStays(front({ tabId: 5 }), off, 'unsaved-edit')).toBeNull();
  });

  it('stays as it was while the window itself is in front, and while the browser names no tab', () => {
    expect(whyStays(OWN, HOLD, 'cannot-show')).toBe('cannot-show');
    expect(whyStays(OWN, HOLD, null)).toBeNull();
    expect(whyStays(null, HOLD, 'cannot-show')).toBe('cannot-show');
    expect(whyStays(null, HOLD, null)).toBeNull();
    expect(whyStays(OWN, EDITING, 'unsaved-edit')).toBe('unsaved-edit');
  });

  it('is said no more, the window itself in front, once its cause is gone', () => {
    expect(whyStays(OWN, HOLD, 'unsaved-edit')).toBeNull();
    expect(whyStays(OWN, { ...HOLD, follow: false }, 'cannot-show')).toBeNull();
  });
});

describe('the browser window the person was last in', () => {
  const OWN = front({ tabId: 1100, windowId: 100, url: 'chrome-extension://test-id/panel.html' });

  it('is the window of the tab in front', () => {
    expect(focusedWindow(front({ windowId: 3 }), HOLD, null)).toBe(3);
    expect(focusedWindow(front({ windowId: 3 }), HOLD, 1)).toBe(3);
  });

  it('is that window whatever its tab is: one the Inspect window cannot show, or the one it holds', () => {
    expect(focusedWindow(front({ windowId: 3, url: 'chrome://newtab/' }), HOLD, 1)).toBe(3);
    expect(focusedWindow(front({ windowId: 3, incognito: true }), HOLD, 1)).toBe(3);
    expect(focusedWindow(front({ windowId: 3, tabId: 5 }), HOLD, 1)).toBe(3);
  });

  it('is said the same whether the window follows or not', () => {
    expect(focusedWindow(front({ windowId: 3 }), { ...HOLD, follow: false }, 1)).toBe(3);
  });

  it('stays as it was while the Inspect window itself is in front, and while the browser names no tab', () => {
    expect(focusedWindow(OWN, HOLD, 3)).toBe(3);
    expect(focusedWindow(OWN, HOLD, null)).toBeNull();
    expect(focusedWindow(null, HOLD, 3)).toBe(3);
    expect(focusedWindow(null, HOLD, null)).toBeNull();
  });
});
