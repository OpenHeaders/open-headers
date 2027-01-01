/**
 * Spec-open intents — a request's tab that shows the spec it links asks
 * for that spec's own tab (the spec box's "Open specification"). The box
 * posts the spec; the workbench shell opens its tab (the
 * specs-section-reveal posture — the shell only navigates).
 */

type Listener = (specUid: string, specName: string) => void;

const listeners = new Set<Listener>();

export function postSpecOpen(specUid: string, specName: string): void {
  for (const listener of listeners) listener(specUid, specName);
}

/** Observe posts. Returns unsubscribe. */
export function subscribeSpecOpen(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
