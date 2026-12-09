/**
 * Phase B — projector reads post-commit state for the global scope's
 * two singletons (the workspace list, the host-local active pointer)
 * and returns null for non-matching envelopes / cold-oracle cases.
 * Mirrors `files-post-state.test.ts` shape.
 */

import {
  ACTIVE_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  EXTENSION_WORKSPACE_ID,
  type ExtensionWorkspaceSlot,
  type MutationEnvelope,
  type MutatorContext,
  mintExtensionWorkspaceBatch,
  moveExtensionWorkspaceBefore,
  RULE_ENTITY_TYPE,
  removeExtensionWorkspace,
  setActiveWorkspace,
  setExtensionWorkspace,
} from '@openheaders/core/sync';
import { seedExtensionWorkspaces } from '@openheaders/core/sync-builders/projections/extension-workspace-projection';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { InMemoryBroadcast } from '@openheaders/oracle/sync/broadcast';
import { buildSchemaRegistry, GLOBAL_REGISTRY } from '@openheaders/oracle/sync/entity-registry';
import { InMemoryMutationLog } from '@openheaders/oracle/sync/mutation-log';
import { EntityOracle, type LockAcquirer } from '@openheaders/oracle/sync/oracle';
import { InMemoryPendingIntents } from '@openheaders/oracle/sync/pending-intents';
import {
  projectExtensionWorkspacePostState,
  projectExtensionWorkspaceSingleton,
} from '@openheaders/oracle/sync/post-state/extension-workspace-post-state';
import { describe, expect, it } from 'vitest';

const lock: LockAcquirer = async (_ws, _t, _id, fn) => fn();
const ctx = (ms: number): MutatorContext => ({
  workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
  hlc: { physicalMs: ms, logical: 0, nodeId: 'n0' },
  surfaceId: 's',
  deviceId: 'd',
});

const ws = (overrides: Partial<ExtensionWorkspace> = {}): ExtensionWorkspace => ({
  schemaVersion: 5,
  id: 'ws-a',
  kind: 'personal',
  name: 'Workspace A',
  sortIndex: 0,
  createdAt: '2026-04-30T10:00:00.000Z',
  updatedAt: '2026-04-30T10:00:00.000Z',
  orgId: 'org-test',
  ...overrides,
});

const slot = (overrides: Partial<ExtensionWorkspaceSlot> = {}): ExtensionWorkspaceSlot => ({
  id: 'ws-a',
  kind: 'personal',
  name: 'Workspace A',
  createdAt: '2026-04-30T10:00:00.000Z',
  updatedAt: '2026-04-30T10:00:00.000Z',
  orgId: 'org-test',
  ...overrides,
});

function newOracle(): EntityOracle {
  return new EntityOracle({
    workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
    lock,
    log: new InMemoryMutationLog(),
    intents: new InMemoryPendingIntents(),
    broadcast: new InMemoryBroadcast(),
    // The global registry declares the pointer singleton observable
    // without a create — a bare `setActiveWorkspace` materializes.
    schemas: buildSchemaRegistry(GLOBAL_REGISTRY),
  });
}

/** The replicated pointer older builds wrote on the shared list record. */
const legacyActiveId = (ms: number, id: string) =>
  mintExtensionWorkspaceBatch(ctx(ms), [
    {
      kind: 'setField',
      type: EXTENSION_WORKSPACE_ENTITY_TYPE,
      id: EXTENSION_WORKSPACE_ID,
      path: EXTENSION_WORKSPACE_ACTIVE_ID_PATH,
      value: id,
    },
  ]);

describe('projectExtensionWorkspacePostState', () => {
  it('returns post-state after seed + setExtensionWorkspace', async () => {
    const oracle = newOracle();
    await oracle.apply(seedExtensionWorkspaces([ws()], 'ws-a', ctx(1)), 'person');
    const intent = setExtensionWorkspace(ctx(2), {
      slot: slot({ id: 'ws-b', name: 'New' }),
      orderKey: 'p',
    });
    const result = await oracle.apply(intent.batch, 'person');
    expect(result.ok).toBe(true);
    const post = projectExtensionWorkspacePostState(oracle, intent.batch.mutations[0]);
    expect(post).not.toBeNull();
    expect(post?.workspaces.map((w) => w.id)).toEqual(['ws-a', 'ws-b']);
    expect(post?.activeWorkspaceId).toBe('ws-a');
  });

  it('drops a workspace after removeExtensionWorkspace', async () => {
    const oracle = newOracle();
    await oracle.apply(
      seedExtensionWorkspaces([ws({ id: 'ws-a' }), ws({ id: 'ws-b', sortIndex: 1, name: 'B' })], 'ws-a', ctx(1)),
      'person',
    );
    await oracle.apply(removeExtensionWorkspace(ctx(2), { id: 'ws-a' }).batch, 'person');
    const post = projectExtensionWorkspaceSingleton(oracle);
    expect(post?.workspaces.map((w) => w.id)).toEqual(['ws-b']);
  });

  it('flips activeWorkspaceId by LWW on setActiveWorkspace — the pointer singleton', async () => {
    const oracle = newOracle();
    await oracle.apply(
      seedExtensionWorkspaces([ws({ id: 'ws-a' }), ws({ id: 'ws-b', sortIndex: 1, name: 'B' })], 'ws-a', ctx(1)),
      'person',
    );
    const flip = setActiveWorkspace(ctx(2), { id: 'ws-b' });
    await oracle.apply(flip.batch, 'person');
    expect(projectExtensionWorkspaceSingleton(oracle)?.activeWorkspaceId).toBe('ws-b');
    // A pointer-type envelope carries the composed post-state too.
    const post = projectExtensionWorkspacePostState(oracle, flip.batch.mutations[0]);
    expect(post?.workspaces.map((w) => w.id)).toEqual(['ws-a', 'ws-b']);
    expect(post?.activeWorkspaceId).toBe('ws-b');
  });

  it('materializes the pointer without a create — the registry declares the singleton observable', async () => {
    const oracle = newOracle();
    await oracle.apply(seedExtensionWorkspaces([ws({ id: 'ws-a' })], null, ctx(1)), 'person');
    expect(projectExtensionWorkspaceSingleton(oracle)?.activeWorkspaceId).toBeNull();
    await oracle.apply(setActiveWorkspace(ctx(2), { id: 'ws-a' }).batch, 'person');
    expect(projectExtensionWorkspaceSingleton(oracle)?.activeWorkspaceId).toBe('ws-a');
  });

  it('ignores legacy activeId rows on the list record — the composed pointer wins, by type and path', async () => {
    const oracle = newOracle();
    await oracle.apply(
      seedExtensionWorkspaces([ws({ id: 'ws-a' }), ws({ id: 'ws-b', sortIndex: 1, name: 'B' })], 'ws-a', ctx(1)),
      'person',
    );
    // A newer legacy row (an older hub's replicated pointer) names ws-b.
    await oracle.apply(legacyActiveId(5, 'ws-b'), 'person');
    expect(projectExtensionWorkspaceSingleton(oracle)?.activeWorkspaceId).toBe('ws-a');
    // The generic store still records the field; nobody reads it.
    const record = oracle.materializeOne(EXTENSION_WORKSPACE_ENTITY_TYPE, EXTENSION_WORKSPACE_ID);
    expect(record?.data).toMatchObject({ [EXTENSION_WORKSPACE_ACTIVE_ID_PATH]: 'ws-b' });
    // With no pointer row at all, a legacy row still composes to null.
    const bare = newOracle();
    await bare.apply(seedExtensionWorkspaces([ws({ id: 'ws-a' })], null, ctx(1)), 'person');
    await bare.apply(legacyActiveId(2, 'ws-a'), 'person');
    expect(projectExtensionWorkspaceSingleton(bare)?.activeWorkspaceId).toBeNull();
  });

  it('seeds the pointer as the active-workspace singleton, never as the legacy field', async () => {
    const batch = seedExtensionWorkspaces([ws({ id: 'ws-a' })], 'ws-a', ctx(1));
    const pointerBodies = batch.mutations.filter((m) => m.body.type === ACTIVE_WORKSPACE_ENTITY_TYPE);
    expect(pointerBodies.map((m) => m.body.kind)).toEqual(['create', 'setField']);
    expect(batch.mutations.some((m) => m.body.kind === 'setField' && m.body.path === 'activeId')).toBe(false);
    // One batch, ticked HLCs in mint order across both entities.
    const logical = batch.mutations.map((m) => m.hlc.logical);
    expect(logical).toEqual([...logical].sort((a, b) => a - b));
    expect(new Set(logical).size).toBe(logical.length);
  });

  it('reorders workspaces by orderKey via moveExtensionWorkspaceBefore', async () => {
    const oracle = newOracle();
    await oracle.apply(
      seedExtensionWorkspaces([ws({ id: 'ws-a' }), ws({ id: 'ws-b', sortIndex: 1, name: 'B' })], 'ws-a', ctx(1)),
      'person',
    );
    // Seed assigns ascending keys (m, n by walk); moving ws-b before ws-a
    // means giving it a key < 'm'. Use 'a' as a known-low marker.
    await oracle.apply(moveExtensionWorkspaceBefore(ctx(2), { id: 'ws-b', orderKey: 'a' }).batch, 'person');
    const post = projectExtensionWorkspaceSingleton(oracle);
    expect(post?.workspaces.map((w) => w.id)).toEqual(['ws-b', 'ws-a']);
    // sortIndex re-emitted from projection-position, not the legacy field
    expect(post?.workspaces.map((w) => w.sortIndex)).toEqual([0, 1]);
  });

  it('keeps the latest payload on concurrent same-id sets (LWW)', async () => {
    const oracle = newOracle();
    await oracle.apply(seedExtensionWorkspaces([], null, ctx(1)), 'person');
    await oracle.apply(
      setExtensionWorkspace(ctx(2), { slot: slot({ id: 'w', name: 'old' }), orderKey: 'm' }).batch,
      'person',
    );
    await oracle.apply(
      setExtensionWorkspace(ctx(3), { slot: slot({ id: 'w', name: 'new' }), orderKey: 'm' }).batch,
      'person',
    );
    const post = projectExtensionWorkspaceSingleton(oracle);
    expect(post?.workspaces[0].name).toBe('new');
  });

  it('carries visibility through the projection — unknown future values ride verbatim, never drop the slot', async () => {
    // The forward-tolerant decode law (the access-foundation plan §6):
    // the sync row keeps visibility a plain string, so a value minted
    // by a newer build survives this projector unchanged; narrowing to
    // the known vocabulary happens at enforcement/render sites only.
    const oracle = newOracle();
    await oracle.apply(seedExtensionWorkspaces([ws({ id: 'ws-a', visibility: 'internal' })], 'ws-a', ctx(1)), 'person');
    await oracle.apply(
      setExtensionWorkspace(ctx(2), {
        slot: slot({ id: 'ws-b', name: 'B', visibility: 'org-only-future-value' }),
        orderKey: 'p',
      }).batch,
      'person',
    );
    const post = projectExtensionWorkspaceSingleton(oracle);
    expect(post?.workspaces.map((w) => [w.id, w.visibility])).toEqual([
      ['ws-a', 'internal'],
      ['ws-b', 'org-only-future-value'],
    ]);
  });

  it('returns null for non-matching envelopes', () => {
    const oracle = newOracle();
    const ruleEnvelope: MutationEnvelope = {
      mutationId: 'm',
      hlc: { physicalMs: 1, logical: 0, nodeId: 'n' },
      origin: { surfaceId: 's', deviceId: 'd' },
      workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
      orgId: 'org-test',
      mutatorVersion: 1,
      body: { kind: 'setField', type: RULE_ENTITY_TYPE, id: 'r', path: 'name', value: 'x' },
    };
    expect(projectExtensionWorkspacePostState(oracle, ruleEnvelope)).toBeNull();
  });

  it('returns null on a cold oracle (singleton not yet seeded)', () => {
    const oracle = newOracle();
    expect(projectExtensionWorkspaceSingleton(oracle)).toBeNull();
  });

  it('seeds with no active id when null', async () => {
    const oracle = newOracle();
    await oracle.apply(seedExtensionWorkspaces([ws()], null, ctx(1)), 'person');
    const post = projectExtensionWorkspaceSingleton(oracle);
    expect(post?.activeWorkspaceId).toBeNull();
  });

  it('projects a hydrated log of legacy seed triplets: the last list by LWW, a null pointer', async () => {
    // Three pre-upgrade boots, fresh ids each, the pointer as the legacy field.
    const history = [
      ...seedExtensionWorkspaces([ws()], null, ctx(1)).mutations,
      ...legacyActiveId(2, 'ws-a').mutations,
      ...seedExtensionWorkspaces([ws(), ws({ id: 'ws-b', name: 'B', sortIndex: 1 })], null, ctx(3)).mutations,
      ...legacyActiveId(4, 'ws-b').mutations,
      ...seedExtensionWorkspaces([ws(), ws({ id: 'ws-b', name: 'B renamed', sortIndex: 1 })], null, ctx(5)).mutations,
      ...legacyActiveId(6, 'ws-a').mutations,
    ];
    const oracle = newOracle();
    await oracle.hydrate(history);
    const post = projectExtensionWorkspaceSingleton(oracle);
    expect(post?.workspaces.map((w) => [w.id, w.name])).toEqual([
      ['ws-a', 'Workspace A'],
      ['ws-b', 'B renamed'],
    ]);
    expect(post?.activeWorkspaceId).toBeNull();
  });
});
