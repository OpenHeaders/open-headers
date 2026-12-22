/**
 * A tab's site worker state changed. The pages that show it are told by a
 * broadcast, which does not reach the worker itself: what reads the state
 * there (the toolbar's count of the rules that apply) listens here.
 */

import { broadcast } from '@utils/bridge';

type Listener = (tabId: number) => void;

const listeners = new Set<Listener>();

export function onSiteWorkerStateChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function tellSiteWorkerStateChanged(tabId: number): void {
  broadcast('siteWorkerStateChanged', { tabId });
  for (const listener of listeners) listener(tabId);
}
