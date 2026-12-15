/**
 * Which of the directory's records the table lists, and in what order:
 * newest admission first, narrowed by the search box and by the kind the
 * reader chose. The "Last seen" column sorts never seen first, then the
 * stalest, so a review of who to offboard is a glance.
 */

import type { DirectoryUser } from '../use-server-directory';
import { isDeactivated, isServiceAccount } from './user-facts';

export type UsersShown = 'everyone' | 'people' | 'services' | 'deactivated';

export const USERS_SHOWN: readonly UsersShown[] = ['everyone', 'people', 'services', 'deactivated'];

export function isUsersShown(value: string): value is UsersShown {
  return (USERS_SHOWN as readonly string[]).includes(value);
}

function isShown(user: DirectoryUser, shown: UsersShown): boolean {
  if (shown === 'people') return !isServiceAccount(user) && !isDeactivated(user);
  if (shown === 'services') return isServiceAccount(user);
  if (shown === 'deactivated') return isDeactivated(user);
  return true;
}

function matches(user: DirectoryUser, query: string): boolean {
  const sought = query.trim().toLocaleLowerCase();
  if (sought === '') return true;
  return `${user.displayName} ${user.email ?? ''}`.toLocaleLowerCase().includes(sought);
}

export function listUsers(users: readonly DirectoryUser[], query: string, shown: UsersShown): DirectoryUser[] {
  return users.filter((user) => isShown(user, shown) && matches(user, query)).sort((a, b) => b.createdAt - a.createdAt);
}

export function compareLastSeen(a: DirectoryUser, b: DirectoryUser): number {
  const seenA = a.lastSeenAt ?? Number.NEGATIVE_INFINITY;
  const seenB = b.lastSeenAt ?? Number.NEGATIVE_INFINITY;
  if (seenA === seenB) return 0;
  return seenA < seenB ? -1 : 1;
}
