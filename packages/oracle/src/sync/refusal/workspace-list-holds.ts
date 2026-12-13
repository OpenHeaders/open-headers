/**
 * The write to the workspace list an undo leaves in place (the
 * Permissions plan, section 5).
 *
 * A rename, a reorder, a visibility flip and a removal are undone as
 * any write is: the slot each changed, or took, reads again as the rest
 * of the log holds it. One write is not: a create, whose undo would take
 * the slot from over a workspace's data and its record of what was not
 * accepted.
 *
 * An add over a held slot and the add that made it are the same write,
 * so a create is told by the log: it is the earliest add of its slot
 * this host holds. That row never leaves by an undo, which keeps every
 * later add of the slot an update whatever else is undone.
 */

import { extensionWorkspaceNamedBy, type MutationEnvelope } from '@openheaders/core/sync';

export type WorkspaceListHold = 'workspace-create';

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
    const slotId = body.kind === 'addToSet' ? extensionWorkspaceNamedBy(body) : undefined;
    if (slotId === undefined) continue;
    if (!slotsMade.has(slotId) && named.has(mutationId)) holds.set(mutationId, 'workspace-create');
    slotsMade.add(slotId);
  }
  return holds;
}

/**
 * The create of `workspaceId` as `stored` holds it — the earliest add of
 * its slot, read off the global scope's log in stored order; `undefined`
 * where the log holds no add of it.
 */
export function workspaceCreateIn(
  stored: readonly MutationEnvelope[],
  workspaceId: string,
): MutationEnvelope | undefined {
  return stored.find(({ body }) => body.kind === 'addToSet' && extensionWorkspaceNamedBy(body) === workspaceId);
}
