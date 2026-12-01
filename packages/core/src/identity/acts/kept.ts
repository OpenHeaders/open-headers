/**
 * What a host keeps of a server's word on acts (the Permissions plan,
 * section 2: the server's last word stands) — the acts message's whole
 * form without its envelope, folded message by message.
 *
 * Names are kept as sent: reading one against this build's own table is
 * the reader's concern. The kept form is the same however it arrived —
 * each distinct list once, and no workspace pointing at an empty list.
 */

import type { SyncActsMessage } from '../../protocol/acts';

export interface KeptActs {
  /** Every act the server knows, as it said. */
  readonly known: readonly string[];
  /** The server's acts the person holds. */
  readonly server: readonly string[];
  /** Each distinct list of a workspace's acts, once. */
  readonly lists: ReadonlyArray<readonly string[]>;
  /**
   * Workspace id → the place of its list in `lists`. A workspace absent
   * here was not named: what that reads as is the reader's rule.
   */
  readonly workspaces: Readonly<Record<string, number>>;
}

type NamesByWorkspace = Map<string, readonly string[]>;

function namesByWorkspace(
  lists: ReadonlyArray<readonly string[]>,
  workspaces: Readonly<Record<string, number>>,
): NamesByWorkspace {
  const names: NamesByWorkspace = new Map();
  for (const [workspaceId, place] of Object.entries(workspaces)) {
    const held = lists[place];
    if (held.length > 0) names.set(workspaceId, held);
  }
  return names;
}

function compose(known: readonly string[], server: readonly string[], names: NamesByWorkspace): KeptActs {
  const lists: Array<readonly string[]> = [];
  // Workspaces on the same footing share one list; its names are spelled out once.
  const placeByList = new Map<readonly string[], number>();
  const placeByNames = new Map<string, number>();
  const workspaces: Record<string, number> = {};
  for (const [workspaceId, held] of names) {
    let place = placeByList.get(held);
    if (place === undefined) {
      const key = JSON.stringify(held);
      place = placeByNames.get(key);
      if (place === undefined) {
        place = lists.length;
        lists.push(held);
        placeByNames.set(key, place);
      }
      placeByList.set(held, place);
    }
    workspaces[workspaceId] = place;
  }
  return { known, server, lists, workspaces };
}

function sameNames(a: readonly string[], b: readonly string[]): boolean {
  return a.length === b.length && a.every((name, index) => name === b[index]);
}

/** Whether two kept records say the same, whatever order their workspaces and lists are stored in. */
function saysTheSame(a: KeptActs, b: KeptActs): boolean {
  if (!sameNames(a.known, b.known) || !sameNames(a.server, b.server)) return false;
  const ids = Object.keys(a.workspaces);
  if (ids.length !== Object.keys(b.workspaces).length) return false;
  return ids.every((workspaceId) => {
    const place = b.workspaces[workspaceId];
    return place !== undefined && sameNames(a.lists[a.workspaces[workspaceId]], b.lists[place]);
  });
}

/**
 * The kept record after one message. A whole message replaces it; a
 * change re-points the workspaces it names and drops one that points at
 * an empty list. A change with nothing kept leaves nothing kept: applied,
 * it would read as a whole record that holds only what the change named.
 *
 * Returns `kept` itself when the message changes nothing, so a caller
 * can tell by reference that there is nothing to write.
 */
export function keptActsAfter(kept: KeptActs | null, message: SyncActsMessage): KeptActs | null {
  if (message.whole) {
    const next = compose(message.known, message.server, namesByWorkspace(message.lists, message.workspaces));
    return kept !== null && saysTheSame(kept, next) ? kept : next;
  }
  if (kept === null) return null;
  const names = namesByWorkspace(kept.lists, kept.workspaces);
  for (const [workspaceId, place] of Object.entries(message.workspaces)) {
    const told = message.lists[place];
    if (told.length === 0) names.delete(workspaceId);
    else names.set(workspaceId, told);
  }
  const next = compose(kept.known, message.server ?? kept.server, names);
  return saysTheSame(kept, next) ? kept : next;
}
