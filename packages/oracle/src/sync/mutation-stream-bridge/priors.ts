import { computeInverseSpec, type MutationBatch } from '@openheaders/core/sync';

import { makeOracleInverseAccess } from '../activity/activity-inverse-builder';
import { rememberPriorForMutation } from '../activity/activity-priors';
import { getOracleForWorkspace } from '../service/accessors';
import { isSeen } from './seen';

/**
 * Per-envelope: read the materialized entity from the local oracle
 * BEFORE `applySyncRequest` mutates it, and stash it by mutationId for
 * the Activity Feed classifier. Read is lock-free (`materializeOne`
 * walks the in-memory store; no `acquire`), so this step adds no
 * apply-path latency.
 *
 * Skipped silently when no oracle is materialized for the workspace
 * (e.g. inbound for a workspace that hasn't been touched yet — the
 * apply will create it). In that case the classifier sees `prior:
 * null`, which is correct: there was no prior state to compare.
 */
export function capturePriorsForActivity(batch: MutationBatch): void {
  for (const env of batch.mutations) {
    if (isSeen(env.mutationId)) continue;
    const oracle = getOracleForWorkspace(env.workspaceId);
    const prior = oracle ? oracle.materializeOne(env.body.type, env.body.id) : null;
    const access = makeOracleInverseAccess({
      oracle,
      entityType: env.body.type,
      entityId: env.body.id,
      prior,
    });
    const spec = computeInverseSpec(env.body, access);
    const inverse = spec === null ? null : { mutatorVersion: env.mutatorVersion, spec };
    rememberPriorForMutation(env.mutationId, env.workspaceId, prior, inverse);
  }
}
