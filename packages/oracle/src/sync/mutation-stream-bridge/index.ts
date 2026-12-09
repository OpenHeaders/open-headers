/**
 * Host-neutral inbound bridge for `oh.sync.mutation` /
 * `oh.sync.mutationBatch` frames (Phase C C8 / C9).
 *
 * Lives in oracle (not in either app) so the extension SW, desktop
 * main, and the future daemon share one source of truth for:
 *
 *   - **Dedup state** — the seen-mutationId set that breaks echo
 *     loops between two peers that both apply + re-broadcast every
 *     envelope they see.
 *   - **Apply contract** — single envelopes wrap into a synthetic
 *     one-mutation batch so the oracle's all-or-nothing semantics
 *     fire identically for both wire shapes.
 *
 * The seen-set is process-wide. That's correct because a single host
 * has a single oracle today and either everything routes through it
 * or nothing does. The cap is generous (10k entries ≈ 500 typical
 * gestures); eviction is FIFO via `Set` insertion order.
 *
 * **What this folder does NOT do:**
 *   - parse the wire frame (the caller already did)
 *   - decide whether to forward the resulting broadcast back out
 *     over WS — that's the per-host forwarder's call, using
 *     {@link hasRecentlyApplied} to skip echoes
 *   - apply the seen-set to outbound. Outbound forwarders consult
 *     {@link hasRecentlyApplied} themselves.
 *
 * **C11 dedup contract:**
 *
 *   1. **The oracle's commit point** — the correctness layer. Before
 *      any store write it asks the durable mutation log which of the
 *      batch's ids it already holds; a known envelope is a duplicate
 *      (not applied, not appended, not broadcast, no intent derived)
 *      on every host and across every restart.
 *   2. **This bridge** — the in-flight echo filter. The seen set and
 *      the in-flight set (`./seen`) let the outbound forwarders
 *      recognize an inbound envelope while its own broadcast fires, and
 *      the apply's early return saves the round-trip into
 *      `applySyncRequest` for an envelope this process just applied. An
 *      optimization, never the correctness layer: both sets start empty
 *      on every boot.
 *   3. **Document store** (`core/sync/store`) — its own
 *      `appliedMutationIds` set, the in-batch guard behind the commit
 *      point.
 *
 * Any redelivery path — wire echo, multi-transport, reconnect replay,
 * snapshot+delta overlap — is a no-op at the commit point whichever
 * layer in front of it was bypassed. Non-negotiable per the design
 * doc; tests in `mutation-id-dedup.test.ts` pin the WS-redelivery path
 * across a simulated restart.
 */

export type { InboundMutationActor } from './actor';
export { applyInboundMutationBatch, applyInboundMutationEnvelope } from './apply';
export type { InboundApplyOutcome, InboundRefusal } from './refusal';
export {
  __resetMutationStreamBridgeForTests,
  __seenMutationStreamCountForTests,
  forgetRecentlyApplied,
  hasRecentlyApplied,
} from './seen';
