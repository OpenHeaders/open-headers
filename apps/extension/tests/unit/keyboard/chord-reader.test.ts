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
  it('is read by its character and by its place', () => {
    expect(
      buildChordsFromEvent(press({ key: '}', code: 'BracketRight', metaKey: true, shiftKey: true }), ON_A_MAC),
    ).toEqual(['mod+shift+}', 'mod+shift+]']);
    expect(buildChordsFromEvent(press({ key: '[', code: 'Digit8', ctrlKey: true, altKey: true }), ELSEWHERE)).toEqual([
      'mod+alt+[',
      'mod+alt+8',
    ]);
  });

  it('is the letter alone when the press types one, wherever that keyboard keeps it', () => {
    expect(buildChordsFromEvent(press({ key: 'z', code: 'KeyW', metaKey: true }), ON_A_MAC)).toEqual(['mod+z']);
    expect(buildChordsFromEvent(press({ key: 'w', code: 'KeyZ', ctrlKey: true }), ELSEWHERE)).toEqual(['mod+w']);
    expect(buildChordsFromEvent(press({ key: 'E', code: 'KeyD', shiftKey: true }), ELSEWHERE)).toEqual(['shift+e']);
    expect(buildChordsFromEvent(press({ key: 'm', code: 'Semicolon', metaKey: true }), ON_A_MAC)).toEqual(['mod+m']);
  });

  it('is read by its place too when the press types no letter: a shifted digit row, another script', () => {
    expect(buildChordsFromEvent(press({ key: '&', code: 'Digit1', metaKey: true }), ON_A_MAC)).toEqual([
      'mod+&',
      'mod+1',
    ]);
    expect(buildChordsFromEvent(press({ key: 'ц', code: 'KeyW', ctrlKey: true }), ELSEWHERE)).toEqual([
      'mod+ц',
      'mod+w',
    ]);
    expect(buildChordsFromEvent(press({ key: ',', code: 'KeyM', metaKey: true }), ON_A_MAC)).toEqual([
      'mod+,',
      'mod+m',
    ]);
  });

  it('is read by its place alone with Option held on a Mac, where the character is what Option types', () => {
    expect(buildChordsFromEvent(press({ key: '∑', code: 'KeyW', altKey: true }), ON_A_MAC)).toEqual(['alt+w']);
    expect(buildChordsFromEvent(press({ key: 'Å', code: 'KeyA', altKey: true, shiftKey: true }), ON_A_MAC)).toEqual([
      'shift+alt+a',
    ]);
    expect(buildChordsFromEvent(press({ key: 'ƒ', code: 'KeyF', altKey: true, metaKey: true }), ON_A_MAC)).toEqual([
      'mod+alt+f',
    ]);
    expect(buildChordsFromEvent(press({ key: 'Dead', code: 'KeyN', altKey: true }), ON_A_MAC)).toEqual(['alt+n']);
  });

  it('is never the chord of the character Option types: a bracket typed on a German keyboard is Option+5', () => {
    expect(buildChordsFromEvent(press({ key: '[', code: 'Digit5', altKey: true }), ON_A_MAC)).toEqual(['alt+5']);
    expect(buildChordsFromEvent(press({ key: ']', code: 'Digit6', altKey: true }), ON_A_MAC)).toEqual(['alt+6']);
  });

  it('keeps its name with Option held: an arrow, and a key whose place has no name', () => {
    expect(buildChordsFromEvent(press({ key: 'ArrowLeft', code: 'ArrowLeft', altKey: true }), ON_A_MAC)).toEqual([
      'alt+arrowleft',
      'alt+left',
    ]);
    expect(buildChordsFromEvent(press({ key: '\\', code: 'IntlBackslash', altKey: true }), ON_A_MAC)).toEqual([
      'alt+\\',
    ]);
  });

  it('is read both ways with Alt held off a Mac, where Alt types nothing', () => {
    expect(buildChordsFromEvent(press({ key: 'ï', code: 'KeyF', altKey: true }), ELSEWHERE)).toEqual([
      'alt+ï',
      'alt+f',
    ]);
  });

  it('writes the spacebar as a word, so a stored chord holds no blank', () => {
    expect(buildChordsFromEvent(press({ key: ' ', code: 'Space', ctrlKey: true }), ELSEWHERE)).toEqual(['mod+space']);
  });

  it('is none for a modifier pressed alone', () => {
    expect(buildChordsFromEvent(press({ key: 'Shift', code: 'ShiftLeft', shiftKey: true }), ELSEWHERE)).toEqual([]);
  });
});
