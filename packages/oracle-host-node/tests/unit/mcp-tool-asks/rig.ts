/**
 * Test fixture — one host, one workspace and the server's own writing
 * tools over a real engine. The caller is the host's own person, seated
 * by what they hold on the workspace as where a back end speaks for it,
 * so a suite seats exactly a tool's list; the gate and the door judge
 * the same snapshot.
 *
 * A call is made as the server makes it: the tool's gate, then its
 * handler. Every batch it sends is kept with what core's mapping says it
 * asks, judged on what the engine held as it arrived.
 */

import {
  actsOfBatch,
  type BatchJudgement,
  clearIdentitySnapshot,
  installIdentitySnapshot,
  WORKSPACE_ACTS,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import { priorHeldBy } from '@openheaders/oracle/sync/door/prior';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  getOracleForWorkspace,
} from '@openheaders/oracle/sync/service';
import { vi } from 'vitest';
import { gateMcpToolCall, type McpPolicy } from '../../../src/mcp/policy';
import type { McpToolCallContext, McpToolDefinition } from '../../../src/mcp/registry';
import { createExecuteToolDefinitions } from '../../../src/mcp/tools/execute-tools';
import { createImportToolDefinitions } from '../../../src/mcp/tools/import-tools';
import { createRunToolDefinitions } from '../../../src/mcp/tools/run-tools';
import { createRuntimeToolDefinitions } from '../../../src/mcp/tools/runtime-tools';
import { createTrafficToolDefinitions } from '../../../src/mcp/tools/traffic-tools';
import { createWorkflowControlToolDefinitions } from '../../../src/mcp/tools/workflow-control-tools';
import { createWriteToolDefinitions } from '../../../src/mcp/tools/write-tools';
import { createHostStorageFake } from '../_host-storage-fake';
import { signInTheOperator } from '../_operators-token';
import { aTapWithOneExchange } from './a-tap-with-one-exchange';

const EVERY_FAMILY_ON: McpPolicy = { enabledTiers: new Set(['read', 'observe', 'write', 'execute', 'secrets']) };

/** One batch a tool's call sent: what the mapping says it asks, and whether the engine applied it. */
export interface SentBatch {
  readonly asks: BatchJudgement;
  readonly applied: boolean;
}

export interface ToolAsksRig {
  readonly workspaceId: string;
  /** The token every call is made with: it acts as the host's own person. */
  readonly caller: McpToolCallContext;
  /** Every batch the calls made through {@link ToolAsksRig.call} sent, in order. */
  readonly sent: readonly SentBatch[];
  /** Seat the caller as one who holds exactly `acts` on the workspace. */
  seat(acts: readonly WorkspaceAct[]): void;
  /** Make what a call stands on, as who holds every act; its batches are not kept. */
  make(tool: string, args: Record<string, unknown>): Promise<unknown>;
  /** Call a tool as the server does: its gate, then its handler. */
  call(tool: string, args: Record<string, unknown>): Promise<unknown>;
  shutDown(): void;
}

/**
 * The tools of the families that write and run, as the server defines
 * them. The host's own parts the run tools are made from are never
 * reached: no suite here runs one.
 */
export function theWritingAndRunningTools(): readonly McpToolDefinition[] {
  const runWorkflow = async () => ({ ok: true as const, skippedStepIds: [] });
  return [
    ...createWriteToolDefinitions(),
    ...createWorkflowControlToolDefinitions(),
    ...createImportToolDefinitions(),
    ...createRuntimeToolDefinitions(),
    ...createTrafficToolDefinitions({ tap: aTapWithOneExchange(), isObserveEnabled: () => true }),
    ...createExecuteToolDefinitions({
      transport: { send: () => Promise.reject(new Error('nothing is sent here')) },
      runWorkflow,
    }),
    ...createRunToolDefinitions({
      runSuite: async () => ({ scripts: { available: false }, items: [] }),
      runWorkflow,
    }),
  ];
}

export async function bootToolAsksRig(workspaceId: string): Promise<ToolAsksRig> {
  setHostLogger({ error() {}, warn() {}, info() {}, debug() {} });
  setHostStorage(createHostStorageFake());
  const operator = await signInTheOperator();
  const caller: McpToolCallContext = { tokenId: 'token-tool-asks', userId: operator.user.id };
  __initSyncServiceForTests(workspaceId);

  const engine = getOracleForWorkspace(workspaceId);
  if (!engine) throw new Error(`no engine for ${workspaceId}`);
  const sent: SentBatch[] = [];
  let kept = false;
  const apply = engine.apply.bind(engine);
  const spy = vi.spyOn(engine, 'apply').mockImplementation(async (batch, source) => {
    // Read before the engine takes the batch: a member the batch adds is not held yet, one it rewrites is.
    const asks = actsOfBatch(batch.mutations, priorHeldBy(engine));
    const result = await apply(batch, source);
    if (kept) sent.push({ asks, applied: result.ok });
    return result;
  });

  const tools = new Map(theWritingAndRunningTools().map((tool) => [tool.name, tool]));
  const theTool = (name: string): McpToolDefinition => {
    const tool = tools.get(name);
    if (!tool) throw new Error(`the server defines no writing tool named ${name}`);
    return tool;
  };
  const seat = (acts: readonly WorkspaceAct[]): void => {
    installIdentitySnapshot({
      record: operator,
      wras: [],
      saidActsByWorkspaceId: new Map([[workspaceId, new Set(acts)]]),
    });
  };

  return {
    workspaceId,
    caller,
    sent,
    seat,
    async make(name, args) {
      kept = false;
      seat(WORKSPACE_ACTS);
      return theTool(name).handler({ workspaceId, ...args }, caller);
    },
    async call(name, args) {
      kept = true;
      const tool = theTool(name);
      const named = { workspaceId, ...args };
      await gateMcpToolCall(tool, named, EVERY_FAMILY_ON, caller);
      return tool.handler(named, caller);
    },
    shutDown() {
      spy.mockRestore();
      disposeSyncService();
      clearIdentitySnapshot();
    },
  };
}
