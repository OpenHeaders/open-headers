/**
 * The acts message a server sends, built from the fact (the Permissions
 * plan, section 2): whole right after the greeting, and on a change only
 * what differs between the fact as last told and the fact now.
 *
 * {@link actsChangeMessage} and the host's fold (`kept.ts`) are a pair:
 * a host that folds the change onto what the first fact's whole message
 * left keeps what the second fact's whole message would leave.
 */

import { SYNC_ACTS_TYPE, type SyncActsChangeMessage, type SyncActsWholeMessage } from '../../protocol/acts';
import type { ActsFact } from './fact';

/** Everything the fact says — what a host is told right after the greeting. */
export function wholeActsMessage(fact: ActsFact): SyncActsWholeMessage {
  return {
    type: SYNC_ACTS_TYPE,
    whole: true,
    known: fact.known,
    server: fact.server,
    lists: fact.lists,
    workspaces: fact.workspaces,
  };
}

const NOTHING_HELD: readonly string[] = [];

function sameNames(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((name, index) => name === b[index]);
}

function heldOn(fact: ActsFact, workspaceId: string): readonly string[] | undefined {
  return Object.hasOwn(fact.workspaces, workspaceId) ? fact.lists[fact.workspaces[workspaceId]] : undefined;
}

/**
 * What differs between two facts, or `null` when they say the same: each
 * workspace whose list moved points at its list now, one held before and
 * not now points at an empty list, and the server's acts ride only when
 * they moved. The two facts are judged over the same workspaces by their
 * caller — a workspace neither names is not in question.
 */
export function actsChangeMessage(before: ActsFact, after: ActsFact): SyncActsChangeMessage | null {
  const lists: Array<readonly string[]> = [];
  const placeByList = new Map<readonly string[], number>();
  const workspaces: Record<string, number> = {};
  const point = (workspaceId: string, held: readonly string[]): void => {
    let place = placeByList.get(held);
    if (place === undefined) {
      place = lists.length;
      lists.push(held);
      placeByList.set(held, place);
    }
    workspaces[workspaceId] = place;
  };

  for (const [workspaceId, place] of Object.entries(after.workspaces)) {
    const held = after.lists[place];
    const heldBefore = heldOn(before, workspaceId);
    if (heldBefore === undefined || !sameNames(heldBefore, held)) point(workspaceId, held);
  }
  for (const workspaceId of Object.keys(before.workspaces)) {
    if (!Object.hasOwn(after.workspaces, workspaceId)) point(workspaceId, NOTHING_HELD);
  }

  const serverMoved = !sameNames(before.server, after.server);
  if (!serverMoved && lists.length === 0) return null;
  return {
    type: SYNC_ACTS_TYPE,
    whole: false,
    ...(serverMoved ? { server: after.server } : {}),
    lists,
    workspaces,
  };
}
