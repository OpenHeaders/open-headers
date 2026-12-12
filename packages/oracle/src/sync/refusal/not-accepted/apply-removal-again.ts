/**
 * A refused removal of a workspace applied again (the Permissions plan,
 * section 5).
 *
 * The removal is of the workspace list's scope and its entry is kept in
 * the workspace's own record, so no one batch holds both. The workspace
 * is deleted first, by the store's own delete — as the person, so the
 * door judges it, and with this host's pointer moved to a neighbour where
 * the workspace was the active one — and the entry's discard follows. A
 * discard that does not go in is logged and no more: the workspace is off
 * the list by then, and its record is shown nowhere.
 *
 * No place this host sees is left with no workspace: the last one of its
 * place stays, as the Workspace Manager keeps it.
 */

import { isLastWorkspaceInOrg } from '@openheaders/core/identity';
import { discardNotAccepted, type NotAcceptedEntry, type NotAcceptedNotAppliedReason } from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import { deleteWorkspace, listWorkspaces } from '../../../workspace/extension-workspace-store';
import { WorkspaceWriteRejected } from '../../../workspace/workspace-write-rejected';
import type { ScopeEngineHandle } from '../../scope-engine-accessor';
import type { PersonWriteSource } from '../../write-source';

const TAG = 'NotAcceptedApplyAgain';

/**
 * Delete `workspaceId`, then take `entry` out of its record, which
 * `scope` holds. `null` where the workspace left the list.
 */
export async function applyWorkspaceRemovalAgain(
  scope: Pick<ScopeEngineHandle, 'oracle' | 'mintContext'>,
  entry: NotAcceptedEntry,
  workspaceId: string,
  by: PersonWriteSource,
): Promise<NotAcceptedNotAppliedReason | null> {
  if (isLastWorkspaceInOrg(listWorkspaces(), workspaceId)) return 'last-workspace';

  try {
    const { ok } = await deleteWorkspace(workspaceId, by);
    if (!ok) return 'not-applied';
  } catch (err) {
    logger.info(TAG, `workspace ${workspaceId} not deleted again: ${err instanceof Error ? err.message : String(err)}`);
    return err instanceof WorkspaceWriteRejected && err.status === 'permission-denied'
      ? 'permission-denied'
      : 'not-applied';
  }

  const discarded = await scope.oracle.apply(discardNotAccepted(scope.mintContext(), entry).batch, 'host');
  if (!discarded.ok) {
    logger.info(
      TAG,
      `entry of deleted workspace ${workspaceId} not discarded: ${discarded.failure?.status} — ${discarded.failure?.detail ?? 'no detail'}`,
    );
  }
  return null;
}
