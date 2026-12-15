/**
 * A keyboard whose letters sit at other places, through the page's
 * keymap: a press that types a letter runs the chord of that letter,
 * never the chord of the letter a US keyboard has at that place.
 */

import { registerKeymapBindings } from '@openheaders/ui/shared/keyboard';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/ui/shared/platform', () => ({ isMac: true, isLinux: false, isFirefox: false }));

/** French keyboard: `z` is at the place a US keyboard has `w`. */
const FRENCH_UNDO: KeyboardEventInit = { key: 'z', code: 'KeyW', metaKey: true };
/** French keyboard: `w` is at the place a US keyboard has `z`. */
const FRENCH_CLOSE: KeyboardEventInit = { key: 'w', code: 'KeyZ', metaKey: true };
/** Dvorak keyboard: `t` is at the place a US keyboard has `k`. */
const DVORAK_NEW_TAB: KeyboardEventInit = { key: 't', code: 'KeyK', metaKey: true };
/** French keyboard: the first key of the digit row types `&`. */
const FRENCH_FIRST_DIGIT: KeyboardEventInit = { key: '&', code: 'Digit1', metaKey: true };
/** Russian keyboard: the key at the place of `w` types `ц`. */
const RUSSIAN_CLOSE: KeyboardEventInit = { key: 'ц', code: 'KeyW', metaKey: true };

let closeTab: ReturnType<typeof vi.fn<() => void>>;
let newTab: ReturnType<typeof vi.fn<() => void>>;
let palette: ReturnType<typeof vi.fn<() => void>>;
let firstTab: ReturnType<typeof vi.fn<() => void>>;
let takeBack: () => void;

/** Dispatch a press; `true` when it was left as it came. */
function press(init: KeyboardEventInit, from: EventTarget = document): boolean {
  return from.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
}

function focusOnField(): HTMLElement {
  document.body.innerHTML = '<input id="url" />';
  const field = document.querySelector<HTMLElement>('#url');
  if (field === null) throw new Error('no #url in the fixture');
  field.focus();
  return field;
}

beforeEach(() => {
  closeTab = vi.fn<() => void>();
  newTab = vi.fn<() => void>();
  palette = vi.fn<() => void>();
  firstTab = vi.fn<() => void>();
  takeBack = registerKeymapBindings(() => [
    { chord: () => 'mod+1', run: firstTab },
    { chord: () => 'mod+k', run: palette },
    { chord: () => 'mod+t', run: newTab },
    { chord: () => 'mod+w', run: closeTab },
  ]);
});

afterEach(() => {
  takeBack();
  document.body.innerHTML = '';
});

describe('a press that types a letter', () => {
  it('leaves Undo to the field on a French keyboard: it is not Close Tab', () => {
    const field = focusOnField();

    expect(press(FRENCH_UNDO, field)).toBe(true);
    expect(closeTab).not.toHaveBeenCalled();
  });

  it('runs the chord of its letter at the place that keyboard has it', () => {
    expect(press(FRENCH_CLOSE)).toBe(false);
    expect(closeTab).toHaveBeenCalledTimes(1);
  });

  it('runs one action on a keyboard that moves every letter', () => {
    expect(press(DVORAK_NEW_TAB)).toBe(false);
    expect(newTab).toHaveBeenCalledTimes(1);
    expect(palette).not.toHaveBeenCalled();
  });
});

describe('a press that types no letter of the chords', () => {
  it('is read by its place: the tab jump on a keyboard whose digits are shifted', () => {
    expect(press(FRENCH_FIRST_DIGIT)).toBe(false);
    expect(firstTab).toHaveBeenCalledTimes(1);
  });

  it('is read by its place: a keyboard of another script', () => {
    expect(press(RUSSIAN_CLOSE)).toBe(false);
    expect(closeTab).toHaveBeenCalledTimes(1);
  });
});
