/**
 * MCP policy gate — the per-call decision layer between the transport
 * and a tool handler.
 *
 * Two checks, in order:
 *
 *   1. Tier gate. The host controls which tool families are enabled
 *      (`read` rides the master switch; `observe` / `write` / `execute`
 *      / `secrets` are separate opt-ins). A disabled tier denies before
 *      any workspace context is even resolved.
 *   2. Capability gate. Same discipline as oracle's `gateDispatch`
 *      (the unified-oracle model §5.8): resolve the workspaceId(s) the
 *      tool acts on, consult {@link hasCapability} against the CALLING
 *      USER's snapshot, and emit an audit entry on every decision. The
 *      snapshot is re-resolved per call (`resolveDaemonPeerIdentitySnapshot`,
 *      never cached) so a grant or revocation bites in-flight clients on
 *      their very next call — the same freshness law the WS gates hold.
 *      The operator resolves to the registry snapshot (localAdmin ⇒
 *      allow-all); a directory user resolves to their own grants;
 *      unknown/deactivated resolves null ⇒ deny fail-closed.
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
  type Capability,
  emitAuditEntry,
  hasCapability,
  type IdentitySnapshot,
  resolveDaemonPeerIdentitySnapshot,
} from '@openheaders/core/identity';
import type { McpToolCallContext, McpToolDefinition, McpToolTier } from './registry';

export interface McpPolicy {
  /** Tool families the host currently allows. */
  readonly enabledTiers: ReadonlySet<McpToolTier>;
}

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
 * What reading observed traffic asks. The traffic is the host's, never a
 * workspace's: a source is armed, and read at a page, by who administers
 * the host (`oh.daemon.traffic.*`), and a tool's read asks the same.
 */
export const READS_OBSERVED_TRAFFIC: Capability = 'daemon.admin';

function defaultCapabilityForTier(tier: McpToolTier): Capability {
  if (tier === 'write' || tier === 'execute') return 'workspace.write';
  if (tier === 'observe') return READS_OBSERVED_TRAFFIC;
  return 'workspace.read';
}

/** One decision as the calling user, audited; a refusal throws. */
function judge(
  snapshot: IdentitySnapshot | null,
  capability: Capability,
  workspaceId: string | null,
  ctx: McpToolCallContext,
): void {
  const decision = hasCapability(snapshot, capability, workspaceId === null ? {} : { workspaceId });
  emitAuditEntry({
    actorUserId: ctx.userId,
    capability,
    ...(workspaceId ? { workspaceId } : {}),
    decision,
  });
  if (!decision.allow) {
    throw new McpPermissionDeniedError(
      `permission denied: ${capability}${workspaceId ? ` on ${workspaceId}` : ''} (${decision.reason ?? 'denied'})`,
      decision.reason ?? 'denied',
    );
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
  if (!policy.enabledTiers.has(tool.tier)) {
    throw new McpPermissionDeniedError(
      `${TIER_LABEL[tool.tier]} tools are disabled on this host. Enable them in Open Headers → Settings → MCP.`,
      'tier-disabled',
    );
  }

  const resolved = tool.resolveWorkspaceId(args);
  if (resolved === undefined) return;
  const workspaceIds: readonly (string | null)[] =
    resolved === null ? [null] : typeof resolved === 'string' ? [resolved] : resolved;

  const capability = tool.capability ?? defaultCapabilityForTier(tool.tier);
  const snapshot = await resolveDaemonPeerIdentitySnapshot(ctx.userId);
  for (const workspaceId of workspaceIds) judge(snapshot, capability, workspaceId, ctx);
}

/**
 * A right a tool's work asks beyond its gate's — a tool of one family
 * that also does what another family's gate guards. Judged as the gate
 * judges: the calling user, resolved for this call, audited.
 */
export async function assertCallerHolds(
  capability: Capability,
  ctx: McpToolCallContext,
  workspaceId: string,
): Promise<void> {
  judge(await resolveDaemonPeerIdentitySnapshot(ctx.userId), capability, workspaceId, ctx);
}
