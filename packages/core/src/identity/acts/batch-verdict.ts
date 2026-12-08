/**
 * A batch judged by what its writes ask (the Permissions plan, section
 * 5) — the mapping's answer held against a snapshot. A batch is applied
 * all or nothing, so one act not held refuses it whole.
 *
 * A write outside the table asks nothing of whoever is there, and a
 * write to a record the server writes by itself asks nothing here: it is
 * no person's to send, and whoever applies a person's batch reads that
 * off the mapping's answer before asking this.
 */

import { type CapabilityDecision, hasAct, hasCapability, type IdentitySnapshot } from '../resolver';
import type { ActAsked, BatchJudgement } from './of-write';

export interface BatchVerdict {
  readonly decision: CapabilityDecision;
  /** The act not held, with the workspace it was judged on; absent where no single act refused the batch. */
  readonly refused?: ActAsked;
}

const ALLOWED: BatchVerdict = { decision: { allow: true } };

export function judgeBatchByItsWrites(
  snapshot: IdentitySnapshot | null,
  { asked, operatorAlone }: Pick<BatchJudgement, 'asked' | 'operatorAlone'>,
): BatchVerdict {
  if (!snapshot) return { decision: { allow: false, reason: 'no-current-user' } };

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
