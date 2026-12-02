/**
 * The live-workflow bridge routes — the ONE host-neutral answer every
 * host that runs a workflow in the realm of its stores gives for the
 * calls the workflow editor, its status strip, Workflow Status and the
 * Run view make (the workflow runs plan, Decisions log, S5): a run on a
 * person's press and its stop, the cache read, the circuit reset, and
 * what one step of a run produced.
 *
 * The press goes through the manual-refresh rule, whole, over the
 * runner the host hands in — this directory's `runWorkflowRefresh` bound
 * to the host's seam. A workbench surface names the workspace it shows;
 * a caller that names none means the active one.
 */

import type { BridgeRpcResponse } from '@openheaders/core/bridge';
import { generateUid } from '@openheaders/core/utils';
import { getActiveWorkspaceId } from '../../workspace/extension-workspace-store';
import { getWorkflowRunCache, listCachesForWorkflow, resetCircuitForRun } from '../live-cache-store';
import { ManualRunStopped, refreshWorkflowByUser } from '../manual-refresh';
import { getWorkflowRunProduct } from '../workflow-run-feed';
import { registerStoppableRun, stopWorkflowRun } from '../workflow-run-stops';
import type { WorkflowRefreshArgs, WorkflowRefreshResult, WorkflowRefreshStopped } from './run';

const LIVE_WORKFLOW_TYPES = new Set([
  'refreshLiveWorkflowNow',
  'stopLiveWorkflowRun',
  'getLiveCacheForWorkflow',
  'resetLiveWorkflowCircuit',
  'getLiveWorkflowRunProduct',
]);

export type LiveWorkflowRpcType =
  | 'refreshLiveWorkflowNow'
  | 'stopLiveWorkflowRun'
  | 'getLiveCacheForWorkflow'
  | 'resetLiveWorkflowCircuit'
  | 'getLiveWorkflowRunProduct';

/**
 * The host's runner — a failed run is a value, never a throw. `stop`
 * aborts when the person stops the run; a runner that ends its run on it
 * answers the run as stopped.
 */
export type LiveWorkflowRunner = (
  args: WorkflowRefreshArgs,
  stop: AbortSignal,
) => Promise<WorkflowRefreshResult | WorkflowRefreshStopped>;

export function isLiveWorkflowRpc(type: unknown): type is LiveWorkflowRpcType {
  return typeof type === 'string' && LIVE_WORKFLOW_TYPES.has(type);
}

function stringOf(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function workspaceOf(message: Record<string, unknown>): string {
  return typeof message.workspaceId === 'string' ? message.workspaceId : getActiveWorkspaceId();
}

function environmentOf(message: Record<string, unknown>): string | null {
  return typeof message.environmentId === 'string' ? message.environmentId : null;
}

export async function handleRefreshLiveWorkflowNow(
  message: Record<string, unknown>,
  runWorkflow: LiveWorkflowRunner,
): Promise<BridgeRpcResponse<'refreshLiveWorkflowNow'>> {
  const workflowUid = stringOf(message.workflowUid);
  const environmentId = environmentOf(message);
  const workspaceId = workspaceOf(message);
  // The run's id is the caller's, or minted here: its facts carry it, and its stop names it.
  const runId = typeof message.runId === 'string' ? message.runId : generateUid();
  const stopping = new AbortController();
  const stop = (): void => stopping.abort();
  const unregister = registerStoppableRun({ runId, workspaceId, workflowUid, environmentId, trigger: 'manual' }, stop);
  let thrown: string | null = null;
  try {
    await refreshWorkflowByUser(
      { workspaceId, workflowUid, environmentId, runId },
      {
        // The runner returns a failed run and a stopped one as values; the rule takes a throw for each.
        run: async (args) => {
          const result = await runWorkflow(args, stopping.signal);
          if (result.ok) return;
          if ('stopped' in result) throw new ManualRunStopped();
          throw new Error(result.message);
        },
      },
    );
  } catch (err) {
    // A stopped run wrote nothing and failed at nothing: there is no row and no error to answer with.
    if (err instanceof ManualRunStopped) return { success: false, stopped: true };
    thrown = err instanceof Error ? err.message : String(err);
  } finally {
    unregister();
  }
  // The cache row carries the failed step's own sentence where the run got that far.
  const run = await getWorkflowRunCache(workflowUid, environmentId, workspaceId);
  if (thrown !== null) return { success: false, error: run?.lastErrorMessage ?? thrown };
  if (run === null) return { success: false, error: `Workflow ${workflowUid} left no run to read` };
  return { success: true, run };
}

/** Stop a run a person started here, by its id. */
export function handleStopLiveWorkflowRun(message: Record<string, unknown>): BridgeRpcResponse<'stopLiveWorkflowRun'> {
  return { success: stopWorkflowRun(stringOf(message.runId)) };
}

export async function handleGetLiveCacheForWorkflow(
  message: Record<string, unknown>,
): Promise<BridgeRpcResponse<'getLiveCacheForWorkflow'>> {
  const workspaceId = typeof message.workspaceId === 'string' ? message.workspaceId : undefined;
  try {
    return { runs: await listCachesForWorkflow(stringOf(message.workflowUid), workspaceId) };
  } catch {
    return { runs: [] };
  }
}

export async function handleResetLiveWorkflowCircuit(
  message: Record<string, unknown>,
): Promise<BridgeRpcResponse<'resetLiveWorkflowCircuit'>> {
  try {
    await resetCircuitForRun(stringOf(message.workflowUid), environmentOf(message), workspaceOf(message));
    return { success: true };
  } catch (err) {
    return { success: false, error: err instanceof Error ? err.message : String(err) };
  }
}

export function handleGetLiveWorkflowRunProduct(
  message: Record<string, unknown>,
): BridgeRpcResponse<'getLiveWorkflowRunProduct'> {
  return { product: getWorkflowRunProduct(stringOf(message.runId), stringOf(message.stepId)) };
}

/** Route one bridge message over the host's runner; `undefined` when the type is not ours. */
export async function handleLiveWorkflowRpc(
  type: string,
  message: Record<string, unknown>,
  runWorkflow: LiveWorkflowRunner,
): Promise<unknown> {
  switch (type) {
    case 'refreshLiveWorkflowNow':
      return handleRefreshLiveWorkflowNow(message, runWorkflow);
    case 'stopLiveWorkflowRun':
      return handleStopLiveWorkflowRun(message);
    case 'getLiveCacheForWorkflow':
      return handleGetLiveCacheForWorkflow(message);
    case 'resetLiveWorkflowCircuit':
      return handleResetLiveWorkflowCircuit(message);
    case 'getLiveWorkflowRunProduct':
      return handleGetLiveWorkflowRunProduct(message);
    default:
      return undefined;
  }
}
