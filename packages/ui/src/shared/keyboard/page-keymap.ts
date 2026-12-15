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
 * A widget that reads keys ahead of the page asks before it reads a
 * press. One that can let a press through (a terminal) asks who owns it
 * (`keymapOwnerOf`) and leaves that press alone; one that cannot (a
 * code editor) hands the press over (`runKeymapPress`) and stops the
 * press the keymap took.
 *
 * A chord a shown dialog keeps from the bindings beneath it is still
 * the app's: the page's listener takes that press and runs nothing, so
 * the host's own function for the chord does not answer in its place.
 */

import { buildChordsFromEvent } from './chord-reader';
import { isFieldPress } from './field-press';
import { bindingsBeneathDialog, bindingsInReach, type KeymapSource } from './keymap-reach';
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
 * is cancelled. Says whether the keymap took the press. A widget that
 * keeps some presses for its own keys names the owners it yields to;
 * the press of any other owner is left as it came.
 */
export function runKeymapPress(event: KeyboardEvent, yieldsTo?: (owner: KeymapBinding) => boolean): boolean {
  const owner = keymapOwnerOf(event);
  if (owner === null || (yieldsTo !== undefined && !yieldsTo(owner))) return false;
  event.preventDefault();
  owner.run();
  return true;
}

/**
 * Whether a shown dialog keeps this press from a binding beneath it. A
 * press a field acts on is never one: it has no function of the host's
 * to keep out, and in a dialog it is what presses a button or moves the
 * focus.
 */
function isKeptByDialog(event: KeyboardEvent): boolean {
  if (isFieldPress(event)) return false;
  const press = { chords: buildChordsFromEvent(event), heldByField: false };
  return resolveKeymapPress(bindingsBeneathDialog(sources), press) !== null;
}

function onKeyDown(event: KeyboardEvent): void {
  if (runKeymapPress(event)) return;
  if (isKeptByDialog(event)) event.preventDefault();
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
