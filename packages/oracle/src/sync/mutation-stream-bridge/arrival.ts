import { workspacesListed } from '@openheaders/core/arrival-trust';
import type { MutationBatch } from '@openheaders/core/sync';

import { getWorkspace } from '../../workspace/extension-workspace-store';
import { getOracleHostHooks } from '../host-hooks';

/**
 * The workspaces a batch brings to a device that keeps trust at arrival
 * (`@openheaders/core/arrival-trust`): each one it lists that this host
 * does not hold — joined from a server, or made in the person's other
 * app on this machine. A row for a workspace held here (a rename, the
 * echo of an own create) brings none, and a host that keeps no trust (a
 * server by itself) is brought none to hold.
 */
export function workspacesToHold(batch: MutationBatch): string[] {
  if (getOracleHostHooks().keepsArrivalTrust !== true) return [];
  return workspacesListed(batch.mutations).filter((workspaceId) => getWorkspace(workspaceId) === null);
}
