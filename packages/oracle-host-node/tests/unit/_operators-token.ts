/**
 * Test fixture — an agent's token that acts as the machine's own
 * operator, who is signed in on the host. A tool's write is applied as
 * the person its token acts as, and the door refuses a write that is
 * nobody's: a suite that writes through a tool, or through a store at a
 * press, seats the operator in the host's directory first.
 *
 * Called after the suite has set its host storage; a suite that already
 * made the host's identity gets that same person.
 */

import {
  createDaemonUser,
  ensureSyntheticIdentity,
  grantWorkspaceRole,
  refreshIdentitySnapshotFromHostStorage,
  setDaemonUserWorkspaceCreate,
} from '@openheaders/core/identity';
import type { SyntheticIdentityRecord, WorkspaceRole } from '@openheaders/core/types';
import type { McpToolCallContext } from '../../src/mcp/registry';

export type AgentsToken = McpToolCallContext;

const SIGNED_IN_AT = '2026-12-08T00:00:00.000Z';

/** The operator, in the host's directory and as the host's own signed-in person. */
export async function signInTheOperator(): Promise<SyntheticIdentityRecord> {
  const operator = await ensureSyntheticIdentity({ hostKind: 'desktop', now: SIGNED_IN_AT });
  await refreshIdentitySnapshotFromHostStorage();
  return operator;
}

export async function anAgentOfTheOperator(): Promise<AgentsToken> {
  const operator = await signInTheOperator();
  return { tokenId: 'token-1', userId: operator.user.id, offDevice: false };
}

/** A second person of the host's directory, holding a role on the workspace, and a token that acts as them. */
export async function anAgentOfAMember(
  displayName: string,
  workspaceId: string,
  role: WorkspaceRole,
): Promise<AgentsToken> {
  await anAgentOfTheOperator();
  const created = await createDaemonUser({ displayName });
  if (!created.ok) throw new Error(`no directory user for ${displayName}: ${created.reason}`);
  await grantWorkspaceRole({ principalId: created.record.principal.id, workspaceId, role });
  return { tokenId: `token-${created.record.user.id}`, userId: created.record.user.id, offDevice: false };
}

export function anAgentOfAnEditor(displayName: string, workspaceId: string): Promise<AgentsToken> {
  return anAgentOfAMember(displayName, workspaceId, 'editor');
}

/** A second person of the host's directory who may make a workspace and holds no role on any, and a token that acts as them. */
export async function anAgentOfACreator(displayName: string): Promise<AgentsToken> {
  await anAgentOfTheOperator();
  const created = await createDaemonUser({ displayName });
  if (!created.ok) throw new Error(`no directory user for ${displayName}: ${created.reason}`);
  await setDaemonUserWorkspaceCreate(created.record.user.id, true);
  return { tokenId: `token-${created.record.user.id}`, userId: created.record.user.id, offDevice: false };
}
