/**
 * A workspace taken off this host whole (the Permissions plan, section
 * 5): what leaves with a workspace whose create was refused.
 *
 * Log surgery, the undo's way: every write of the workspace list that
 * names the workspace leaves the list's log and the list is re-made
 * from what is left, so the slot is gone with no removal minted and
 * nothing to send. That step rejects with the list as it was. What
 * follows it never rejects, each part logged where it does not go in:
 * the workspace's own log — row by row, since a cut by Org would leave
 * the rows of its record — its resident service, its stored data, and
 * the writes of it still queued for a back end. The log goes ahead of
 * the stored data: a service built over a log that still holds rows
 * writes the stored copy of them again, and the next service built over
 * the emptied log would read that copy back in.
 *
 * The pointer is not moved here: a caller whose person stands in the
 * workspace moves it first, while the workspace's stores are whole.
 */

import {
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  extensionWorkspaceNamedBy,
  type MutationEnvelope,
} from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import { purgeWorkspaceData } from '../../workspace/workspace-coordinator';
import { forgetRecentlyApplied } from '../mutation-stream-bridge';
import { acquireScopeEngine } from '../scope-engine-accessor';
import { acquireScopeLog } from '../scope-log-accessor';
import { disposeWorkspace } from '../service';
import { spendPurgesOfRemovalsUndone } from './workspace-removal-purge';

const TAG = 'WorkspaceOffHost';

/**
 * Drops the queued writes `names` picks from the cursor of the back end
 * `orgId` routes to — a host's outbound plane. Resolves to how many left.
 */
export type QueuedWritesDrop = (orgId: string, names: (envelope: MutationEnvelope) => boolean) => Promise<number>;

/**
 * Take every write that names `workspaceId` out of the workspace list's
 * log and re-make the list. A removal among them takes its unspent purge
 * with it. Resolves to the writes taken out, in the log's stored order.
 */
export async function takeWorkspaceOffTheList(workspaceId: string): Promise<MutationEnvelope[]> {
  const list = acquireScopeEngine(EXTENSION_WORKSPACE_GLOBAL_SCOPE);
  try {
    await list.hydrated;
    let removed: MutationEnvelope[] = [];
    await list.oracle.remakeFromLog(async () => {
      const naming: string[] = [];
      for await (const env of list.log.readAll()) {
        if (extensionWorkspaceNamedBy(env.body) === workspaceId) naming.push(env.mutationId);
      }
      removed = await list.log.removeMutations(naming);
      await spendPurgesOfRemovalsUndone(list, removed);
    });
    forgetRecentlyApplied(removed.map((env) => env.mutationId));
    return removed;
  } finally {
    list.release();
  }
}

/**
 * Clear what a workspace already off the list left on this host. `orgId`
 * is the Org its writes were bound for; `dropQueued`, where a host hands
 * one, takes its queued writes too.
 */
export async function clearWorkspaceOffTheList(
  workspaceId: string,
  orgId: string,
  dropQueued?: QueuedWritesDrop,
): Promise<void> {
  await attempt(workspaceId, 'own log', async () => {
    const held: string[] = [];
    const own = acquireScopeLog(workspaceId);
    try {
      await own.hydrated;
      for await (const env of own.log.readAll()) held.push(env.mutationId);
      await own.log.removeMutations(held);
    } finally {
      own.release();
    }
    disposeWorkspace(workspaceId);
    forgetRecentlyApplied(held);
  });
  await attempt(workspaceId, 'stored data', () => purgeWorkspaceData([workspaceId]));
  if (!dropQueued) return;
  await attempt(workspaceId, 'queued writes', async () => {
    await dropQueued(
      orgId,
      (env) => env.workspaceId === workspaceId || extensionWorkspaceNamedBy(env.body) === workspaceId,
    );
  });
}

/** Both steps: off the list, then cleared. Rejects where the first does, with nothing taken. */
export async function takeWorkspaceOffHost(
  workspaceId: string,
  orgId: string,
  dropQueued?: QueuedWritesDrop,
): Promise<void> {
  await takeWorkspaceOffTheList(workspaceId);
  await clearWorkspaceOffTheList(workspaceId, orgId, dropQueued);
}

async function attempt(workspaceId: string, what: string, run: () => Promise<void>): Promise<void> {
  try {
    await run();
  } catch (err) {
    logger.warn(
      TAG,
      `workspace ${workspaceId} is off the list, its ${what} not cleared: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
}
