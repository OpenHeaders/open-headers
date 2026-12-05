/**
 * What a drop on the Workspace Manager's list means: the one workspace
 * that moves, and the two it lands between.
 *
 * The page draws the list place by place, so the row a workspace is
 * dropped beside can be another place's. A workspace keeps to its own
 * place: its new neighbours are the nearest rows of its own group in the
 * order the drop leaves, and a drop that leaves its group's order as it
 * was moves nothing.
 */

export interface WorkspaceDrop {
  /** The workspace that moves. */
  readonly id: string;
  /** The workspace of its group it lands after; `null` where it lands first. */
  readonly afterId: string | null;
  /** The workspace of its group it lands before; `null` where it lands last. */
  readonly beforeId: string | null;
}

/**
 * @param drawn the workspace ids as the page draws them, a group a place; one group where the list is flat.
 */
export function dropOnTheList(
  drawn: readonly (readonly string[])[],
  movedId: string,
  overId: string,
): WorkspaceDrop | null {
  const rows = drawn.flat();
  const to = rows.indexOf(overId);
  const own = drawn.find((group) => group.includes(movedId));
  if (own === undefined || to < 0 || movedId === overId) return null;

  const afterTheDrop = rows.filter((id) => id !== movedId);
  afterTheDrop.splice(to, 0, movedId);
  const ownAfterTheDrop = afterTheDrop.filter((id) => own.includes(id));
  if (ownAfterTheDrop.every((id, index) => id === own[index])) return null;

  const at = ownAfterTheDrop.indexOf(movedId);
  return { id: movedId, afterId: ownAfterTheDrop[at - 1] ?? null, beforeId: ownAfterTheDrop[at + 1] ?? null };
}
