/**
 * Mutation broadcast bus (Phase A R3).
 *
 * The local oracle ships every committed `(MutationEnvelope, status)`
 * tuple back to every surface so the originator's optimistic apply
 * can dedup and other surfaces can replay. The {@link MutationBroadcast}
 * interface keeps oracle logic decoupled from the chrome.runtime
 * messaging plumbing — vitest uses the in-memory fan-out below; the
 * production wiring (R4 — bridge RPC) plugs in a chrome.runtime impl.
 */

import type { FieldOrigin, MutationEnvelope, MutatorOutcome } from '@openheaders/core/sync';

export interface BroadcastEvent {
  envelope: MutationEnvelope;
  outcome: MutatorOutcome;
  /** Set when this event corresponds to a batch — surfaces use it for ack-by-batch. */
  batchId?: string;
  /**
   * Provenance of the apply that committed this envelope. `'inbound'`
   * marks peer-sourced content (mutation-stream bridge, snapshot
   * bootstrap re-seed); forwarders use it to decide direction: client
   * hosts never send inbound content back up the wire, the hub host
   * relays it to its other peers.
   */
  applyOrigin?: FieldOrigin;
}

export interface MutationBroadcast {
  /** One committed envelope on its own — a batch of one. */
  publish(event: BroadcastEvent): void;
  /**
   * The committed envelopes of ONE applied batch, in batch order. Every
   * event is delivered, then the batch is announced settled — once. The
   * store held the whole batch's result before the first event went
   * out, so a listener that re-derives from the store does it on the
   * settle, never per event (`caches/batched-projection.ts`).
   */
  publishBatch(events: readonly BroadcastEvent[]): void;
  /**
   * The store was re-made in place from its log (`EntityOracle.remakeFromLog`).
   * No envelope says what changed, so a listener that holds anything
   * derived from the store derives it again, whole.
   */
  publishRemade(): void;
}

/**
 * Test/seed in-memory fan-out. Production replaces this with a
 * chrome.runtime port-based implementation in R4.
 */
export class InMemoryBroadcast implements MutationBroadcast {
  private readonly listeners = new Set<(e: BroadcastEvent) => void>();
  private readonly settledListeners = new Set<() => void>();
  private readonly remadeListeners = new Set<() => void>();

  publish(event: BroadcastEvent): void {
    this.publishBatch([event]);
  }

  publishBatch(events: readonly BroadcastEvent[]): void {
    if (events.length === 0) return;
    for (const event of events) {
      for (const l of this.listeners) l(event);
    }
    for (const l of this.settledListeners) l();
  }

  publishRemade(): void {
    for (const l of this.remadeListeners) l();
  }

  subscribe(listener: (e: BroadcastEvent) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** After every event of a published batch was delivered to every listener. */
  subscribeSettled(listener: () => void): () => void {
    this.settledListeners.add(listener);
    return () => this.settledListeners.delete(listener);
  }

  /** After the store was re-made in place, in subscription order. */
  subscribeRemade(listener: () => void): () => void {
    this.remadeListeners.add(listener);
    return () => this.remadeListeners.delete(listener);
  }
}
