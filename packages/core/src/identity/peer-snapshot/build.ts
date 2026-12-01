/**
 * A peer's snapshot from the inputs — pure, so the same inputs and the
 * same user id always answer the same snapshot.
 *
 * Two shapes come out of one assembly:
 *
 *   - The host's own operator → the registry's snapshot as it stands,
 *     `localAdmin` present.
 *   - A directory user → a snapshot over their own rows: their
 *     principal's grants, no `localAdmin`, the host's Org as the sole
 *     org. An unknown or deactivated user answers `null`, which the
 *     resolver denies as `no-current-user`.
 *
 * {@link buildPeerSnapshot} scans the lists for one person;
 * {@link indexPeerSnapshotInputs} reads them once for many.
 */

import type { DaemonUserRecord, WorkspaceRoleAssignment } from '../../types';
import { daemonUserPrincipalKind } from '../daemon-users';
import type { IdentitySnapshot } from '../resolver';
import type { PeerSnapshotInputs } from './inputs';

/** How the assembly finds one person's rows in the two lists. */
interface PeerRows {
  /** The first record of the user id, as the directory lists it. */
  recordOf(userId: string): DaemonUserRecord | undefined;
  /** The principal's grants, in the list's own order. */
  grantsOf(principalId: string): Iterable<WorkspaceRoleAssignment>;
}

function assemble(inputs: PeerSnapshotInputs, rows: PeerRows, userId: string): IdentitySnapshot | null {
  const { hostIdentity } = inputs;
  if (!hostIdentity) return null;
  if (hostIdentity.user.id === userId) return inputs.operatorSnapshot;
  const record = rows.recordOf(userId);
  if (!record || record.deactivatedAt !== null) return null;

  const wraByWorkspaceId = new Map<string, WorkspaceRoleAssignment>();
  for (const wra of rows.grantsOf(record.principal.id)) {
    wraByWorkspaceId.set(wra.workspaceId, wra);
  }
  return {
    user: record.user,
    principal: record.principal,
    membership: record.membership,
    wraByWorkspaceId,
    orgs: new Map([[hostIdentity.org.id, hostIdentity.org]]),
    principalKind: daemonUserPrincipalKind(record),
    internalReadWorkspaceIds: inputs.internalWorkspaceIds,
  };
}

function scannedRows(inputs: PeerSnapshotInputs): PeerRows {
  return {
    recordOf: (userId) => inputs.directory.find((record) => record.user.id === userId),
    grantsOf: (principalId) => inputs.grants.filter((wra) => wra.principalId === principalId),
  };
}

const NO_GRANTS: readonly WorkspaceRoleAssignment[] = [];

function indexedRows(inputs: PeerSnapshotInputs): PeerRows {
  const recordByUserId = new Map<string, DaemonUserRecord>();
  for (const record of inputs.directory) {
    if (!recordByUserId.has(record.user.id)) recordByUserId.set(record.user.id, record);
  }
  const grantsByPrincipalId = new Map<string, WorkspaceRoleAssignment[]>();
  for (const wra of inputs.grants) {
    const own = grantsByPrincipalId.get(wra.principalId);
    if (own) own.push(wra);
    else grantsByPrincipalId.set(wra.principalId, [wra]);
  }
  return {
    recordOf: (userId) => recordByUserId.get(userId),
    grantsOf: (principalId) => grantsByPrincipalId.get(principalId) ?? NO_GRANTS,
  };
}

/** One person's snapshot. Scans both lists — the cost of a single ask. */
export function buildPeerSnapshot(inputs: PeerSnapshotInputs, userId: string): IdentitySnapshot | null {
  return assemble(inputs, scannedRows(inputs), userId);
}

/**
 * The builder for many people over the same inputs: both lists are
 * indexed once, at the first row anyone needs, and each ask after that
 * is a lookup. The operator's own snapshot needs no row, so asking for
 * the operator alone indexes nothing.
 */
export function indexPeerSnapshotInputs(inputs: PeerSnapshotInputs): (userId: string) => IdentitySnapshot | null {
  let indexed: PeerRows | null = null;
  const index = (): PeerRows => {
    indexed ??= indexedRows(inputs);
    return indexed;
  };
  const rows: PeerRows = {
    recordOf: (userId) => index().recordOf(userId),
    grantsOf: (principalId) => index().grantsOf(principalId),
  };
  return (userId) => assemble(inputs, rows, userId);
}
