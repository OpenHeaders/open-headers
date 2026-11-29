/**
 * A projection of the oracle that is re-made once per applied batch.
 *
 * The oracle announces a batch as its envelopes in order and then one
 * settle (`MutationBroadcast.publishBatch`), and the store holds the
 * whole batch's result before the first envelope goes out — so every
 * re-projection inside one batch would give the same answer. A cache
 * therefore only MARKS itself on an envelope it depends on
 * ({@link BatchedProjection.invalidate}) and re-makes its projection on
 * the settle, handing it on (persist, notify) once. A batch of n
 * envelopes costs one projection and one write, where it cost n of
 * each: the slot reconciler's pass over a tree, an import, a pull.
 *
 * A read between an envelope and its settle is never stale: `read`
 * re-makes a marked projection on the spot, and the settle that follows
 * hands that same value on without making it again.
 */

export interface BatchedProjection<T> {
  /** The projection of the oracle as it stands — re-made here when a mutation it depends on landed since. */
  read(): T;
  /** A mutation this projection depends on was applied. */
  invalidate(): void;
  /** The batch is delivered: hand the projection on if a mutation of it marked this one — once. */
  settle(): void;
  /** Re-make the projection and hand it on now, whatever was seen. */
  refresh(): void;
}

/**
 * `project` re-makes the value from the oracle (it is given the value
 * it replaces); `handOn` persists it and tells the listeners.
 */
export function createBatchedProjection<T>(
  initial: T,
  project: (previous: T) => T,
  handOn: (value: T) => void,
): BatchedProjection<T> {
  let value = initial;
  // The oracle moved on since `value` was made.
  let stale = false;
  // A value the storage key and the listeners have not been given.
  let owed = false;

  const read = (): T => {
    if (stale) {
      // Cleared first: a projector that throws leaves the value it had, as a refresh that threw always did.
      stale = false;
      value = project(value);
    }
    return value;
  };

  const settle = (): void => {
    if (!owed) return;
    owed = false;
    handOn(read());
  };

  return {
    read,
    invalidate(): void {
      stale = true;
      owed = true;
    },
    settle,
    refresh(): void {
      stale = true;
      owed = true;
      settle();
    },
  };
}
