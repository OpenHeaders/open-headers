import { grantWorkspaceRole, isOperator } from '@openheaders/core/identity';
import { logger } from '@openheaders/core/utils';
import type { NamedPerson } from '../sync/write-source';

/**
 * Owner grant for a workspace made by a person this host applied the
 * create for — a peer a hub serves, the person an agent's token acts as.
 * Without it the creating directory user could not even read the
 * workspace back — the read filter hides ungranted rows — so the mint is
 * a correctness step of an accepted create, not a policy nicety. The
 * host's own operator is skipped (the operator needs no WRA); the boot
 * reconcile separately mints the operator's own owner row for every live
 * workspace. Best-effort: a failed grant logs and the create stands — the
 * operator can re-grant.
 */
export async function grantOwnerOnCreatedWorkspaces(
  creator: NamedPerson,
  createdWorkspaceIds: readonly string[],
): Promise<void> {
  if (!creator.snapshot || isOperator(creator.snapshot) || createdWorkspaceIds.length === 0) return;
  for (const workspaceId of createdWorkspaceIds) {
    try {
      await grantWorkspaceRole({ principalId: creator.snapshot.principal.id, workspaceId, role: 'owner' });
    } catch (err) {
      logger.warn('WorkspaceOwnerGrant', `owner grant for created workspace ${workspaceId} failed`, err);
    }
  }
}
