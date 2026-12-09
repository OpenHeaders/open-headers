/**
 * Workspace-tree runtime — trust at arrival, the tree's part
 * (`@openheaders/core/arrival-trust`). A folder opened as a workspace
 * someone else made arrives whole: the workspace is held before it is
 * minted, and what its tree brings later is trusted with it. A tree
 * bound to a workspace made on this host brings content in piece by
 * piece: each request collection its batches make is held before they
 * are applied.
 *
 * Both only where the host says this device keeps trust — a server by
 * itself marks nothing. A mark that cannot be kept throws, and the
 * write it stood before is not made.
 */

import { requestCollectionsMade } from '@openheaders/core/arrival-trust';
import type { WorkspaceTreeBindingRecord } from '@openheaders/core/storage';
import type { EmissionBatch } from '@openheaders/core/sync-builders/mutations/workspace-import-emission';
import { holdCollections, holdWorkspace } from '@openheaders/oracle/entity/arrival-trust-store';
import type { WorkspaceTreeRuntimeOptions } from './types';

type TrustKeeping = Pick<WorkspaceTreeRuntimeOptions, 'keepsArrivalTrust'>;

export async function holdAdoptedWorkspace(options: TrustKeeping, workspaceUid: string): Promise<void> {
  if (options.keepsArrivalTrust === true) await holdWorkspace(workspaceUid);
}

export async function holdCollectionsTreeMakes(
  options: TrustKeeping,
  record: WorkspaceTreeBindingRecord,
  batches: readonly EmissionBatch[],
): Promise<void> {
  if (options.keepsArrivalTrust !== true || record.adopted === true) return;
  const made = requestCollectionsMade(batches.flatMap(({ batch }) => batch.mutations));
  if (made.length > 0) await holdCollections(record.workspaceId, made);
}
