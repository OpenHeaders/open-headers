/**
 * This worker's side of a workflow run that lives in the workbench page
 * (the workflow runs plan, Laws — "The run lives with its session"). The
 * page holds the runner, the window and the session; this worker runs
 * each `call` step through the adapter its own runs use, under the same
 * rate limit, and makes the one commit at the end. Nothing of the run is
 * kept here between two calls, so this worker going away costs the run
 * the call in flight and no more.
 *
 * A call tells the page when the rate limit holds it and when it is
 * about to leave, and waits for the page to note the leave before it
 * goes to the wire: what the page opens at the leave — an `expect`'s
 * window — is then open before anything can answer the call.
 *
 * The page ends a call by its id when the person stops the run: one that
 * waits on the rate limit is never sent, one on the wire is cut.
 *
 * The run's place is the page's to resolve. A call that names a backend
 * goes over that backend's transport, as a call of this worker's own
 * runs at that place does; one that names a place this worker has no
 * transport toward is refused, never sent from here instead.
 */

import type { BridgeRpcRequest, BridgeRpcResponse } from '@openheaders/core/bridge';
import { isCallStep, StepExecutionError } from '@openheaders/core/live';
import { WorkflowStepSchema } from '@openheaders/core/schemas';
import { getLiveWorkflowInWorkspace } from '@openheaders/oracle/live/live-workflow-store';
import { broadcast } from '@utils/bridge';
import * as v from 'valibot';
import { buildFetchAdapter, commitPageRun, placeTransportAt } from './live-chain-adapter';
import { settleLiveWorkflowRunByUser } from './live-refresh-scheduler';

/** How long the page has to note a call's leave before the call is given up, unsent. */
export const LEAVE_ACK_DEADLINE_MS = 2_000;

/** The calls that wait for their page to note the leave, by call id. */
const awaitingLeaveAck = new Map<string, () => void>();

function leaveNoted(callId: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    const deadline = setTimeout(() => {
      awaitingLeaveAck.delete(callId);
      reject(new Error('The page that runs this workflow did not answer, so the call was not sent.'));
    }, LEAVE_ACK_DEADLINE_MS);
    awaitingLeaveAck.set(callId, () => {
      clearTimeout(deadline);
      awaitingLeaveAck.delete(callId);
      resolve();
    });
    broadcast('liveWorkflowStepSignal', { callId, signal: 'leaving' });
  });
}

/** The page noted a call's leave. `false` when no call by that id waits. */
export function ackPageRunStepLeave(callId: string): boolean {
  const noted = awaitingLeaveAck.get(callId);
  if (noted === undefined) return false;
  noted();
  return true;
}

/** The calls that are going, each with the hook that ends it, by call id. */
const goingCalls = new Map<string, () => void>();

/** End a call of a run the person stopped. `false` when no call by that id is going. */
export function stopPageRunStep(callId: string): boolean {
  const end = goingCalls.get(callId);
  if (end === undefined) return false;
  end();
  return true;
}

export async function callPageRunStep(
  req: BridgeRpcRequest<'callLiveWorkflowStep'>,
): Promise<BridgeRpcResponse<'callLiveWorkflowStep'>> {
  const { callId, workspaceId, workflowUid, environmentId, executionPlace } = req;
  const step = v.safeParse(WorkflowStepSchema, req.step);
  if (!step.success || !isCallStep(step.output)) {
    return { success: false, error: 'The step handed over is not a valid call step.' };
  }
  const placeTransport =
    executionPlace !== undefined ? placeTransportAt(executionPlace.backendId, workspaceId) : undefined;
  if (placeTransport === null) {
    return { success: false, error: 'The call names a place this extension cannot send from.' };
  }
  const stepCaptures = new Map(
    Object.entries(req.stepCaptures).map(([stepId, captures]) => [stepId, new Map(Object.entries(captures))]),
  );
  let leaving: Promise<void> = Promise.resolve();
  const adapter = buildFetchAdapter(workspaceId, workflowUid, environmentId, () => leaving, placeTransport);
  const stopping = new AbortController();
  goingCalls.set(callId, () => stopping.abort());
  try {
    const response = await adapter.executeStep(
      step.output,
      stepCaptures,
      { workflowUid, workspaceId, environmentId },
      {
        onHeld: () => broadcast('liveWorkflowStepSignal', { callId, signal: 'held' }),
        onLeave: () => {
          leaving = leaveNoted(callId);
        },
        signal: stopping.signal,
      },
    );
    return { success: true, response };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : String(err),
      ...(err instanceof StepExecutionError ? { snapshot: err.snapshot } : {}),
    };
  } finally {
    goingCalls.delete(callId);
  }
}

/** The run's one commit, inside the second half of the press rule. Throws when the run did not pass. */
export function settlePageRun(req: BridgeRpcRequest<'commitLiveWorkflowRun'>): Promise<void> {
  const { workspaceId, workflowUid, environmentId, bypass, outcome } = req;
  return settleLiveWorkflowRunByUser(workspaceId, workflowUid, environmentId, async () => {
    const workflow = getLiveWorkflowInWorkspace(workflowUid, workspaceId);
    if (!workflow) throw new Error(`Workflow ${workflowUid} not found in workspace ${workspaceId}`);
    await commitPageRun({ workspaceId, workflow, environmentId, bypass, outcome });
  });
}
