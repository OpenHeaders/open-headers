/**
 * The mark of a scheduled fire that waits for its workflow's place — kept
 * on the row while the place is not ready, lifted when a fire finds it
 * ready. Neither touches the circuit, the counts or the value.
 */

import type { WorkflowPlaceWait, WorkflowRunCache } from '@openheaders/core/types';
import { type LiveCacheBlob, readBlob, resolveWorkspaceId, runKey, withCacheLock, writeBlob } from './blob';
import { notifyChange } from './listeners';

/**
 * Keep the mark on a run's row. `since` is the first waiting fire's: a
 * later fire that still waits for the same place, for the same reason,
 * writes nothing; one that waits for another place or reason keeps the
 * time and says the new one. No row → null: a workflow that has never
 * run has nothing to mark.
 */
export async function markPlaceWaitForRun(
  workflowUid: string,
  environmentId: string | null,
  wait: Pick<WorkflowPlaceWait, 'place' | 'reason'>,
  sinceMs: number = Date.now(),
  workspaceId?: string,
): Promise<WorkflowRunCache | null> {
  return writePlaceWait(workflowUid, environmentId, workspaceId, (held) => {
    if (held !== undefined && held.place === wait.place && held.reason === wait.reason) return held;
    return { since: held?.since ?? sinceMs, place: wait.place, reason: wait.reason };
  });
}

/** Lift the mark from a run's row. No row, or no mark → null, and nothing is written. */
export async function clearPlaceWaitForRun(
  workflowUid: string,
  environmentId: string | null,
  workspaceId?: string,
): Promise<WorkflowRunCache | null> {
  return writePlaceWait(workflowUid, environmentId, workspaceId, () => undefined);
}

/** Write what `next` answers for the row's mark; the same mark back writes nothing and answers null. */
async function writePlaceWait(
  workflowUid: string,
  environmentId: string | null,
  workspaceId: string | undefined,
  next: (held: WorkflowPlaceWait | undefined) => WorkflowPlaceWait | undefined,
): Promise<WorkflowRunCache | null> {
  const wsId = resolveWorkspaceId(workspaceId);
  const key = runKey(workflowUid, environmentId);
  let latest: WorkflowRunCache | null = null;
  let postWriteRuns: WorkflowRunCache[] = [];
  await withCacheLock(wsId, async () => {
    const current = await readBlob(wsId);
    const previous: WorkflowRunCache | undefined = current.runs[key];
    if (!previous) return;
    const placeWait = next(previous.placeWait);
    if (placeWait === previous.placeWait) return;
    latest = { ...previous, placeWait };
    const blob: LiveCacheBlob = {
      schemaVersion: current.schemaVersion,
      version: current.version + 1,
      runs: { ...current.runs, [key]: latest },
    };
    await writeBlob(wsId, blob);
    postWriteRuns = Object.values(blob.runs);
  });
  if (latest) notifyChange(wsId, workflowUid, postWriteRuns);
  return latest;
}
