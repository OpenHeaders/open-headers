/**
 * An agent's tool call — one gate for every tool. The four tools that
 * name a capability of their own are the server's real definitions; a
 * tier's default is asked through a tool of that tier that names the
 * workspace and does nothing. The list's answer is read past its gate:
 * a row is its workspace's own.
 */

import { gateMcpToolCall, type McpPolicy } from '../../../../src/mcp/policy';
import type { McpToolDefinition, McpToolTier } from '../../../../src/mcp/registry';
import { createReadToolDefinitions } from '../../../../src/mcp/tools/read-tools';
import { createRuntimeToolDefinitions } from '../../../../src/mcp/tools/runtime-tools';
import { createSecretToolDefinitions } from '../../../../src/mcp/tools/secret-tools';
import type { Gate } from '../gate';
import { verdictOf, verdictWhen } from '../verdict';

const EVERY_TIER_ON: McpPolicy = { enabledTiers: new Set(['read', 'observe', 'write', 'execute', 'secrets']) };

function theServersTool(name: string): McpToolDefinition {
  const tool = [
    ...createReadToolDefinitions(),
    ...createRuntimeToolDefinitions(),
    ...createSecretToolDefinitions(),
  ].find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`the server defines no tool named ${name}`);
  return tool;
}

function aToolOfTier(tier: McpToolTier): McpToolDefinition {
  return {
    name: `matrix_${tier}`,
    title: 'Matrix',
    description: 'names its workspace and does nothing',
    inputSchema: { type: 'object', properties: {} },
    tier,
    resolveWorkspaceId: (args) => (typeof args.workspaceId === 'string' ? args.workspaceId : undefined),
    handler: async () => ({}),
  };
}

function call(tool: McpToolDefinition): Gate {
  return async (rig) =>
    verdictOf(
      await rig.judged(() =>
        gateMcpToolCall(tool, { workspaceId: rig.workspaceId }, EVERY_TIER_ON, {
          tokenId: 'device-matrix',
          userId: rig.userId,
        }),
      ),
    );
}

export const callAReadTool = call(theServersTool('rules_list'));
export const callAWriteTool = call(aToolOfTier('write'));
export const callAnExecuteTool = call(aToolOfTier('execute'));
export const callAnObserveTool = call(aToolOfTier('observe'));
export const listWorkspacesThroughAnAgent = call(theServersTool('workspaces_list'));
export const createAWorkspaceThroughAnAgent = call(theServersTool('workspaces_create'));
export const switchTheActiveWorkspaceThroughAnAgent = call(theServersTool('workspaces_switch'));
export const revealASecretThroughAnAgent = call(theServersTool('variables_reveal_secret'));

/** What the list answers past its gate: the rig's workspace is a row of it, or is not. */
export const beListedAWorkspaceThroughAnAgent: Gate = async (rig) => {
  const tool = theServersTool('workspaces_list');
  const caller = { tokenId: 'device-matrix', userId: rig.userId };
  const admitted = await gateMcpToolCall(tool, {}, EVERY_TIER_ON, caller).then(
    () => true,
    () => false,
  );
  if (!admitted) return verdictWhen(false);
  const listed = (await tool.handler({}, caller)) as { workspaces: readonly { id: string }[] };
  return verdictWhen(listed.workspaces.some((workspace) => workspace.id === rig.workspaceId));
};
