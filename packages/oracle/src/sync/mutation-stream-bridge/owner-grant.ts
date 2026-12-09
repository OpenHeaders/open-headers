import { grantWorkspaceRole, isOperator } from '@openheaders/core/identity';
import { logger } from '@openheaders/core/utils';

import type { InboundMutationActor } from './actor';

/**
 * Owner grant for a peer-created workspace. Without it the creating
 * directory user could not even read the workspace back — the read
 * filter hides ungranted rows — so the mint is a correctness step of an
 * accepted create, not a policy nicety. LocalAdmin actors skip it (the
 * operator needs no WRA); the boot reconcile separately mints the
 * operator's own owner row for every live workspace. Best-effort: a
 * failed grant logs and the apply stands — the operator can re-grant.
 */
export async function grantOwnerOnCreatedWorkspaces(
  actor: InboundMutationActor,
  createdWorkspaceIds: readonly string[],
): Promise<void> {
  if (!actor.snapshot || isOperator(actor.snapshot) || createdWorkspaceIds.length === 0) return;
  for (const workspaceId of createdWorkspaceIds) {
    try {
      await grantWorkspaceRole({ principalId: actor.snapshot.principal.id, workspaceId, role: 'owner' });
    } catch (err) {
      logger.warn('MutationStreamBridge', `owner grant for created workspace ${workspaceId} failed`, err);
    }
  }
}
