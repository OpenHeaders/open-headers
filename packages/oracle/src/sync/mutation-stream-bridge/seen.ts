import type { MutationEnvelope } from '@openheaders/core/sync';

const SEEN_MUTATION_IDS = new Set<string>();
const SEEN_CAP = 10_000;

/**
 * Inbound ids whose apply is in flight. The oracle publishes each
 * broadcast synchronously INSIDE the apply — before the seen-set write
 * lands — so the outbound forwarders' echo check must also see the
 * batch currently being applied, or every inbound envelope re-forwards
 * to the backend once (audit-log spam; store-level dedup absorbs
 * correctness). Bracketed add/remove around `applySyncRequest`; a
 * failed apply leaves no trace here, preserving the redelivery-retry
 * contract of the seen set.
 */
const INBOUND_IN_FLIGHT = new Set<string>();

/** True if this mutationId is in the receive-side seen set. */
export function isSeen(mutationId: string): boolean {
  return SEEN_MUTATION_IDS.has(mutationId);
}

export function rememberApplied(envelope: MutationEnvelope): void {
  SEEN_MUTATION_IDS.add(envelope.mutationId);
  if (SEEN_MUTATION_IDS.size > SEEN_CAP) {
    const first = SEEN_MUTATION_IDS.values().next().value;
    if (first !== undefined) SEEN_MUTATION_IDS.delete(first);
  }
}

export function holdInFlight(envelopes: readonly MutationEnvelope[]): void {
  for (const env of envelopes) INBOUND_IN_FLIGHT.add(env.mutationId);
}

export function releaseInFlight(envelopes: readonly MutationEnvelope[]): void {
  for (const env of envelopes) INBOUND_IN_FLIGHT.delete(env.mutationId);
}

/**
 * True if this mutationId is in the per-host receive-side seen set or
 * its inbound apply is currently in flight. The in-flight half is what
 * lets the forwarders (which run during the apply's own synchronous
 * broadcast) recognize the echo.
 */
export function hasRecentlyApplied(mutationId: string): boolean {
  return SEEN_MUTATION_IDS.has(mutationId) || INBOUND_IN_FLIGHT.has(mutationId);
}

/**
 * Drop ids from the receive-side seen set — the wire-level third of a
 * workspace eviction's dedup teardown (log purge + store forget are
 * the other two). Without this, a same-session re-join's redelivery
 * of the backend's ORIGINAL envelopes early-returns here and the
 * evicted data can never sync back down.
 */
export function forgetRecentlyApplied(mutationIds: Iterable<string>): void {
  for (const id of mutationIds) SEEN_MUTATION_IDS.delete(id);
}

/** Test-only — clear state between cases. */
export function __resetMutationStreamBridgeForTests(): void {
  SEEN_MUTATION_IDS.clear();
  INBOUND_IN_FLIGHT.clear();
}

/** Test-only — peek the seen set. */
export function __seenMutationStreamCountForTests(): number {
  return SEEN_MUTATION_IDS.size;
}
