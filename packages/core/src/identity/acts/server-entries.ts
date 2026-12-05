/**
 * An Org's entry in the one record (the Permissions plan, section 2) —
 * what the back end bound to an Org said the person may do on its
 * server: the acts that name no workspace, the making of one among them.
 *
 * An Org no back end is bound to has no entry: there the host speaks.
 */

import type { KeptActs } from './kept';
import { serverActsOfKeptWord } from './kept-reading';
import { SERVER_ACTS, type ServerAct } from './names';

export type ServerActEntries = ReadonlyMap<string, ReadonlySet<ServerAct>>;

export interface ServerEntriesInputs {
  /** Org → the back end bound to it. */
  readonly backendOfOrg: ReadonlyMap<string, string>;
  /** Back end → its server's kept word; no entry where it never told. */
  readonly keptByBackend: Readonly<Record<string, KeptActs>>;
}

/**
 * What silence reads as. A back end that never told holds every act of
 * its server, as a workspace it speaks for does (`workspace-entries`):
 * the server refuses what it refuses, as before any server told acts.
 */
const EVERY_SERVER_ACT: ReadonlySet<ServerAct> = new Set(SERVER_ACTS);

/** Each Org a back end is bound to → the acts of its server held there. */
export function serverEntriesOf(inputs: ServerEntriesInputs): ServerActEntries {
  const entries = new Map<string, ReadonlySet<ServerAct>>();
  for (const [orgId, backendId] of inputs.backendOfOrg) {
    const kept = inputs.keptByBackend[backendId] ?? null;
    entries.set(orgId, kept === null ? EVERY_SERVER_ACT : serverActsOfKeptWord(kept));
  }
  return entries;
}
