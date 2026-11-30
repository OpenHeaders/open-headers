import { describe, expect, it } from 'vitest';
import { patchAnswer } from '../../../../src/mock';
import {
  deleteMock,
  type EntitySchemaRegistry,
  InMemoryDocumentStore,
  keyBetween,
  MOCK_ENTITY_TYPE,
  MOCK_MUTATOR_VERSION,
  MOCK_ROUTES_PATH,
  type MutationBatch,
  type MutatorContext,
  moveMockRoute,
  removeMockRoute,
  setMockField,
  setMockRoute,
  unsetMockField,
} from '../../../../src/sync';
import {
  buildAddMockBatch,
  buildDeleteMockBatch,
  buildUpdateMockBatch,
} from '../../../../src/sync-builders/mutations/mock-mutations';
import { projectMock, seedMock } from '../../../../src/sync-builders/projections/mock-projection';
import type { Mock } from '../../../../src/types';
import { makeAnswer, makeListRoute, makeMock, makeRoute } from '../../../mock/fixtures';

const ctx = (physicalMs = 2_000, overrides: Partial<MutatorContext> = {}): MutatorContext => ({
  workspaceId: 'ws-1',
  orgId: 'org-test',
  hlc: { physicalMs, logical: 0, nodeId: 'node-x' },
  surfaceId: 'workbench',
  deviceId: 'device-a',
  ...overrides,
});

const SCHEMAS: EntitySchemaRegistry = new Map([[MOCK_ENTITY_TYPE, { setPaths: [MOCK_ROUTES_PATH] }]]);

function storeWith(...batches: MutationBatch[]): InMemoryDocumentStore {
  const store = new InMemoryDocumentStore(SCHEMAS);
  for (const batch of batches) for (const envelope of batch.mutations) store.apply(envelope);
  return store;
}

function read(store: InMemoryDocumentStore, uid = 'mock0001'): Mock | null {
  const materialized = store.materializeOne(MOCK_ENTITY_TYPE, uid);
  return materialized === null ? null : projectMock(materialized);
}

const list = makeListRoute({ uid: 'list0001' });
const byId = makeRoute({ uid: 'route0id', path: '/notes/:id' });
const archived = makeRoute({ uid: 'routearc', path: '/notes/archived' });
const notes = makeMock({
  allowedOrigins: ['https://app.openheaders.io', 'http://localhost:5173'],
  callerKey: '{{vault.notesMockKey}}',
  routes: [list, byId, archived],
});

describe('deleteMock', () => {
  it('emits a single delete envelope with no side effects', () => {
    const intent = deleteMock(ctx(), { mockUid: 'mock0001' });
    expect(intent.batch.mutations).toHaveLength(1);
    expect(intent.batch.mutations[0].mutatorVersion).toBe(MOCK_MUTATOR_VERSION);
    expect(intent.batch.mutations[0].body).toEqual({ kind: 'delete', type: MOCK_ENTITY_TYPE, id: 'mock0001' });
    expect(intent.sideEffects).toEqual([]);
  });
});

describe('setMockField / unsetMockField', () => {
  it('emits a setField at the typed scalar path', () => {
    const intent = setMockField(ctx(), { mockUid: 'mock0001', path: 'key', value: 'notes-v2' });
    expect(intent.batch.mutations[0].body).toEqual({
      kind: 'setField',
      type: MOCK_ENTITY_TYPE,
      id: 'mock0001',
      path: 'key',
      value: 'notes-v2',
    });
    expect(intent.sideEffects).toEqual([]);
  });

  it('emits an unsetField for the optional caller key', () => {
    const intent = unsetMockField(ctx(), { mockUid: 'mock0001', path: 'callerKey' });
    expect(intent.batch.mutations[0].body).toEqual({
      kind: 'unsetField',
      type: MOCK_ENTITY_TYPE,
      id: 'mock0001',
      path: 'callerKey',
    });
  });
});

describe('setMockRoute / moveMockRoute / removeMockRoute', () => {
  it('upserts the whole route row as an addToSet keyed by route uid', () => {
    const intent = setMockRoute(ctx(), { mockUid: 'mock0001', route: byId, orderKey: 'p' });
    expect(intent.batch.mutations[0].body).toEqual({
      kind: 'addToSet',
      type: MOCK_ENTITY_TYPE,
      id: 'mock0001',
      path: MOCK_ROUTES_PATH,
      itemId: 'route0id',
      item: byId,
      orderKey: 'p',
    });
    expect(intent.sideEffects).toEqual([]);
  });

  it('moves a route by a committed order key', () => {
    const intent = moveMockRoute(ctx(), { mockUid: 'mock0001', uid: 'route0id', orderKey: 'g' });
    expect(intent.batch.mutations[0].body).toEqual({
      kind: 'moveBefore',
      type: MOCK_ENTITY_TYPE,
      id: 'mock0001',
      path: MOCK_ROUTES_PATH,
      itemId: 'route0id',
      orderKey: 'g',
    });
  });

  it('removes a route by uid', () => {
    const intent = removeMockRoute(ctx(), { mockUid: 'mock0001', uid: 'route0id' });
    expect(intent.batch.mutations[0].body).toEqual({
      kind: 'removeFromSet',
      type: MOCK_ENTITY_TYPE,
      id: 'mock0001',
      path: MOCK_ROUTES_PATH,
      itemId: 'route0id',
    });
  });
});

describe('buildUpdateMockBatch / buildDeleteMockBatch', () => {
  it('emits one setField per defined field and skips undefined values', () => {
    const { batch, sideEffects } = buildUpdateMockBatch(
      'mock0001',
      { name: 'Notes API', port: 8142, callerKey: undefined },
      ctx(),
    );
    expect(batch.mutations.map((m) => m.body)).toEqual([
      { kind: 'setField', type: MOCK_ENTITY_TYPE, id: 'mock0001', path: 'name', value: 'Notes API' },
      { kind: 'setField', type: MOCK_ENTITY_TYPE, id: 'mock0001', path: 'port', value: 8142 },
    ]);
    expect(sideEffects).toEqual([]);
  });

  it('writes the origins as one value', () => {
    const { batch } = buildUpdateMockBatch('mock0001', { allowedOrigins: ['https://openheaders.io'] }, ctx());
    expect(batch.mutations.map((m) => m.body)).toEqual([
      {
        kind: 'setField',
        type: MOCK_ENTITY_TYPE,
        id: 'mock0001',
        path: 'allowedOrigins',
        value: ['https://openheaders.io'],
      },
    ]);
  });

  it('deletes by uid', () => {
    expect(buildDeleteMockBatch('mock0001', ctx()).batch.mutations[0].body).toEqual({
      kind: 'delete',
      type: MOCK_ENTITY_TYPE,
      id: 'mock0001',
    });
  });
});

describe('seedMock', () => {
  it('splits the scalar shell, the origins as one value, and one add a route in stored order', () => {
    const batch = seedMock(notes, ctx());
    const bodies = batch.mutations.map((m) => m.body);
    expect(bodies).toHaveLength(5);

    expect(bodies[0]).toEqual({
      kind: 'create',
      type: MOCK_ENTITY_TYPE,
      id: 'mock0001',
      payload: {
        schemaVersion: 5,
        uid: 'mock0001',
        path: 'mocks/notes-mock0001',
        name: 'Notes',
        key: 'notes',
        port: 8141,
        callerKey: '{{vault.notesMockKey}}',
      },
    });
    expect(bodies[1]).toEqual({
      kind: 'setField',
      type: MOCK_ENTITY_TYPE,
      id: 'mock0001',
      path: 'allowedOrigins',
      value: ['https://app.openheaders.io', 'http://localhost:5173'],
    });

    const adds = bodies.slice(2).map((body) => (body.kind === 'addToSet' ? body : null));
    expect(adds.map((add) => add?.itemId)).toEqual(['list0001', 'route0id', 'routearc']);
    const keys = adds.map((add) => add?.orderKey ?? '');
    expect(keys).toEqual([...keys].sort());
    expect(new Set(keys).size).toBe(3);
  });

  it('leaves an absent caller key out of the create payload', () => {
    const body = seedMock(makeMock({ callerKey: undefined }), ctx()).mutations[0].body;
    if (body.kind !== 'create') throw new Error('expected create body');
    expect(body.payload).not.toHaveProperty('callerKey');
  });
});

describe('a mock through the store', () => {
  it('comes back as it was seeded, routes in stored order', () => {
    expect(read(storeWith(buildAddMockBatch(notes, ctx()).batch))).toEqual(notes);
  });

  it('comes back with empty origins and no routes when it has none', () => {
    const empty = makeMock({ routes: [] });
    expect(read(storeWith(seedMock(empty, ctx())))).toEqual(empty);
  });

  it('is not observable from a write that arrives ahead of its create', () => {
    const store = storeWith(setMockField(ctx(), { mockUid: 'mock0001', path: 'name', value: 'Early' }).batch);
    expect(read(store)).toBeNull();
  });

  it('takes a scalar a field at a time and replaces the origins whole', () => {
    const store = storeWith(
      seedMock(notes, ctx()),
      buildUpdateMockBatch('mock0001', { key: 'notes-v2', allowedOrigins: ['https://openheaders.io'] }, ctx(3_000))
        .batch,
      unsetMockField(ctx(3_500), { mockUid: 'mock0001', path: 'callerKey' }).batch,
    );
    expect(read(store)).toEqual(
      makeMock({ key: 'notes-v2', allowedOrigins: ['https://openheaders.io'], routes: notes.routes }),
    );
  });

  it('replaces a route whole at the key it holds, and keeps its place', () => {
    const seeded = storeWith(seedMock(notes, ctx()));
    const held = seeded.liveOrderedSetItems(MOCK_ENTITY_TYPE, 'mock0001', MOCK_ROUTES_PATH);
    const key = held.find((item) => item.itemId === 'route0id')?.key ?? '';
    const edited = patchAnswer(byId, 'answer01', { status: 404, body: '{"error":"No such note"}' });

    for (const envelope of setMockRoute(ctx(3_000), { mockUid: 'mock0001', route: edited, orderKey: key }).batch
      .mutations) {
      seeded.apply(envelope);
    }
    expect(read(seeded)?.routes).toEqual([list, edited, archived]);
  });

  it('adds a route between two, moves one first and removes one', () => {
    const store = storeWith(seedMock(notes, ctx()));
    const keys = () => store.liveOrderedSetItems(MOCK_ENTITY_TYPE, 'mock0001', MOCK_ROUTES_PATH).map((i) => i.key);
    const apply = (batch: MutationBatch) => {
      for (const envelope of batch.mutations) store.apply(envelope);
    };

    const tags = makeRoute({ uid: 'routetag', path: '/notes/:id/tags' });
    apply(
      setMockRoute(ctx(3_000), { mockUid: 'mock0001', route: tags, orderKey: keyBetween(keys()[0], keys()[1]) }).batch,
    );
    expect(read(store)?.routes.map((r) => r.uid)).toEqual(['list0001', 'routetag', 'route0id', 'routearc']);

    apply(
      moveMockRoute(ctx(4_000), { mockUid: 'mock0001', uid: 'routearc', orderKey: keyBetween(null, keys()[0]) }).batch,
    );
    expect(read(store)?.routes.map((r) => r.uid)).toEqual(['routearc', 'list0001', 'routetag', 'route0id']);

    apply(removeMockRoute(ctx(5_000), { mockUid: 'mock0001', uid: 'list0001' }).batch);
    expect(read(store)?.routes.map((r) => r.uid)).toEqual(['routearc', 'routetag', 'route0id']);
  });

  it('converges two surfaces that edit two routes, in either arrival order', () => {
    const seed = seedMock(notes, ctx());
    const keyOf = (uid: string) =>
      storeWith(seed)
        .liveOrderedSetItems(MOCK_ENTITY_TYPE, 'mock0001', MOCK_ROUTES_PATH)
        .find((item) => item.itemId === uid)?.key ?? '';

    const byIdEdited = patchAnswer(byId, 'answer01', { status: 404 });
    const archivedEdited = { ...archived, answers: [makeAnswer({ uid: 'answer09', name: 'Empty', body: '[]' })] };
    const fromA = setMockRoute(ctx(3_000, { deviceId: 'device-a' }), {
      mockUid: 'mock0001',
      route: byIdEdited,
      orderKey: keyOf('route0id'),
    }).batch;
    const fromB = setMockRoute(ctx(3_001, { deviceId: 'device-b' }), {
      mockUid: 'mock0001',
      route: archivedEdited,
      orderKey: keyOf('routearc'),
    }).batch;

    const expected = [list, byIdEdited, archivedEdited];
    expect(read(storeWith(seed, fromA, fromB))?.routes).toEqual(expected);
    expect(read(storeWith(seed, fromB, fromA))?.routes).toEqual(expected);
  });

  it('keeps the later write when two surfaces edit one route — the route is the unit', () => {
    const seed = seedMock(notes, ctx());
    const earlier = setMockRoute(ctx(3_000), {
      mockUid: 'mock0001',
      route: patchAnswer(byId, 'answer01', { status: 404 }),
      orderKey: 'p',
    }).batch;
    const later = setMockRoute(ctx(3_001), {
      mockUid: 'mock0001',
      route: patchAnswer(byId, 'answer01', { body: '{"id":"{{call.path.id}}"}' }),
      orderKey: 'p',
    }).batch;

    for (const store of [storeWith(seed, earlier, later), storeWith(seed, later, earlier)]) {
      const answer = read(store)?.routes.find((route) => route.uid === 'route0id');
      expect(answer).toEqual(patchAnswer(byId, 'answer01', { body: '{"id":"{{call.path.id}}"}' }));
    }
  });

  it('is gone after a delete, whatever is written after it', () => {
    const store = storeWith(
      seedMock(notes, ctx()),
      buildDeleteMockBatch('mock0001', ctx(3_000)).batch,
      setMockField(ctx(4_000), { mockUid: 'mock0001', path: 'name', value: 'Back' }).batch,
    );
    expect(read(store)).toBeNull();
  });
});

describe('projectMock', () => {
  it('returns null for a foreign entity type', () => {
    expect(projectMock({ type: 'rule', id: 'r1', data: {}, fieldOrigins: {} })).toBeNull();
  });
});
