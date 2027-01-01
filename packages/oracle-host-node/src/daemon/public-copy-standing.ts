/**
 * Where a published copy stands: it is its workspace's. It is served
 * only while that workspace is on this host's list and Public, and it is
 * kept no longer than the workspace is.
 *
 * The list is asked, not the road a workspace left by — a delete, a back
 * end discarded, a create refused all end in a list without it.
 */

import { resolveWorkspaceVisibility } from '@openheaders/core/schemas';
import { getWorkspace } from '@openheaders/oracle/workspace/extension-workspace-store';
import type { SqlitePublishedSnapshotStore } from '../sync/sqlite-published-snapshots';

/** Whether `workspaceId` is on this host's list and Public now. */
export function isWorkspacePublicHere(workspaceId: string): boolean {
  return resolveWorkspaceVisibility(getWorkspace(workspaceId)?.visibility) === 'public';
}

/**
 * Drop every copy whose workspace is not among `listedWorkspaceIds`.
 * Returns the workspaces whose copy was dropped.
 */
export function dropCopiesOffTheList(
  store: SqlitePublishedSnapshotStore,
  listedWorkspaceIds: readonly string[],
): string[] {
  const listed = new Set(listedWorkspaceIds);
  return store.workspaceIds().filter((workspaceId) => !listed.has(workspaceId) && store.delete(workspaceId));
}
