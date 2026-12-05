/**
 * A kept word read against this build's own acts (the Permissions plan,
 * section 2, the skew rules) — what one backend's server said the person
 * may do on each workspace it names and on the server itself, as acts
 * this build knows.
 *
 * A name this build does not know is left aside. An act the word does
 * not name is not held where the server knows it, and goes by its
 * declared fallback where the server does not. A workspace the word does
 * not name is absent: what its silence means is the reader's rule.
 */

import { fallbackOfServerAct, fallbackOfWorkspaceAct } from './fallbacks';
import type { KeptActs } from './kept';
import { SERVER_ACTS, type ServerAct, WORKSPACE_ACTS, type WorkspaceAct } from './names';

/**
 * Whether a server's word holds an act: as said where the word names it,
 * not held where the server knows it and did not name it, and otherwise
 * as its fallback is — walked from fallback to fallback until an act the
 * server knows. An act with no fallback left is not held.
 */
export function wordHolds<Name extends string>(
  act: Name,
  said: ReadonlySet<string>,
  known: ReadonlySet<string>,
  fallbackOf: (act: Name) => Name | null,
): boolean {
  let asked: Name | null = act;
  while (asked !== null) {
    if (said.has(asked)) return true;
    if (known.has(asked)) return false;
    asked = fallbackOf(asked);
  }
  return false;
}

function workspaceActsOfList(names: readonly string[], known: ReadonlySet<string>): ReadonlySet<WorkspaceAct> {
  const said = new Set(names);
  return new Set(WORKSPACE_ACTS.filter((act) => wordHolds(act, said, known, fallbackOfWorkspaceAct)));
}

/**
 * Each workspace the word names → the acts of this build held there.
 * Each distinct list is read once, so workspaces on the same footing
 * share one set.
 */
export function workspaceActsOfKeptWord(kept: KeptActs): ReadonlyMap<string, ReadonlySet<WorkspaceAct>> {
  const known = new Set(kept.known);
  const heldByList = kept.lists.map((names) => workspaceActsOfList(names, known));
  const heldByWorkspace = new Map<string, ReadonlySet<WorkspaceAct>>();
  for (const [workspaceId, place] of Object.entries(kept.workspaces)) {
    heldByWorkspace.set(workspaceId, heldByList[place]);
  }
  return heldByWorkspace;
}

/** The server's own acts of this build the word holds — the acts that name no workspace. */
export function serverActsOfKeptWord(kept: KeptActs): ReadonlySet<ServerAct> {
  const said = new Set(kept.server);
  const known = new Set(kept.known);
  return new Set(SERVER_ACTS.filter((act) => wordHolds(act, said, known, fallbackOfServerAct)));
}
