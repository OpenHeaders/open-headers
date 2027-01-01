/**
 * An agent's tool call — one gate for every tool, each asked what its own
 * definition names. The tools are the server's real definitions but one:
 * the family that reads the host's traffic is made from the traffic's tap,
 * and is asked through a tool that names the family's ask, names the
 * workspace and does nothing. The tools that send and run are made from a
 * host's own parts too — a transport, a runner — which a gate never
 * reaches. The list's answer is read past its gate: a row is its
 * workspace's own.
 */

import { gateMcpToolCall, type McpPolicy } from '../../../../src/mcp/policy';
import type { McpToolDefinition, McpToolTier } from '../../../../src/mcp/registry';
import { type McpToolAsk, READS_OBSERVED_TRAFFIC } from '../../../../src/mcp/tool-asks';
import { createExecuteToolDefinitions } from '../../../../src/mcp/tools/execute-tools';
import { createReadToolDefinitions } from '../../../../src/mcp/tools/read-tools';
import { createRuntimeToolDefinitions } from '../../../../src/mcp/tools/runtime-tools';
import { createSecretToolDefinitions } from '../../../../src/mcp/tools/secret-tools';
import { createWriteToolDefinitions } from '../../../../src/mcp/tools/write-tools';
import type { Gate } from '../gate';
import { verdictOf, verdictWhen } from '../verdict';

const EVERY_TIER_ON: McpPolicy = {
  enabledTiers: new Set(['read', 'observe', 'write', 'execute', 'secrets']),
  sendsForOtherDevices: false,
};

function theServersTool(name: string): McpToolDefinition {
  const tool = [
    ...createReadToolDefinitions(),
    ...createWriteToolDefinitions(),
    ...createRuntimeToolDefinitions(),
    ...createSecretToolDefinitions(),
    ...createExecuteToolDefinitions({
      transport: { send: () => Promise.reject(new Error('the gate reaches no transport')) },
      runWorkflow: () => Promise.reject(new Error('the gate reaches no runner')),
    }),
  ].find((candidate) => candidate.name === name);
  if (!tool) throw new Error(`the server defines no tool named ${name}`);
  return tool;
}

function aToolOfAFamily(tier: McpToolTier, asks: readonly McpToolAsk[]): McpToolDefinition {
  return {
    name: `matrix_${tier}`,
    title: 'Matrix',
    description: 'names its workspace and does nothing',
    inputSchema: { type: 'object', properties: {} },
    tier,
    asks,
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
          offDevice: false,
        }),
      ),
    );
}

export const callAReadTool = call(theServersTool('rules_list'));
export const callAWriteTool = call(theServersTool('rules_create'));
export const sendARequestThroughAnAgent = call(theServersTool('requests_send'));
export const getATokenThroughAnAgent = call(theServersTool('requests_authorize'));
export const runAWorkflowThroughAnAgent = call(theServersTool('workflows_run'));
export const callAnObserveTool = call(aToolOfAFamily('observe', READS_OBSERVED_TRAFFIC));
export const listWorkspacesThroughAnAgent = call(theServersTool('workspaces_list'));
export const createAWorkspaceThroughAnAgent = call(theServersTool('workspaces_create'));
export const switchTheActiveWorkspaceThroughAnAgent = call(theServersTool('workspaces_switch'));
export const switchTheActiveEnvironmentThroughAnAgent = call(theServersTool('environments_switch'));
export const revealASecretThroughAnAgent = call(theServersTool('variables_reveal_secret'));

/** What the list answers past its gate: the rig's workspace is a row of it, or is not. */
export const beListedAWorkspaceThroughAnAgent: Gate = async (rig) => {
  const tool = theServersTool('workspaces_list');
  const caller = { tokenId: 'device-matrix', userId: rig.userId, offDevice: false };
  const admitted = await gateMcpToolCall(tool, {}, EVERY_TIER_ON, caller).then(
    () => true,
    () => false,
  );
  if (!admitted) return verdictWhen(false);
  const listed = (await tool.handler({}, caller)) as { workspaces: readonly { id: string }[] };
  return verdictWhen(listed.workspaces.some((workspace) => workspace.id === rig.workspaceId));
};
