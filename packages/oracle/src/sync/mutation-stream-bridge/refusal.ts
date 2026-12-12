import type { Act, CapabilityDecision } from '@openheaders/core/identity';
import type { AuditCapability } from '@openheaders/core/types';

/** What a gate asks of a person: the fields its audit row is written with. */
export interface InboundAsk {
  readonly capability: AuditCapability;
  readonly act?: Act;
  readonly workspaceId?: string;
}

/** A gate's no: what it asked, and the decision's reason. */
export interface InboundRefusal extends InboundAsk {
  readonly reason: string;
}

/**
 * How an inbound apply ended for its caller: nothing to tell, or a gate's
 * refusal of the writes named, with the scope they were sent for.
 */
export type InboundApplyOutcome =
  | { readonly refused: null }
  | { readonly refused: InboundRefusal; readonly scopeId: string; readonly mutationIds: readonly string[] };

export const NOTHING_REFUSED: InboundApplyOutcome = { refused: null };

export function refusalOf(asked: InboundAsk, decision: CapabilityDecision): InboundRefusal {
  return { ...asked, reason: decision.reason ?? 'denied' };
}
