/**
 * What the Members page reads off a member's line. The page gives and
 * takes the two roles under an owner: an owner's own role, a role the
 * identity provider manages and the server operator's line stay with a
 * server administrator, and a role a newer server names is said as the
 * server said it.
 */

import type { WorkspaceMemberRow } from '@openheaders/core/capabilities';

export type AssignableRole = 'editor' | 'viewer';

export const ASSIGNABLE_ROLES: readonly AssignableRole[] = ['editor', 'viewer'];

export function isAssignableRole(role: string): role is AssignableRole {
  return role === 'editor' || role === 'viewer';
}

export function isServiceAccount(member: { readonly kind: string }): boolean {
  return member.kind === 'service';
}

/** Whether this page changes the member's role and removes them. */
export function isTouchable(member: WorkspaceMemberRow): boolean {
  return isAssignableRole(member.role) && member.origin === undefined && member.operator !== true;
}
