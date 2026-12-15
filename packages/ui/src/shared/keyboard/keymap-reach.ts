/**
 * One stacking order for a press: the fields the focus is inside,
 * innermost first; then the layers shown over the page, the one
 * declared last first; then the page's bindings in the order its
 * surfaces declared them.
 *
 * A modal dialog cuts that order where it stands. A press reaches the
 * fields and the layers that stand in the dialog on top, and nothing
 * beneath it: neither a layer that stands on the page or in a dialog
 * under it, nor the page. What it is kept from is still the app's.
 */

import type { KeymapBinding } from './keymap-resolver';
import type { KeymapScope } from './keymap-scope';
import { topModalDialog } from './modal-dialog';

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

/** The layers, the one declared last first. */
function* layersFromTop(sources: readonly KeymapSource[]): Generator<KeymapSource> {
  for (let at = sources.length - 1; at >= 0; at--) {
    if (sources[at].scope.kind === 'layer') yield sources[at];
  }
}

function standsIn(layer: KeymapSource, dialog: Element): boolean {
  const place = layer.scope.kind === 'layer' ? layer.scope.place?.() : null;
  return place != null && dialog.contains(place);
}

export function* bindingsInReach(sources: readonly KeymapSource[], focus: Element | null): Generator<KeymapBinding> {
  for (const { source } of fieldsAround(sources, focus)) yield* source.read();
  const dialog = topModalDialog();
  for (const layer of layersFromTop(sources)) {
    if (dialog === null || standsIn(layer, dialog)) yield* layer.read();
  }
  if (dialog !== null) return;
  for (const source of sources) {
    if (source.scope.kind === 'page') yield* source.read();
  }
}

/**
 * The bindings a shown dialog keeps a press from: the layers beneath
 * it, then the page's. None while no dialog is shown.
 */
export function* bindingsBeneathDialog(sources: readonly KeymapSource[]): Generator<KeymapBinding> {
  const dialog = topModalDialog();
  if (dialog === null) return;
  for (const layer of layersFromTop(sources)) {
    if (!standsIn(layer, dialog)) yield* layer.read();
  }
  for (const source of sources) {
    if (source.scope.kind === 'page') yield* source.read();
  }
}
