/**
 * What saving a draft asks (the Permissions plan, section 2: a draft is
 * the person's own, only its Save needs an act) — the one question a
 * page asks before it offers Save for an editor of a kind. A draft of a
 * thing that does not exist yet asks the thing's create; of one that
 * does, its update.
 *
 * No editor keeps a draft of a record of ordered sets or of the
 * workspace list, and a kind with no row has no name here: each asks
 * what a server judges a write with no name by, so the answer is never
 * wider than the server's own.
 */

import type { WorkspaceAct } from '../names';
import { A_WRITE_WITH_NO_NAME } from './judgement';
import { writeRowOfKind } from './kinds';

export type SaveJudgement =
  /** The table decides: the act must be held on the workspace the draft is saved into. */
  | { readonly judged: 'by-act'; readonly act: WorkspaceAct }
  /** State of the machine's own person: saved whoever the person is. */
  | { readonly judged: 'outside-the-table' }
  /** A record the server writes by itself: no person saves it. */
  | { readonly judged: 'server-alone' };

const OUTSIDE_THE_TABLE: SaveJudgement = { judged: 'outside-the-table' };
const SERVER_ALONE: SaveJudgement = { judged: 'server-alone' };

const asking = (act: WorkspaceAct): SaveJudgement => ({ judged: 'by-act', act });

export function actOfSave(kind: string, exists: boolean): SaveJudgement {
  const row = writeRowOfKind(kind);
  switch (row?.judged) {
    case 'outside-the-table':
      return OUTSIDE_THE_TABLE;
    case 'server-alone':
      return SERVER_ALONE;
    case 'as-a-thing':
      return asking(exists ? `${row.thing}:update` : `${row.thing}:create`);
    case 'as-one-act':
      return asking(row.act);
    case 'by-member':
      return asking(`${row.thing}:update`);
    default:
      return asking(A_WRITE_WITH_NO_NAME);
  }
}
