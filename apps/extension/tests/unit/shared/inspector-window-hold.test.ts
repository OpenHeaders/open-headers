/**
 * The Inspect window's hold, as its record is read back: whole, or not a
 * hold at all.
 */

import { describe, expect, it } from 'vitest';
import { INSPECTOR_WINDOW_HOLD_KEY, isInspectorWindowHold } from '@/shared/inspector-window-hold';

const HOLD = { windowId: 100, windowTabId: 1100, tabId: 5, token: 'held', follow: false };

describe('the Inspect window’s hold record', () => {
  it('is kept under one key of the session area', () => {
    expect(INSPECTOR_WINDOW_HOLD_KEY).toBe('oh.inspectorWindow');
  });

  it('is a hold when whole, following or not', () => {
    expect(isInspectorWindowHold(HOLD)).toBe(true);
    expect(isInspectorWindowHold({ ...HOLD, follow: true })).toBe(true);
  });

  it.each(['windowId', 'windowTabId', 'tabId', 'token', 'follow'] as const)('is no hold without its %s', (field) => {
    const { [field]: _left, ...rest } = HOLD;
    expect(isInspectorWindowHold(rest)).toBe(false);
  });

  it.each([
    ['a window that is no number', { ...HOLD, windowId: '100' }],
    ['a window tab that is no number', { ...HOLD, windowTabId: '1100' }],
    ['a tab that is no whole number', { ...HOLD, tabId: 5.5 }],
    ['a token that is no text', { ...HOLD, token: 7 }],
    ['a follow that is no yes or no', { ...HOLD, follow: 'yes' }],
  ])('is no hold with %s', (_name, record) => {
    expect(isInspectorWindowHold(record)).toBe(false);
  });

  it.each([undefined, null, 'oh.inspectorWindow', 5, []])('is no hold for %j', (value) => {
    expect(isInspectorWindowHold(value)).toBe(false);
  });
});
