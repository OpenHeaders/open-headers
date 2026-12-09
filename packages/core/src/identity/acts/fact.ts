/**
 * The fact — what a person may do, as a server tells a host (the
 * Permissions plan, section 2: the wire carries acts, never the role's
 * name). Read off a snapshot by asking the resolver for every act, so
 * the fact cannot say other than a gate does.
 *
 * It names no person. A workspace's acts are a list of names in the
 * order {@link WORKSPACE_ACTS} declares them; people on the same footing
 * hold the same list, so each distinct list is carried once and a
 * workspace points at its place.
 */

import { hasAct, type IdentitySnapshot, isOperator, readableWorkspaceIds } from '../resolver';
import { type Act, SERVER_ACTS, type ServerAct, WORKSPACE_ACTS, type WorkspaceAct } from './names';

export interface ActsFact {
  /** Every act this build knows — what a host reads a name it was not sent against. */
  readonly known: readonly Act[];
  /** The server's acts the person holds. */
  readonly server: readonly ServerAct[];
  /** Each distinct list of a workspace's acts, once. */
  readonly lists: ReadonlyArray<readonly WorkspaceAct[]>;
  /** Workspace id → the place of its list in `lists`. A workspace the person holds nothing on is absent. */
  readonly workspaces: Readonly<Record<string, number>>;
}

/** Every act this build knows, a workspace's first. */
export const KNOWN_ACTS: readonly Act[] = [...WORKSPACE_ACTS, ...SERVER_ACTS];

/** The server's acts a snapshot holds; nobody resolved holds none. */
export function serverActsHeld(snapshot: IdentitySnapshot | null): ServerAct[] {
  return SERVER_ACTS.filter((act) => hasAct(snapshot, act).allow);
}

/** The acts a snapshot holds on one workspace — one entry of the fact. */
export function workspaceActsHeld(snapshot: IdentitySnapshot | null, workspaceId: string): WorkspaceAct[] {
  const onWorkspace = { workspaceId };
  return WORKSPACE_ACTS.filter((act) => hasAct(snapshot, act, onWorkspace).allow);
}

/**
 * The workspaces a snapshot's fact is judged over. The operator's are
 * the host's own, which no snapshot enumerates; anyone else's are the
 * ones their snapshot reads. `only` narrows to the workspaces a change
 * names, so a change judges nothing else.
 */
export function workspaceIdsToJudge(
  snapshot: IdentitySnapshot | null,
  hostWorkspaceIds: ReadonlySet<string>,
  only?: ReadonlySet<string>,
): string[] {
  if (snapshot === null) return [];
  if (isOperator(snapshot)) {
    return only ? [...only].filter((workspaceId) => hostWorkspaceIds.has(workspaceId)) : [...hostWorkspaceIds];
  }
  return only ? [...only] : readableWorkspaceIds(snapshot);
}

/**
 * The whole fact of a snapshot over the workspaces handed in. The
 * caller names the workspaces to judge: a directory user's are the ones
 * their snapshot reads, the operator's are every workspace of the host,
 * which no snapshot enumerates.
 */
export function actsFactOf(snapshot: IdentitySnapshot | null, workspaceIds: Iterable<string>): ActsFact {
  const lists: WorkspaceAct[][] = [];
  const placeByNames = new Map<string, number>();
  const workspaces: Record<string, number> = {};
  for (const workspaceId of workspaceIds) {
    const held = workspaceActsHeld(snapshot, workspaceId);
    if (held.length === 0) continue;
    const names = held.join(' ');
    let place = placeByNames.get(names);
    if (place === undefined) {
      place = lists.length;
      lists.push(held);
      placeByNames.set(names, place);
    }
    workspaces[workspaceId] = place;
  }
  return { known: KNOWN_ACTS, server: serverActsHeld(snapshot), lists, workspaces };
}
