/**
 * `inspector-window-follow` — the tab a following Inspect window moves to:
 * the tab in front, unless the window cannot show it; and the session it has
 * of that tab, one a tab for a turn-on.
 */

import { describe, expect, it } from 'vitest';

import { followedSession, tabToFollow } from '@/background/correlator-host/inspector-window-follow';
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
