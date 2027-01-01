/**
 * Per-peer read authorization for hub fan-out (Phase 5 slice 2).
 *
 * The WS transport fans every committed mutation and awareness frame to
 * all connected peers; with directory users in play that would hand a
 * no-grant peer live data the catch-up gate already refuses. The
 * broadcast callers classify each frame here — one grant resolution per
 * frame, shared across every connected peer of the same user — and pass
 * the verdict down as `broadcastFrame`'s `filterPeer`.
 *
 * The resolution is deliberately per-frame (no cache): grants live in a
 * memory-backed storage slot, so the read is cheap, and a revocation
 * bites the very next frame instead of the next reconnect.
 *
 * Because the resolution is async while the oracle's broadcast hooks are
 * synchronous, {@link createFilteredPeerBroadcast} serializes sends on a
 * promise chain — frames leave in commit order, never reordered by two
 * resolutions racing.
 */

import { hasAct, type IdentitySnapshot, resolveDaemonPeerIdentitySnapshot } from '@openheaders/core/identity';
import { hostLogger as logger } from '@openheaders/core/logger';
import {
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  type MutationEnvelope,
  workspaceListReadSubjectForMutation,
} from '@openheaders/core/sync';
import { holdsTheVaultOf } from '@openheaders/oracle/sync/vault-holder';
import type { OracleWsServer, PeerSummary } from '../host-runtime/ws-server';

const SCOPE = 'peer-read-filter';

/**
 * The workspace id a `__global__` mutation frame reveals — a row op's
 * subject or the `activeId` pointer's value — or `null` for frames
 * revealing none (subject-less mutations, awareness). The frame was
 * minted in-process as a `SyncMutationMessage`; the guard only covers
 * non-mutation frame shapes riding the same queue.
 */
function workspaceListReadSubjectForFrame(frame: Record<string, unknown>): string | null {
  const envelope = frame.envelope;
  if (!envelope || typeof envelope !== 'object' || !('body' in envelope)) return null;
  return workspaceListReadSubjectForMutation(envelope as MutationEnvelope);
}

/**
 * Resolve which of the connected peers may read frames for
 * `workspaceId`. The `__global__` scope carries workspace-list metadata
 * (`workspace.list` — any admitted user); real scopes resolve each
 * distinct peer user's `workspace:read`. A `null` userId is the
 * `requireAuth`-off test seam and passes, preserving ungated rigs.
 */
export async function makeWorkspaceReadFilter(
  workspaceId: string,
  peers: readonly PeerSummary[],
): Promise<(peer: PeerSummary) => boolean> {
  if (workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE) {
    return () => true;
  }
  return peersWhosePerson(peers, (snapshot) => hasAct(snapshot, 'workspace:read', { workspaceId }).allow);
}

/**
 * Resolve which of the connected peers hold the vault of `workspaceId`
 * — the person's half of a same-device-only frame's reach: reading a
 * workspace is not reading its vault. Where each peer sits is the
 * transport's half (`broadcastFrame`'s `loopbackOnly`).
 */
export async function makeVaultHolderFilter(
  workspaceId: string,
  peers: readonly PeerSummary[],
): Promise<(peer: PeerSummary) => boolean> {
  return peersWhosePerson(peers, (snapshot) => holdsTheVaultOf(snapshot, workspaceId));
}

/** One resolution a distinct peer user, asked `holds`; a peer of none passes (the `requireAuth`-off test seam). */
async function peersWhosePerson(
  peers: readonly PeerSummary[],
  holds: (snapshot: IdentitySnapshot | null) => boolean,
): Promise<(peer: PeerSummary) => boolean> {
  const decisions = new Map<string, boolean>();
  for (const peer of peers) {
    if (peer.userId === null || decisions.has(peer.userId)) continue;
    decisions.set(peer.userId, holds(await resolveDaemonPeerIdentitySnapshot(peer.userId)));
  }
  return (peer) => (peer.userId === null ? true : (decisions.get(peer.userId) ?? false));
}

export interface FilteredPeerBroadcast {
  /**
   * Queue one frame for read-filtered fan-out. Sends run strictly in
   * enqueue order; a missing server at send time (mid-rebind, disposed)
   * drops the frame — live peers re-converge via their next catch-up.
   *
   * `sameDeviceOnly` says the frame carries a same-device-only secret
   * (a vault write): it goes to peers on this device whose person holds
   * the workspace's vault, in place of those who read the workspace.
   */
  enqueue(
    frame: Record<string, unknown>,
    workspaceId: string,
    opts?: { sameDeviceOnly?: boolean; excludeNodeId?: string },
  ): void;
}

/**
 * Serialized, read-filtered broadcast front for a late-bound WS server.
 * `getServer` is consulted at send time so the bind supervisor's server
 * swaps flow through without re-wiring.
 */
export function createFilteredPeerBroadcast(getServer: () => OracleWsServer | null): FilteredPeerBroadcast {
  let queue: Promise<void> = Promise.resolve();
  return {
    enqueue(frame, workspaceId, opts) {
      queue = queue
        .then(async () => {
          const server = getServer();
          if (!server) return;
          // Per-row grant gate on the workspace-list scope (Phase 5
          // slice 2): a `__global__` frame revealing a workspace id
          // (a list-row op or the `activeId` pointer) is read-gated
          // against THAT workspace, so the live delta plane hides
          // exactly what catch-up hides. Subject-less global frames
          // keep the scope's any-admitted-user posture.
          const subjectWorkspaceId =
            workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE ? workspaceListReadSubjectForFrame(frame) : null;
          const peers = server.listConnectedPeers();
          // The vault's reach, both halves: the transport keeps the
          // frame on this device, the filter to the people who hold it.
          const sameDeviceOnly = opts?.sameDeviceOnly === true;
          const filterPeer = sameDeviceOnly
            ? await makeVaultHolderFilter(workspaceId, peers)
            : await makeWorkspaceReadFilter(subjectWorkspaceId ?? workspaceId, peers);
          server.broadcastFrame(frame, {
            ...(opts?.excludeNodeId !== undefined ? { excludeNodeId: opts.excludeNodeId } : {}),
            loopbackOnly: sameDeviceOnly,
            filterPeer,
          });
        })
        .catch((err: unknown) => {
          logger.warn(SCOPE, 'filtered broadcast failed', err);
        });
    },
  };
}
