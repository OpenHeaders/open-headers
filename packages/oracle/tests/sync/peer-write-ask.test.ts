/**
 * What a hub asks of a peer for one write: the mapping's answer, the
 * plain write of its workspace where the table judges no act, and the
 * operator alone for a list write that names no workspace. Then how each
 * ask is audited and refused — under the names the gate has always had,
 * with the act it asked.
 */

import type { PriorOfWrite } from '@openheaders/core/identity';
import {
  EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  FILES_ENTITY_TYPE,
  FILES_ID,
  FILES_REFS_PATH,
  type MutationBody,
  PAUSE_MARKERS_ENTITY_TYPE,
  PAUSE_MARKERS_ID,
  PAUSE_MARKERS_PATH,
  RULE_ENTITY_TYPE,
  VAULT_ENTITY_TYPE,
  VAULT_ID,
  VAULT_PATH,
} from '@openheaders/core/sync';
import { describe, expect, it } from 'vitest';
import {
  ASKED_OF_THE_OPERATOR,
  listAskOf,
  whatAListWriteAsks,
  whatAWorkspaceWriteAsks,
  workspaceBatchAskOf,
} from '../../src/sync/mutation-stream-bridge/peer-ask';

const WORKSPACE = '01900000-aaaa-7000-8000-000000000001';
const LIST_ROW = {
  type: EXTENSION_WORKSPACE_ENTITY_TYPE,
  id: EXTENSION_WORKSPACE_ID,
  path: EXTENSION_WORKSPACES_SET_PATH,
} as const;

const HOLDS_NOTHING: PriorOfWrite = { setMember: () => undefined };
const holdsTheRow = (visibility?: string): PriorOfWrite => ({
  setMember: ({ itemId }) =>
    itemId === WORKSPACE ? { id: WORKSPACE, ...(visibility ? { visibility } : {}) } : undefined,
});

const ruleName: MutationBody = {
  kind: 'setField',
  type: RULE_ENTITY_TYPE,
  id: 'rule0001',
  path: 'name',
  value: 'Renamed',
};
const slot = (visibility?: string): MutationBody => ({
  kind: 'addToSet',
  ...LIST_ROW,
  itemId: WORKSPACE,
  item: { id: WORKSPACE, name: 'Team', ...(visibility ? { visibility } : {}) },
});

describe("what a peer's write to a workspace asks", () => {
  it('is what the mapping says: a rule field asks the update of a rule, a pause its own act', () => {
    expect(whatAWorkspaceWriteAsks(WORKSPACE, ruleName, HOLDS_NOTHING)).toEqual([
      { act: 'rule:update', workspaceId: WORKSPACE },
    ]);
    const pause: MutationBody = {
      kind: 'addToSet',
      type: PAUSE_MARKERS_ENTITY_TYPE,
      id: PAUSE_MARKERS_ID,
      path: PAUSE_MARKERS_PATH,
      itemId: 'rule0001',
      item: { id: 'rule0001' },
    };
    expect(whatAWorkspaceWriteAsks(WORKSPACE, pause, HOLDS_NOTHING)).toEqual([
      { act: 'rule:pause', workspaceId: WORKSPACE },
    ]);
  });

  it('asks the plain write of the workspace for a vault write, which the table judges by no act', () => {
    const secret: MutationBody = {
      kind: 'addToSet',
      type: VAULT_ENTITY_TYPE,
      id: VAULT_ID,
      path: VAULT_PATH,
      itemId: 'secret-0001',
      item: { id: 'secret-0001' },
    };
    expect(whatAWorkspaceWriteAsks(WORKSPACE, secret, HOLDS_NOTHING)).toEqual([
      { act: 'workspace:update', workspaceId: WORKSPACE },
    ]);
  });

  it('asks the plain write for a kind this build has no name for', () => {
    const unknown: MutationBody = {
      kind: 'setField',
      type: 'kind-of-a-newer-build',
      id: 'thing-1',
      path: 'name',
      value: 1,
    };
    expect(whatAWorkspaceWriteAsks(WORKSPACE, unknown, HOLDS_NOTHING)).toEqual([
      { act: 'workspace:update', workspaceId: WORKSPACE },
    ]);
  });

  it("judges a file's row by what the workspace holds: a create where it is not held, an update where it is", () => {
    const row: MutationBody = {
      kind: 'addToSet',
      type: FILES_ENTITY_TYPE,
      id: FILES_ID,
      path: FILES_REFS_PATH,
      itemId: 'file0001',
      item: { id: 'file0001' },
    };
    const holdsTheFile: PriorOfWrite = {
      setMember: ({ itemId }) => (itemId === 'file0001' ? { id: 'file0001' } : undefined),
    };
    expect(whatAWorkspaceWriteAsks(WORKSPACE, row, HOLDS_NOTHING)).toEqual([
      { act: 'file:create', workspaceId: WORKSPACE },
    ]);
    expect(whatAWorkspaceWriteAsks(WORKSPACE, row, holdsTheFile)).toEqual([
      { act: 'file:update', workspaceId: WORKSPACE },
    ]);
  });
});

describe("what a peer's write to the workspace list asks", () => {
  it('judges a slot on the workspace it names: a create where the row is not held, an update where it is', () => {
    expect(whatAListWriteAsks(slot(), HOLDS_NOTHING)).toEqual({
      of: 'acts',
      asked: [{ act: 'workspace:create', workspaceId: WORKSPACE }],
    });
    expect(whatAListWriteAsks(slot(), holdsTheRow())).toEqual({
      of: 'acts',
      asked: [{ act: 'workspace:update', workspaceId: WORKSPACE }],
    });
  });

  it('asks the update first and the visibility act after it where a held slot changes who can see', () => {
    expect(whatAListWriteAsks(slot('internal'), holdsTheRow())).toEqual({
      of: 'acts',
      asked: [
        { act: 'workspace:update', workspaceId: WORKSPACE },
        { act: 'workspace:visibility', workspaceId: WORKSPACE },
      ],
    });
  });

  it("asks the workspace's delete for a removal of its row, held or not", () => {
    const removal: MutationBody = { kind: 'removeFromSet', ...LIST_ROW, itemId: WORKSPACE };
    const asked = { of: 'acts', asked: [{ act: 'workspace:delete', workspaceId: WORKSPACE }] };
    expect(whatAListWriteAsks(removal, holdsTheRow())).toEqual(asked);
    expect(whatAListWriteAsks(removal, HOLDS_NOTHING)).toEqual(asked);
  });

  it('leaves a write that names no workspace to the operator: the pointer, and any other kind sent for the list', () => {
    const pointer: MutationBody = {
      kind: 'setField',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
      value: WORKSPACE,
    };
    expect(whatAListWriteAsks(pointer, holdsTheRow())).toEqual({ of: 'the-operator' });
    expect(whatAListWriteAsks(ruleName, holdsTheRow())).toEqual({ of: 'the-operator' });
  });
});

describe("how a peer's ask is audited and refused", () => {
  it('names the act of every ask of the list, under the capability the gate has always audited it by', () => {
    expect(listAskOf({ act: 'workspace:update', workspaceId: WORKSPACE })).toEqual({
      capability: 'workspace.write',
      act: 'workspace:update',
      workspaceId: WORKSPACE,
    });
    expect(listAskOf({ act: 'workspace:create', workspaceId: WORKSPACE })).toEqual({
      capability: 'workspace.create',
      act: 'workspace:create',
      workspaceId: WORKSPACE,
    });
    expect(listAskOf({ act: 'workspace:delete', workspaceId: WORKSPACE })).toEqual({
      capability: 'workspace.write',
      act: 'workspace:delete',
      workspaceId: WORKSPACE,
    });
    expect(listAskOf({ act: 'workspace:visibility', workspaceId: WORKSPACE })).toEqual({
      capability: 'daemon.workspace-visibility',
      act: 'workspace:visibility',
      workspaceId: WORKSPACE,
    });
  });

  it("tells a workspace's batch by the write's capability alone, and the operator's ask by no workspace", () => {
    expect(workspaceBatchAskOf(WORKSPACE)).toEqual({ capability: 'workspace.write', workspaceId: WORKSPACE });
    expect(ASKED_OF_THE_OPERATOR).toEqual({ capability: 'daemon.operator' });
  });

  it("names the act not held where a workspace's batch is refused", () => {
    expect(workspaceBatchAskOf(WORKSPACE, { act: 'rule:update', workspaceId: WORKSPACE })).toEqual({
      capability: 'workspace.write',
      act: 'rule:update',
      workspaceId: WORKSPACE,
    });
  });
});
