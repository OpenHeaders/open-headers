/**
 * Which workspace a write takes off the workspace list: the removal the
 * list's own mutator mints names its workspace, and no other write
 * names one.
 */

import { describe, expect, it } from 'vitest';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type ExtensionWorkspaceSlot,
  extensionWorkspaceRemovedBy,
  type MutationBody,
  type MutatorContext,
  moveExtensionWorkspaceBefore,
  REQUEST_ENTITY_TYPE,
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

describe('the workspace a write takes off the list', () => {
  it("is the one the list's own removal names", () => {
    const [removal] = removeExtensionWorkspace(ctx(), { id: 'ws-team' }).batch.mutations;

    expect(extensionWorkspaceRemovedBy(removal.body)).toBe('ws-team');
  });

  it('is none for an add and a reorder of the list', () => {
    const [added] = setExtensionWorkspace(ctx(), { slot, orderKey: 'm' }).batch.mutations;
    const [moved] = moveExtensionWorkspaceBefore(ctx(), { id: 'ws-team', orderKey: 'g' }).batch.mutations;

    expect(extensionWorkspaceRemovedBy(added.body)).toBeUndefined();
    expect(extensionWorkspaceRemovedBy(moved.body)).toBeUndefined();
  });

  it("is none for a member taken off another set of the list, or off another kind's set", () => {
    const offAnotherSet: MutationBody = {
      kind: 'removeFromSet',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: 'pins',
      itemId: 'ws-team',
    };
    const offARequest: MutationBody = {
      kind: 'removeFromSet',
      type: REQUEST_ENTITY_TYPE,
      id: 'req-login',
      path: 'headers',
      itemId: 'ws-team',
    };
    const offARequestAtTheListsPath: MutationBody = { ...offARequest, path: EXTENSION_WORKSPACES_SET_PATH };

    expect(extensionWorkspaceRemovedBy(offAnotherSet)).toBeUndefined();
    expect(extensionWorkspaceRemovedBy(offARequest)).toBeUndefined();
    expect(extensionWorkspaceRemovedBy(offARequestAtTheListsPath)).toBeUndefined();
  });
});
