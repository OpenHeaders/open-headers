/**
 * The runs a person can stop (the workflow runs plan, Decisions log,
 * S45, S57 and S82) — host-neutral: a run registers its stop hook under
 * its id while it goes, whatever started it — a press, a schedule's
 * fire, an agent's call — and says whose run it is. The
 * `stopLiveWorkflowRun` door fires a hook by its run's id; a caller that
 * holds no id asks for a workflow's going runs first.
 */

import type { RunTrigger } from '@openheaders/core/live';

/** A run that goes in this realm, as its starter registered it. */
export interface GoingWorkflowRun {
  runId: string;
  workspaceId: string;
  workflowUid: string;
  /** `null` = "No environment". */
  environmentId: string | null;
  /** What started it — absent where its starter does not say, as on the run's first fact. */
  trigger?: RunTrigger;
}

interface StoppableRun {
  run: GoingWorkflowRun;
  onStop: () => void;
}

const stoppable = new Map<string, StoppableRun>();

/**
 * Register a going run's stop hook under its id. Returns the unregister
 * disposer — the door calls it when the run ends, on every path.
 */
export function registerStoppableRun(run: GoingWorkflowRun, onStop: () => void): () => void {
  stoppable.set(run.runId, { run, onStop });
  return () => {
    if (stoppable.get(run.runId)?.onStop === onStop) stoppable.delete(run.runId);
  };
}

/** Stop a going run. `false` when no run by that id goes in this realm. */
export function stopWorkflowRun(runId: string): boolean {
  const entry = stoppable.get(runId);
  if (entry === undefined) return false;
  entry.onStop();
  return true;
}

/** The runs of one workflow that go in this realm, in the order they started. */
export function goingRunsOfWorkflow(workspaceId: string, workflowUid: string): GoingWorkflowRun[] {
  return [...stoppable.values()]
    .map((entry) => entry.run)
    .filter((run) => run.workspaceId === workspaceId && run.workflowUid === workflowUid);
}

export function __resetStoppableRunsForTests(): void {
  stoppable.clear();
}
