/**
 * The presses a field acts on by itself: a character, and the keys that
 * edit its text or move its caret. A press with Ctrl, Cmd or Alt held is
 * a chord, never the field's own — but for a plain keyboard character
 * typed through Option on a Mac, which is a character like any other.
 */

import { isMac } from '../platform';
import { typesPlainCharacterByOption } from './option-press';

const EDITING_KEYS: ReadonlySet<string> = new Set([
  'Enter',
  'Tab',
  'Backspace',
  'Delete',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
  'Home',
  'End',
  'PageUp',
  'PageDown',
]);

export function isFieldPress(event: KeyboardEvent, mac: boolean = isMac): boolean {
  if (event.altKey) return typesPlainCharacterByOption(event, mac);
  if (event.ctrlKey || event.metaKey) return false;
  // A character still being composed: a dead key, an input method.
  if (event.isComposing || event.key === 'Dead' || event.key === 'Process') return true;
  return event.key.length === 1 || EDITING_KEYS.has(event.key);
}
