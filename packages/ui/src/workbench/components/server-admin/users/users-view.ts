/**
 * Which of the directory's records the table lists, and in what order:
 * newest admission first, narrowed by the search box, and by the
 * columns' filters after it (`user-filters`). The "Last seen" column
 * sorts never seen first, then the stalest, so a review of who to
 * offboard is a glance; "Workspace access" sorts by the highest role a
 * user has, as the page's draft leaves it, the owners first.
 */

import type { DirectoryUser } from '../use-server-directory';
import { isDirectoryRole, ROLE_VALUES } from './directory-roles';
import { draftedGrants, type UsersDraft } from './users-draft';

export function listUsers(users: readonly DirectoryUser[]): DirectoryUser[] {
  return [...users].sort((a, b) => b.createdAt - a.createdAt);
}

/** The records a search finds, by name or email, whatever the case and the spaces around. */
export function searchUsers(users: readonly DirectoryUser[], query: string): readonly DirectoryUser[] {
  const sought = query.trim().toLocaleLowerCase();
  if (sought === '') return users;
  return users.filter((user) => `${user.displayName} ${user.email ?? ''}`.toLocaleLowerCase().includes(sought));
}

/** The roles a user has across their workspaces as the draft leaves them, as the server says them. */
export function rolesOf(user: DirectoryUser, draft: UsersDraft): string[] {
  return draftedGrants(draft, user)
    .filter((grant) => grant.state !== 'removed')
    .map((grant) => grant.role);
}

/** How high a user's highest role stands: none lowest, then a role only a newer server knows, then viewer to owner. */
function highestRole(user: DirectoryUser, draft: UsersDraft): number {
  return Math.max(-2, ...rolesOf(user, draft).map((role) => (isDirectoryRole(role) ? ROLE_VALUES.indexOf(role) : -1)));
}

export function compareAccess(a: DirectoryUser, b: DirectoryUser, draft: UsersDraft): number {
  return highestRole(b, draft) - highestRole(a, draft);
}

export function compareLastSeen(a: DirectoryUser, b: DirectoryUser): number {
  const seenA = a.lastSeenAt ?? Number.NEGATIVE_INFINITY;
  const seenB = b.lastSeenAt ?? Number.NEGATIVE_INFINITY;
  if (seenA === seenB) return 0;
  return seenA < seenB ? -1 : 1;
}
