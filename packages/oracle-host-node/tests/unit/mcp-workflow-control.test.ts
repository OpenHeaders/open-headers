/**
 * An agent's control of a workflow it does not edit: pause and resume of
 * its schedule, and the stop of its going runs. Handlers run against the
 * real sync service (in-memory persistence) and the real registry of
 * going runs; a pause is read off the workflow as the engine reads it.
 */

import { isWorkflowSchedulePaused } from '@openheaders/core/live';
import { setHostLogger } from '@openheaders/core/logger';
import { setHostStorage } from '@openheaders/core/storage';
import { LIVE_WORKFLOW_ENTITY_TYPE } from '@openheaders/core/sync';
import type { LiveWorkflow } from '@openheaders/core/types';
import { logger as consoleLogger } from '@openheaders/core/utils';
import { __resetStoppableRunsForTests, registerStoppableRun } from '@openheaders/oracle/live/workflow-run-stops';
import {
  __initSyncServiceForTests,
  dispose as disposeSyncService,
  getOracleForCurrentWorkspace,
  snapshotLiveWorkflowPostStates,
} from '@openheaders/oracle/sync/service';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { McpToolCallContext, McpToolDefinition } from '../../src/mcp/registry';
import { createReadToolDefinitions } from '../../src/mcp/tools/read-tools';
import { createWorkflowControlToolDefinitions } from '../../src/mcp/tools/workflow-control-tools';
import { createWriteToolDefinitions } from '../../src/mcp/tools/write-tools';
import { createHostStorageFake } from './_host-storage-fake';
import { anAgentOfAnEditor, anAgentOfTheOperator } from './_operators-token';

const wsId = 'ws-mcp-workflow-control';
let JOHN: McpToolCallContext;
let JANE: McpToolCallContext;

const tools = new Map<string, McpToolDefinition>(
  [...createReadToolDefinitions(), ...createWriteToolDefinitions(), ...createWorkflowControlToolDefinitions()].map(
    (t) => [t.name, t],
  ),
);

function call(name: string, args: Record<string, unknown>, caller: McpToolCallContext = JOHN): Promise<unknown> {
  const tool = tools.get(name);
  if (!tool) throw new Error(`missing tool ${name}`);
  return tool.handler({ workspaceId: wsId, ...args }, caller);
}

async function saveWorkflow(refresh: LiveWorkflow['refresh']): Promise<string> {
  const request = (await call('requests_save', {
    request: { name: 'Token source', url: 'https://api.openheaders.io/token' },
  })) as { request: { uid: string } };
  const saved = (await call('workflows_save', {
    workflow: {
      name: 'Token',
      refresh,
      steps: [
        {
          id: 'login',
          requestUid: request.request.uid,
          captures: [{ name: 'token', extractor: { kind: 'whole-body' } }],
        },
      ],
    },
  })) as { workflow: { uid: string } };
  return saved.workflow.uid;
}

function stored(uid: string): LiveWorkflow {
  const match = snapshotLiveWorkflowPostStates(wsId).find((ps) => ps.workflow.uid === uid);
  if (!match) throw new Error(`no workflow ${uid}`);
  return match.workflow;
}

function pauseAuthor(uid: string): string | undefined {
  return getOracleForCurrentWorkspace()?.materializeOne(LIVE_WORKFLOW_ENTITY_TYPE, uid)?.fieldAuthors?.schedulePausedAt;
}

async function listedRow(uid: string): Promise<Record<string, unknown>> {
  const listed = (await call('workflows_list', {})) as { workflows: Array<Record<string, unknown>> };
  const row = listed.workflows.find((wf) => wf.uid === uid);
  if (!row) throw new Error(`workflow ${uid} is not listed`);
  return row;
}

beforeEach(async () => {
  setHostLogger(consoleLogger);
  setHostStorage(createHostStorageFake());
  JOHN = await anAgentOfTheOperator();
  JANE = await anAgentOfAnEditor('Jane Doe', wsId);
  __initSyncServiceForTests(wsId);
});

afterEach(() => {
  __resetStoppableRunsForTests();
  disposeSyncService();
});

describe('workflows_pause and workflows_resume', () => {
  it('pause writes the one time the engine reads, names its caller, and the list says it', async () => {
    const uid = await saveWorkflow({ kind: 'interval', seconds: 30 });
    expect(await listedRow(uid)).not.toHaveProperty('schedulePausedAt');

    const before = Date.now();
    const result = (await call('workflows_pause', { uid }, JANE)) as Record<string, unknown>;

    const pausedAt = stored(uid).schedulePausedAt;
    expect(pausedAt).toBeGreaterThanOrEqual(before);
    expect(isWorkflowSchedulePaused(stored(uid))).toBe(true);
    expect(result).toEqual({
      workspaceId: wsId,
      workflow: { uid, name: 'Token' },
      paused: true,
      pausedAt,
      changed: true,
    });
    expect(pauseAuthor(uid)).toBe(JANE.userId);
    expect((await listedRow(uid)).schedulePausedAt).toBe(pausedAt);
  });

  it('pausing a paused workflow writes nothing: the first time and its author stand', async () => {
    const uid = await saveWorkflow({ kind: 'interval', seconds: 30 });
    const first = (await call('workflows_pause', { uid }, JOHN)) as { pausedAt: number };

    const again = (await call('workflows_pause', { uid }, JANE)) as Record<string, unknown>;

    expect(again).toMatchObject({ paused: true, pausedAt: first.pausedAt, changed: false });
    expect(stored(uid).schedulePausedAt).toBe(first.pausedAt);
    expect(pauseAuthor(uid)).toBe(JOHN.userId);
  });

  it('resume takes the pause off, and resuming again changes nothing', async () => {
    const uid = await saveWorkflow({ kind: 'interval', seconds: 30 });
    await call('workflows_pause', { uid });

    const resumed = await call('workflows_resume', { uid }, JANE);

    expect(resumed).toEqual({ workspaceId: wsId, workflow: { uid, name: 'Token' }, paused: false, changed: true });
    expect(stored(uid)).not.toHaveProperty('schedulePausedAt');
    expect(isWorkflowSchedulePaused(stored(uid))).toBe(false);
    expect(await listedRow(uid)).not.toHaveProperty('schedulePausedAt');

    expect(await call('workflows_resume', { uid })).toMatchObject({ paused: false, changed: false });
  });

  it('a workflow whose schedule is Manual is paused as any other', async () => {
    const uid = await saveWorkflow({ kind: 'manual' });

    expect(await call('workflows_pause', { uid })).toMatchObject({ paused: true, changed: true });
    expect(isWorkflowSchedulePaused(stored(uid))).toBe(true);
  });

  it('a workflow this host does not hold is refused by name', async () => {
    await expect(call('workflows_pause', { uid: 'missing1' })).rejects.toThrow(/no workflow with uid 'missing1'/);
    await expect(call('workflows_resume', { uid: 'missing1' })).rejects.toThrow(/no workflow with uid 'missing1'/);
  });
});

describe('workflows_save and a pause', () => {
  it('refuses the pause as a field of a new workflow or of a patch', async () => {
    const uid = await saveWorkflow({ kind: 'interval', seconds: 30 });

    await expect(call('workflows_save', { uid, workflow: { schedulePausedAt: 1 } })).rejects.toThrow(/workflows_pause/);
    await expect(
      call('workflows_save', { workflow: { name: 'Paused at birth', steps: [], schedulePausedAt: 1 } }),
    ).rejects.toThrow(/workflows_pause/);
    expect(stored(uid)).not.toHaveProperty('schedulePausedAt');
  });

  it('a patch of a paused workflow leaves it paused', async () => {
    const uid = await saveWorkflow({ kind: 'interval', seconds: 30 });
    const { pausedAt } = (await call('workflows_pause', { uid })) as { pausedAt: number };

    await call('workflows_save', { uid, workflow: { name: 'Token, renamed' } });

    expect(stored(uid).name).toBe('Token, renamed');
    expect(stored(uid).schedulePausedAt).toBe(pausedAt);
  });
});

describe('workflows_stop', () => {
  it('stops every going run of the workflow on this host, whatever started it, and no other workflow’s', async () => {
    const uid = await saveWorkflow({ kind: 'interval', seconds: 30 });
    const fire = vi.fn();
    const press = vi.fn();
    const other = vi.fn();
    registerStoppableRun(
      { runId: 'run-fire', workspaceId: wsId, workflowUid: uid, environmentId: null, trigger: 'schedule' },
      fire,
    );
    registerStoppableRun(
      { runId: 'run-press', workspaceId: wsId, workflowUid: uid, environmentId: 'env-stage', trigger: 'manual' },
      press,
    );
    registerStoppableRun(
      { runId: 'run-other', workspaceId: wsId, workflowUid: 'another1', environmentId: null, trigger: 'agent' },
      other,
    );

    const result = await call('workflows_stop', { uid });

    expect(result).toEqual({
      workspaceId: wsId,
      workflow: { uid, name: 'Token' },
      stoppedRuns: [
        { runId: 'run-fire', environmentId: null, trigger: 'schedule' },
        { runId: 'run-press', environmentId: 'env-stage', trigger: 'manual' },
      ],
    });
    expect(fire).toHaveBeenCalledTimes(1);
    expect(press).toHaveBeenCalledTimes(1);
    expect(other).not.toHaveBeenCalled();
  });

  it('with an environment named, stops that environment’s runs alone', async () => {
    const uid = await saveWorkflow({ kind: 'interval', seconds: 30 });
    const created = (await call('environments_create', { name: 'Staging' })) as { environment: { uid: string } };
    const stagingId = created.environment.uid;
    const staging = vi.fn();
    const none = vi.fn();
    registerStoppableRun(
      { runId: 'run-staging', workspaceId: wsId, workflowUid: uid, environmentId: stagingId, trigger: 'agent' },
      staging,
    );
    registerStoppableRun(
      { runId: 'run-none', workspaceId: wsId, workflowUid: uid, environmentId: null, trigger: 'schedule' },
      none,
    );

    const result = (await call('workflows_stop', { uid, environmentId: stagingId })) as { stoppedRuns: unknown[] };

    expect(result.stoppedRuns).toEqual([{ runId: 'run-staging', environmentId: stagingId, trigger: 'agent' }]);
    expect(staging).toHaveBeenCalledTimes(1);
    expect(none).not.toHaveBeenCalled();
  });

  it('an environment the workspace does not hold is refused, and nothing is stopped', async () => {
    const uid = await saveWorkflow({ kind: 'interval', seconds: 30 });
    const going = vi.fn();
    registerStoppableRun(
      { runId: 'run-going', workspaceId: wsId, workflowUid: uid, environmentId: null, trigger: 'schedule' },
      going,
    );

    await expect(call('workflows_stop', { uid, environmentId: 'missing1' })).rejects.toThrow(
      /no environment with uid 'missing1'/,
    );
    expect(going).not.toHaveBeenCalled();
  });

  it('answers no run where none is going, and a run that ended is not one', async () => {
    const uid = await saveWorkflow({ kind: 'interval', seconds: 30 });
    const ended = vi.fn();
    const unregister = registerStoppableRun(
      { runId: 'run-ended', workspaceId: wsId, workflowUid: uid, environmentId: null, trigger: 'schedule' },
      ended,
    );
    unregister();

    expect(await call('workflows_stop', { uid })).toEqual({
      workspaceId: wsId,
      workflow: { uid, name: 'Token' },
      stoppedRuns: [],
    });
    expect(ended).not.toHaveBeenCalled();
  });
});
