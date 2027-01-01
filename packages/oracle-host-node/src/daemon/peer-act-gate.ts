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
  type CapabilityDecision,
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

/** Judge `userId` on `workspaceId` over a fresh snapshot — no row, no throw. */
export async function judgePeerAct(
  userId: string,
  gate: PeerActGate,
  workspaceId: string,
): Promise<CapabilityDecision> {
  return hasAct(await resolveDaemonPeerIdentitySnapshot(userId), gate.act, { workspaceId });
}

/** The row a decision of this gate writes. */
export function auditPeerAct(
  userId: string,
  gate: PeerActGate,
  workspaceId: string,
  decision: CapabilityDecision,
): void {
  emitAuditEntry({ actorUserId: userId, capability: gate.capability, act: gate.act, workspaceId, decision });
}

/** The sentence a refusal of this gate carries. */
export function peerActRefusal(gate: PeerActGate, workspaceId: string, decision: CapabilityDecision): string {
  return `permission denied: ${gate.capability} on ${workspaceId} (${decision.reason ?? 'denied'})`;
}

/** Judge the peer's user on `workspaceId`, audited; a refusal throws. */
export async function assertPeerAct(peer: WsPeerRpcContext, gate: PeerActGate, workspaceId: string): Promise<void> {
  const decision = await judgePeerAct(peer.userId, gate, workspaceId);
  auditPeerAct(peer.userId, gate, workspaceId, decision);
  if (!decision.allow) throw new Error(peerActRefusal(gate, workspaceId, decision));
}
