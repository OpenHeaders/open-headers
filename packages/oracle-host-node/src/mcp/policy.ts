/**
 * MCP policy gate — the per-call decision layer between the transport
 * and a tool handler.
 *
 * Two checks, in order:
 *
 *   1. Tier gate. The host controls which tool families are enabled
 *      (`read` rides the master switch; `observe` / `write` / `execute`
 *      / `secrets` are separate opt-ins). A disabled tier denies before
 *      any workspace context is even resolved. `execute` has the host
 *      send for its caller, so a call from another device asks the
 *      host's switch for other devices too — the one a peer's send asks
 *      (`daemon/peer-execute-opt-in.ts`), refused in that switch's own
 *      sentence. One reading ({@link familyRefusalFor}), the listing's too.
 *   2. What the tool asks. Same discipline as oracle's `gateDispatch`
 *      (the unified-oracle model §5.8): resolve the workspaceId(s) the
 *      tool acts on, ask the resolver everything the tool's definition
 *      names for this call ({@link McpToolAsk}) of the CALLING USER's
 *      snapshot, and emit an audit entry on every decision — under the
 *      ask's capability, with its act beside it. One ask not held
 *      refuses the call whole, before the handler runs. Where the host
 *      is the caller's own device for a workspace, an ask that names
 *      what stands in its place there is judged as that: what a
 *      person's own device does for them is outside the table of acts.
 *      The snapshot is re-resolved
 *      per call (`resolveDaemonPeerIdentitySnapshot`, never cached) so a
 *      grant or revocation bites in-flight clients on their very next
 *      call — the same freshness law the WS gates hold. The operator
 *      resolves to the registry snapshot; a directory user resolves to
 *      their own grants; unknown/deactivated resolves null ⇒ deny
 *      fail-closed.
 *      An unresolvable workspace (`undefined`) skips the check — the
 *      handler degrades on its own rather than the gate synthesizing a
 *      deny that reflects no real privilege decision.
 *
 * Denials throw {@link McpPermissionDeniedError}; the server layer
 * surfaces them as in-band tool errors so the agent reads the reason
 * (e.g. "enable Write access in Settings → MCP") instead of a bare
 * protocol failure.
 */

import {
  type CapabilityDecision,
  emitAuditEntry,
  hasAct,
  hasCapability,
  type IdentitySnapshot,
  isOwnDeviceFor,
  resolveDaemonPeerIdentitySnapshot,
} from '@openheaders/core/identity';
import { REMOTE_PEER_EXECUTE_DISABLED_MESSAGE } from '@openheaders/core/protocol';
import { permissionDeniedWords } from '@openheaders/oracle/sync/door/refusal';
import type { McpToolCallContext, McpToolDefinition, McpToolTier } from './registry';
import { asksOfCall, type McpAsk, type McpToolAsk } from './tool-asks';

export interface McpPolicy {
  /** Tool families the host currently allows. */
  readonly enabledTiers: ReadonlySet<McpToolTier>;
  /** Whether this host sends for a caller on another device — its switch for other devices, as a peer's send reads it. */
  readonly sendsForOtherDevices: boolean;
}

/**
 * A call refused for who makes it — by the gate, or by the door where a
 * tool's batch is applied (`applyMcpMutation`). One sentence either way,
 * the door's: a caller reads a refusal by its first words.
 */
export class McpPermissionDeniedError extends Error {
  readonly reason: string;

  constructor(message: string, reason: string) {
    super(message);
    this.name = 'McpPermissionDeniedError';
    this.reason = reason;
  }
}

const TIER_LABEL: Record<McpToolTier, string> = {
  read: 'Read',
  observe: 'Traffic observation',
  write: 'Write',
  execute: 'Execute',
  secrets: 'Secrets',
};

/**
 * Why a family is not this caller's to call, or `null` where it is: the
 * host has it off, or it is the family the host sends by, called from
 * another device while the host sends for none. No person is judged, so
 * nothing is audited.
 */
export function familyRefusalFor(
  tier: McpToolTier,
  policy: McpPolicy,
  caller: Pick<McpToolCallContext, 'offDevice'>,
): McpPermissionDeniedError | null {
  if (!policy.enabledTiers.has(tier)) {
    return new McpPermissionDeniedError(
      `${TIER_LABEL[tier]} tools are disabled on this host. Enable them in Open Headers → Settings → MCP.`,
      'tier-disabled',
    );
  }
  if (tier === 'execute' && caller.offDevice && !policy.sendsForOtherDevices) {
    return new McpPermissionDeniedError(REMOTE_PEER_EXECUTE_DISABLED_MESSAGE, 'other-devices-disabled');
  }
  return null;
}

/** What a tool's ask asks of this caller on this workspace: itself, or what stands in its place on their own device. */
function askedOf(snapshot: IdentitySnapshot | null, ask: McpToolAsk, workspaceId: string | null): McpAsk {
  if (ask.onTheirOwnDevice === undefined || snapshot === null || workspaceId === null) return ask;
  return isOwnDeviceFor(snapshot, workspaceId) ? ask.onTheirOwnDevice : ask;
}

/**
 * What the resolver answers one ask of a person, on a workspace or on
 * none: the act where the ask names one, its capability where it does
 * not. It audits nothing and refuses nothing — a call is judged by
 * {@link gateMcpToolCall} alone.
 */
export function decisionOf(
  snapshot: IdentitySnapshot | null,
  ask: McpAsk,
  workspaceId: string | null,
): CapabilityDecision {
  const where = workspaceId === null ? {} : { workspaceId };
  return ask.act === undefined ? hasCapability(snapshot, ask.capability, where) : hasAct(snapshot, ask.act, where);
}

/** One ask judged of the calling user, audited; a refusal throws, naming the ask's capability. */
function judge(
  snapshot: IdentitySnapshot | null,
  ask: McpAsk,
  workspaceId: string | null,
  ctx: McpToolCallContext,
): void {
  const decision = decisionOf(snapshot, ask, workspaceId);
  emitAuditEntry({
    actorUserId: ctx.userId,
    capability: ask.capability,
    ...(ask.act ? { act: ask.act } : {}),
    ...(workspaceId ? { workspaceId } : {}),
    decision,
  });
  if (!decision.allow) {
    const reason = decision.reason ?? 'denied';
    throw new McpPermissionDeniedError(permissionDeniedWords(ask.capability, reason, workspaceId ?? undefined), reason);
  }
}

/**
 * Gate a tool call as the calling user. Returns normally on allow;
 * throws {@link McpPermissionDeniedError} on deny.
 */
export async function gateMcpToolCall(
  tool: McpToolDefinition,
  args: Record<string, unknown>,
  policy: McpPolicy,
  ctx: McpToolCallContext,
): Promise<void> {
  const refused = familyRefusalFor(tool.tier, policy, ctx);
  if (refused !== null) throw refused;

  const resolved = tool.resolveWorkspaceId(args);
  if (resolved === undefined) return;
  const workspaceIds: readonly (string | null)[] =
    resolved === null ? [null] : typeof resolved === 'string' ? [resolved] : resolved;

  const asks = asksOfCall(tool.asks, args);
  // A call that asks nothing would be anyone's to make: a reading that names no ask is the tool's fault.
  if (asks.length === 0) throw new Error(`MCP tool asks nothing of this call: ${tool.name}`);

  const snapshot = await resolveDaemonPeerIdentitySnapshot(ctx.userId);
  for (const workspaceId of workspaceIds) {
    for (const ask of asks) judge(snapshot, askedOf(snapshot, ask, workspaceId), workspaceId, ctx);
  }
}
