/**
 * What is wrong with a write to a slot of the workspace list: the id a
 * slot is kept under is a workspace's, and a slot added says the same id
 * inside. The list's own writes have no fault.
 */

import { describe, expect, it } from 'vitest';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type ExtensionWorkspaceSlot,
  extensionWorkspaceSlotFault,
  type MutationBody,
  type MutatorContext,
  moveExtensionWorkspaceBefore,
  REQUEST_ENTITY_TYPE,
  type RemoveFromSetMutation,
  removeExtensionWorkspace,
  setExtensionWorkspace,
} from '../../../../src/sync';

const ctx = (): MutatorContext => ({
  workspaceId: '__global__',
  orgId: 'org-test',
  hlc: { physicalMs: 1_000, logical: 0, nodeId: 'node-x' },
  surfaceId: 'workbench',
  deviceId: 'device-a',
});

const slot: ExtensionWorkspaceSlot = {
  id: 'ws-team',
  kind: 'team',
  name: 'Team',
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
  orgId: 'org-test',
};

const removalOf = (itemId: string): RemoveFromSetMutation => ({
  kind: 'removeFromSet',
  type: EXTENSION_WORKSPACE_ENTITY_TYPE,
  id: EXTENSION_WORKSPACE_ID,
  path: EXTENSION_WORKSPACES_SET_PATH,
  itemId,
});

const addOf = (itemId: string, item: unknown): MutationBody => ({
  kind: 'addToSet',
  type: EXTENSION_WORKSPACE_ENTITY_TYPE,
  id: EXTENSION_WORKSPACE_ID,
  path: EXTENSION_WORKSPACES_SET_PATH,
  itemId,
  item,
  orderKey: 'm',
});

describe("a write to a slot of the workspace list, as the list's own mutators mint it", () => {
  it('has no fault: an add, a reorder, a removal', () => {
    const [added] = setExtensionWorkspace(ctx(), { slot, orderKey: 'm' }).batch.mutations;
    const [moved] = moveExtensionWorkspaceBefore(ctx(), { id: 'ws-team', orderKey: 'g' }).batch.mutations;
    const [removal] = removeExtensionWorkspace(ctx(), { id: 'ws-team' }).batch.mutations;

    expect(extensionWorkspaceSlotFault(added.body)).toBeNull();
    expect(extensionWorkspaceSlotFault(moved.body)).toBeNull();
    expect(extensionWorkspaceSlotFault(removal.body)).toBeNull();
  });
});

describe('a slot named by no workspace id', () => {
  it.each([
    ['a parent folder', '..'],
    ['a path', '../ws-team'],
    ['a nested path', 'ws-team/files'],
    ['the empty string', ''],
    ["the list's own scope", '__global__'],
  ])('is a fault for a removal of %s', (_what, itemId) => {
    expect(extensionWorkspaceSlotFault(removalOf(itemId))).toBe(
      'a slot of the workspace list named by no workspace id',
    );
  });

  it('is a fault for an add and for a reorder too', () => {
    expect(extensionWorkspaceSlotFault(addOf('..', { ...slot, id: '..' }))).toBe(
      'a slot of the workspace list named by no workspace id',
    );
    expect(
      extensionWorkspaceSlotFault({
        kind: 'moveBefore',
        type: EXTENSION_WORKSPACE_ENTITY_TYPE,
        id: EXTENSION_WORKSPACE_ID,
        path: EXTENSION_WORKSPACES_SET_PATH,
        itemId: '..',
        orderKey: 'g',
      }),
    ).toBe('a slot of the workspace list named by no workspace id');
  });
});

describe('a slot added under one id that says another inside', () => {
  it('is a fault: the write is judged on the id it is kept under and the list shows the one inside', () => {
    expect(extensionWorkspaceSlotFault(addOf('ws-team', { ...slot, id: 'ws-other' }))).toBe(
      'a slot of the workspace list whose own id is not the one it is kept under',
    );
  });

  it('is a fault where the slot says no id, or is no record', () => {
    const { id: _dropped, ...withoutId } = slot;
    expect(extensionWorkspaceSlotFault(addOf('ws-team', withoutId))).not.toBeNull();
    expect(extensionWorkspaceSlotFault(addOf('ws-team', null))).not.toBeNull();
    expect(extensionWorkspaceSlotFault(addOf('ws-team', 'ws-team'))).not.toBeNull();
  });
});

describe('a write that touches no slot of the list', () => {
  it("has no fault to say: another set of the list, a field of it, another kind's set at the list's path", () => {
    const ofAnotherSet: MutationBody = { ...removalOf('..'), path: 'pins' };
    const ofAField: MutationBody = {
      kind: 'setField',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: 'activeId',
      value: '..',
    };
    const ofARequest: MutationBody = { ...removalOf('..'), type: REQUEST_ENTITY_TYPE, id: 'req-login' };

    expect(extensionWorkspaceSlotFault(ofAnotherSet)).toBeNull();
    expect(extensionWorkspaceSlotFault(ofAField)).toBeNull();
    expect(extensionWorkspaceSlotFault(ofARequest)).toBeNull();
  });
});
