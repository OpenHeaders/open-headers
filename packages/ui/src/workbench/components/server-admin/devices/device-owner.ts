/**
 * Who a new token or a pairing is for: a user of the directory — a
 * person or a service account — or nobody, which binds the token to no
 * user, so its device connects as the server itself.
 */

import type { DirectoryUser } from '../use-server-directory';
import { isDeactivated, isServiceAccount } from '../users/user-facts';

/** The field's value for nobody; a user is its own id. */
export const NOBODY = 'oh:nobody';

export interface OwnerOption {
  userId: string;
  name: string;
}

export interface DeviceOwners {
  people: readonly OwnerOption[];
  services: readonly OwnerOption[];
}

export const NO_OWNERS: DeviceOwners = { people: [], services: [] };

export function ownersOf(users: readonly DirectoryUser[]): DeviceOwners {
  const active = users.filter((user) => !isDeactivated(user));
  const optionOf = (user: DirectoryUser): OwnerOption => ({ userId: user.userId, name: user.displayName });
  return {
    people: active.filter((user) => !isServiceAccount(user)).map(optionOf),
    services: active.filter(isServiceAccount).map(optionOf),
  };
}

/** Whether there is anyone to pick: a server with no directory asks nothing. */
export function hasOwners(owners: DeviceOwners): boolean {
  return owners.people.length > 0 || owners.services.length > 0;
}

/** The user a picked value binds to; nobody, and nothing picked, bind to none. */
export function userIdOf(owner: string | undefined): string | undefined {
  return owner === undefined || owner === NOBODY ? undefined : owner;
}

export function ownerNameOf(owners: DeviceOwners, owner: string | undefined): string | null {
  const userId = userIdOf(owner);
  if (userId === undefined) return null;
  return [...owners.people, ...owners.services].find((option) => option.userId === userId)?.name ?? null;
}

/** Whether a picked value is a service account: its token goes to a script, not to an app. */
export function isServiceOwner(owners: DeviceOwners, owner: string | undefined): boolean {
  return owners.services.some((option) => option.userId === owner);
}
