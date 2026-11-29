/**
 * The runs a person can stop (the workflow runs plan, Decisions log,
 * S45) — host-neutral: a run started by hand registers its stop hook
 * under its id while it goes, and the `stopLiveWorkflowRun` door fires
 * it. A scheduled fire and an agent's run register nothing, so their ids
 * stop nothing.
 */

const stoppable = new Map<string, () => void>();

/**
 * Register a going run's stop hook under its id. Returns the unregister
 * disposer — the door calls it when the run ends, on every path.
 */
export function registerStoppableRun(runId: string, onStop: () => void): () => void {
  stoppable.set(runId, onStop);
  return () => {
    if (stoppable.get(runId) === onStop) stoppable.delete(runId);
  };
}

/** Stop a going run. `false` when no run by that id can be stopped here — it ended, or it was not started by hand. */
export function stopWorkflowRun(runId: string): boolean {
  const onStop = stoppable.get(runId);
  if (onStop === undefined) return false;
  onStop();
  return true;
}

export function __resetStoppableRunsForTests(): void {
  stoppable.clear();
}
