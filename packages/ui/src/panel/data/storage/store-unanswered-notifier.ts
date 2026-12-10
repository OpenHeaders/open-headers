/**
 * Module-level note that a store of the page went unanswered: a list's
 * read through the store's frame got no answer, or a write through it
 * went nowhere. The frame is gone, or holds another origin by now — the
 * page's stores are no longer the ones listed.
 *
 * The note carries no data. The one consumer is the stores' listing
 * (`use-storage-scopes.ts`), which asks the page for its stores again
 * without waiting for its own cadence.
 */

const listeners = new Set<() => void>();

export function notifyStoreUnanswered(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch {
      // A listener crashing must not stop others.
    }
  }
}

export function subscribeStoreUnanswered(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
