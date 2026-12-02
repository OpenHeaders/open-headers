/**
 * Pure-function tests for `graphPathOf`: a step's path is the step,
 * all it waits on and all that waits on it, with the lines among them —
 * on a workflow where `reboot` waits on `login` and `probe`, `status`
 * follows it, `metrics` waits on `health`, and `report` joins `status`
 * and `metrics`.
 */

import type { LiveWorkflow, WorkflowStep } from '@openheaders/core/types';
import { buildWorkflowGraphLayout } from '@openheaders/ui/workbench/components/live/graph-layout';
import { type GraphPath, graphPathOf } from '@openheaders/ui/workbench/components/live/graph-path';
import { describe, expect, it } from 'vitest';

const METRICS = { nodeWidth: 100, gap: 20, laneWidth: 10 };

function mkStep(id: string, dependsOn: string[]): WorkflowStep {
  return { uid: `stp${id.padEnd(5, 'x').slice(0, 5)}`, id, requestUid: 'req00000', captures: [], dependsOn };
}

function pathOf(steps: WorkflowStep[], stepId: string): GraphPath | null {
  const workflow: LiveWorkflow = {
    schemaVersion: 5,
    uid: 'wfabcdef',
    path: 'live-workflows/test-wfabcdef',
    name: 'test',
    steps,
    refresh: { kind: 'manual' },
    enabled: true,
  };
  return graphPathOf(buildWorkflowGraphLayout(workflow, METRICS).nodes, stepId);
}

const DEVICE = [
  mkStep('login', []),
  mkStep('probe', []),
  mkStep('health', []),
  mkStep('reboot', ['login', 'probe']),
  mkStep('metrics', ['health']),
  mkStep('status', ['reboot']),
  mkStep('report', ['status', 'metrics']),
];

const stepsOf = (path: GraphPath | null): string[] => [...(path?.steps ?? [])].sort();

describe('graphPathOf', () => {
  it('a first step: itself and all that waits on it, never the steps beside it', () => {
    const path = pathOf(DEVICE, 'login');
    expect(stepsOf(path)).toEqual(['login', 'reboot', 'report', 'status']);
    expect(path?.holdsLine('login', 'reboot')).toBe(true);
    expect(path?.holdsLine('status', 'report')).toBe(true);
    // `probe` shares a child with it, `metrics` a grandchild.
    expect(path?.holdsLine('probe', 'reboot')).toBe(false);
    expect(path?.holdsLine('metrics', 'report')).toBe(false);
  });

  it('a step in the middle: all it waits on, itself, all that waits on it', () => {
    const path = pathOf(DEVICE, 'reboot');
    expect(stepsOf(path)).toEqual(['login', 'probe', 'reboot', 'report', 'status']);
    expect(path?.holdsLine('probe', 'reboot')).toBe(true);
    expect(path?.holdsLine('reboot', 'status')).toBe(true);
    expect(path?.holdsLine('health', 'metrics')).toBe(false);
  });

  it('the last step: everything leads to it', () => {
    const path = pathOf(DEVICE, 'report');
    expect(stepsOf(path)).toEqual(DEVICE.map((step) => step.id).sort());
    expect(path?.holdsLine('health', 'metrics')).toBe(true);
    expect(path?.holdsLine('metrics', 'report')).toBe(true);
  });

  it('a line from a step above it straight to one below it passes it by', () => {
    const path = pathOf(
      [mkStep('first', []), mkStep('middle', ['first']), mkStep('last', ['first', 'middle'])],
      'middle',
    );
    expect(stepsOf(path)).toEqual(['first', 'last', 'middle']);
    expect(path?.holdsLine('first', 'middle')).toBe(true);
    expect(path?.holdsLine('middle', 'last')).toBe(true);
    expect(path?.holdsLine('first', 'last')).toBe(false);
  });

  it('a step the graph does not hold has no path', () => {
    expect(pathOf(DEVICE, 'gone')).toBeNull();
  });
});
