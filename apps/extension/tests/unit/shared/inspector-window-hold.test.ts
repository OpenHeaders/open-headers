/**
 * The Inspect window's hold, as its record is read back: whole, or not a
 * hold at all.
 */

import { describe, expect, it } from 'vitest';
import {
  INSPECTOR_WINDOW_HOLD_KEY,
  INSPECTOR_WINDOW_STAYS_KEY,
  isInspectorWindowHold,
  isInspectorWindowStays,
} from '@/shared/inspector-window-hold';

const HOLD = {
  windowId: 100,
  windowTabId: 1100,
  tabId: 5,
  token: 'held',
  follow: false,
  followId: null,
  followFrom: null,
  incognito: false,
  unsaved: false,
};

describe('the Inspect window’s hold record', () => {
  it('is kept under one key of the session area', () => {
    expect(INSPECTOR_WINDOW_HOLD_KEY).toBe('oh.inspectorWindow');
  });

  it('has a record beside it, under a key of its own, for why the window stays where it is', () => {
    expect(INSPECTOR_WINDOW_STAYS_KEY).toBe('oh.inspectorWindow.stays');
    expect(isInspectorWindowStays('cannot-show')).toBe(true);
    expect(isInspectorWindowStays('unsaved-edit')).toBe(true);
  });

  it.each([undefined, null, true, 'moved', 5])('takes %j for no reason to stay', (value) => {
    expect(isInspectorWindowStays(value)).toBe(false);
  });

  it('is a hold whose page holds an unsaved edit', () => {
    expect(isInspectorWindowHold({ ...HOLD, unsaved: true })).toBe(true);
  });

  it('is a hold when whole, on either side of the private line', () => {
    expect(isInspectorWindowHold(HOLD)).toBe(true);
    expect(isInspectorWindowHold({ ...HOLD, incognito: true })).toBe(true);
  });

  it('is a hold while following, under the turn-on it follows by', () => {
    expect(isInspectorWindowHold({ ...HOLD, follow: true, followId: 'turn-on' })).toBe(true);
  });

  it('is a hold with following turned off and the ask it stood under still kept', () => {
    expect(isInspectorWindowHold({ ...HOLD, follow: false, followId: 'turn-on' })).toBe(true);
  });

  it('is a hold that keeps the session it had when following was turned on', () => {
    const followFrom = { tabId: 5, token: 'held' };
    expect(isInspectorWindowHold({ ...HOLD, follow: true, followId: 'turn-on', followFrom })).toBe(true);
    expect(isInspectorWindowHold({ ...HOLD, tabId: 6, token: 'other', followId: 'turn-on', followFrom })).toBe(true);
  });

  it('is a hold on no tab: a window whose tab closed has no session of one', () => {
    expect(isInspectorWindowHold({ ...HOLD, tabId: null, token: null, follow: true, followId: 'turn-on' })).toBe(true);
    expect(isInspectorWindowHold({ ...HOLD, tabId: null, token: null })).toBe(true);
  });

  it.each([
    'windowId',
    'windowTabId',
    'tabId',
    'token',
    'follow',
    'followId',
    'followFrom',
    'incognito',
    'unsaved',
  ] as const)('is no hold without its %s', (field) => {
    const { [field]: _left, ...rest } = HOLD;
    expect(isInspectorWindowHold(rest)).toBe(false);
  });

  it.each([
    ['a window that is no number', { ...HOLD, windowId: '100' }],
    ['a window tab that is no number', { ...HOLD, windowTabId: '1100' }],
    ['a tab that is no whole number', { ...HOLD, tabId: 5.5 }],
    ['a token that is no text', { ...HOLD, token: 7 }],
    ['a tab and no session of it', { ...HOLD, token: null }],
    ['a session of no tab', { ...HOLD, tabId: null }],
    ['a follow that is no yes or no', { ...HOLD, follow: 'yes' }],
    ['following under no turn-on', { ...HOLD, follow: true }],
    ['a turn-on that is no text', { ...HOLD, followId: 7 }],
    ['a kept session of no tab', { ...HOLD, followFrom: { token: 'held' } }],
    ['a kept session with no name', { ...HOLD, followFrom: { tabId: 5 } }],
    ['a kept session that is no session', { ...HOLD, followFrom: 'held' }],
    ['a side of the private line that is no yes or no', { ...HOLD, incognito: 'no' }],
    ['an unsaved edit that is no yes or no', { ...HOLD, unsaved: 'yes' }],
  ])('is no hold with %s', (_name, record) => {
    expect(isInspectorWindowHold(record)).toBe(false);
  });

  it.each([undefined, null, 'oh.inspectorWindow', 5, []])('is no hold for %j', (value) => {
    expect(isInspectorWindowHold(value)).toBe(false);
  });
});
