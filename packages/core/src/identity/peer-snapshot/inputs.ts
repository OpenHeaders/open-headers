/**
 * What a peer's snapshot is built from (the Permissions plan, section 2
 * — the server works out by itself when to tell a host again). Declared
 * once: the builder takes these and nothing else, and every one of them
 * has a row in the table of sources, so whoever listens to the table
 * hears everything a snapshot can change by.
 */

import type { DaemonUserRecord, SyntheticIdentityRecord, WorkspaceRoleAssignment } from '../../types';
import type { IdentitySnapshot } from '../resolver';

export interface PeerSnapshotInputs {
  /** The host's own identity — who its operator is, and its Org. Absent before the first boot wrote it. */
  readonly hostIdentity: SyntheticIdentityRecord | undefined;
  /** The operator's own snapshot, as the registry mirrors it. */
  readonly operatorSnapshot: IdentitySnapshot | null;
  /** The directory, every record, deactivated ones included. */
  readonly directory: readonly DaemonUserRecord[];
  /** Every principal's grants. */
  readonly grants: readonly WorkspaceRoleAssignment[];
  /** The workspaces whose visibility resolves `internal`. */
  readonly internalWorkspaceIds: ReadonlySet<string>;
}

export type PeerSnapshotInputName = keyof PeerSnapshotInputs;
