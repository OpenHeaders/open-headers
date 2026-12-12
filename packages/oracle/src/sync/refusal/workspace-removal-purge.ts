/**
 * The purge a workspace's removal left, when the removal is undone (the
 * Permissions plan, section 5).
 *
 * A removal's commit leaves an intent to purge that workspace's data on
 * this host, which the list's coordination runner spends at its next
 * pass. One still unspent when its removal leaves the log would purge a
 * workspace the list holds again, so the undo spends it. Where the log
 * keeps another removal of the workspace the intent is that removal's
 * too, and stays.
 *
 * A purge the runner already ran is not undone: what it cleared on this
 * host does not come back.
 */

import { extensionWorkspaceRemovedBy, type MutationEnvelope, PURGE_WORKSPACE_DATA } from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import type { ScopeEngineHandle } from '../scope-engine-accessor';

const TAG = 'WorkspaceRemovalPurge';

/** The workspaces `removed` took off the list that no write of `remaining` removes. */
export function workspacesNoLongerRemoved(
  removed: readonly MutationEnvelope[],
  remaining: readonly MutationEnvelope[],
): string[] {
  const stillRemoved = new Set(workspacesRemovedBy(remaining));
  return [...new Set(workspacesRemovedBy(removed))].filter((id) => !stillRemoved.has(id));
}

/**
 * Spend the unspent purge of each workspace the writes just taken out of
 * `scope`'s log removed. Never rejects: the writes are out of the log by
 * now, and a purge that is not spent is logged and left to the runner.
 */
export async function spendPurgesOfRemovalsUndone(
  scope: Pick<ScopeEngineHandle, 'log' | 'intents'>,
  removed: readonly MutationEnvelope[],
): Promise<void> {
  if (workspacesRemovedBy(removed).length === 0) return;
  try {
    const remaining: MutationEnvelope[] = [];
    for await (const env of scope.log.readAll()) remaining.push(env);
    for (const workspaceId of workspacesNoLongerRemoved(removed, remaining)) {
      await scope.intents.drain(PURGE_WORKSPACE_DATA, workspaceId);
    }
  } catch (err) {
    logger.info(TAG, `purge of an undone removal not spent: ${err instanceof Error ? err.message : String(err)}`);
  }
}

function workspacesRemovedBy(writes: readonly MutationEnvelope[]): string[] {
  const ids: string[] = [];
  for (const { body } of writes) {
    const id = extensionWorkspaceRemovedBy(body);
    if (id !== undefined) ids.push(id);
  }
  return ids;
}
