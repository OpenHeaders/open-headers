/**
 * The mapping from a write to its act (the Permissions plan, section
 * 5) — the one function a server's gate and a host's door both ask.
 * Total: every write gets an answer, and one this build has no name
 * for is a plain write to its workspace.
 */

import type { MutationBody, MutationEnvelope } from '../../../sync/envelope/types';
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '../../../sync/mutators/extension-workspace/types';
import type { WorkspaceAct } from '../names';
import { fineActOfField } from './fine-fields';
import {
  A_WRITE_WITH_NO_NAME,
  type ActAsked,
  asking,
  OPERATOR_ALONE,
  OUTSIDE_THE_TABLE,
  type PriorOfWrite,
  SERVER_ALONE,
  type WriteJudgement,
} from './judgement';
import { type KindRow, type LivedThing, writeRowOfKind } from './kinds';
import { isSetWrite } from './set-write';
import { judgeWorkspaceListWrite } from './workspace-list';

export type { ActAsked, PriorOfWrite, SetMemberNamed, WriteJudgement } from './judgement';
export { isServerAloneKind, kindsWithAWriteRow } from './kinds';
export { actOfSave, type SaveJudgement } from './of-save';

export type WriteToJudge = Pick<MutationEnvelope, 'workspaceId' | 'body'>;

export function actsOfWrite(write: WriteToJudge, prior: PriorOfWrite): WriteJudgement {
  const { workspaceId, body } = write;
  const row = writeRowOfKind(body.type);
  if (row?.judged === 'outside-the-table') return OUTSIDE_THE_TABLE;
  if (row?.judged === 'server-alone') return SERVER_ALONE;
  // The list's kind is applied to the list whatever scope its envelope names, so it is judged as the list's.
  if (row?.judged === 'as-the-workspace-list') return judgeWorkspaceListWrite(body, prior);
  if (workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE) return OPERATOR_ALONE;
  return asking(workspaceId, actOnAWorkspace(row, write, prior));
}

/** What a batch asks as a whole: it is applied all or nothing, so every act of every write must be held. */
export interface BatchJudgement {
  readonly asked: readonly ActAsked[];
  readonly operatorAlone: boolean;
  /** One write is to a record the server writes by itself: no person may send the batch. */
  readonly serverAlone: boolean;
}

export function actsOfBatch(writes: readonly WriteToJudge[], prior: PriorOfWrite): BatchJudgement {
  const asked = new Map<string, ActAsked>();
  let operatorAlone = false;
  let serverAlone = false;
  for (const write of writes) {
    const judgement = actsOfWrite(write, prior);
    if (judgement.judged === 'operator-alone') operatorAlone = true;
    if (judgement.judged === 'server-alone') serverAlone = true;
    if (judgement.judged !== 'by-acts') continue;
    for (const ask of judgement.asked) asked.set(`${ask.act} ${ask.workspaceId}`, ask);
  }
  return { asked: [...asked.values()], operatorAlone, serverAlone };
}

function actOnAWorkspace(row: KindRow | undefined, write: WriteToJudge, prior: PriorOfWrite): WorkspaceAct {
  const { body } = write;
  switch (row?.judged) {
    case 'as-a-thing':
      return actOnAThing(row.thing, body);
    case 'as-one-act':
      return row.act;
    case 'by-member':
      return actOnAMember(row.thing, row.membersPath, write, prior);
    case 'by-set':
      return (isSetWrite(body) ? row.actBySetPath.get(body.path) : undefined) ?? A_WRITE_WITH_NO_NAME;
    default:
      return A_WRITE_WITH_NO_NAME;
  }
}

function actOnAThing(thing: LivedThing, body: MutationBody): WorkspaceAct {
  switch (body.kind) {
    case 'create':
      return `${thing}:create`;
    case 'delete':
      return `${thing}:delete`;
    case 'setField':
    case 'unsetField':
      return fineActOfField(body.type, body.path) ?? `${thing}:update`;
    case 'addToSet':
    case 'removeFromSet':
    case 'moveBefore':
      return `${thing}:update`;
    default:
      return A_WRITE_WITH_NO_NAME;
  }
}

function actOnAMember(thing: LivedThing, membersPath: string, write: WriteToJudge, prior: PriorOfWrite): WorkspaceAct {
  const { workspaceId, body } = write;
  if (!isSetWrite(body) || body.path !== membersPath) return `${thing}:update`;
  if (body.kind === 'removeFromSet') return `${thing}:delete`;
  if (body.kind === 'moveBefore') return `${thing}:update`;
  const held = prior.setMember({ workspaceId, type: body.type, id: body.id, path: body.path, itemId: body.itemId });
  return held === undefined ? `${thing}:create` : `${thing}:update`;
}
