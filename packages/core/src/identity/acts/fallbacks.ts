/**
 * The fallbacks — what a host goes by on a server that does not know an
 * act (the Permissions plan, section 2, the skew rules): the older act
 * such a server really judges by. Every act added after the first list
 * declares one here, and its suite proves it is what the older server
 * does. `null` is an act with no honest fallback: not held until the
 * server is updated.
 *
 * A fallback is an act declared before the one it stands for, so a walk
 * from fallback to fallback ends.
 */

import type { ServerAct, ServerActAddedLater, WorkspaceAct, WorkspaceActAddedLater } from './names';

const WORKSPACE_ACT_FALLBACKS: Readonly<Record<WorkspaceActAddedLater, WorkspaceAct | null>> = {};

const SERVER_ACT_FALLBACKS: Readonly<Record<ServerActAddedLater, ServerAct | null>> = {};

const FALLBACK_BY_WORKSPACE_ACT: Readonly<Partial<Record<WorkspaceAct, WorkspaceAct | null>>> = WORKSPACE_ACT_FALLBACKS;
const FALLBACK_BY_SERVER_ACT: Readonly<Partial<Record<ServerAct, ServerAct | null>>> = SERVER_ACT_FALLBACKS;

/** The act an older server judges a workspace's act by; `null` for an act of the first list and for one with none. */
export function fallbackOfWorkspaceAct(act: WorkspaceAct): WorkspaceAct | null {
  return FALLBACK_BY_WORKSPACE_ACT[act] ?? null;
}

/** The act an older server judges one of the server's acts by; `null` for an act of the first list and for one with none. */
export function fallbackOfServerAct(act: ServerAct): ServerAct | null {
  return FALLBACK_BY_SERVER_ACT[act] ?? null;
}
