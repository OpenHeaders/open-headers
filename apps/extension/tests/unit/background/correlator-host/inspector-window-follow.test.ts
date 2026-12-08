/**
 * `inspector-window-follow` — the tab a following Inspect window moves to:
 * the tab in front, unless the window cannot show it.
 */

import { describe, expect, it } from 'vitest';

import { tabToFollow } from '@/background/correlator-host/inspector-window-follow';
import type { TabInFront } from '@/background/correlator-host/tab-in-front';
import type { InspectorWindowHold } from '@/shared/inspector-window-hold';

const HOLD: InspectorWindowHold = {
  windowId: 100,
  windowTabId: 1100,
  tabId: 5,
  token: 'held',
  follow: true,
  followId: 'turn-on',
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
