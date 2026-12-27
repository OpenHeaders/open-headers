/**
 * Which workspaces' rules tab holds a started text nobody typed in — a
 * rules file that is not made yet. The tab says so (`RulesFileTabBody`)
 * and takes it back when the text is typed in, saved or the tab goes;
 * the tab's pill and the sidebar's row read it for their grey dot.
 */

import { useCallback, useSyncExternalStore } from 'react';

const started = new Set<string>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function setRulesFileStarted(workspaceId: string, isStarted: boolean): void {
  if (started.has(workspaceId) === isStarted) return;
  if (isStarted) started.add(workspaceId);
  else started.delete(workspaceId);
  for (const listener of listeners) listener();
}

export function useRulesFileStarted(workspaceId: string | null): boolean {
  return useSyncExternalStore(
    subscribe,
    useCallback(() => workspaceId !== null && started.has(workspaceId), [workspaceId]),
  );
}
