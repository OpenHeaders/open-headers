/**
 * The directory's two orders: newest admission first, or by when each
 * was last seen — never seen first, then the stalest, so a review of who
 * to offboard is a glance.
 */

import type { DirectoryUser } from '../use-server-directory';

export type UsersOrder = 'created' | 'lastSeen';

export function sortUsers(users: readonly DirectoryUser[], order: UsersOrder): DirectoryUser[] {
  return [...users].sort((a, b) =>
    order === 'lastSeen'
      ? (a.lastSeenAt ?? Number.NEGATIVE_INFINITY) - (b.lastSeenAt ?? Number.NEGATIVE_INFINITY)
      : b.createdAt - a.createdAt,
  );
}
