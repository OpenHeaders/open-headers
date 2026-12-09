/**
 * Who a user id is, as a row of a workspace's people record (the
 * Permissions plan, section 2 — people's names reach every host).
 *
 * The server alone answers this: a name and a kind come from its
 * directory, and its operator — who is in no directory — from the
 * server's own identity. A deactivated person still resolves, so their
 * past work keeps its name. An id the server does not know answers
 * nothing, and gets no row.
 */

import { hostStorage, OH } from '../storage';
import type { DaemonPrincipalKind, Person } from '../types';
import { daemonUserPrincipalKind, listDaemonUsers } from './daemon-users';

/** The operator is a person: a service is a directory record by construction. */
const OPERATOR_KIND: DaemonPrincipalKind = 'user';

export async function resolveDaemonUserPerson(userId: string): Promise<Person | null> {
  const identity = await hostStorage.get(OH.syntheticIdentity);
  if (identity && identity.user.id === userId) {
    return { id: userId, name: identity.user.displayName, kind: OPERATOR_KIND };
  }
  const record = (await listDaemonUsers()).find((r) => r.user.id === userId);
  if (!record) return null;
  return { id: userId, name: record.user.displayName, kind: daemonUserPrincipalKind(record) };
}
