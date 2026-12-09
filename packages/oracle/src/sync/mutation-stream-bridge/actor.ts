import type { IdentitySnapshot } from '@openheaders/core/identity';

/**
 * The identity an inbound batch is applied AS (Phase 5 slice 2). Absent
 * on client hosts (extension SW / desktop-as-client / web tab consuming
 * a backend) — there the local user's own snapshot gates the receive,
 * today's behavior. A hub host (the daemon) resolves the SENDING peer's
 * snapshot per frame and threads it here, so a viewer-grant peer cannot
 * write through the daemon's own LocalAdmin.
 */
export interface InboundMutationActor {
  /** The peer user's capability snapshot; null denies fail-closed. */
  readonly snapshot: IdentitySnapshot | null;
  /** Audit subject — the peer user's id. */
  readonly userId: string;
}
