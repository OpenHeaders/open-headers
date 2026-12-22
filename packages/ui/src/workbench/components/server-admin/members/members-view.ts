/** How the Members list is searched and ordered. */

import type { WorkspaceMemberRow } from '@openheaders/core/capabilities';

const ROLE_ORDER: readonly string[] = ['owner', 'editor', 'viewer'];

/** The members whose name or email holds what was typed. */
export function searchMembers(members: readonly WorkspaceMemberRow[], query: string): readonly WorkspaceMemberRow[] {
  const asked = query.trim().toLowerCase();
  if (asked === '') return members;
  return members.filter((member) => `${member.displayName}\n${member.email ?? ''}`.toLowerCase().includes(asked));
}

/** The most a role may do first; a role a newer server names after the known three. */
export function compareRoles(a: WorkspaceMemberRow, b: WorkspaceMemberRow): number {
  const rank = (role: string): number => {
    const at = ROLE_ORDER.indexOf(role);
    return at < 0 ? ROLE_ORDER.length : at;
  };
  return rank(a.role) - rank(b.role);
}
