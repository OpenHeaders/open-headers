/**
 * useSameWhileEqual — a derived value that keeps its identity for as
 * long as its content does.
 *
 * A value derived from a list that moves often (the dirty entities of
 * the tab list, one view's slice of the expanded keys) is another object
 * at every move, though it mostly holds what it held. What is built from
 * it is then built again for nothing. This hands back the object held
 * before while the two are equal, and the new one once they differ.
 */

import { useRef } from 'react';

export function useSameWhileEqual<Value>(next: Value, equal: (held: Value, next: Value) => boolean): Value {
  const held = useRef(next);
  if (held.current !== next && !equal(held.current, next)) held.current = next;
  return held.current;
}
