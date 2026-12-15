/**
 * The page's keymap: the one key listener of a page, and the bindings
 * its surfaces declare.
 *
 * A surface never listens for its chords itself. It declares bindings
 * (`useKeymapBindings`), and each press is read once here and handed to
 * the resolver, which names its one owner. The listener is attached
 * while any binding is declared.
 */

import { buildChordsFromEvent } from './chord-reader';
import { isFieldPress } from './field-press';
import { type KeymapBinding, resolveKeymapPress } from './keymap-resolver';
import { isTypingTarget } from './typing-target';

/** A surface's bindings, read at the press. */
export type KeymapBindingSource = () => readonly KeymapBinding[];

const sources: KeymapBindingSource[] = [];

function* declaredBindings(): Generator<KeymapBinding> {
  for (const read of sources) yield* read();
}

function onKeyDown(event: KeyboardEvent): void {
  const owner = resolveKeymapPress(declaredBindings(), {
    chords: buildChordsFromEvent(event),
    heldByField: isFieldPress(event) && isTypingTarget(document.activeElement),
  });
  if (owner === null) return;
  event.preventDefault();
  owner.run();
}

/** Declare bindings on the page's keymap; the return takes them back. */
export function registerKeymapBindings(read: KeymapBindingSource): () => void {
  if (sources.length === 0) window.addEventListener('keydown', onKeyDown);
  sources.push(read);
  return () => {
    const at = sources.indexOf(read);
    if (at !== -1) sources.splice(at, 1);
    if (sources.length === 0) window.removeEventListener('keydown', onKeyDown);
  };
}
