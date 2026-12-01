/**
 * The gate of the sync + awareness dispatcher (the unified-oracle model
 * §5.8): a frame is judged as its rule asks, of whoever sent it, an audit
 * row is written for every decision, and a refusal is thrown.
 *
 * Who sent it decides how two kinds of rule are asked (the Permissions
 * plan, section 2). A peer a hub serves is asked every rule as written.
 * The host's own person is not asked for a channel that writes the
 * host's own state, and their batch is judged by what each of its writes
 * asks, on the workspace each write names.
 */

import {
  type BatchVerdict,
  emitAuditEntry,
  type IdentitySnapshot,
  judgeBatchByItsWrites,
} from '@openheaders/core/identity';
import { priorHeldHere } from '../sync/prior-of-write';
import { judgeSyncGateRule, SYNC_GATE_RULES, writesOfApply } from './sync-gate-rules';

/**
 * Surfaced when the host-neutral resolver denies a privileged RPC. The
 * outer message-handler / ipcMain caller catches this and surfaces a
 * uniform error to the renderer (rather than the dispatcher fabricating
 * a per-type permission-denied response shape). A batch refused for one
 * act names that act; every other refusal names its rule's capability.
 */
export class PermissionDeniedError extends Error {
  readonly capability: string;
  readonly reason: string;
  readonly workspaceId?: string;
  readonly act?: string;

  constructor(capability: string, reason: string, workspaceId?: string, act?: string) {
    const where = workspaceId ? ` on ${workspaceId}` : '';
    super(`permission denied: ${act ?? capability}${where} (${reason})`);
    this.name = 'PermissionDeniedError';
    this.capability = capability;
    this.reason = reason;
    if (workspaceId !== undefined) this.workspaceId = workspaceId;
    if (act !== undefined) this.act = act;
  }
}

/** The identity a gate decision is made AS. */
export interface SyncGateSubject {
  readonly snapshot: IdentitySnapshot | null;
  readonly actorUserId: string;
  /** A peer a hub serves; `false` for the host's own person, calling from one of the host's own surfaces. */
  readonly peer: boolean;
}

/**
 * Judge one frame. A message type with no rule in {@link SYNC_GATE_RULES}
 * passes unjudged: the peer-driven mutation and presence channels ride
 * the inbound bridge's own gate.
 */
export function gateSyncDispatch(message: Record<string, unknown>, subject: SyncGateSubject): void {
  const type = message.type;
  if (typeof type !== 'string') return;
  const rule = SYNC_GATE_RULES.get(type);
  if (!rule) return;
  const ownPerson = subject.peer ? undefined : rule.ownPerson;
  if (ownPerson === 'not-asked') return;

  const workspaceId = rule.resolveWorkspaceId(message);
  if (workspaceId === undefined) {
    // No workspace context resolvable; handler will degrade (empty
    // list / no-op / throw on its own require). Skip the gate rather
    // than synthesize a deny that doesn't reflect a real privilege
    // decision.
    return;
  }

  const { decision, refused }: BatchVerdict =
    ownPerson === 'by-its-writes'
      ? judgeBatchByItsWrites(subject.snapshot, writesOfApply(message), priorHeldHere())
      : { decision: judgeSyncGateRule(rule, subject.snapshot, workspaceId) };
  const act = refused?.act ?? rule.act;
  const judgedOn = refused?.workspaceId ?? workspaceId;
  emitAuditEntry({
    actorUserId: subject.actorUserId,
    capability: rule.capability,
    ...(act ? { act } : {}),
    ...(judgedOn ? { workspaceId: judgedOn } : {}),
    decision,
  });
  if (!decision.allow) {
    throw new PermissionDeniedError(rule.capability, decision.reason ?? 'denied', judgedOn ?? undefined, refused?.act);
  }
}
