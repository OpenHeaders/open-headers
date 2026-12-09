import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { MIN_SCHEMA_VERSION, PeopleSchema, PersonSchema } from '../../../../src/schemas';
import {
  type EntitySchemaRegistry,
  InMemoryDocumentStore,
  type MutatorContext,
  mintPeopleBatch,
  PEOPLE_ENTITY_TYPE,
  PEOPLE_ID,
  PEOPLE_MUTATOR_VERSION,
  PEOPLE_ROWS_PATH,
  setPerson,
} from '../../../../src/sync';
import { deriveSideEffectsForEnvelope } from '../../../../src/sync/mutators/derive-side-effects';
import { projectPeople, seedPeople } from '../../../../src/sync-builders/projections/people-projection';
import { EMPTY_PEOPLE, type People, type Person } from '../../../../src/types';

let hlcMs = 1_000;
const nextHlcMs = (): number => {
  hlcMs += 1_000;
  return hlcMs;
};
const ctx = (overrides: Partial<MutatorContext> = {}): MutatorContext => ({
  workspaceId: 'ws-1',
  orgId: 'org-test',
  hlc: { physicalMs: nextHlcMs(), logical: 0, nodeId: 'node-server' },
  surfaceId: 'server',
  deviceId: 'device-server',
  ...overrides,
});

const JOHN = '0190a000-0000-7000-8000-00000000000a';
const JOHNNY = '0190a000-0000-7000-8000-00000000000b';
const DEPLOYS = '0190a000-0000-7000-8000-00000000000c';

const person = (id: string, name: string, kind = 'user'): Person => ({ id, name, kind });

/** The kind as the engine registers a singleton: there before any create. */
const AS_A_SINGLETON: EntitySchemaRegistry = new Map([
  [PEOPLE_ENTITY_TYPE, { setPaths: [PEOPLE_ROWS_PATH], observableWithoutCreate: true }],
]);

function project(store: InMemoryDocumentStore): People | null {
  const materialized = store.materializeOne(PEOPLE_ENTITY_TYPE, PEOPLE_ID);
  if (!materialized) return null;
  return projectPeople(materialized, store.liveOrderedSetItems(PEOPLE_ENTITY_TYPE, PEOPLE_ID, PEOPLE_ROWS_PATH));
}

function write(store: InMemoryDocumentStore, row: Person): void {
  for (const envelope of setPerson(ctx(), { person: row }).batch.mutations) store.apply(envelope);
}

describe('setPerson', () => {
  it("emits one addToSet on the singleton keyed by the person's id, with no order key and no side effect", () => {
    const intent = setPerson(ctx(), { person: person(JOHN, 'John Doe') });
    expect(intent.batch.mutations).toHaveLength(1);
    const envelope = intent.batch.mutations[0];
    expect(envelope.mutatorVersion).toBe(PEOPLE_MUTATOR_VERSION);
    expect(envelope.body).toEqual({
      kind: 'addToSet',
      type: PEOPLE_ENTITY_TYPE,
      id: PEOPLE_ID,
      path: PEOPLE_ROWS_PATH,
      itemId: JOHN,
      item: { id: JOHN, name: 'John Doe', kind: 'user' },
    });
    expect(intent.sideEffects).toEqual([]);
    expect(deriveSideEffectsForEnvelope(envelope)).toEqual([]);
  });
});

describe("a workspace's people, written a row at a time", () => {
  it('is read back with no create ever written, where the kind is a singleton', () => {
    const store = new InMemoryDocumentStore(AS_A_SINGLETON);
    expect(project(store)).toBeNull();
    write(store, person(JOHN, 'John Doe'));
    expect(project(store)).toEqual({ schemaVersion: MIN_SCHEMA_VERSION, rows: [person(JOHN, 'John Doe')] });
  });

  it('reads its rows ordered by id, whatever order they were written in', () => {
    const store = new InMemoryDocumentStore(AS_A_SINGLETON);
    write(store, person(DEPLOYS, 'Deploys', 'service'));
    write(store, person(JOHN, 'John Doe'));
    write(store, person(JOHNNY, 'Johnny Doe'));
    expect(project(store)?.rows.map((row) => row.id)).toEqual([JOHN, JOHNNY, DEPLOYS]);
  });

  it('takes a rename as the same write: the later row replaces the earlier, in its place', () => {
    const store = new InMemoryDocumentStore(AS_A_SINGLETON);
    write(store, person(JOHN, 'John Doe'));
    write(store, person(JOHNNY, 'Johnny Doe'));
    write(store, person(JOHN, 'John A. Doe'));
    expect(project(store)?.rows).toEqual([person(JOHN, 'John A. Doe'), person(JOHNNY, 'Johnny Doe')]);
  });

  it('keeps a kind this build does not know as written', () => {
    const store = new InMemoryDocumentStore(AS_A_SINGLETON);
    write(store, person(DEPLOYS, 'Deploys', 'agent'));
    expect(project(store)?.rows).toEqual([person(DEPLOYS, 'Deploys', 'agent')]);
  });

  it('leaves out a member that is not a row', () => {
    const store = new InMemoryDocumentStore(AS_A_SINGLETON);
    write(store, person(JOHN, 'John Doe'));
    const stray = mintPeopleBatch(ctx(), [
      {
        kind: 'addToSet',
        type: PEOPLE_ENTITY_TYPE,
        id: PEOPLE_ID,
        path: PEOPLE_ROWS_PATH,
        itemId: JOHNNY,
        item: { id: JOHNNY },
      },
    ]);
    for (const envelope of stray.mutations) store.apply(envelope);
    expect(project(store)?.rows).toEqual([person(JOHN, 'John Doe')]);
  });
});

describe('people seed ⇄ projection round trip', () => {
  it('seeds a persisted record into the store and projects it back, in the order a written one reads', () => {
    const persisted: People = {
      schemaVersion: MIN_SCHEMA_VERSION,
      rows: [person(JOHN, 'John Doe'), person(JOHNNY, 'Johnny Doe'), person(DEPLOYS, 'Deploys', 'service')],
    };
    const seeded = new InMemoryDocumentStore();
    for (const envelope of seedPeople(persisted, ctx()).mutations) seeded.apply(envelope);
    expect(project(seeded)).toEqual(persisted);

    const written = new InMemoryDocumentStore(AS_A_SINGLETON);
    for (const row of [...persisted.rows].reverse()) write(written, row);
    expect(project(written)).toEqual(persisted);
  });

  it("mints a seed under the catalog's own version", () => {
    const batch = seedPeople({ schemaVersion: MIN_SCHEMA_VERSION, rows: [person(JOHN, 'John Doe')] }, ctx());
    expect(batch.mutations.map((envelope) => envelope.mutatorVersion)).toEqual([
      PEOPLE_MUTATOR_VERSION,
      PEOPLE_MUTATOR_VERSION,
    ]);
  });

  it('returns null for a foreign entity type', () => {
    const store = new InMemoryDocumentStore();
    expect(project(store)).toBeNull();
  });
});

describe('the schema of a row and of the record', () => {
  it('reads a row with an id, a name and a kind as open text', () => {
    expect(v.is(PersonSchema, person(JOHN, 'John Doe'))).toBe(true);
    expect(v.is(PersonSchema, person(DEPLOYS, 'Deploys', 'agent'))).toBe(true);
  });

  it('refuses a row with no id, no name or no kind', () => {
    expect(v.is(PersonSchema, { id: '', name: 'John Doe', kind: 'user' })).toBe(false);
    expect(v.is(PersonSchema, { id: JOHN, kind: 'user' })).toBe(false);
    expect(v.is(PersonSchema, { id: JOHN, name: 'John Doe' })).toBe(false);
  });

  it('reads the empty record, and refuses one below the baseline version', () => {
    expect(v.is(PeopleSchema, EMPTY_PEOPLE)).toBe(true);
    expect(v.is(PeopleSchema, { schemaVersion: MIN_SCHEMA_VERSION - 1, rows: [] })).toBe(false);
  });
});
