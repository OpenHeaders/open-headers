/** Writes as a host mints them, and what a judge holds — for the suites of the mapping from a write to its act. */

import type { PriorOfWrite, WriteJudgement, WriteToJudge } from '../../../../src/identity';
import type { MutationBody } from '../../../../src/sync/envelope/types';

export const WORKSPACE = 'ws-team';
export const LIST_SCOPE = '__global__';
const ENTITY = 'entity-1';

export const create = (type: string): MutationBody => ({ kind: 'create', type, id: ENTITY, payload: {} });
export const restore = (type: string): MutationBody => ({
  kind: 'create',
  type,
  id: ENTITY,
  payload: {},
  restore: true,
});
export const remove = (type: string): MutationBody => ({ kind: 'delete', type, id: ENTITY });
export const setField = (type: string, path: string): MutationBody => ({
  kind: 'setField',
  type,
  id: ENTITY,
  path,
  value: 'x',
});
export const unsetField = (type: string, path: string): MutationBody => ({
  kind: 'unsetField',
  type,
  id: ENTITY,
  path,
});
export const addToSet = (type: string, path: string, itemId: string, item: unknown = {}): MutationBody => ({
  kind: 'addToSet',
  type,
  id: ENTITY,
  path,
  itemId,
  item,
});
export const removeFromSet = (type: string, path: string, itemId: string): MutationBody => ({
  kind: 'removeFromSet',
  type,
  id: ENTITY,
  path,
  itemId,
});
export const moveBefore = (type: string, path: string, itemId: string): MutationBody => ({
  kind: 'moveBefore',
  type,
  id: ENTITY,
  path,
  itemId,
  orderKey: 'a0',
});

/** A body of a kind this build has no name for, as a newer build would send it. */
export const fromANewerBuild = (type: string): MutationBody =>
  JSON.parse(JSON.stringify({ kind: 'archive', type, id: ENTITY }));

/** One body of each of the seven kinds, none on a fine field. */
export function everyWriteTo(type: string, setPath = 'items'): MutationBody[] {
  return [
    create(type),
    restore(type),
    remove(type),
    setField(type, 'name'),
    unsetField(type, 'description'),
    addToSet(type, setPath, 'member-1'),
    removeFromSet(type, setPath, 'member-1'),
    moveBefore(type, setPath, 'member-1'),
  ];
}

export const NOTHING_HELD: PriorOfWrite = { setMember: () => undefined };

/** A judge that holds these set members, by item id. */
export function holding(members: Readonly<Record<string, unknown>>): PriorOfWrite {
  return { setMember: ({ itemId }) => members[itemId] };
}

export const inTheWorkspace = (body: MutationBody): WriteToJudge => ({ workspaceId: WORKSPACE, body });
export const inTheListScope = (body: MutationBody): WriteToJudge => ({ workspaceId: LIST_SCOPE, body });

/** The acts a judgement asks, each with the workspace it is judged on; a judgement that asks none fails the test. */
export function asked(judgement: WriteJudgement): string[] {
  if (judgement.judged !== 'by-acts') throw new Error(`judged ${judgement.judged}, not by acts`);
  return judgement.asked.map(({ act, workspaceId }) => `${act} on ${workspaceId}`);
}
