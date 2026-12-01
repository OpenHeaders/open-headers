/**
 * A server with its operator and four directory records, written
 * through the real writers into whichever storage the suite installed.
 */

import {
  createDaemonUser,
  deactivateDaemonUser,
  ensureSyntheticIdentity,
  ensureWorkspaceRoleAssignments,
  grantWorkspaceRole,
  refreshIdentitySnapshotFromHostStorage,
} from '../../../src/identity';
import type { DaemonPrincipalKind, DaemonUserRecord } from '../../../src/types';

export const W1 = '01900000-aaaa-7000-8000-000000000001';
export const W2 = '01900000-aaaa-7000-8000-000000000002';

export interface SeededPerson {
  readonly userId: string;
  readonly principalId: string;
}

export interface SeededServer {
  readonly operatorUserId: string;
  /** John Doe — a viewer of W1. */
  readonly viewer: SeededPerson;
  /** Jane Doe — in the directory, no grant. */
  readonly ungranted: SeededPerson;
  /** A service account — an editor of W1. */
  readonly service: SeededPerson;
  /** Jack Doe — an owner of W2, then deactivated. */
  readonly deactivated: SeededPerson;
  readonly unknownUserId: string;
  /** Every user id above, the unknown one included. */
  readonly everyone: readonly string[];
}

async function admit(displayName: string, email?: string, kind?: DaemonPrincipalKind): Promise<DaemonUserRecord> {
  const created = await createDaemonUser({
    displayName,
    ...(email ? { email } : {}),
    ...(kind ? { kind } : {}),
  });
  if (!created.ok) throw new Error(`seed failed: ${created.reason}`);
  return created.record;
}

function personOf(record: DaemonUserRecord): SeededPerson {
  return { userId: record.user.id, principalId: record.principal.id };
}

export async function seedServer(): Promise<SeededServer> {
  const identity = await ensureSyntheticIdentity({ hostKind: 'daemon', now: '2026-12-01T00:00:00.000Z' });
  await ensureWorkspaceRoleAssignments([W1, W2]);
  await refreshIdentitySnapshotFromHostStorage();

  const viewer = personOf(await admit('John Doe', 'john.doe@openheaders.io'));
  const ungranted = personOf(await admit('Jane Doe', 'jane.doe@openheaders.io'));
  const service = personOf(await admit('CI deploy', undefined, 'service'));
  const deactivated = personOf(await admit('Jack Doe', 'jack.doe@openheaders.io'));

  await grantWorkspaceRole({ principalId: viewer.principalId, workspaceId: W1, role: 'viewer' });
  await grantWorkspaceRole({ principalId: service.principalId, workspaceId: W1, role: 'editor' });
  await grantWorkspaceRole({ principalId: deactivated.principalId, workspaceId: W2, role: 'owner' });
  await deactivateDaemonUser(deactivated.userId);

  const unknownUserId = '01890000-0000-7000-8000-000000000000';
  return {
    operatorUserId: identity.user.id,
    viewer,
    ungranted,
    service,
    deactivated,
    unknownUserId,
    everyone: [identity.user.id, viewer.userId, ungranted.userId, service.userId, deactivated.userId, unknownUserId],
  };
}
