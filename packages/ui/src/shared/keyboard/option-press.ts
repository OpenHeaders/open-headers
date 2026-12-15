/**
 * Option on a Mac is a modifier of a chord and also the keyboard's own
 * way to more of its characters: `@` is Option+2 on a Spanish keyboard,
 * `[` is Option+5 on a German one. A press with Option held reports the
 * character it types, never the key that was pressed.
 */

import { isMac } from '../platform';

const PLAIN_CHARACTER = /^[!-~]$/;

/** The press's `key` is what Option made of it, not the name of its key. */
export function isTypedByOption(event: KeyboardEvent, mac: boolean = isMac): boolean {
  return mac && event.altKey && event.key.length === 1;
}

/**
 * The press types a plain keyboard character through Option, with Shift
 * or without: one a keyboard with another layout has a key of its own
 * for. An accent key has typed nothing yet and is not one.
 */
export function typesPlainCharacterByOption(event: KeyboardEvent, mac: boolean = isMac): boolean {
  if (event.ctrlKey || event.metaKey) return false;
  return isTypedByOption(event, mac) && PLAIN_CHARACTER.test(event.key);
}
