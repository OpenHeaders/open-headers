/**
 * A workspace's entry in the one record (the Permissions plan, section
 * 2: one record a workspace, and one voice for it) — what the back end
 * that speaks for a workspace said the person may do there.
 *
 * The voice is found through the workspace's Org: workspace → its Org →
 * the back end bound to that Org → that back end's kept word. Two back
 * ends can name one workspace; only the one bound to its Org is heard.
 * A workspace no back end speaks for has no entry: there the host speaks.
 */

import { speakersOfWorkspaces } from '../workspace-speakers';
import type { KeptActs } from './kept';
import { workspaceActsOfKeptWord } from './kept-reading';
import { WORKSPACE_ACTS, type WorkspaceAct } from './names';

export type WorkspaceActEntries = ReadonlyMap<string, ReadonlySet<WorkspaceAct>>;

export interface WorkspaceEntriesInputs {
  /** Every workspace the host holds → its Org. */
  readonly orgOfWorkspace: ReadonlyMap<string, string>;
  /** Org → the back end bound to it. */
  readonly backendOfOrg: ReadonlyMap<string, string>;
  /** Back end → its server's kept word; no entry where it never told. */
  readonly keptByBackend: Readonly<Record<string, KeptActs>>;
}

/**
 * What silence reads as. A back end that never told, and a told one
 * whose word does not name the workspace — one just made on this host
 * and not yet answered — hold every act: the server drops what it
 * drops, as before any server told acts.
 */
const EVERY_WORKSPACE_ACT: ReadonlySet<WorkspaceAct> = new Set(WORKSPACE_ACTS);

/** Each workspace a back end speaks for → the acts held there. Each back end's word is read once. */
export function workspaceEntriesOf(inputs: WorkspaceEntriesInputs): WorkspaceActEntries {
  const saidByBackend = new Map<string, WorkspaceActEntries | null>();
  const saidBy = (backendId: string): WorkspaceActEntries | null => {
    let said = saidByBackend.get(backendId);
    if (said === undefined) {
      const kept = inputs.keptByBackend[backendId] ?? null;
      said = kept === null ? null : workspaceActsOfKeptWord(kept);
      saidByBackend.set(backendId, said);
    }
    return said;
  };

  const entries = new Map<string, ReadonlySet<WorkspaceAct>>();
  for (const [workspaceId, backendId] of speakersOfWorkspaces(inputs.orgOfWorkspace, inputs.backendOfOrg)) {
    entries.set(workspaceId, saidBy(backendId)?.get(workspaceId) ?? EVERY_WORKSPACE_ACT);
  }
  return entries;
}
