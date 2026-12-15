/**
 * The bindings a press reaches, nearest first: the fields the focus is
 * inside, innermost first; then the layers shown over the page, the one
 * declared last first; then the page's in the order its surfaces
 * declared them. While a modal dialog is shown the page is inert,
 * wherever the focus is: a press reaches the fields and the layers alone.
 */

import type { KeymapBinding } from './keymap-resolver';
import type { KeymapScope } from './keymap-scope';
import { isModalDialogShown } from './modal-dialog';

export interface KeymapSource {
  scope: KeymapScope;
  /** The surface's bindings, read at the press. */
  read: () => readonly KeymapBinding[];
}

interface FieldInReach {
  source: KeymapSource;
  element: Element;
}

function fieldsAround(sources: readonly KeymapSource[], focus: Element | null): FieldInReach[] {
  if (focus === null) return [];
  const fields: FieldInReach[] = [];
  for (const source of sources) {
    if (source.scope.kind !== 'field') continue;
    const element = source.scope.element();
    if (element?.contains(focus)) fields.push({ source, element });
  }
  // Every one of them holds the focus, so they nest: the inner one leads.
  return fields.sort((a, b) => (a.element === b.element ? 0 : a.element.contains(b.element) ? 1 : -1));
}

export function* bindingsInReach(sources: readonly KeymapSource[], focus: Element | null): Generator<KeymapBinding> {
  for (const { source } of fieldsAround(sources, focus)) yield* source.read();
  for (let at = sources.length - 1; at >= 0; at--) {
    if (sources[at].scope.kind === 'layer') yield* sources[at].read();
  }
  if (isModalDialogShown()) return;
  for (const source of sources) {
    if (source.scope.kind === 'page') yield* source.read();
  }
}
