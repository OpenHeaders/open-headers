/**
 * Workflow control MCP tools — what an agent does to a workflow without
 * editing it (the workflow runs plan, Decisions log, S57 and S82): pause
 * and resume its schedule, and stop its going runs.
 *
 * A pause is the workflow's own synced field, so the two tools that set
 * and lift it ride the same batch mint + apply pair as every write tool
 * and name their caller. A stop writes nothing: it fires the hooks this
 * host's going runs registered, the door a Workflow Status row's Stop
 * fires — so it reaches the runs that go here, whatever started them,
 * and none that goes in a connected browser.
 */

import { setLiveWorkflowField, unsetLiveWorkflowField } from '@openheaders/core/sync';
import type { LiveWorkflow } from '@openheaders/core/types';
import { goingRunsOfWorkflow, stopWorkflowRun } from '@openheaders/oracle/live/workflow-run-stops';
import type { McpToolDefinition } from '../registry';
import { STOPS_GOING_RUNS, writes } from '../tool-asks';
import {
  applyMcpMutation,
  findWorkflow,
  mintMcpContext,
  requireStringArg,
  requireWorkspace,
  resolveEnvironmentArg,
  resolveWorkspaceIdArg,
  WORKSPACE_ID_PROPERTY,
} from './common';

const WORKFLOW_UID_PROPERTY = {
  uid: { type: 'string', description: 'Workflow uid from workflows_list.' },
} as const;

function workflowRef(workflow: LiveWorkflow): { uid: string; name: string } {
  return { uid: workflow.uid, name: workflow.name };
}

export function createWorkflowControlToolDefinitions(): McpToolDefinition[] {
  const workspaceScoped: Pick<McpToolDefinition, 'tier' | 'resolveWorkspaceId'> = {
    tier: 'write',
    resolveWorkspaceId: resolveWorkspaceIdArg,
  };
  // A pause set and a pause lifted are the one field's write.
  const pausesTheSchedule = writes('workflow:pause');

  return [
    {
      name: 'workflows_pause',
      title: 'Pause workflow schedule',
      description:
        "Pause a live workflow's schedule: until workflows_resume, no device starts a run of it by itself — " +
        'not on its timer, and not after an edit. A run that is going is not cut (see workflows_stop), an ' +
        'explicit run (workflows_run) still runs, and its last value keeps feeding rules. The pause syncs ' +
        'with the workflow. Pausing a paused workflow changes nothing and keeps the time of the first pause.',
      inputSchema: {
        type: 'object',
        properties: { ...WORKFLOW_UID_PROPERTY, ...WORKSPACE_ID_PROPERTY },
        required: ['uid'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: pausesTheSchedule,
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const workflow = findWorkflow(workspaceId, requireStringArg(args, 'uid'));
        if (workflow.schedulePausedAt !== undefined) {
          return {
            workspaceId,
            workflow: workflowRef(workflow),
            paused: true,
            pausedAt: workflow.schedulePausedAt,
            changed: false,
          };
        }
        const pausedAt = Date.now();
        await applyMcpMutation(
          setLiveWorkflowField(mintMcpContext(workspaceId, caller), {
            workflowUid: workflow.uid,
            path: 'schedulePausedAt',
            value: pausedAt,
          }),
          caller,
        );
        return { workspaceId, workflow: workflowRef(workflow), paused: true, pausedAt, changed: true };
      },
    },
    {
      name: 'workflows_resume',
      title: 'Resume workflow schedule',
      description:
        "Resume a live workflow's paused schedule (workflows_pause): its devices start runs by themselves " +
        'again, and a run that came due while it was paused starts shortly. Resuming a workflow that is not ' +
        'paused changes nothing.',
      inputSchema: {
        type: 'object',
        properties: { ...WORKFLOW_UID_PROPERTY, ...WORKSPACE_ID_PROPERTY },
        required: ['uid'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: pausesTheSchedule,
      handler: async (args, caller) => {
        const workspaceId = requireWorkspace(args);
        const workflow = findWorkflow(workspaceId, requireStringArg(args, 'uid'));
        const changed = workflow.schedulePausedAt !== undefined;
        if (changed) {
          await applyMcpMutation(
            unsetLiveWorkflowField(mintMcpContext(workspaceId, caller), {
              workflowUid: workflow.uid,
              path: 'schedulePausedAt',
            }),
            caller,
          );
        }
        return { workspaceId, workflow: workflowRef(workflow), paused: false, changed };
      },
    },
    {
      name: 'workflows_stop',
      title: 'Stop workflow runs',
      description:
        'Stop the runs of a live workflow that are going on this host, whatever started them — a press in ' +
        'the app, the schedule, an agent. Each is cut at once and writes nothing; whoever started it is ' +
        'answered that it was stopped. Pass environmentId to stop the runs of that environment alone. Returns ' +
        'the runs it stopped — none when no run of the workflow is going here. A run going inside a ' +
        'connected browser is not on this host and is stopped from that browser. A stop holds nothing: the ' +
        'schedule starts the workflow again (see workflows_pause).',
      inputSchema: {
        type: 'object',
        properties: {
          ...WORKFLOW_UID_PROPERTY,
          environmentId: {
            type: 'string',
            description: 'Environment uid from environments_list — omit to stop the runs of every environment.',
          },
          ...WORKSPACE_ID_PROPERTY,
        },
        required: ['uid'],
        additionalProperties: false,
      },
      ...workspaceScoped,
      asks: STOPS_GOING_RUNS,
      handler: async (args) => {
        const workspaceId = requireWorkspace(args);
        const workflow = findWorkflow(workspaceId, requireStringArg(args, 'uid'));
        const going = goingRunsOfWorkflow(workspaceId, workflow.uid);
        const named = typeof args.environmentId === 'string' && args.environmentId.length > 0;
        const environmentId = named ? resolveEnvironmentArg(workspaceId, args) : null;
        const stoppedRuns = going
          .filter((run) => !named || run.environmentId === environmentId)
          .filter((run) => stopWorkflowRun(run.runId))
          .map((run) => ({
            runId: run.runId,
            environmentId: run.environmentId,
            ...(run.trigger !== undefined ? { trigger: run.trigger } : {}),
          }));
        return { workspaceId, workflow: workflowRef(workflow), stoppedRuns };
      },
    },
  ];
}
