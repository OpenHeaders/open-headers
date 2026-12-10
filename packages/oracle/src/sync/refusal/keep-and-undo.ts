/**
 * Refused writes kept, then undone (the Permissions plan, section 5) —
 * the one road by which a host writes a "Not accepted" entry.
 *
 * The entries are written first and the writes taken out after, so what
 * a person made is never out of the log ahead of the record that holds
 * it. Where an entry is not written nothing is undone and the call
 * rejects: the writes stay in the log and read as before, beside any
 * entry written ahead of the one that failed. The same holds where the
 * log's removal rejects after the entries are in.
 *
 * A write the undo leaves alone gets no entry.
 */

import { refusedParts } from './not-accepted/parts';
import { keepRefusedParts, type NotAcceptedKept, nameKeptEntries } from './not-accepted/writer';
import { type RefusedWritesUndo, undoRefusedWrites } from './undo';

/** Why the writes were refused, as the place that refused them says it. */
export interface RefusalReason {
  /** The act not held; absent where the refusal named none. */
  readonly act?: string;
}

export interface RefusedWritesKept extends RefusedWritesUndo {
  /** Each entry written, with the workspace whose record holds it. */
  readonly kept: readonly NotAcceptedKept[];
}

/**
 * Keep and undo the writes of `scopeId` named by `mutationIds` — a
 * workspace's scope or the `__global__` workspace list, whose writes are
 * kept in the record of the workspace each names.
 */
export async function keepAndUndoRefusedWrites(
  scopeId: string,
  mutationIds: readonly string[],
  reason: RefusalReason = {},
  now: () => number = Date.now,
): Promise<RefusedWritesKept> {
  let kept: NotAcceptedKept[] = [];
  const undo = await undoRefusedWrites(scopeId, mutationIds, async (taking) => {
    kept = await keepRefusedParts(refusedParts(scopeId, taking), { refusedAt: now(), ...reason });
  });
  return { ...undo, kept: await nameKeptEntries(scopeId, kept) };
}
