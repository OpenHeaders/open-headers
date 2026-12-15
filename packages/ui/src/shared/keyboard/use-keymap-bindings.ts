import { useEffect, useRef } from 'react';
import type { KeymapBinding } from './keymap-resolver';
import { registerKeymapBindings } from './page-keymap';

/**
 * Declare bindings on the page's keymap for as long as the caller is
 * mounted. They are read at the press, so the caller may hand in a new
 * list every render; its place among the page's bindings is the one it
 * took when it mounted.
 */
export function useKeymapBindings(bindings: readonly KeymapBinding[]): void {
  const latest = useRef(bindings);
  latest.current = bindings;
  useEffect(() => registerKeymapBindings(() => latest.current), []);
}
