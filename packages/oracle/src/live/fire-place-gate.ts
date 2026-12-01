/**
 * Place gate for a live-workflow refresh fire — host-neutral, shared by
 * both live refresh providers (extension SW + desktop main) so a fire
 * that waits for its place means the same on both hosts.
 *
 * A scheduled run whose place is not ready waits (the workflow runs
 * plan, Decisions log, S76): nothing is sent and nothing is counted. The
 * caller skips without a cache write of a failure; its post-fire re-arm
 * lines the next check up at the alarm floor for a row that is due. The
 * row keeps a mark of the wait, lifted by the first fire that finds the
 * place ready.
 *
 * Asked BEFORE the circuit gate (`./fire-circuit-gate`): that gate
 * persists `open → half-open` for a probe about to run, and a fire that
 * waits runs none.
 *
 * A press and an agent's call never come here — the run's own starter
 * refuses a place that is not ready, at once, by its sentence.
 */

import type { WorkflowRunPlace } from '@openheaders/core/execution-place';
import type { BackendSyncStatusSnapshot, WorkflowRunCache } from '@openheaders/core/types';
import { getBackendSyncStatusSnapshot, subscribeBackendSyncStatus } from '../sync/client/sync-status-aggregate';
import { clearPlaceWaitForRun, markPlaceWaitForRun } from './live-cache-store';

/**
 * Returns `false` when the fire waits for its place (caller skips the
 * refresh), with the row's mark kept; `true` to proceed, with a mark the
 * row held lifted. A host that reads no place (`place` absent) always
 * proceeds.
 */
export async function gatePlaceForFire(args: {
  /** The run's place as the host's reader answered it; absent where the host has one place by construction. */
  place: WorkflowRunPlace | undefined;
  /** The run's row as the fire read it. */
  cache: WorkflowRunCache | null;
  workflowUid: string;
  environmentId: string | null;
  workspaceId: string;
  nowMs: number;
}): Promise<boolean> {
  const { place, cache, workflowUid, environmentId, workspaceId, nowMs } = args;
  if (place === undefined || place.state === 'ready') {
    if (cache?.placeWait !== undefined) await clearPlaceWaitForRun(workflowUid, environmentId, workspaceId);
    return true;
  }
  await markPlaceWaitForRun(
    workflowUid,
    environmentId,
    { place: place.place, reason: place.reason.kind },
    nowMs,
    workspaceId,
  );
  return false;
}

/**
 * Tell `wake` each time a backend's wire comes up — the moment a place a
 * fire waits for may be back, so the host fires its waiting rows at once
 * instead of at their next floor check. Read off the per-backend status
 * the place reader itself reads, so "connected" is one fact for both.
 * Returns an unsubscribe.
 */
export function onBackendConnected(wake: () => void): () => void {
  let connected = connectedBackends(getBackendSyncStatusSnapshot());
  return subscribeBackendSyncStatus((snapshot) => {
    const now = connectedBackends(snapshot);
    const cameUp = [...now].some((backendId) => !connected.has(backendId));
    connected = now;
    if (cameUp) wake();
  });
}

function connectedBackends(snapshot: BackendSyncStatusSnapshot): Set<string> {
  const connected = new Set<string>();
  for (const [backendId, slot] of Object.entries(snapshot)) {
    if (slot.state === 'green') connected.add(backendId);
  }
  return connected;
}
