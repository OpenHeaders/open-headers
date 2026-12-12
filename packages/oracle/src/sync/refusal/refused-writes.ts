import type { RefusalReason } from './keep-and-undo';

/**
 * Writes of one scope that a gate on the person refused, as the place
 * that refused them says it — the host's own leave gate, or a back end's
 * reply. The one thing a host's refusal sink takes from either.
 */
export interface RefusedWrites extends RefusalReason {
  /** The scope whose log holds the writes: a workspace, or the workspace list's own. */
  readonly scopeId: string;
  readonly mutationIds: readonly string[];
  /** The back end whose reply refused them; absent where the host's own leave gate did. */
  readonly backendId?: string;
}

/** Takes refused writes, in the order handed; rejects where it could not take them. */
export type RefusedWritesSink = (refused: readonly RefusedWrites[]) => Promise<void>;
