/**
 * The Workflows list's rows: a row a `LiveWorkflow` — the chain, the
 * extraction rules and the refresh schedule that produce the values of
 * `{{live.NAME}}` references. A row carries the workflow, how its last
 * run went in the active environment, how many variables are bound to
 * it, and the marks the sets say of it.
 */

import type { LiveWorkflow } from '@openheaders/core/types';
import type { TreeRow } from '../../rows/tree-row';

export const WORKFLOWS_TREE = 'workflows';

export interface LiveCache {
  environmentId: string | null;
  consecutiveFailures: number;
  lastExtractorOk: boolean;
}

/** How the last run went: the dot's tone. */
export type WorkflowHealth = 'green' | 'yellow' | 'red' | 'idle';

export interface WorkflowsRow extends TreeRow {
  readonly tree: typeof WORKFLOWS_TREE;
  readonly of: {
    readonly workflow: LiveWorkflow;
    readonly health: WorkflowHealth;
    /** The live variables bound to the workflow. */
    readonly boundCount: number;
    readonly dirty: boolean;
    /** The workflow is among those whose step templates do not resolve. */
    readonly unresolvable: boolean;
  };
}

export function isWorkflowsRow(row: TreeRow): row is WorkflowsRow {
  return row.tree === WORKFLOWS_TREE;
}

export interface WorkflowRowsInput {
  liveWorkflows: readonly LiveWorkflow[];
  liveVariables: readonly { workflowUid: string }[];
  liveCaches: Record<string, LiveCache[] | undefined>;
  activeEnvironmentId: string | null;
  dirtyWorkflowUids: ReadonlySet<string> | undefined;
  unresolvableWorkflowUids: ReadonlySet<string> | undefined;
  lowerFilter: string;
}

const NO_RUNS: LiveCache[] = [];

function healthOf(runs: readonly LiveCache[], activeEnvironmentId: string | null): WorkflowHealth {
  const run =
    runs.find((r) => r.environmentId === activeEnvironmentId) ?? runs.find((r) => r.environmentId === null) ?? runs[0];
  if (run === undefined) return 'idle';
  if (run.consecutiveFailures >= 5) return 'red';
  return run.consecutiveFailures >= 1 || !run.lastExtractorOk ? 'yellow' : 'green';
}

export function workflowRows(input: WorkflowRowsInput): WorkflowsRow[] {
  const bound = new Map<string, number>();
  for (const variable of input.liveVariables) {
    bound.set(variable.workflowUid, (bound.get(variable.workflowUid) ?? 0) + 1);
  }

  const rows: WorkflowsRow[] = [];
  for (const workflow of input.liveWorkflows) {
    if (input.lowerFilter && !workflow.name.toLowerCase().includes(input.lowerFilter)) continue;
    rows.push({
      id: `workflow-${workflow.uid}`,
      tree: WORKFLOWS_TREE,
      kind: 'leaf',
      label: workflow.name,
      depth: 0,
      expandable: false,
      of: {
        workflow,
        health: healthOf(input.liveCaches[workflow.uid] ?? NO_RUNS, input.activeEnvironmentId),
        boundCount: bound.get(workflow.uid) ?? 0,
        dirty: input.dirtyWorkflowUids?.has(workflow.uid) ?? false,
        unresolvable: input.unresolvableWorkflowUids?.has(workflow.uid) ?? false,
      },
    });
  }
  return rows;
}
