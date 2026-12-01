/**
 * Whether this host speaks for a workspace: the workspace is one it
 * holds, and its Org is the host's own home Org. A workspace of a
 * server this host joined sits in that server's Org — the server speaks
 * for it, and this host only consumes it.
 *
 * Answers no without an identity or without the workspace's row, so a
 * question asked ahead of either never reads as "mine".
 */

import { getIdentitySnapshot } from '@openheaders/core/identity';
import { getWorkspace } from './extension-workspace-store';

export function isHomeOrgWorkspace(workspaceId: string): boolean {
  const homeOrgId = getIdentitySnapshot()?.user.homeOrgId;
  if (!homeOrgId) return false;
  return getWorkspace(workspaceId)?.orgId === homeOrgId;
}
