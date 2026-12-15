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
