import { describe, expect, it } from 'vitest';
import { actsOfWrite } from '../../../../src/identity';
import type { MutationBody } from '../../../../src/sync/envelope/types';
import {
  addToSet,
  asked,
  create,
  everyWriteTo,
  holding,
  inTheListScope,
  moveBefore,
  NOTHING_HELD,
  removeFromSet,
  setField,
} from './_writes';

const LIST = 'extensionWorkspace';
const SLOTS = 'workspaces';
const TEAM = 'ws-team-a';

const OPERATOR_ALONE = { judged: 'operator-alone' };
const judge = (body: MutationBody, prior = NOTHING_HELD) => actsOfWrite(inTheListScope(body), prior);

describe("a write to a slot of the workspace list is judged on the workspace it names, never on the list's scope", () => {
  it('is the creation of a workspace when the judge holds none of that id', () => {
    expect(asked(judge(addToSet(LIST, SLOTS, TEAM, { name: 'Team A' })))).toEqual([`workspace:create on ${TEAM}`]);
  });

  it('is a creation alone, whatever visibility the new slot carries', () => {
    expect(asked(judge(addToSet(LIST, SLOTS, TEAM, { visibility: 'internal' })))).toEqual([
      `workspace:create on ${TEAM}`,
    ]);
  });

  it('is an update of a workspace the judge holds', () => {
    const prior = holding({ [TEAM]: { name: 'Team A' } });
    expect(asked(judge(addToSet(LIST, SLOTS, TEAM, { name: 'Team B' }), prior))).toEqual([
      `workspace:update on ${TEAM}`,
    ]);
  });

  it('asks the visibility act beside the update when who can see the workspace changes', () => {
    const prior = holding({ [TEAM]: { name: 'Team A' } });
    expect(asked(judge(addToSet(LIST, SLOTS, TEAM, { name: 'Team A', visibility: 'internal' }), prior))).toEqual([
      `workspace:update on ${TEAM}`,
      `workspace:visibility on ${TEAM}`,
    ]);
    const internal = holding({ [TEAM]: { visibility: 'internal' } });
    expect(asked(judge(addToSet(LIST, SLOTS, TEAM, { name: 'Team A' }), internal))).toEqual([
      `workspace:update on ${TEAM}`,
      `workspace:visibility on ${TEAM}`,
    ]);
  });

  it('reads a visibility by its meaning: a value no build knows is private, and the same value is no change', () => {
    const prior = holding({ [TEAM]: { visibility: 'internal' } });
    expect(asked(judge(addToSet(LIST, SLOTS, TEAM, { visibility: 'internal' }), prior))).toEqual([
      `workspace:update on ${TEAM}`,
    ]);
    const unset = holding({ [TEAM]: {} });
    expect(asked(judge(addToSet(LIST, SLOTS, TEAM, { visibility: 'partners' }), unset))).toEqual([
      `workspace:update on ${TEAM}`,
    ]);
    expect(asked(judge(addToSet(LIST, SLOTS, TEAM, { visibility: 'private' }), unset))).toEqual([
      `workspace:update on ${TEAM}`,
    ]);
  });

  it('is the deletion of the workspace when its slot is removed', () => {
    expect(asked(judge(removeFromSet(LIST, SLOTS, TEAM)))).toEqual([`workspace:delete on ${TEAM}`]);
  });

  it('is an update of the workspace when its slot is moved', () => {
    expect(asked(judge(moveBefore(LIST, SLOTS, TEAM)))).toEqual([`workspace:update on ${TEAM}`]);
  });
});

describe('a write to the list scope that names no workspace', () => {
  it("is the operator's alone on the list's own record", () => {
    expect(judge(setField(LIST, 'activeId'))).toEqual(OPERATOR_ALONE);
    expect(judge(create(LIST))).toEqual(OPERATOR_ALONE);
    expect(judge(addToSet(LIST, 'archived', TEAM))).toEqual(OPERATOR_ALONE);
  });

  it("is the operator's alone for any other kind, known to a workspace or to nobody", () => {
    for (const body of [...everyWriteTo('rule'), ...everyWriteTo('monitor')]) {
      expect(judge(body)).toEqual(OPERATOR_ALONE);
    }
  });
});
