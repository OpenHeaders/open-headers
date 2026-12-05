/**
 * Terminal reveal intents — a surface that has opened a terminal tab of
 * its own (a spec's Lint panel running its line) asks for the Terminal
 * window to be brought forward. The tab is already made and active on
 * the terminal's registry; the workbench shell only fronts the window
 * (git-panel-reveal posture — nothing to consume).
 */

const listeners = new Set<() => void>();

export function postTerminalReveal(): void {
  for (const listener of listeners) listener();
}

/** Observe posts. Returns unsubscribe. */
export function subscribeTerminalReveal(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
