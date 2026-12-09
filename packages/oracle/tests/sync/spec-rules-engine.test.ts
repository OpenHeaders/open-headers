/**
 * The workspace's rules file at the engine.
 *
 * It is one record a workspace, there before any create, holding one
 * text. A save is held as written, told on the broadcast event under
 * its own key, read back in a snapshot and on a channel of its own, and
 * kept in the workspace's storage key by its cache. A removal is told
 * the same way — the text then null — and clears the stored copy, which
 * is what a host that plans the workspace's folder reads.
 */

import { type HostStorage, type StorageKey, setHostStorage, wsKeys } from '@openheaders/core/storage';
import { type MutatorContext, removeSpecRules, SPEC_RULES_ENTITY_TYPE, setSpecRulesText } from '@openheaders/core/sync';
import { seedSpecRules } from '@openheaders/core/sync-builders/projections/spec-rules-projection';
import type { SpecRules } from '@openheaders/core/types';
import * as v from 'valibot';
import { beforeEach, describe, expect, it } from 'vitest';
import { SYNC_GATE_RULES } from '../../src/rpc/sync-gate-rules';
import { InMemoryBroadcast } from '../../src/sync/broadcast';
import { createSpecRulesCache } from '../../src/sync/caches/spec-rules-cache';
import {
  buildLocalWriteValidator,
  buildProjectorPipeline,
  buildSchemaRegistry,
  SPEC_RULES_REGISTRATION,
  singletonSnapshot,
  WORKSPACE_REGISTRY,
} from '../../src/sync/entity-registry';
import { InMemoryMutationLog } from '../../src/sync/mutation-log';
import { EntityOracle } from '../../src/sync/oracle';
import { InMemoryPendingIntents } from '../../src/sync/pending-intents';
import { projectSpecRulesSingleton } from '../../src/sync/post-state/spec-rules-post-state';

const WORKSPACE = 'ws-1';

const HOUSE: SpecRules = { text: '# Payments house rules\r\nrules:\n  house-owner: warn # by John Doe' };
const STRICTER: SpecRules = { text: 'rules:\n  house-owner: error\n' };

let clock = 1_000;
const ctx = (): MutatorContext => ({
  workspaceId: WORKSPACE,
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-a' },
  surfaceId: 'workbench',
  deviceId: 'device-a',
});

function createHostStorageFake(): HostStorage & { store: Map<string, unknown> } {
  const store = new Map<string, unknown>();
  return {
    store,
    async get<T>(spec: StorageKey<T>): Promise<T | undefined> {
      return store.get(spec.key) as T | undefined;
    },
    async getValidated<T>(spec: StorageKey<T>, schema: v.GenericSchema<unknown, T>): Promise<T | null> {
      const read = v.safeParse(schema, store.get(spec.key));
      return read.success ? read.output : null;
    },
    async set<T>(spec: StorageKey<T>, value: T): Promise<void> {
      store.set(spec.key, value);
    },
    async remove(specs: StorageKey<unknown> | ReadonlyArray<StorageKey<unknown>>): Promise<void> {
      for (const spec of [specs].flat()) store.delete(spec.key);
    },
  } as unknown as HostStorage & { store: Map<string, unknown> };
}

function makeEngine(): { oracle: EntityOracle; broadcast: InMemoryBroadcast } {
  const broadcast = new InMemoryBroadcast();
  const oracle = new EntityOracle({
    workspaceId: WORKSPACE,
    lock: async (_ws, _type, _id, fn) => fn(),
    log: new InMemoryMutationLog(),
    intents: new InMemoryPendingIntents(),
    broadcast,
    schemas: buildSchemaRegistry(WORKSPACE_REGISTRY),
    validateLocalWrite: buildLocalWriteValidator(WORKSPACE_REGISTRY),
  });
  return { oracle, broadcast };
}

/** A persist settles a task after the write that caused it. */
const settled = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 0));

let storage: ReturnType<typeof createHostStorageFake>;

beforeEach(() => {
  storage = createHostStorageFake();
  setHostStorage(storage);
});

describe('the rules file at the engine', () => {
  it('is a singleton of the workspace: there before any create, one scalar and no set', () => {
    expect(WORKSPACE_REGISTRY).toContain(SPEC_RULES_REGISTRATION);
    expect(SPEC_RULES_REGISTRATION.localWriteSchema).toBeNull();
    expect(buildSchemaRegistry(WORKSPACE_REGISTRY).get(SPEC_RULES_ENTITY_TYPE)).toEqual({
      setPaths: [],
      observableWithoutCreate: true,
    });
  });

  it('holds a text saved with no create, as written, and tells it on the broadcast event under its own key', async () => {
    const { oracle } = makeEngine();
    const project = buildProjectorPipeline(oracle, WORKSPACE_REGISTRY);
    expect(projectSpecRulesSingleton(oracle)).toBeNull();

    const { batch } = setSpecRulesText(ctx(), HOUSE);
    const written = await oracle.apply(batch, 'person');

    expect(written.failure).toBeUndefined();
    expect(projectSpecRulesSingleton(oracle)).toEqual({ specRules: HOUSE });
    expect(project(batch.mutations[0])).toEqual({ specRulesPostState: { specRules: HOUSE } });
  });

  it('a later save stands whole, and a removal is told as a workspace with no rules file', async () => {
    const { oracle } = makeEngine();
    const project = buildProjectorPipeline(oracle, WORKSPACE_REGISTRY);
    await oracle.apply(setSpecRulesText(ctx(), HOUSE).batch, 'person');
    await oracle.apply(setSpecRulesText(ctx(), STRICTER).batch, 'person');
    expect(projectSpecRulesSingleton(oracle)).toEqual({ specRules: STRICTER });

    const { batch } = removeSpecRules(ctx());
    await oracle.apply(batch, 'person');
    expect(project(batch.mutations[0])).toEqual({ specRulesPostState: { specRules: null } });

    await oracle.apply(setSpecRulesText(ctx(), HOUSE).batch, 'person');
    expect(projectSpecRulesSingleton(oracle)).toEqual({ specRules: HOUSE });
  });

  it('a text longer than this build keeps, written by another build, is held as that text', async () => {
    const { oracle } = makeEngine();
    const long: SpecRules = { text: '#'.repeat(200_001) };
    const written = await oracle.apply(setSpecRulesText(ctx(), long).batch, 'inbound');

    expect(written.failure).toBeUndefined();
    expect(projectSpecRulesSingleton(oracle)?.specRules?.text).toHaveLength(200_001);
  });

  it('is in a snapshot once it holds a text, and a host seeded from that snapshot holds the same text', async () => {
    const { oracle } = makeEngine();
    expect(singletonSnapshot(oracle, SPEC_RULES_REGISTRATION)).toEqual([]);
    await oracle.apply(setSpecRulesText(ctx(), HOUSE).batch, 'person');

    const entries = singletonSnapshot(oracle, SPEC_RULES_REGISTRATION);
    expect(entries).toEqual([{ specRules: HOUSE }]);

    const joining = makeEngine();
    for (const entry of entries) {
      if (entry.specRules !== null) await joining.oracle.apply(seedSpecRules(entry.specRules, ctx()), 'inbound');
    }
    expect(singletonSnapshot(joining.oracle, SPEC_RULES_REGISTRATION)).toEqual(entries);
  });

  it('is read on a channel of its own, under the read of what syncs', () => {
    expect(SYNC_GATE_RULES.get('oh.sync.snapshotSpecRules')).toMatchObject({
      capability: 'workspace.read',
      act: 'workspace:read',
    });
  });
});

describe("the rules file's cache", () => {
  const key = wsKeys(WORKSPACE).specRules.key;

  it('holds none until the first save, then follows each save and keeps the text in its storage key', async () => {
    const { oracle, broadcast } = makeEngine();
    const cache = createSpecRulesCache(WORKSPACE, oracle, broadcast, ctx);
    expect(cache.getSpecRules()).toBeNull();

    await oracle.apply(setSpecRulesText(ctx(), HOUSE).batch, 'person');
    await settled();
    expect(cache.getSpecRules()).toEqual(HOUSE);
    expect(storage.store.get(key)).toEqual(HOUSE);

    await oracle.apply(setSpecRulesText(ctx(), STRICTER).batch, 'person');
    await settled();
    expect(cache.getSpecRules()).toEqual(STRICTER);
    expect(storage.store.get(key)).toEqual(STRICTER);
  });

  it('a removal empties it and clears the storage key; a save after it brings both back', async () => {
    const { oracle, broadcast } = makeEngine();
    const cache = createSpecRulesCache(WORKSPACE, oracle, broadcast, ctx);
    let changes = 0;
    cache.onChange(() => {
      changes += 1;
    });
    await oracle.apply(setSpecRulesText(ctx(), HOUSE).batch, 'person');
    await settled();

    await oracle.apply(removeSpecRules(ctx()).batch, 'person');
    await settled();
    expect(cache.getSpecRules()).toBeNull();
    expect(storage.store.has(key)).toBe(false);

    await oracle.apply(setSpecRulesText(ctx(), { text: '' }).batch, 'person');
    await settled();
    expect(cache.getSpecRules()).toEqual({ text: '' });
    expect(storage.store.get(key)).toEqual({ text: '' });
    expect(changes).toBe(3);
  });

  it('re-projects from the log at boot, whatever the storage key holds', async () => {
    storage.store.set(key, { text: 'an older text' });
    const { oracle, broadcast } = makeEngine();
    await oracle.apply(setSpecRulesText(ctx(), HOUSE).batch, 'person');
    const cache = createSpecRulesCache(WORKSPACE, oracle, broadcast, ctx);

    await cache.hydrateFromStorage();
    await settled();

    expect(cache.getSpecRules()).toEqual(HOUSE);
    expect(storage.store.get(key)).toEqual(HOUSE);
  });

  it('commits a stored text the log never mentions at boot: one an import wrote while no service ran', async () => {
    storage.store.set(key, HOUSE);
    const { oracle, broadcast } = makeEngine();
    const cache = createSpecRulesCache(WORKSPACE, oracle, broadcast, ctx);

    await cache.hydrateFromStorage();
    await settled();

    expect(projectSpecRulesSingleton(oracle)).toEqual({ specRules: HOUSE });
    expect(cache.getSpecRules()).toEqual(HOUSE);
    expect(storage.store.get(key)).toEqual(HOUSE);
  });

  it('holds none at boot where neither the log nor the storage key holds a text', async () => {
    const { oracle, broadcast } = makeEngine();
    const cache = createSpecRulesCache(WORKSPACE, oracle, broadcast, ctx);

    await cache.hydrateFromStorage();
    await settled();

    expect(projectSpecRulesSingleton(oracle)).toBeNull();
    expect(cache.getSpecRules()).toBeNull();
    expect(storage.store.has(key)).toBe(false);
  });
});
