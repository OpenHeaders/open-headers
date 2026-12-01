/**
 * Who a difference between two reads of the inputs can touch (the
 * Permissions plan, section 2 — the touched people alone). Pure.
 *
 * It names candidates, never a verdict: whoever is named here has their
 * standing judged again, and one that reads the same tells nothing. So a
 * row named without cause costs one comparison and never a wrong word.
 */

import type { PeerSnapshotInputs } from './inputs';

export interface PeerSnapshotInputsChange {
  /** The host's own identity differs — everyone's snapshot may. */
  readonly everyone: boolean;
  /** The people whose own rows differ — all they hold may. */
  readonly userIds: ReadonlySet<string>;
  /** The workspaces whose internal visibility flipped — anyone's standing on them may. */
  readonly workspaceIds: ReadonlySet<string>;
}

/**
 * The rows of either list with no equal in the other. By reference
 * first — a writer keeps the rows it did not change — then by key and
 * content, so a storage that hands back copies costs a comparison a row
 * and names nobody for it.
 */
function rowsThatDiffer<T>(before: readonly T[], after: readonly T[], keyOf: (row: T) => string): T[] {
  if (before === after) return [];
  const rowsBefore = new Set(before);
  const rowsAfter = new Set(after);
  const unmatchedBefore = new Map<string, T>();
  for (const row of before) {
    if (!rowsAfter.has(row)) unmatchedBefore.set(keyOf(row), row);
  }
  const differ: T[] = [];
  for (const row of after) {
    if (rowsBefore.has(row)) continue;
    const key = keyOf(row);
    const was = unmatchedBefore.get(key);
    if (was !== undefined && JSON.stringify(was) === JSON.stringify(row)) {
      unmatchedBefore.delete(key);
      continue;
    }
    differ.push(row);
  }
  differ.push(...unmatchedBefore.values());
  return differ;
}

/** A principal's user, over both reads — a person who left one of them is still found. */
function userIdsByPrincipalId(before: PeerSnapshotInputs, after: PeerSnapshotInputs): Map<string, string> {
  const userIdOf = new Map<string, string>();
  for (const inputs of [before, after]) {
    if (inputs.hostIdentity) userIdOf.set(inputs.hostIdentity.principal.id, inputs.hostIdentity.user.id);
    for (const record of inputs.directory) userIdOf.set(record.principal.id, record.user.id);
  }
  return userIdOf;
}

export function peerSnapshotInputsChange(
  before: PeerSnapshotInputs,
  after: PeerSnapshotInputs,
): PeerSnapshotInputsChange {
  const everyone =
    before.hostIdentity !== after.hostIdentity &&
    JSON.stringify(before.hostIdentity) !== JSON.stringify(after.hostIdentity);

  const userIds = new Set<string>();
  if (before.operatorSnapshot !== after.operatorSnapshot) {
    for (const inputs of [before, after]) {
      if (inputs.hostIdentity) userIds.add(inputs.hostIdentity.user.id);
    }
  }
  for (const record of rowsThatDiffer(before.directory, after.directory, (row) => row.user.id)) {
    userIds.add(record.user.id);
  }
  const grants = rowsThatDiffer(before.grants, after.grants, (wra) => `${wra.principalId}\n${wra.workspaceId}`);
  if (grants.length > 0) {
    const userIdOf = userIdsByPrincipalId(before, after);
    for (const wra of grants) {
      const userId = userIdOf.get(wra.principalId);
      if (userId !== undefined) userIds.add(userId);
    }
  }

  const workspaceIds = new Set<string>();
  for (const workspaceId of before.internalWorkspaceIds) {
    if (!after.internalWorkspaceIds.has(workspaceId)) workspaceIds.add(workspaceId);
  }
  for (const workspaceId of after.internalWorkspaceIds) {
    if (!before.internalWorkspaceIds.has(workspaceId)) workspaceIds.add(workspaceId);
  }

  return { everyone, userIds, workspaceIds };
}
