/**
 * The people a server judges — the matrix's columns. Each is seeded alone
 * into a fresh directory, on the one workspace the rig holds.
 */

import {
  createDaemonUser,
  grantWorkspaceRole,
  setDaemonUserDaemonAdmin,
  setDaemonUserWorkspaceCreate,
} from '@openheaders/core/identity';
import { hostStorage, OH } from '@openheaders/core/storage';
import type { DaemonUserRecord, WorkspaceRoleAssignment } from '@openheaders/core/types';

export const PEOPLE = [
  'operator',
  'operatorUngranted',
  'serverAdmin',
  'owner',
  'editor',
  'viewer',
  'unknownRole',
  'creator',
  'internalReader',
  'guest',
  'serviceAccount',
  'nobody',
] as const;

export type Person = (typeof PEOPLE)[number];

/** The three who hold no grant and are judged on an internal workspace. */
const JUDGED_ON_INTERNAL: ReadonlySet<Person> = new Set(['internalReader', 'guest', 'serviceAccount']);

export function workspaceVisibilityFor(person: Person): 'internal' | undefined {
  return JUDGED_ON_INTERNAL.has(person) ? 'internal' : undefined;
}

/** The operator's own grants are written by the boot reconcile; one column is judged before it ran. */
export function holdsOperatorGrant(person: Person): boolean {
  return person !== 'operatorUngranted';
}

async function admit(person: Person): Promise<DaemonUserRecord> {
  const created = await createDaemonUser(
    person === 'serviceAccount'
      ? { displayName: 'CI deploy', kind: 'service' }
      : { displayName: `John Doe (${person})` },
  );
  if (!created.ok) throw new Error(`the directory refused ${person}: ${created.reason}`);
  return created.record;
}

/** A grant as a newer build stored it — a role this build has no name for. */
async function storeGrantOfUnknownRole(principalId: string, workspaceId: string): Promise<void> {
  const rows = (await hostStorage.get(OH.workspaceRoleAssignments)) ?? [];
  const stored: WorkspaceRoleAssignment[] = JSON.parse(
    JSON.stringify(
      rows.map((row) =>
        row.principalId === principalId && row.workspaceId === workspaceId ? { ...row, role: 'tester' } : row,
      ),
    ),
  );
  await hostStorage.set(OH.workspaceRoleAssignments, stored);
}

async function storeAsGuest(userId: string): Promise<void> {
  const records = (await hostStorage.get(OH.daemonUsers)) ?? [];
  await hostStorage.set(
    OH.daemonUsers,
    records.map((record) =>
      record.user.id === userId
        ? { ...record, membership: { ...record.membership, primaryRole: 'guest' as const } }
        : record,
    ),
  );
}

/** Seed one person; the user id a peer of theirs acts as. */
export async function seedPerson(person: Person, workspaceId: string, operatorUserId: string): Promise<string> {
  switch (person) {
    case 'operator':
    case 'operatorUngranted':
      return operatorUserId;
    case 'nobody':
      return 'no-such-user';
    case 'serverAdmin': {
      const record = await admit(person);
      await setDaemonUserDaemonAdmin(record.user.id, true);
      return record.user.id;
    }
    case 'creator': {
      const record = await admit(person);
      await setDaemonUserWorkspaceCreate(record.user.id, true);
      return record.user.id;
    }
    case 'owner':
    case 'editor':
    case 'viewer': {
      const record = await admit(person);
      await grantWorkspaceRole({ principalId: record.principal.id, workspaceId, role: person });
      return record.user.id;
    }
    case 'unknownRole': {
      const record = await admit(person);
      await grantWorkspaceRole({ principalId: record.principal.id, workspaceId, role: 'viewer' });
      await storeGrantOfUnknownRole(record.principal.id, workspaceId);
      return record.user.id;
    }
    case 'guest': {
      const record = await admit(person);
      await storeAsGuest(record.user.id);
      return record.user.id;
    }
    case 'internalReader':
    case 'serviceAccount':
      return (await admit(person)).user.id;
  }
}
