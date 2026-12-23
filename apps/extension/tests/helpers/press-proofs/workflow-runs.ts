/**
 * The presses that move a workflow's runs: the run itself, and the pause
 * of its schedule.
 *
 * A run is no write a page sends. The host that ran it writes when the
 * run ends: the value it captured, and "published" on a draft variable
 * that value brought live — each built by one of core's builders. Here
 * the same two builders make those writes and a person sends them, so
 * the row is held to what a run leaves and the gate takes it from who
 * holds exactly the row.
 *
 * A Stop is no write at all: its control calls the host a run goes on,
 * by the run's id. The call is made here as the control makes it.
 */

import { hostBridge } from '@openheaders/core/bridge';
import { buildPutLiveValueBatch } from '@openheaders/core/sync-builders/mutations/live-value-mutations';
import { buildUpdateLiveVariableBatch } from '@openheaders/core/sync-builders/mutations/live-variable-mutations';
import { applySyncPayload } from '@openheaders/ui/shared/sync/apply-payload';
import { applyLiveWorkflowSchedulePause } from '@openheaders/ui/shared/sync/live-workflow-write-client';
import { aLiveVariableOf, aWorkflow } from './lists';
import { type CallsThatSendNothing, landed, type ProofSlice } from './proof';

export const WORKFLOW_RUN_PROOFS = {
  'workflow.run': async (page) => {
    const workflow = await aWorkflow(page.writeOptions());
    const variable = landed(await aLiveVariableOf(workflow.uid, page.writeOptions())).liveVariable;
    return async () => {
      const { context } = page.writeOptions();
      const captured = buildPutLiveValueBatch(
        {
          runKey: `${workflow.uid}::no-environment`,
          value: {
            workflowUid: workflow.uid,
            environmentId: null,
            stepCaptures: { [variable.stepId]: { [variable.captureName]: 'captured by the run' } },
            extractedAt: 1,
            expiresAt: null,
          },
        },
        context.next(),
      );
      await applySyncPayload({ batch: captured.batch });
      const broughtLive = buildUpdateLiveVariableBatch(variable.uid, { published: true }, context.next());
      await applySyncPayload({ batch: broughtLive.batch });
    };
  },
  'workflow.pause-schedule': async (page) => {
    const workflow = await aWorkflow(page.writeOptions());
    return async () => {
      await applyLiveWorkflowSchedulePause(workflow.uid, true, page.writeOptions());
      await applyLiveWorkflowSchedulePause(workflow.uid, false, page.writeOptions());
    };
  },
} satisfies ProofSlice;

export const WORKFLOW_STOP_CALLS: CallsThatSendNothing = {
  'workflow.stop': () => hostBridge.call('stopLiveWorkflowRun', { runId: 'run-of-no-one' }),
};
