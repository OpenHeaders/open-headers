/**
 * "Not accepted" reveal intents — the Show of a refusal a page told (the
 * Permissions plan, section 5).
 *
 * The teller posts the workspace whose list is asked for; the workbench
 * shell fronts the Activity window, and the mounted panel takes the
 * pending workspace exactly once, where it is the one the panel shows —
 * its "Not accepted" list opened. A post with no panel mounted parks
 * until the activation mounts one (the workflow-status-reveal posture).
 */

let pending: string | null = null;
const listeners = new Set<() => void>();

export function postNotAcceptedReveal(workspaceId: string): void {
  pending = workspaceId;
  for (const listener of listeners) listener();
}

/** Consume the pending intent (once) where it names `workspaceId`. */
export function takeNotAcceptedReveal(workspaceId: string): boolean {
  if (pending !== workspaceId) return false;
  pending = null;
  return true;
}

/** Observe posts — fired after the intent is parked. Returns unsubscribe. */
export function subscribeNotAcceptedReveal(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
