/**
 * A peer's frame judged by act — the one gate of the planes that answer
 * a peer on a workspace (the Permissions plan, section 2). The peer's
 * identity resolves fresh for the frame, so a revocation bites the next
 * one; the resolver is asked the act; the decision is audited under the
 * capability the act stands under, the name an audit row and a refusal
 * carry, with the act judged as the row's own field.
 */

import {
  type Capability,
  emitAuditEntry,
  hasAct,
  resolveDaemonPeerIdentitySnapshot,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import type { WsPeerRpcContext } from '../host-runtime/ws-server';

export interface PeerActGate {
  /** The act the resolver is asked. */
  readonly act: WorkspaceAct;
  /** The name the decision is audited under and a refusal carries. */
  readonly capability: Capability;
}

/** A send, a call or a socket this host opens on a peer's behalf — both request families ask it. */
export const RUNS_A_REQUEST: PeerActGate = { act: 'request:run', capability: 'workspace.write' };

/** Judge the peer's user on `workspaceId`, audited; a refusal throws. */
export async function assertPeerAct(peer: WsPeerRpcContext, gate: PeerActGate, workspaceId: string): Promise<void> {
  const snapshot = await resolveDaemonPeerIdentitySnapshot(peer.userId);
  const decision = hasAct(snapshot, gate.act, { workspaceId });
  emitAuditEntry({ actorUserId: peer.userId, capability: gate.capability, act: gate.act, workspaceId, decision });
  if (!decision.allow) {
    throw new Error(`permission denied: ${gate.capability} on ${workspaceId} (${decision.reason ?? 'denied'})`);
  }
}
