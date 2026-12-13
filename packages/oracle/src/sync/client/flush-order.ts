/**
 * The order a flush sends one backend's queued writes in: the workspace
 * list's first, then every workspace's, each group as the queue drained
 * it.
 *
 * A workspace's writes stand on the list's write that makes the
 * workspace: a back end refuses a write of a workspace it does not hold.
 * The queue drains oldest first, but the list and each workspace stamp
 * their writes from clocks of their own, so the drain's order alone does
 * not promise the list's write is ahead of them.
 *
 * A list's removal sent ahead of the removed workspace's older writes
 * loses nothing a back end would keep: those writes are of a workspace
 * that is leaving it.
 */

import { EXTENSION_WORKSPACE_GLOBAL_SCOPE, type MutationEnvelope } from '@openheaders/core/sync';

export function listWritesFirst(drained: readonly MutationEnvelope[]): MutationEnvelope[] {
  const ofTheList: MutationEnvelope[] = [];
  const ofAWorkspace: MutationEnvelope[] = [];
  for (const envelope of drained) {
    if (envelope.workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE) ofTheList.push(envelope);
    else ofAWorkspace.push(envelope);
  }
  return [...ofTheList, ...ofAWorkspace];
}
