/**
 * The keymap's reader: which modifier a press holds, by platform.
 */

import { buildChordsFromEvent } from '@openheaders/ui/shared/keyboard';
import { describe, expect, it } from 'vitest';

function press(init: KeyboardEventInit): KeyboardEvent {
  return new KeyboardEvent('keydown', init);
}

const ON_A_MAC = true;
const ELSEWHERE = false;

describe('the command key of a chord', () => {
  it('is Cmd alone on a Mac, where Control is a modifier of its own', () => {
    expect(buildChordsFromEvent(press({ key: 'k', code: 'KeyK', metaKey: true }), ON_A_MAC)).toEqual(['mod+k']);
    expect(buildChordsFromEvent(press({ key: 'k', code: 'KeyK', ctrlKey: true }), ON_A_MAC)).toEqual(['ctrl+k']);
    expect(buildChordsFromEvent(press({ key: 'k', code: 'KeyK', metaKey: true, ctrlKey: true }), ON_A_MAC)).toEqual([
      'mod+ctrl+k',
    ]);
  });

  it('is Ctrl off a Mac', () => {
    expect(buildChordsFromEvent(press({ key: 'k', code: 'KeyK', ctrlKey: true }), ELSEWHERE)).toEqual(['mod+k']);
  });

  it('leads the other modifiers, in the order a chord is stored', () => {
    const chord = press({ key: 'A', code: 'KeyA', ctrlKey: true, shiftKey: true, altKey: true });

    expect(buildChordsFromEvent(chord, ELSEWHERE)).toEqual(['mod+shift+alt+a']);
    expect(buildChordsFromEvent(chord, ON_A_MAC)).toEqual(['ctrl+shift+alt+a']);
  });
});

describe('the key of a chord', () => {
  it('is read by its place too, where Option types another character', () => {
    expect(buildChordsFromEvent(press({ key: '˜', code: 'KeyN', altKey: true }), ON_A_MAC)).toEqual(['alt+˜', 'alt+n']);
  });

  it('is none for a modifier pressed alone', () => {
    expect(buildChordsFromEvent(press({ key: 'Shift', code: 'ShiftLeft', shiftKey: true }), ELSEWHERE)).toEqual([]);
  });
});
