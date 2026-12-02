/**
 * The runs a realm can stop: registered under their id with whose run
 * each is, stopped by id, and listed by workflow for a caller that
 * holds no id.
 */

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  __resetStoppableRunsForTests,
  type GoingWorkflowRun,
  goingRunsOfWorkflow,
  registerStoppableRun,
  stopWorkflowRun,
} from '../../src/live/workflow-run-stops';

function run(overrides: Partial<GoingWorkflowRun> = {}): GoingWorkflowRun {
  return {
    runId: 'run-1',
    workspaceId: 'ws-main',
    workflowUid: 'wfToken1',
    environmentId: null,
    trigger: 'schedule',
    ...overrides,
  };
}

afterEach(() => {
  __resetStoppableRunsForTests();
});

describe('the going runs of a realm', () => {
  it('a registered run is stopped by its id, once it is told', () => {
    const onStop = vi.fn();
    registerStoppableRun(run(), onStop);

    expect(stopWorkflowRun('run-1')).toBe(true);
    expect(onStop).toHaveBeenCalledTimes(1);
    expect(stopWorkflowRun('run-none')).toBe(false);
  });

  it('lists a workflow’s runs in the order they started, and no other workflow’s or workspace’s', () => {
    const first = run({ runId: 'run-fire' });
    const second = run({ runId: 'run-press', environmentId: 'env-stage', trigger: 'manual' });
    registerStoppableRun(first, vi.fn());
    registerStoppableRun(run({ runId: 'run-other-workflow', workflowUid: 'wfOther1' }), vi.fn());
    registerStoppableRun(run({ runId: 'run-other-workspace', workspaceId: 'ws-other' }), vi.fn());
    registerStoppableRun(second, vi.fn());

    expect(goingRunsOfWorkflow('ws-main', 'wfToken1')).toEqual([first, second]);
    expect(goingRunsOfWorkflow('ws-main', 'wfNone01')).toEqual([]);
  });

  it('a run that ended is neither listed nor stopped', () => {
    const onStop = vi.fn();
    const unregister = registerStoppableRun(run(), onStop);

    unregister();

    expect(goingRunsOfWorkflow('ws-main', 'wfToken1')).toEqual([]);
    expect(stopWorkflowRun('run-1')).toBe(false);
    expect(onStop).not.toHaveBeenCalled();
  });

  it('an ended run’s disposer leaves a later run of the same id in place', () => {
    const earlier = registerStoppableRun(run(), vi.fn());
    const later = vi.fn();
    registerStoppableRun(run({ trigger: 'agent' }), later);

    earlier();

    expect(goingRunsOfWorkflow('ws-main', 'wfToken1')).toEqual([run({ trigger: 'agent' })]);
    expect(stopWorkflowRun('run-1')).toBe(true);
    expect(later).toHaveBeenCalledTimes(1);
  });
});
