/**
 * What a write asks of whoever makes it (the Permissions plan, section
 * 5): the mapping's answer, and the one thing it reads beside the write
 * itself.
 */

import type { ServerAct, WorkspaceAct } from '../names';

/**
 * One act a write asks. A workspace's act is judged on `workspaceId`;
 * the creation of a workspace is the server's act and is judged on
 * none — its `workspaceId` is the workspace the write would make.
 */
export interface ActAsked {
  readonly act: WorkspaceAct | Extract<ServerAct, 'workspace:create'>;
  readonly workspaceId: string;
}

export type WriteJudgement =
  /** The table decides: every act asked must be held. */
  | { readonly judged: 'by-acts'; readonly asked: readonly ActAsked[] }
  /** State of the machine's own person, never a row of the table. */
  | { readonly judged: 'outside-the-table' }
  /** Names nothing a role holds: the host's own operator alone. */
  | { readonly judged: 'operator-alone' }
  /** A record the server writes by itself: no person's write, the operator's included. */
  | { readonly judged: 'server-alone' };

/** What a server judges a write by when it has no name for what is written. */
export const A_WRITE_WITH_NO_NAME: WorkspaceAct = 'workspace:update';

export const OUTSIDE_THE_TABLE: WriteJudgement = { judged: 'outside-the-table' };
export const OPERATOR_ALONE: WriteJudgement = { judged: 'operator-alone' };
export const SERVER_ALONE: WriteJudgement = { judged: 'server-alone' };

export function asking(workspaceId: string, ...acts: ActAsked['act'][]): WriteJudgement {
  return { judged: 'by-acts', asked: acts.map((act) => ({ act, workspaceId })) };
}

export interface SetMemberNamed {
  readonly workspaceId: string;
  readonly type: string;
  readonly id: string;
  readonly path: string;
  readonly itemId: string;
}

/**
 * What the judge holds before the write lands. A server's gate hands in
 * its own state and a host's door its own, so both ask one mapping.
 */
export interface PriorOfWrite {
  /** The set member a write names, as the judge holds it now; `undefined` when it holds none. */
  setMember(named: SetMemberNamed): unknown;
}
