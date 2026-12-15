import { type RefObject, useEffect, useRef } from 'react';
import type { KeymapBinding } from './keymap-resolver';
import type { KeymapScope } from './keymap-scope';
import { registerKeymapBindings } from './page-keymap';

/**
 * Declare bindings for as long as the caller is mounted. They are read
 * at the press, so the caller may hand in a new list every render; its
 * place among the page's bindings is the one it took when it mounted.
 */
function useDeclaredBindings(bindings: readonly KeymapBinding[], scope?: KeymapScope): void {
  const latest = useRef(bindings);
  latest.current = bindings;
  const scopeAtMount = useRef(scope);
  useEffect(() => registerKeymapBindings(() => latest.current, scopeAtMount.current), []);
}

/** Declare bindings that are live anywhere on the page. */
export function useKeymapBindings(bindings: readonly KeymapBinding[]): void {
  useDeclaredBindings(bindings);
}

/** Declare bindings that are live while the focus is inside `field`, ahead of the page's. */
export function useFieldKeymapBindings(field: RefObject<Element | null>, bindings: readonly KeymapBinding[]): void {
  useDeclaredBindings(bindings, { kind: 'field', element: () => field.current });
}

/** Where a layer stands, read at the press: an element it is drawn in or hangs from. */
export type LayerPlace = () => Element | null;

/**
 * Declare the bindings of a surface shown over the page — a popover, a
 * dialog, a document — ahead of the page's and of every layer shown
 * before it. They are live while `shown`: a surface that stays mounted
 * while it is hidden takes its place among the layers each time it is
 * shown.
 *
 * A surface that can be shown in a dialog, or is one, names its
 * `place`: while a dialog is shown, only the layers standing in the one
 * on top are live. Left out, the layer stands on the page.
 */
export function useLayerKeymapBindings(bindings: readonly KeymapBinding[], shown = true, place?: LayerPlace): void {
  const latest = useRef(bindings);
  latest.current = bindings;
  const latestPlace = useRef(place);
  latestPlace.current = place;
  useEffect(() => {
    if (!shown) return;
    return registerKeymapBindings(() => latest.current, {
      kind: 'layer',
      place: () => latestPlace.current?.() ?? null,
    });
  }, [shown]);
}
