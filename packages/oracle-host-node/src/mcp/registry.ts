/**
 * MCP tool registry — the single record type every Open Headers MCP
 * tool is defined through. The registry derives everything downstream
 * from these records: `tools/list` payloads, the per-call policy gate,
 * and the audit emit. Tools never hand-roll transport or policy.
 *
 * Mirrors the `SyncGateRule` discipline in oracle's `sync-gate-rules.ts`: each
 * tool declares how to resolve the workspaceId it acts on (`null` =
 * workspace-less capability, `undefined` = no workspace resolvable;
 * the gate skips and the handler degrades on its own).
 */

import type { McpToolAsks } from './tool-asks';

/**
 * Policy tier a tool belongs to. Tiers gate tool families wholesale:
 * `read` ships enabled with the server; `observe` / `write` / `execute`
 * / `secrets` are separate opt-ins, each a switch of the host's. A token
 * carries no family of its own: past the switch, a call is judged by
 * what its tool asks of the person the token acts as. `execute` has the
 * host send, or answer, for its caller: called from another device it
 * asks the host's switch for other devices as well, the one a peer's
 * send asks.
 *
 * `observe` (the agent-traffic plan §4) gates live-traffic observation —
 * deliberately NOT `read`: a host with `read` on serves nothing of the
 * traffic surface, and its tools ask what the traffic's own channels
 * ask — administering the host, never a workspace's role.
 */
export type McpToolTier = 'read' | 'observe' | 'write' | 'execute' | 'secrets';

/**
 * `MutatorContext.surfaceId` every MCP-minted envelope carries. Hosts
 * key agent-surface behavior off it — notably the Activity Feed, which
 * classifies MCP mutations like peer-sourced ones (a local UI emit is
 * the user's own gesture; an agent's is worth surfacing + reverting).
 */
export const MCP_SURFACE_ID = 'mcp';

/** Identity of the daemon token that authenticated the calling client. */
export interface McpToolCallContext {
  readonly tokenId: string;
  readonly tokenLabel?: string;
  /** The user the token acts as (directory binding; unbound → the
   *  daemon operator). Resolved once per request at the auth gate. */
  readonly userId: string;
  /**
   * The caller sits on another device — the endpoint's word, read off
   * the address the call came from as the socket plane reads a peer's,
   * never an argument of the call.
   */
  readonly offDevice: boolean;
  /**
   * Per-call progress seat, present only when the calling request
   * carried the MCP progress opt-in (`_meta.progressToken`). Emits a
   * spec `notifications/progress` frame; fire-and-forget — emission
   * failure never fails the tool call. Tools that never stream simply
   * ignore it.
   */
  readonly progress?: (update: { progress: number; total?: number; message?: string }) => void;
  /**
   * Raw-projection flag for the observe-visibility seam
   * (the agent-traffic plan §11.5): a tool whose read projected RAW
   * values under the persistent unredacted grant calls this so the
   * call's Activity Feed entry carries the raw flag. The projection
   * layer decides raw vs redacted — this only reports what happened.
   */
  readonly markRawRead?: () => void;
  /**
   * Aborts when the caller goes away while the call is in flight — its
   * connection closed. A tool that runs something for the caller stops
   * it then; every other tool ignores it.
   */
  readonly signal?: AbortSignal;
}

export interface McpToolDefinition {
  /** MCP tool name — `domain_verb` (the MCP name charset disallows `.`). */
  readonly name: string;
  /** Human-readable display name (MCP `title` annotation). */
  readonly title: string;
  /** Agent-facing description — written for an LLM choosing among tools. */
  readonly description: string;
  /** JSON Schema for the tool's arguments. */
  readonly inputSchema: Record<string, unknown>;
  readonly tier: McpToolTier;
  /**
   * What the tool asks of its caller, each judged on every workspace
   * {@link resolveWorkspaceId} answers before the handler runs: every act
   * its batches may ask at the door, and the host's own word where it
   * reaches what is the host's. A tool whose arguments name what it does
   * holds a reading of them: it reads an argument as its handler does,
   * and a call it cannot read is refused as the handler refuses it.
   */
  readonly asks: McpToolAsks;
  /**
   * Resolve the workspaceId(s) the gate authorizes against — every
   * workspace the handler will touch, including the active-workspace
   * default the handler itself falls back to (a gate that resolves
   * narrower than the handler is a bypass). Return an array when the
   * tool reads more than one workspace (all must pass), `null` for
   * workspace-less capabilities, `undefined` when no workspace context
   * is resolvable (gate skips; the handler must then fail without
   * touching workspace state).
   */
  readonly resolveWorkspaceId: (args: Record<string, unknown>) => string | readonly string[] | null | undefined;
  /**
   * Execute the tool. Throw {@link McpToolInputError} for caller
   * mistakes (bad uid, unknown workspace) — the server surfaces those
   * as in-band tool errors the agent can read and correct.
   */
  readonly handler: (args: Record<string, unknown>, ctx: McpToolCallContext) => Promise<unknown>;
}

/**
 * Caller-correctable failure (unknown uid, malformed argument, no
 * active workspace). Surfaced to the MCP client as an `isError` tool
 * result — visible to the agent — rather than a protocol error.
 */
export class McpToolInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'McpToolInputError';
  }
}

export interface McpToolRegistry {
  list(): readonly McpToolDefinition[];
  get(name: string): McpToolDefinition | undefined;
}

export function createMcpToolRegistry(tools: readonly McpToolDefinition[]): McpToolRegistry {
  const byName = new Map<string, McpToolDefinition>();
  for (const tool of tools) {
    if (byName.has(tool.name)) {
      throw new Error(`duplicate MCP tool name: ${tool.name}`);
    }
    // The gate judges what a tool asks: one that asks nothing would be anyone's to call.
    // A reading of the arguments has no list to hold here: the gate holds each call's.
    if (typeof tool.asks !== 'function' && tool.asks.length === 0) {
      throw new Error(`MCP tool asks nothing of its caller: ${tool.name}`);
    }
    byName.set(tool.name, tool);
  }
  return {
    list: () => [...byName.values()],
    get: (name) => byName.get(name),
  };
}
