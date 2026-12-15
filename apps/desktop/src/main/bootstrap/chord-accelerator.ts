/**
 * A Keymap chord as the key of a native menu item.
 *
 * A menu acts on a press the page left alone, and the page leaves a
 * typed character to the field that has the focus. So a chord with no
 * command key in it — a bare key, or one with Shift alone — is never a
 * menu key: it would fire while a person types. A chord whose key the
 * menu has no name for is not one either. Both read as no key at all;
 * the page's own keymap still answers them.
 *
 * Chord strings are the Keymap's stored form: modifiers `mod`, `ctrl`,
 * `shift`, `alt`, joined with `+`, the key last (`mod+shift+k`).
 */

const MODIFIERS: Readonly<Record<string, string>> = {
  mod: 'CommandOrControl',
  ctrl: 'Control',
  shift: 'Shift',
  alt: 'Alt',
};

const COMMAND_MODIFIERS: ReadonlySet<string> = new Set(['mod', 'ctrl', 'alt']);

const NAMED_KEYS: Readonly<Record<string, string>> = {
  left: 'Left',
  right: 'Right',
  up: 'Up',
  down: 'Down',
  space: 'Space',
  enter: 'Return',
  escape: 'Escape',
  tab: 'Tab',
  backspace: 'Backspace',
  delete: 'Delete',
  home: 'Home',
  end: 'End',
  pageup: 'PageUp',
  pagedown: 'PageDown',
  insert: 'Insert',
};

const FUNCTION_KEY = /^f(?:[1-9]|1[0-9]|2[0-4])$/;
const LETTER = /^[a-z]$/;
// A printable character of the keyboard's base layer; `+` is the
// chord's own separator and never a key.
const CHARACTER = /^[!-*,-~]$/;

function keyName(key: string): string | null {
  if (LETTER.test(key) || FUNCTION_KEY.test(key)) return key.toUpperCase();
  if (CHARACTER.test(key)) return key;
  return NAMED_KEYS[key] ?? null;
}

/** The menu key for `chord`, or `undefined` where the menu takes none. */
export function chordToAccelerator(chord: string): string | undefined {
  const parts = chord.toLowerCase().split('+');
  const key = parts.pop();
  if (key === undefined || key === '') return undefined;
  if (!parts.some((modifier) => COMMAND_MODIFIERS.has(modifier))) return undefined;
  const name = keyName(key);
  if (name === null) return undefined;
  const modifiers: string[] = [];
  for (const modifier of parts) {
    const token = MODIFIERS[modifier];
    if (token === undefined) return undefined;
    modifiers.push(token);
  }
  return [...modifiers, name].join('+');
}
