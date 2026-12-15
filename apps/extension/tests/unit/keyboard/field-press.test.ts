/**
 * The presses a field acts on by itself — what the page's keymap leaves
 * to a focused field whatever is bound to them.
 */

import { isFieldPress } from '@openheaders/ui/shared/keyboard';
import { describe, expect, it } from 'vitest';

function press(init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent('keydown', init);
}

describe('a field’s own presses', () => {
  it('takes a character, with Shift or without', () => {
    expect(isFieldPress(press({ key: 'd' }))).toBe(true);
    expect(isFieldPress(press({ key: 'D', shiftKey: true }))).toBe(true);
    expect(isFieldPress(press({ key: '/' }))).toBe(true);
    expect(isFieldPress(press({ key: '?', shiftKey: true }))).toBe(true);
    expect(isFieldPress(press({ key: ' ' }))).toBe(true);
  });

  it('takes the keys that edit text or move the caret', () => {
    for (const key of ['Enter', 'Tab', 'Backspace', 'Delete', 'ArrowLeft', 'ArrowDown', 'Home', 'End']) {
      expect(isFieldPress(press({ key }))).toBe(true);
    }
  });

  it('takes a character still being composed', () => {
    expect(isFieldPress(press({ key: 'Dead' }))).toBe(true);
    expect(isFieldPress(press({ key: 'Process' }))).toBe(true);
    expect(isFieldPress(press({ key: 'a', isComposing: true }))).toBe(true);
  });

  it('leaves a press with Ctrl, Cmd or Alt held to the keymap', () => {
    expect(isFieldPress(press({ key: 'k', metaKey: true }))).toBe(false);
    expect(isFieldPress(press({ key: 'k', ctrlKey: true }))).toBe(false);
    expect(isFieldPress(press({ key: 'n', altKey: true }))).toBe(false);
    expect(isFieldPress(press({ key: 'Enter', metaKey: true }))).toBe(false);
  });

  it('leaves Escape and the function keys to the keymap', () => {
    expect(isFieldPress(press({ key: 'Escape' }))).toBe(false);
    expect(isFieldPress(press({ key: 'F2' }))).toBe(false);
  });
});
