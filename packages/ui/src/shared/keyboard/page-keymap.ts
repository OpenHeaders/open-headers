/**
 * The page's keymap: the one key listener of a page, and the bindings
 * its surfaces declare.
 *
 * A surface never listens for its chords itself. It declares bindings
 * (`useKeymapBindings`, `useFieldKeymapBindings`), and each press is
 * read once here and handed to the resolver, which names its one owner
 * among the bindings the press reaches. The listener is attached while
 * any binding is declared.
 */

import { buildChordsFromEvent } from './chord-reader';
import { isFieldPress } from './field-press';
import { bindingsInReach, type KeymapSource } from './keymap-reach';
import { type KeymapBinding, resolveKeymapPress } from './keymap-resolver';
import { type KeymapScope, PAGE_SCOPE } from './keymap-scope';
import { isTypingTarget } from './typing-target';

const sources: KeymapSource[] = [];

/**
 * The binding a press belongs to, or `null`. A widget that reads keys
 * ahead of the page (a terminal) asks this to know a press it must
 * leave alone.
 */
export function keymapOwnerOf(event: KeyboardEvent): KeymapBinding | null {
  const focus = document.activeElement;
  return resolveKeymapPress(bindingsInReach(sources, focus), {
    chords: buildChordsFromEvent(event),
    heldByField: isFieldPress(event) && isTypingTarget(focus),
  });
}

function onKeyDown(event: KeyboardEvent): void {
  const owner = keymapOwnerOf(event);
  if (owner === null) return;
  event.preventDefault();
  owner.run();
}

/** Declare bindings on the page's keymap; the return takes them back. */
export function registerKeymapBindings(
  read: () => readonly KeymapBinding[],
  scope: KeymapScope = PAGE_SCOPE,
): () => void {
  const source: KeymapSource = { scope, read };
  if (sources.length === 0) window.addEventListener('keydown', onKeyDown);
  sources.push(source);
  return () => {
    const at = sources.indexOf(source);
    if (at !== -1) sources.splice(at, 1);
    if (sources.length === 0) window.removeEventListener('keydown', onKeyDown);
  };
}
