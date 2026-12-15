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

describe('a press with Option held on a Mac', () => {
  const ON_A_MAC = true;
  const ELSEWHERE = false;

  it('is the field’s when it types a plain keyboard character, with Shift or without', () => {
    // Spanish: @ is Option+2. British: # is Option+3. German: [ is Option+5.
    expect(isFieldPress(press({ key: '@', code: 'Digit2', altKey: true }), ON_A_MAC)).toBe(true);
    expect(isFieldPress(press({ key: '#', code: 'Digit3', altKey: true }), ON_A_MAC)).toBe(true);
    expect(isFieldPress(press({ key: '[', code: 'Digit5', altKey: true }), ON_A_MAC)).toBe(true);
    // French: [ is Shift+Option+5.
    expect(isFieldPress(press({ key: '[', code: 'Digit5', altKey: true, shiftKey: true }), ON_A_MAC)).toBe(true);
  });

  it('is a chord when it types any other character', () => {
    expect(isFieldPress(press({ key: '∑', code: 'KeyW', altKey: true }), ON_A_MAC)).toBe(false);
    expect(isFieldPress(press({ key: '†', code: 'KeyT', altKey: true }), ON_A_MAC)).toBe(false);
  });

  it('is a chord on the spacebar, whichever space Option types there', () => {
    const noBreakSpace = String.fromCharCode(0xa0);
    expect(isFieldPress(press({ key: noBreakSpace, code: 'Space', altKey: true }), ON_A_MAC)).toBe(false);
    expect(isFieldPress(press({ key: ' ', code: 'Space', altKey: true }), ON_A_MAC)).toBe(false);
  });

  it('is a chord on an accent key, which has typed nothing yet', () => {
    expect(isFieldPress(press({ key: 'Dead', code: 'KeyN', altKey: true }), ON_A_MAC)).toBe(false);
  });

  it('is a chord on a key that types nothing', () => {
    expect(isFieldPress(press({ key: 'ArrowLeft', code: 'ArrowLeft', altKey: true }), ON_A_MAC)).toBe(false);
    expect(isFieldPress(press({ key: 'Enter', code: 'Enter', altKey: true }), ON_A_MAC)).toBe(false);
  });

  it('is a chord with Cmd or Ctrl held too', () => {
    expect(isFieldPress(press({ key: '@', code: 'Digit2', altKey: true, metaKey: true }), ON_A_MAC)).toBe(false);
    expect(isFieldPress(press({ key: '@', code: 'Digit2', altKey: true, ctrlKey: true }), ON_A_MAC)).toBe(false);
  });

  it('is a chord off a Mac, whatever its character', () => {
    expect(isFieldPress(press({ key: '@', code: 'Digit2', altKey: true }), ELSEWHERE)).toBe(false);
    expect(isFieldPress(press({ key: 'n', code: 'KeyN', altKey: true }), ELSEWHERE)).toBe(false);
  });
});
