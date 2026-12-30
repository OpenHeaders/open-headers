/**
 * commit-inclusion-store — what of a workspace's changes the next
 * commit takes: the Commit window's checked set, with the files taken in
 * part. Module state by workspace: the Commit window draws it and flips
 * files, and a change's diff ticks single changes of a file into it — in
 * a tab. A commit that lands starts it over, and so does the end of
 * the window's showing of the workspace: what the window holds of a
 * workspace never reaches the next time it is shown.
 */

import { useSyncExternalStore } from 'react';
import { type CheckedState, EMPTY_CHECKED_STATE } from './commit-model';

const held = new Map<string, CheckedState>();
const listeners = new Set<() => void>();

export function getCommitInclusion(workspaceId: string): CheckedState {
  return held.get(workspaceId) ?? EMPTY_CHECKED_STATE;
}

/** `update` answers the state it was given where nothing moved: nobody is told. */
export function updateCommitInclusion(workspaceId: string, update: (was: CheckedState) => CheckedState): void {
  const was = getCommitInclusion(workspaceId);
  const next = update(was);
  if (next === was) return;
  held.set(workspaceId, next);
  for (const listener of listeners) listener();
}

/** The window's showing of a workspace is over: what it held of it starts from the defaults again. */
export function resetCommitInclusion(workspaceId: string): void {
  updateCommitInclusion(workspaceId, () => EMPTY_CHECKED_STATE);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useCommitInclusion(workspaceId: string | null): CheckedState {
  return useSyncExternalStore(subscribe, () =>
    workspaceId === null ? EMPTY_CHECKED_STATE : getCommitInclusion(workspaceId),
  );
}

/** Test seam — every workspace back to nothing unchecked and nothing taken in part. */
export function __resetCommitInclusionForTests(): void {
  held.clear();
  for (const listener of listeners) listener();
}
