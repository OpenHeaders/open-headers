/**
 * Workflow Status reveal intents — a workflow header's "Stop in Workflow
 * Status", for a run its own button cannot stop (the workflow runs plan,
 * Decisions log, S58).
 *
 * The header posts the run's row; the workbench shell fronts the
 * Workflow Status tool window on it, and the mounted panel takes the
 * pending row exactly once — brought into view and lit. A post with no
 * panel mounted parks until the activation mounts one (the
 * traffic-storage-reveal posture).
 */

/** A Workflow Status row: one workflow in one environment. */
export interface WorkflowStatusRevealIntent {
  workflowUid: string;
  environmentId: string | null;
}

let pending: WorkflowStatusRevealIntent | null = null;
const listeners = new Set<() => void>();

export function postWorkflowStatusReveal(intent: WorkflowStatusRevealIntent): void {
  pending = intent;
  for (const listener of listeners) listener();
}

/** Consume the pending intent (once). */
export function takeWorkflowStatusReveal(): WorkflowStatusRevealIntent | null {
  const taken = pending;
  pending = null;
  return taken;
}

/** Observe posts — fired after the intent is parked. Returns unsubscribe. */
export function subscribeWorkflowStatusReveal(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
