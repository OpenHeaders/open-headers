/**
 * A batch judged by what its writes ask (the Permissions plan, section
 * 5) — the mapping's answer held against a snapshot. A batch is applied
 * all or nothing, so one act not held refuses it whole.
 *
 * A write outside the table asks nothing of whoever is there, and a
 * write to a record the server writes by itself asks nothing here: it is
 * no person's to send, and is refused where a person's batch is applied.
 */

import { type CapabilityDecision, hasAct, hasCapability, type IdentitySnapshot } from '../resolver';
import { type ActAsked, actsOfBatch, type PriorOfWrite, type WriteToJudge } from './of-write';

export interface BatchVerdict {
  readonly decision: CapabilityDecision;
  /** The act not held, with the workspace it was judged on; absent where no single act refused the batch. */
  readonly refused?: ActAsked;
}

const ALLOWED: BatchVerdict = { decision: { allow: true } };

export function judgeBatchByItsWrites(
  snapshot: IdentitySnapshot | null,
  writes: readonly WriteToJudge[],
  prior: PriorOfWrite,
): BatchVerdict {
  if (!snapshot) return { decision: { allow: false, reason: 'no-current-user' } };

  const { asked, operatorAlone } = actsOfBatch(writes, prior);
  if (operatorAlone) {
    const decision = hasCapability(snapshot, 'daemon.operator');
    if (!decision.allow) return { decision };
  }
  for (const ask of asked) {
    const decision = hasAct(snapshot, ask.act, { workspaceId: ask.workspaceId });
    if (!decision.allow) return { decision, refused: ask };
  }
  return ALLOWED;
}
