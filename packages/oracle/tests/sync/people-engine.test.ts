/**
 * The people record at the engine (the Permissions plan, section 2 —
 * who a workspace's work is by).
 *
 * It is one record a workspace, there before any create. A row the
 * server writes is held, told on the broadcast event under its own key,
 * read back in a snapshot and on a channel of its own, and kept in the
 * workspace's storage key by its cache.
 */

import { MIN_SCHEMA_VERSION } from '@openheaders/core/schemas';
import { type HostStorage, type StorageKey, setHostStorage, wsKeys } from '@openheaders/core/storage';
import { type MutatorContext, PEOPLE_ENTITY_TYPE, PEOPLE_ROWS_PATH, setPerson } from '@openheaders/core/sync';
import { seedPeople } from '@openheaders/core/sync-builders/projections/people-projection';
import { EMPTY_PEOPLE, type People, type Person } from '@openheaders/core/types';
import * as v from 'valibot';
import { beforeEach, describe, expect, it } from 'vitest';
import { SYNC_GATE_RULES } from '../../src/rpc/sync-gate-rules';
import { InMemoryBroadcast } from '../../src/sync/broadcast';
import { createPeopleCache } from '../../src/sync/caches/people-cache';
import {
  buildLocalWriteValidator,
  buildProjectorPipeline,
  buildSchemaRegistry,
  PEOPLE_REGISTRATION,
  singletonSnapshot,
  WORKSPACE_REGISTRY,
} from '../../src/sync/entity-registry';
import { InMemoryMutationLog } from '../../src/sync/mutation-log';
import { EntityOracle } from '../../src/sync/oracle';
import { InMemoryPendingIntents } from '../../src/sync/pending-intents';
import { projectPeopleSingleton } from '../../src/sync/post-state/people-post-state';

const WORKSPACE = 'ws-1';
const JOHN = '0190a000-0000-7000-8000-00000000000a';
const DEPLOYS = '0190a000-0000-7000-8000-00000000000c';

const person = (id: string, name: string, kind = 'user'): Person => ({ id, name, kind });
const record = (...rows: Person[]): People => ({ schemaVersion: MIN_SCHEMA_VERSION, rows });

let clock = 1_000;
const ctx = (): MutatorContext => ({
  workspaceId: WORKSPACE,
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-server' },
  surfaceId: 'server',
  deviceId: 'device-server',
});

function createHostStorageFake(): HostStorage & { store: Map<string, unknown> } {
  const store = new Map<string, unknown>();
  return {
    store,
    async get<T>(spec: StorageKey<T>): Promise<T | undefined> {
      return store.get(spec.key) as T | undefined;
    },
    async set<T>(spec: StorageKey<T>, value: T): Promise<void> {
      store.set(spec.key, value);
    },
    async getValidated(spec: StorageKey<unknown>, schema: v.GenericSchema) {
      const parsed = v.safeParse(schema, store.get(spec.key));
      return parsed.success ? parsed.output : null;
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

describe('the people record at the engine', () => {
  it('is a singleton of the workspace: there before any create, its rows a set', () => {
    expect(WORKSPACE_REGISTRY).toContain(PEOPLE_REGISTRATION);
    expect(PEOPLE_REGISTRATION.localWriteSchema).toBeNull();
    expect(buildSchemaRegistry(WORKSPACE_REGISTRY).get(PEOPLE_ENTITY_TYPE)).toEqual({
      setPaths: [PEOPLE_ROWS_PATH],
      observableWithoutCreate: true,
    });
  });

  it('holds a row written with no create, and tells it on the broadcast event under its own key', async () => {
    const { oracle } = makeEngine();
    const project = buildProjectorPipeline(oracle, WORKSPACE_REGISTRY);
    const { batch } = setPerson(ctx(), { person: person(JOHN, 'John Doe') });

    const written = await oracle.apply(batch, 'inbound');

    expect(written.failure).toBeUndefined();
    expect(projectPeopleSingleton(oracle)).toEqual({ people: record(person(JOHN, 'John Doe')) });
    expect(project(batch.mutations[0])).toEqual({ peoplePostState: { people: record(person(JOHN, 'John Doe')) } });
  });

  it('reads its rows by id, and a later write of a row replaces it', async () => {
    const { oracle } = makeEngine();
    await oracle.apply(setPerson(ctx(), { person: person(DEPLOYS, 'Deploys', 'service') }).batch, 'inbound');
    await oracle.apply(setPerson(ctx(), { person: person(JOHN, 'John Doe') }).batch, 'inbound');
    await oracle.apply(setPerson(ctx(), { person: person(JOHN, 'John A. Doe') }).batch, 'inbound');

    expect(projectPeopleSingleton(oracle)?.people.rows).toEqual([
      person(JOHN, 'John A. Doe'),
      person(DEPLOYS, 'Deploys', 'service'),
    ]);
  });

  it('is in a snapshot once it holds a row, and a host seeded from that snapshot holds the same record', async () => {
    const { oracle } = makeEngine();
    expect(singletonSnapshot(oracle, PEOPLE_REGISTRATION)).toEqual([]);
    await oracle.apply(setPerson(ctx(), { person: person(JOHN, 'John Doe') }).batch, 'inbound');
    await oracle.apply(setPerson(ctx(), { person: person(DEPLOYS, 'Deploys', 'service') }).batch, 'inbound');

    const entries = singletonSnapshot(oracle, PEOPLE_REGISTRATION);
    expect(entries).toEqual([{ people: record(person(JOHN, 'John Doe'), person(DEPLOYS, 'Deploys', 'service')) }]);

    const joining = makeEngine();
    for (const entry of entries) await joining.oracle.apply(seedPeople(entry.people, ctx()), 'inbound');
    expect(singletonSnapshot(joining.oracle, PEOPLE_REGISTRATION)).toEqual(entries);
  });

  it('is read on a channel of its own, under the read of what syncs', () => {
    expect(SYNC_GATE_RULES.get('oh.sync.snapshotPeople')).toMatchObject({
      capability: 'workspace.read',
      act: 'workspace:read',
    });
  });
});

describe("the people record's cache", () => {
  it('is empty until the first row, then follows each write and keeps the record in its storage key', async () => {
    const { oracle, broadcast } = makeEngine();
    const cache = createPeopleCache(WORKSPACE, oracle, broadcast, ctx);
    expect(cache.getPeople()).toEqual(EMPTY_PEOPLE);

    await oracle.apply(setPerson(ctx(), { person: person(JOHN, 'John Doe') }).batch, 'inbound');
    await settled();

    expect(cache.getPeople()).toEqual(record(person(JOHN, 'John Doe')));
    expect(storage.store.get(wsKeys(WORKSPACE).people.key)).toEqual(record(person(JOHN, 'John Doe')));
  });

  it('re-projects from the log at boot, whatever the storage key holds', async () => {
    storage.store.set(wsKeys(WORKSPACE).people.key, record(person(JOHN, 'An older name')));
    const { oracle, broadcast } = makeEngine();
    await oracle.apply(setPerson(ctx(), { person: person(JOHN, 'John Doe') }).batch, 'inbound');
    const cache = createPeopleCache(WORKSPACE, oracle, broadcast, ctx);

    await cache.hydrateFromStorage();
    await settled();

    expect(cache.getPeople()).toEqual(record(person(JOHN, 'John Doe')));
    expect(storage.store.get(wsKeys(WORKSPACE).people.key)).toEqual(record(person(JOHN, 'John Doe')));
  });
});
