/**
 * The runs a person can stop (the workflow runs plan, Decisions log,
 * S45 and S57) — host-neutral: a run registers its stop hook under its
 * id while it goes, whatever started it — a press, a schedule's fire, an
 * agent's call — and the `stopLiveWorkflowRun` door fires it.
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

/** Stop a going run. `false` when no run by that id goes in this realm. */
export function stopWorkflowRun(runId: string): boolean {
  const onStop = stoppable.get(runId);
  if (onStop === undefined) return false;
  onStop();
  return true;
}

export function __resetStoppableRunsForTests(): void {
  stoppable.clear();
}
