/**
 * Who a new token or a pairing is for: a user of the directory — a
 * person or a service account — or nobody, which binds the token to no
 * user, so its device connects as the server itself. Each carries what
 * the picker shows beside the name: the email and the workspaces the
 * user may work in, which is what the device will be able to do.
 */

import type { DirectoryUser, ServerWorkspace } from '../use-server-directory';
import { isDeactivated, isServiceAccount } from '../users/user-facts';

/** The field's value for nobody; a user is its own id. */
export const NOBODY = 'oh:nobody';

export interface OwnerAccess {
  workspace: ServerWorkspace;
  /** The role as the server says it: one a newer server names is shown as said. */
  role: string;
}

export interface OwnerOption {
  userId: string;
  name: string;
  email: string | null;
  access: readonly OwnerAccess[];
}

export interface DeviceOwners {
  people: readonly OwnerOption[];
  services: readonly OwnerOption[];
}

export const NO_OWNERS: DeviceOwners = { people: [], services: [] };

export function ownersOf(users: readonly DirectoryUser[], workspaceOf: (id: string) => ServerWorkspace): DeviceOwners {
  const active = users.filter((user) => !isDeactivated(user));
  const optionOf = (user: DirectoryUser): OwnerOption => ({
    userId: user.userId,
    name: user.displayName,
    email: user.email,
    access: user.grants.map((grant) => ({ workspace: workspaceOf(grant.workspaceId), role: grant.role })),
  });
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

export function ownerOf(owners: DeviceOwners, owner: string | undefined): OwnerOption | null {
  const userId = userIdOf(owner);
  if (userId === undefined) return null;
  return [...owners.people, ...owners.services].find((option) => option.userId === userId) ?? null;
}

/** The owners a search leaves: those whose name or email holds the words typed. */
export function ownersMatching(owners: DeviceOwners, query: string): DeviceOwners {
  const words = query.trim().toLocaleLowerCase();
  if (words === '') return owners;
  const holds = (option: OwnerOption): boolean =>
    option.name.toLocaleLowerCase().includes(words) || (option.email ?? '').toLocaleLowerCase().includes(words);
  return { people: owners.people.filter(holds), services: owners.services.filter(holds) };
}
