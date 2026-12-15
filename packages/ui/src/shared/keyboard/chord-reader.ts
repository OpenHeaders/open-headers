/**
 * The keymap's reader: a key press as the chord strings Settings →
 * Keymap stores (`mod+shift+k`, `alt+n`, `/`).
 */

import { isMac } from '../platform';
import { isTypedByOption } from './option-press';

const CODE_TO_KEY: Record<string, string> = {
  Digit0: '0',
  Digit1: '1',
  Digit2: '2',
  Digit3: '3',
  Digit4: '4',
  Digit5: '5',
  Digit6: '6',
  Digit7: '7',
  Digit8: '8',
  Digit9: '9',
  Numpad0: '0',
  Numpad1: '1',
  Numpad2: '2',
  Numpad3: '3',
  Numpad4: '4',
  Numpad5: '5',
  Numpad6: '6',
  Numpad7: '7',
  Numpad8: '8',
  Numpad9: '9',
  Minus: '-',
  Equal: '=',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Semicolon: ';',
  Quote: "'",
  Comma: ',',
  Period: '.',
  Slash: '/',
  Backquote: '`',
  // Space uses the word-mnemonic (`space`), not the raw ` ` character,
  // so the chord regex `[^\s+]+` accepts it and stored settings are
  // human-readable (consistent with `enter` / `escape` / arrow keys).
  Space: 'space',
  Enter: 'enter',
  Escape: 'escape',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

function codeToKey(code: string): string | null {
  if (code.startsWith('Key') && code.length === 4) return code.slice(3).toLowerCase();
  return CODE_TO_KEY[code] ?? null;
}

const LETTER = /^[a-z]$/;

/** What `event.key` says of a press that names no key of a chord. */
const NOT_A_KEY: ReadonlySet<string> = new Set(['', 'dead', 'control', 'shift', 'alt', 'meta', 'cmd']);

/** The press's character as the key of a chord, or `null` when it names none. */
function characterKey(e: KeyboardEvent): string | null {
  const key = e.key.toLowerCase();
  // Space uses the word-mnemonic `space` so stored chord strings never
  // contain raw whitespace (which the validation regex rightly
  // rejects). Other named keys (`enter`, `escape`, arrow keys) already
  // pass the regex as-is.
  if (key === ' ') return 'space';
  return NOT_A_KEY.has(key) ? null : key;
}

/** Every key a press reads as: its character first, then its place. */
function keysOfPress(e: KeyboardEvent, mac: boolean): string[] {
  const place = codeToKey(e.code);
  if (place !== null && isTypedByOption(e, mac)) return [place];
  const character = characterKey(e);
  if (character === null) return place === null ? [] : [place];
  if (place === null || place === character || LETTER.test(character)) return [character];
  return [character, place];
}

/**
 * Normalize a keyboard event into every chord string it could match.
 *
 * A key is read by its character and by its place (`event.code`:
 * `Digit1` → `1`), so downstream matchers can use
 * `Array.includes(chord)`: a keyboard whose digit row types `&` still
 * answers on `mod+1`, and one of another script on `mod+w`.
 *
 * A press that types a letter is read by that letter alone. Keyboards
 * keep their letters at different places (`z` on a French one is where
 * a US one has `w`), and the place would name another letter's chord:
 * Undo there would close the tab.
 *
 * With Option held on a Mac the character is what Option types (`ƒ`
 * for Option+F, `[` for Option+5 on a German keyboard), not the key:
 * the press is read by its place alone, or typing `[` there would run
 * the chord bound to Option+[.
 *
 * `mod` is the platform's command key. On a Mac that is ⌘ alone:
 * Control there is a modifier of its own (`ctrl`), the shell's and the
 * text field's. Elsewhere it is Ctrl.
 */
export function buildChordsFromEvent(e: KeyboardEvent, mac: boolean = isMac): string[] {
  const mods: string[] = [];
  if (mac ? e.metaKey : e.metaKey || e.ctrlKey) mods.push('mod');
  if (mac && e.ctrlKey) mods.push('ctrl');
  if (e.shiftKey) mods.push('shift');
  if (e.altKey) mods.push('alt');
  return keysOfPress(e, mac).map((key) => [...mods, key].join('+'));
}
