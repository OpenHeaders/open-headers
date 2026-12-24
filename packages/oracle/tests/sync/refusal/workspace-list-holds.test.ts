/**
 * The write to the workspace list an undo leaves in place (the
 * Permissions plan, section 5): the add that made a slot — told from a
 * later add of that slot by the log's own order. A removal is let go.
 * The same order names a workspace's create to the road that keeps one.
 */

import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  type ExtensionWorkspaceSlot,
  type MutationEnvelope,
  type MutatorContext,
  moveExtensionWorkspaceBefore,
  removeExtensionWorkspace,
  setExtensionWorkspace,
} from '@openheaders/core/sync';
import { beforeEach, describe, expect, it } from 'vitest';
import { workspaceCreateIn, workspaceListHolds } from '../../../src/sync/refusal/workspace-list-holds';

const NOW = '2026-12-01T00:00:00.000Z';

let clock = 1_000;
const ctx = (): MutatorContext => ({
  workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-a' },
  surfaceId: 'workbench',
  deviceId: 'device-a',
});

const slot = (id: string, name: string): ExtensionWorkspaceSlot => ({
  id,
  kind: 'team',
  name,
  createdAt: NOW,
  updatedAt: NOW,
  orgId: 'org-test',
});

const added = (id: string, name: string): MutationEnvelope =>
  setExtensionWorkspace(ctx(), { slot: slot(id, name), orderKey: 'm' }).batch.mutations[0];
const removed = (id: string): MutationEnvelope => removeExtensionWorkspace(ctx(), { id }).batch.mutations[0];
const moved = (id: string): MutationEnvelope =>
  moveExtensionWorkspaceBefore(ctx(), { id, orderKey: 'g' }).batch.mutations[0];

const naming = (...envelopes: MutationEnvelope[]): Set<string> => new Set(envelopes.map((env) => env.mutationId));

beforeEach(() => {
  clock = 1_000;
});

describe('the write to the workspace list an undo leaves in place', () => {
  it('keeps the add that made a slot', () => {
    const made = added('ws-team', 'Team');

    expect([...workspaceListHolds([made], naming(made))]).toEqual([[made.mutationId, 'workspace-create']]);
  });

  it('lets a later add of a held slot go', () => {
    const made = added('ws-team', 'Team');
    const renamed = added('ws-team', 'Renamed');

    expect(workspaceListHolds([made, renamed], naming(renamed)).size).toBe(0);
  });

  it('keeps the create alone where a create and a rename are named together', () => {
    const made = added('ws-team', 'Team');
    const renamed = added('ws-team', 'Renamed');

    expect([...workspaceListHolds([made, renamed], naming(made, renamed))]).toEqual([
      [made.mutationId, 'workspace-create'],
    ]);
  });

  it('lets a removal go', () => {
    const made = added('ws-team', 'Team');
    const gone = removed('ws-team');

    expect(workspaceListHolds([made, gone], naming(gone)).size).toBe(0);
  });

  it('keeps the create alone where a create and its removal are named together', () => {
    const made = added('ws-team', 'Team');
    const gone = removed('ws-team');

    expect([...workspaceListHolds([made, gone], naming(made, gone))]).toEqual([[made.mutationId, 'workspace-create']]);
  });

  it('lets a reorder go', () => {
    const made = added('ws-team', 'Team');
    const reordered = moved('ws-team');

    expect(workspaceListHolds([made, reordered], naming(reordered)).size).toBe(0);
  });

  it('holds no reorder and no removal of a slot whose add the log does not hold', () => {
    const reordered = moved('ws-team');
    const gone = removed('ws-team');

    expect(workspaceListHolds([reordered], naming(reordered)).size).toBe(0);
    expect(workspaceListHolds([gone], naming(gone)).size).toBe(0);
  });

  it('tells each slot apart', () => {
    const team = added('ws-team', 'Team');
    const docs = added('ws-docs', 'Docs');
    const teamRenamed = added('ws-team', 'Renamed');

    expect([...workspaceListHolds([team, docs, teamRenamed], naming(docs, teamRenamed))]).toEqual([
      [docs.mutationId, 'workspace-create'],
    ]);
  });

  it('holds nothing it was not asked about', () => {
    const made = added('ws-team', 'Team');
    const gone = removed('ws-team');

    expect(workspaceListHolds([made, gone], new Set()).size).toBe(0);
  });

  it('leaves a set of another path to the undo', () => {
    const made = added('ws-team', 'Team');
    const elsewhere: MutationEnvelope = {
      ...made,
      mutationId: 'elsewhere',
      body: {
        kind: 'addToSet',
        type: EXTENSION_WORKSPACE_ENTITY_TYPE,
        id: EXTENSION_WORKSPACE_ID,
        path: 'pins',
        itemId: 'ws-team',
        item: slot('ws-team', 'Team'),
      },
    };

    expect(workspaceListHolds([elsewhere], naming(elsewhere)).size).toBe(0);
  });
});

describe("a workspace's create, as the list's log holds it", () => {
  it('is the earliest add of its slot, whatever was added, moved or removed after', () => {
    const made = added('ws-team', 'Team');
    const renamed = added('ws-team', 'Renamed');
    const reordered = moved('ws-team');
    const gone = removed('ws-team');

    expect(workspaceCreateIn([made, renamed, reordered, gone], 'ws-team')).toBe(made);
  });

  it("is its own slot's, with another workspace's add ahead of it", () => {
    const docs = added('ws-docs', 'Docs');
    const team = added('ws-team', 'Team');

    expect(workspaceCreateIn([docs, team], 'ws-team')).toBe(team);
  });

  it('is none where the log holds no add of the slot: a reorder and a removal make none', () => {
    expect(workspaceCreateIn([moved('ws-team'), removed('ws-team')], 'ws-team')).toBeUndefined();
    expect(workspaceCreateIn([], 'ws-team')).toBeUndefined();
  });
});
