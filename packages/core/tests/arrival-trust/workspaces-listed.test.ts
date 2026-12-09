/**
 * The workspaces a set of changes lists — what a join brings a device:
 * a row written on the workspace list's own set, a new one and a
 * rewritten one alike, and nothing else. Read off what a change writes,
 * whatever scope its envelope names.
 */

import { describe, expect, it } from 'vitest';
import { workspaceListed, workspacesListed } from '../../src/arrival-trust';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type ExtensionWorkspaceSlot,
  type MutationEnvelope,
  type MutatorContext,
} from '../../src/sync';
import {
  buildMoveExtensionWorkspaceBeforeBatch,
  buildRemoveExtensionWorkspaceBatch,
  buildSetActiveExtensionWorkspaceBatch,
  buildSetExtensionWorkspaceBatch,
} from '../../src/sync-builders/mutations/extension-workspace-mutations';
import { seedRequestCollection } from '../../src/sync-builders/projections/request-collection-projection';

let clock = 1_000;
const ctx = (workspaceId: string = EXTENSION_WORKSPACE_GLOBAL_SCOPE): MutatorContext => ({
  workspaceId,
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'wire' },
  surfaceId: 'wire',
  deviceId: 'wire-device',
});

const aSlot = (id: string, name: string = id): ExtensionWorkspaceSlot => ({
  id,
  kind: 'team',
  name,
  createdAt: '2026-12-06T00:00:00.000Z',
  updatedAt: '2026-12-06T00:00:00.000Z',
  orgId: 'org-test',
});

const listed = (id: string, name?: string): MutationEnvelope[] =>
  buildSetExtensionWorkspaceBatch({ slot: aSlot(id, name), orderKey: 'a1' }, ctx()).batch.mutations;

describe('workspacesListed', () => {
  it('lists nothing of no change', () => {
    expect(workspacesListed([])).toEqual([]);
  });

  it('names the workspace a row written on the list names', () => {
    expect(workspacesListed(listed('w1'))).toEqual(['w1']);
  });

  it('names each workspace the changes list, in the order listed', () => {
    expect(workspacesListed([...listed('w2'), ...listed('w1')])).toEqual(['w2', 'w1']);
  });

  it('names a workspace listed twice once: a row and its rewrite are one workspace', () => {
    expect(workspacesListed([...listed('w1'), ...listed('w1', 'Renamed')])).toEqual(['w1']);
  });

  it("lists nothing of a row's removal or its move", () => {
    const removed = buildRemoveExtensionWorkspaceBatch({ id: 'w1' }, ctx()).batch.mutations;
    const moved = buildMoveExtensionWorkspaceBeforeBatch({ id: 'w1', orderKey: 'a0' }, ctx()).batch.mutations;

    expect(removed.length).toBeGreaterThan(0);
    expect(moved.length).toBeGreaterThan(0);
    expect(workspacesListed([...removed, ...moved])).toEqual([]);
  });

  it("lists nothing of the host's pointer, nor of a change inside a workspace", () => {
    const pointed = buildSetActiveExtensionWorkspaceBatch({ id: 'w1' }, ctx()).batch.mutations;
    const inside = seedRequestCollection(
      {
        schemaVersion: 5,
        uid: 'c1',
        path: 'requests/c1',
        name: 'c1',
        variables: [],
        pinnedEnvironmentIds: [],
        defaultEnvironmentId: null,
      },
      ctx('w1'),
    ).mutations;

    expect(pointed.length).toBeGreaterThan(0);
    expect(inside.length).toBeGreaterThan(0);
    expect(workspacesListed([...pointed, ...inside])).toEqual([]);
  });

  it('lists nothing of a set of the list record that is not its workspaces', () => {
    const [row] = listed('w1');
    if (row?.body.kind !== 'addToSet') throw new Error('expected a row written on the list');
    const elsewhere: MutationEnvelope = { ...row, body: { ...row.body, path: 'pinned' } };

    expect(workspacesListed([elsewhere])).toEqual([]);
  });

  it('names a row whatever scope its envelope names: a batch is routed by what it writes', () => {
    const underAnotherId = listed('w1').map((envelope) => ({ ...envelope, workspaceId: 'w0' }));

    expect(workspacesListed(underAnotherId)).toEqual(['w1']);
  });
});

describe('workspaceListed', () => {
  it('answers the workspace one change lists, and null for one that lists none', () => {
    expect(
      workspaceListed({
        kind: 'addToSet',
        type: EXTENSION_WORKSPACE_ENTITY_TYPE,
        id: EXTENSION_WORKSPACE_ID,
        path: EXTENSION_WORKSPACES_SET_PATH,
        itemId: 'w1',
        item: aSlot('w1'),
      }),
    ).toBe('w1');
    expect(
      workspaceListed({
        kind: 'removeFromSet',
        type: EXTENSION_WORKSPACE_ENTITY_TYPE,
        id: EXTENSION_WORKSPACE_ID,
        path: EXTENSION_WORKSPACES_SET_PATH,
        itemId: 'w1',
      }),
    ).toBeNull();
    expect(
      workspaceListed({
        kind: 'addToSet',
        type: 'rule',
        id: 'r1',
        path: EXTENSION_WORKSPACES_SET_PATH,
        itemId: 'w1',
        item: {},
      }),
    ).toBeNull();
  });
});
