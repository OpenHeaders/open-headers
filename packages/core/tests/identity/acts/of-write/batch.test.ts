import { describe, expect, it } from 'vitest';
import { actsOfBatch } from '../../../../src/identity';
import {
  addToSet,
  create,
  inTheListScope,
  inTheWorkspace,
  NOTHING_HELD,
  removeFromSet,
  setField,
  WORKSPACE,
} from './_writes';

const told = (batch: ReturnType<typeof actsOfBatch>) =>
  batch.asked.map(({ act, workspaceId }) => `${act} on ${workspaceId}`).sort();

describe('a batch asks the union of what its writes ask', () => {
  it('names each act once, however many writes ask it', () => {
    const batch = actsOfBatch(
      [
        inTheWorkspace(create('folder')),
        inTheWorkspace(addToSet('collection', 'folders', 'folder-1')),
        inTheWorkspace(setField('rule', 'name')),
        inTheWorkspace(setField('rule', 'enabled')),
      ],
      NOTHING_HELD,
    );
    expect(told(batch)).toEqual([
      `rule:create on ${WORKSPACE}`,
      `rule:pause on ${WORKSPACE}`,
      `rule:update on ${WORKSPACE}`,
    ]);
    expect(batch.operatorAlone).toBe(false);
  });

  it('keeps apart the same act asked on two workspaces', () => {
    const batch = actsOfBatch(
      [
        inTheListScope(removeFromSet('extensionWorkspace', 'workspaces', 'ws-a')),
        inTheListScope(removeFromSet('extensionWorkspace', 'workspaces', 'ws-b')),
      ],
      NOTHING_HELD,
    );
    expect(told(batch)).toEqual(['workspace:delete on ws-a', 'workspace:delete on ws-b']);
  });

  it("asks nothing for a write outside the table, and says so when one write is the operator's alone", () => {
    expect(actsOfBatch([inTheWorkspace(addToSet('vault', 'secrets', 'API_KEY'))], NOTHING_HELD)).toEqual({
      asked: [],
      operatorAlone: false,
      serverAlone: false,
    });
    const batch = actsOfBatch(
      [
        inTheListScope(setField('extensionWorkspace', 'activeId')),
        inTheListScope(addToSet('extensionWorkspace', 'workspaces', 'ws-a')),
      ],
      NOTHING_HELD,
    );
    expect(told(batch)).toEqual(['workspace:create on ws-a']);
    expect(batch.operatorAlone).toBe(true);
    expect(batch.serverAlone).toBe(false);
  });

  it('says so when one write is to a record the server writes by itself, beside what the others ask', () => {
    const batch = actsOfBatch(
      [inTheWorkspace(setField('rule', 'name')), inTheWorkspace(addToSet('people', 'rows', 'member-1'))],
      NOTHING_HELD,
    );
    expect(told(batch)).toEqual([`rule:update on ${WORKSPACE}`]);
    expect(batch.serverAlone).toBe(true);
    expect(batch.operatorAlone).toBe(false);
  });
});
