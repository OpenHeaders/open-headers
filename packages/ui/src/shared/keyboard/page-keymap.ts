/**
 * The page's keymap: the one key listener of a page, and the bindings
 * its surfaces declare.
 *
 * A surface never listens for its chords itself. It declares bindings
 * (`useKeymapBindings`, `useFieldKeymapBindings`), and each press is
 * read once here and handed to the resolver, which names its one owner
 * among the bindings the press reaches. The listener is attached while
 * any binding is declared.
 *
 * A widget that reads keys ahead of the page asks from its own key
 * hook. One that can let a press through (a terminal) asks who owns it
 * (`keymapOwnerOf`) and leaves that press alone; one that cannot (a
 * code editor) hands the press over (`runKeymapPress`) and stops the
 * press the keymap took.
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

/**
 * Hand a press to the keymap: its owner runs, and the press's default
 * is cancelled. Says whether the press had an owner. The page's own
 * listener is this call; so is a widget's, for a press it must stop
 * before its own keys see it.
 */
export function runKeymapPress(event: KeyboardEvent): boolean {
  const owner = keymapOwnerOf(event);
  if (owner === null) return false;
  event.preventDefault();
  owner.run();
  return true;
}

/** Declare bindings on the page's keymap; the return takes them back. */
export function registerKeymapBindings(
  read: () => readonly KeymapBinding[],
  scope: KeymapScope = PAGE_SCOPE,
): () => void {
  const source: KeymapSource = { scope, read };
  if (sources.length === 0) window.addEventListener('keydown', runKeymapPress);
  sources.push(source);
  return () => {
    const at = sources.indexOf(source);
    if (at !== -1) sources.splice(at, 1);
    if (sources.length === 0) window.removeEventListener('keydown', runKeymapPress);
  };
}
