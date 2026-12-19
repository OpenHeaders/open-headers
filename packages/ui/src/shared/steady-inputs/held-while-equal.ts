/**
 * heldWhileEqual — a state update that keeps what is held while what
 * arrives is equal to it.
 *
 * A host that is asked again hands back a copy: another object, mostly
 * the same content. Set as state it would run every reader and re-make
 * everything built from it for nothing. The update this returns hands
 * back the value held, so the state does not move, unless the two
 * differ.
 */
export function heldWhileEqual<Value>(
  next: Value,
  equal: (held: Value, next: Value) => boolean,
): (held: Value) => Value {
  return (held) => (held === next || equal(held, next) ? held : next);
}
