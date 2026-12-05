/**
 * Spec Preview reveal intents — a spec's tab asks for the Spec Preview
 * window to be brought forward. The window follows the focused spec tab
 * by itself; the workbench shell only fronts it (terminal-reveal
 * posture — nothing to consume).
 */

const listeners = new Set<() => void>();

export function postSpecPreviewReveal(): void {
  for (const listener of listeners) listener();
}

/** Observe posts. Returns unsubscribe. */
export function subscribeSpecPreviewReveal(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
