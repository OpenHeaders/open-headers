/**
 * Which workspace a write of the workspace list names: the list's own
 * add, reorder and removal each name the slot they touch, and no other
 * write names one.
 */

import { describe, expect, it } from 'vitest';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type ExtensionWorkspaceSlot,
  extensionWorkspaceNamedBy,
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

describe('the workspace a write of the list names', () => {
  it("is the one the list's own add, reorder and removal each touch", () => {
    const [added] = setExtensionWorkspace(ctx(), { slot, orderKey: 'm' }).batch.mutations;
    const [moved] = moveExtensionWorkspaceBefore(ctx(), { id: 'ws-team', orderKey: 'g' }).batch.mutations;
    const [removal] = removeExtensionWorkspace(ctx(), { id: 'ws-team' }).batch.mutations;

    expect(extensionWorkspaceNamedBy(added.body)).toBe('ws-team');
    expect(extensionWorkspaceNamedBy(moved.body)).toBe('ws-team');
    expect(extensionWorkspaceNamedBy(removal.body)).toBe('ws-team');
  });

  it("is none for a write of another set of the list, of another kind's set, or of a field", () => {
    const ofAnotherSet: MutationBody = {
      kind: 'removeFromSet',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: 'pins',
      itemId: 'ws-team',
    };
    const ofARequest: MutationBody = {
      kind: 'removeFromSet',
      type: REQUEST_ENTITY_TYPE,
      id: 'req-login',
      path: 'headers',
      itemId: 'ws-team',
    };
    const ofARequestAtTheListsPath: MutationBody = { ...ofARequest, path: EXTENSION_WORKSPACES_SET_PATH };
    const ofAField: MutationBody = {
      kind: 'setField',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: 'activeWorkspaceId',
      value: 'ws-team',
    };

    expect(extensionWorkspaceNamedBy(ofAnotherSet)).toBeUndefined();
    expect(extensionWorkspaceNamedBy(ofARequest)).toBeUndefined();
    expect(extensionWorkspaceNamedBy(ofARequestAtTheListsPath)).toBeUndefined();
    expect(extensionWorkspaceNamedBy(ofAField)).toBeUndefined();
  });
});
