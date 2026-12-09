/**
 * The page's one subscription to the host's `scopeRemade` word.
 *
 * A re-made engine announces no envelope, so every mirror of that scope
 * reads its snapshot again. The mirrors of a page share this single
 * bridge subscription instead of holding one each — on a browser host a
 * bridge subscription is a listener that runs for every runtime message
 * — and the word is handed on by scope, to that scope's mirrors alone.
 */

import { hostBridge } from '@openheaders/core/bridge';

export type ScopeRemadeListener = () => void;

const listenersByScope = new Map<string, Set<ScopeRemadeListener>>();
let unsubscribeBridge: (() => void) | null = null;

/**
 * Call `listener` each time the host says the engine of `workspaceId` (a
 * workspace's id or the global scope's) was re-made. The bridge is
 * subscribed with the first listener and released with the last.
 * Returns an unsubscribe.
 */
export function onScopeRemade(workspaceId: string, listener: ScopeRemadeListener): () => void {
  let bucket = listenersByScope.get(workspaceId);
  if (!bucket) {
    bucket = new Set();
    listenersByScope.set(workspaceId, bucket);
  }
  bucket.add(listener);
  unsubscribeBridge ??= hostBridge.subscribe('scopeRemade', (event) => {
    for (const told of listenersByScope.get(event.workspaceId) ?? []) {
      try {
        told();
      } catch {
        // One mirror's failure must not keep the word from the others.
      }
    }
  });
  return () => {
    const current = listenersByScope.get(workspaceId);
    if (!current?.delete(listener)) return;
    if (current.size === 0) listenersByScope.delete(workspaceId);
    if (listenersByScope.size > 0) return;
    unsubscribeBridge?.();
    unsubscribeBridge = null;
  };
}
