/**
 * The tools a caller is listed (the Permissions plan, section 2): every
 * tool of a family that is theirs to call — the host has it on, and
 * where they sit the host sends for them (`familyRefusalFor`) — less a
 * tool this caller can never call whatever workspace a call names.
 *
 * A tool is one they can never call where every call of it is asked
 * something that reads no workspace — what is the host's own: its
 * traffic, its vault, its active workspace and active environment; and
 * what is the server's: a new workspace — and they do not hold it. A
 * tool whose asks all read a workspace stays, whoever lists: what a call
 * of it is answered turns on the workspace it names. So does a tool
 * whose asks are a reading of a call's arguments: it has no list before
 * a call. An ask of some calls alone drops no tool: a call without the
 * argument is not asked it.
 *
 * The caller's standing is resolved per listing, never cached, as the
 * gate resolves it per call: a grant given while a client is connected
 * shows at its next listing.
 *
 * A listing offers. It judges no call and audits nothing: the gate stays
 * the one judge of a call (`gateMcpToolCall`).
 */

import {
  type IdentitySnapshot,
  isJudgedOnAWorkspace,
  isServerAct,
  resolveDaemonPeerIdentitySnapshot,
} from '@openheaders/core/identity';
import { decisionOf, familyRefusalFor, type McpPolicy } from './policy';
import type { McpToolCallContext, McpToolDefinition } from './registry';
import { isAskedOfEveryCall, type McpAsk } from './tool-asks';

/** Does an ask read the workspace it is asked on: a workspace's act — never the server's — or a capability judged on one. */
function readsAWorkspace(ask: McpAsk): boolean {
  return ask.act === undefined ? isJudgedOnAWorkspace(ask.capability) : !isServerAct(ask.act);
}

/** Is the tool one this person can never call, whatever workspace a call names. */
function isNeverTheirs(tool: McpToolDefinition, snapshot: IdentitySnapshot | null): boolean {
  if (typeof tool.asks === 'function') return false;
  return tool.asks.some(
    (ask) => isAskedOfEveryCall(ask) && !readsAWorkspace(ask) && !decisionOf(snapshot, ask, null).allow,
  );
}

/** The tools of `tools` the calling user is listed, in their order. */
export async function listMcpToolsFor(
  tools: readonly McpToolDefinition[],
  policy: McpPolicy,
  ctx: McpToolCallContext,
): Promise<readonly McpToolDefinition[]> {
  const snapshot = await resolveDaemonPeerIdentitySnapshot(ctx.userId);
  return tools.filter((tool) => familyRefusalFor(tool.tier, policy, ctx) === null && !isNeverTheirs(tool, snapshot));
}
