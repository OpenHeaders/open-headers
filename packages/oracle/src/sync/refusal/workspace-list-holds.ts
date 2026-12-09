/**
 * The writes to the workspace list an undo leaves in place (the
 * Permissions plan, section 5).
 *
 * A rename, a reorder and a visibility flip change a slot the list goes
 * on holding, and are undone as any write is. Two are not: a removal,
 * whose purge of that workspace's data ran at its own commit, and a
 * create, whose undo would take the slot from over a workspace's data
 * and its record of what was not accepted.
 *
 * An add over a held slot and the add that made it are the same write,
 * so a create is told by the log: it is the earliest add of its slot
 * this host holds. That row never leaves by an undo, which keeps every
 * later add of the slot an update whatever else is undone.
 */

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACES_SET_PATH,
  type MutationEnvelope,
} from '@openheaders/core/sync';

export type WorkspaceListHold = 'workspace-create' | 'workspace-removal';

/**
 * Which of the `named` writes the list keeps, read off the global
 * scope's whole log in stored order.
 */
export function workspaceListHolds(
  stored: readonly MutationEnvelope[],
  named: ReadonlySet<string>,
): Map<string, WorkspaceListHold> {
  const holds = new Map<string, WorkspaceListHold>();
  const slotsMade = new Set<string>();
  for (const { mutationId, body } of stored) {
    if (body.type !== EXTENSION_WORKSPACE_ENTITY_TYPE) continue;
    if (body.kind !== 'addToSet' && body.kind !== 'removeFromSet') continue;
    if (body.path !== EXTENSION_WORKSPACES_SET_PATH) continue;
    if (body.kind === 'removeFromSet') {
      if (named.has(mutationId)) holds.set(mutationId, 'workspace-removal');
      continue;
    }
    if (!slotsMade.has(body.itemId) && named.has(mutationId)) holds.set(mutationId, 'workspace-create');
    slotsMade.add(body.itemId);
  }
  return holds;
}
