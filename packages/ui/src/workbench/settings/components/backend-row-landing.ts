/**
 * What joining a place brought — the facts a landed row's strip and the
 * toast for an unseen landing both say: the workspaces the place
 * provides to this person, and which of them the surface is on now. Read
 * live, never frozen at the landing: the workspace list keeps arriving
 * after the wire went green.
 */

import { getOrgBackendBindings, type IdentitySnapshot } from '@openheaders/core/identity';
import type { ExtensionWorkspace } from '@openheaders/core/types';

export interface LandedPlace {
  /** The names of the Orgs the connection provides — the server's own name leads. */
  readonly orgNames: readonly string[];
  /** How many workspaces of the place this person holds; zero is "none are shared with you yet". */
  readonly workspaces: number;
  /** The workspace the surface is on, when it is one of the place's. */
  readonly open: string | null;
}

export function landedPlace(
  backendId: string,
  identity: IdentitySnapshot | null,
  workspaces: readonly Pick<ExtensionWorkspace, 'id' | 'name' | 'orgId'>[],
  activeWorkspaceId: string | null,
): LandedPlace {
  const orgIds = new Set<string>();
  for (const [orgId, boundBackendId] of getOrgBackendBindings()) {
    if (boundBackendId === backendId) orgIds.add(orgId);
  }
  const provided = workspaces.filter((workspace) => orgIds.has(workspace.orgId));
  const orgNames: string[] = [];
  for (const orgId of orgIds) {
    const org = identity?.orgs.get(orgId);
    if (org) orgNames.push(org.name);
  }
  return {
    orgNames,
    workspaces: provided.length,
    open: provided.find((workspace) => workspace.id === activeWorkspaceId)?.name ?? null,
  };
}
