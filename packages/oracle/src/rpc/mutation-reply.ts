import { SYNC_MUTATION_REFUSED_CODE, type SyncMutationReply } from '@openheaders/core/protocol';

import type { InboundApplyOutcome } from '../sync/mutation-stream-bridge';

/** What a hub answers a peer's mutation frame with: a gate's refusal of the person is said, every other end is `ok`. */
export function mutationReplyOf(outcome: InboundApplyOutcome): SyncMutationReply {
  if (outcome.refused === null) return { ok: true };
  return {
    ok: false,
    code: SYNC_MUTATION_REFUSED_CODE,
    scopeId: outcome.scopeId,
    ...outcome.refused,
    mutationIds: [...outcome.mutationIds],
  };
}
