/**
 * A batch judged by what its writes ask, against who is there: every act
 * on its own workspace, the operator's alone of the operator, nothing
 * for a write outside the table, and a refusal that names the act.
 */

import { describe, expect, it } from 'vitest';
import {
  actsOfBatch,
  type IdentitySnapshot,
  judgeBatchByItsWrites,
  type PriorOfWrite,
  WORKSPACE_CREATE_FUNCTIONAL_ROLE,
  type WriteToJudge,
} from '../../../src/identity';
import type { MutationBody } from '../../../src/sync/envelope/types';
import { snapshotOf, WORKSPACE } from './_snapshots';
import { addToSet, holding, LIST_SCOPE, NOTHING_HELD, removeFromSet, setField } from './of-write/_writes';

const OTHER_WORKSPACE = '01900000-aaaa-7000-8000-000000000002';

const onTheWorkspace = (body: MutationBody): WriteToJudge => ({ workspaceId: WORKSPACE, body });
const onTheList = (body: MutationBody): WriteToJudge => ({ workspaceId: LIST_SCOPE, body });

const A_RULE_WRITE = onTheWorkspace(setField('rule', 'name'));
const A_RULE_PAUSE = onTheWorkspace(setField('rule', 'enabled'));
const A_VAULT_WRITE = onTheWorkspace(addToSet('vault', 'secrets', 'API_KEY'));
const A_LAYOUT_WRITE = onTheWorkspace(setField('layout-state', 'sidebar'));
const A_PEOPLE_WRITE = onTheWorkspace(addToSet('people', 'rows', 'person-1'));
const THE_ACTIVE_POINTER = onTheList(setField('extensionWorkspace', 'activeId'));
const deleteOf = (workspaceId: string) => onTheList(removeFromSet('extensionWorkspace', 'workspaces', workspaceId));
const slotOf = (workspaceId: string) => onTheList(addToSet('extensionWorkspace', 'workspaces', workspaceId));

const OPERATOR = snapshotOf({ operator: true });
const OWNER = snapshotOf({ grant: 'owner' });
const EDITOR = snapshotOf({ grant: 'editor' });
const VIEWER = snapshotOf({ grant: 'viewer' });
const MEMBER = snapshotOf();

const judged = (snapshot: IdentitySnapshot | null, writes: readonly WriteToJudge[], prior: PriorOfWrite) =>
  judgeBatchByItsWrites(snapshot, actsOfBatch(writes, prior));

describe('a batch judged by its writes', () => {
  it('allows a batch whose every act is held', () => {
    expect(judged(EDITOR, [A_RULE_WRITE, A_RULE_PAUSE], NOTHING_HELD)).toEqual({
      decision: { allow: true },
    });
  });

  it('refuses a batch naming the act not held and the workspace it was judged on', () => {
    expect(judged(VIEWER, [A_RULE_WRITE], NOTHING_HELD)).toEqual({
      decision: { allow: false, reason: 'insufficient-workspace-role' },
      refused: { act: 'rule:update', workspaceId: WORKSPACE },
    });
  });

  it('refuses nobody resolved whatever the batch asks, a write outside the table included', () => {
    for (const writes of [[A_RULE_WRITE], [A_VAULT_WRITE], []]) {
      expect(judged(null, writes, NOTHING_HELD)).toEqual({
        decision: { allow: false, reason: 'no-current-user' },
      });
    }
  });

  it("asks nothing for a write outside the table — the machine's own person's, whatever they hold", () => {
    for (const person of [VIEWER, MEMBER]) {
      expect(judged(person, [A_VAULT_WRITE, A_LAYOUT_WRITE], NOTHING_HELD).decision.allow).toBe(true);
    }
  });

  it('still asks the other writes of a batch that holds one outside the table', () => {
    expect(judged(VIEWER, [A_LAYOUT_WRITE, A_RULE_WRITE], NOTHING_HELD).refused).toEqual({
      act: 'rule:update',
      workspaceId: WORKSPACE,
    });
  });

  it('judges each act on its own workspace — a delete is asked on the workspace its slot names', () => {
    expect(judged(OWNER, [deleteOf(WORKSPACE)], NOTHING_HELD).decision.allow).toBe(true);
    expect(judged(EDITOR, [deleteOf(WORKSPACE)], NOTHING_HELD)).toEqual({
      decision: { allow: false, reason: 'insufficient-workspace-role' },
      refused: { act: 'workspace:delete', workspaceId: WORKSPACE },
    });
    expect(judged(OWNER, [deleteOf(WORKSPACE), deleteOf(OTHER_WORKSPACE)], NOTHING_HELD)).toEqual({
      decision: { allow: false, reason: 'no-workspace-role-assignment' },
      refused: { act: 'workspace:delete', workspaceId: OTHER_WORKSPACE },
    });
  });

  it('reads what is held before the write: a slot not held is a creation, one held an update', () => {
    const creator = snapshotOf({ functionalRoles: [WORKSPACE_CREATE_FUNCTIONAL_ROLE] });

    expect(judged(creator, [slotOf(OTHER_WORKSPACE)], NOTHING_HELD).decision.allow).toBe(true);
    expect(judged(EDITOR, [slotOf(OTHER_WORKSPACE)], NOTHING_HELD)).toEqual({
      decision: { allow: false, reason: 'workspace-create-not-granted' },
      refused: { act: 'workspace:create', workspaceId: OTHER_WORKSPACE },
    });
    expect(judged(EDITOR, [slotOf(WORKSPACE)], holding({ [WORKSPACE]: {} })).decision.allow).toBe(true);
  });

  it("asks the operator for a write that is the operator's alone, and names no act when refusing it", () => {
    expect(judged(OPERATOR, [THE_ACTIVE_POINTER], NOTHING_HELD).decision.allow).toBe(true);
    expect(judged(OWNER, [THE_ACTIVE_POINTER], NOTHING_HELD)).toEqual({
      decision: { allow: false, reason: 'not-daemon-operator' },
    });
  });

  it('asks nothing here for a record the server writes by itself — it is refused where the batch is applied', () => {
    expect(judged(VIEWER, [A_PEOPLE_WRITE], NOTHING_HELD).decision.allow).toBe(true);
  });

  it('allows the operator every batch of the table', () => {
    const writes = [A_RULE_WRITE, deleteOf(WORKSPACE), slotOf(OTHER_WORKSPACE), THE_ACTIVE_POINTER, A_VAULT_WRITE];

    expect(judged(OPERATOR, writes, NOTHING_HELD)).toEqual({ decision: { allow: true } });
  });
});
