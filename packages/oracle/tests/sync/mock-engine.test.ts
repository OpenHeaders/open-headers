/**
 * A mock at the engine (the mocks plan — the entity's sync spine).
 *
 * It is stored as scalar fields and a set of routes. Its post-state
 * carries each route's order key, so a route is replaced at its place.
 * A local write goes through the schema gate. A route, an answer or a
 * "when" row of a kind this build does not know reaches this host by
 * sync, stays as it came through a rename, and a stored read keeps the
 * mock instead of dropping it.
 */

import { MockSchema, parseEntityArray } from '@openheaders/core/schemas';
import { type HostStorage, type StorageKey, setHostStorage, wsKeys } from '@openheaders/core/storage';
import { MOCK_ENTITY_TYPE, MOCK_ROUTES_PATH, type MutatorContext } from '@openheaders/core/sync';
import {
  buildDeleteMockBatch,
  buildSetMockRouteBatch,
  buildUpdateMockBatch,
} from '@openheaders/core/sync-builders/mutations/mock-mutations';
import { seedMock } from '@openheaders/core/sync-builders/projections/mock-projection';
import type { ListMockRoute, Mock } from '@openheaders/core/types';
import * as v from 'valibot';
import { beforeEach, describe, expect, it } from 'vitest';
import { InMemoryBroadcast } from '../../src/sync/broadcast';
import { createMockCache } from '../../src/sync/caches/mock-cache';
import { buildLocalWriteValidator, buildSchemaRegistry, WORKSPACE_REGISTRY } from '../../src/sync/entity-registry';
import { InMemoryMutationLog } from '../../src/sync/mutation-log';
import { EntityOracle } from '../../src/sync/oracle';
import { InMemoryPendingIntents } from '../../src/sync/pending-intents';
import { projectMockByUid } from '../../src/sync/post-state/mock-post-state';

const LIST: ListMockRoute = {
  uid: 'list0001',
  kind: 'list',
  path: '/notes',
  seedRows: '[{"id":"1","title":"Buy milk"}]',
};
const NEWER_ROUTE = { uid: 'routegql', kind: 'graphql', operation: 'ListNotes', answers: [{ uid: 'answergq' }] };
const NEWER_ANSWER = { uid: 'answerjs', kind: 'script', name: 'Computed', code: 'return call.path.id' };
const NEWER_WHEN = { uid: 'when0002', kind: 'in', of: 'headers.x-plan', values: ['pro', 'team'] };
const NOTE = {
  uid: 'route001',
  kind: 'answers',
  method: 'GET',
  path: '/notes/:id',
  answers: [
    NEWER_ANSWER,
    { uid: 'answer01', name: 'Otherwise', when: [NEWER_WHEN], status: 200, headers: [], body: '{}' },
  ],
};

const mock: Mock = v.parse(MockSchema, {
  schemaVersion: 5,
  uid: 'mock0001',
  path: 'mocks/notes-mock0001',
  name: 'Notes',
  key: 'notes',
  port: 8141,
  allowedOrigins: ['https://app.openheaders.io'],
  routes: [LIST, NEWER_ROUTE, NOTE],
});

let clock = 1_000;
const ctx = (): MutatorContext => ({
  workspaceId: 'ws-1',
  orgId: 'org-test',
  hlc: { physicalMs: clock++, logical: 0, nodeId: 'node-x' },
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
    async set<T>(spec: StorageKey<T>, value: T): Promise<void> {
      store.set(spec.key, value);
    },
    async getValidatedArray(spec: StorageKey<unknown[]>, schema: Parameters<typeof parseEntityArray>[0]) {
      return parseEntityArray(schema, store.get(spec.key));
    },
  } as unknown as HostStorage & { store: Map<string, unknown> };
}

function makeEngine(): { oracle: EntityOracle; broadcast: InMemoryBroadcast } {
  const broadcast = new InMemoryBroadcast();
  const oracle = new EntityOracle({
    workspaceId: 'ws-1',
    lock: async (_ws, _type, _id, fn) => fn(),
    log: new InMemoryMutationLog(),
    intents: new InMemoryPendingIntents(),
    broadcast,
    schemas: buildSchemaRegistry(WORKSPACE_REGISTRY),
    validateLocalWrite: buildLocalWriteValidator(WORKSPACE_REGISTRY),
  });
  return { oracle, broadcast };
}

const held = (oracle: EntityOracle): Mock | null => {
  const materialized = oracle.materializeOne(MOCK_ENTITY_TYPE, mock.uid);
  return materialized === null ? null : (materialized.data as Mock);
};

let storage: ReturnType<typeof createHostStorageFake>;

beforeEach(() => {
  storage = createHostStorageFake();
  setHostStorage(storage);
});

describe('a mock at the engine', () => {
  it('is held as it was seeded, and its post-state names each route with its order key', async () => {
    const { oracle } = makeEngine();
    await oracle.apply(seedMock(mock, ctx()), 'inbound');

    expect(held(oracle)).toEqual(mock);
    const postState = projectMockByUid(oracle, mock.uid);
    expect(postState?.mock).toEqual(mock);
    expect(postState?.setItemIds[MOCK_ROUTES_PATH]).toEqual(['list0001', 'routegql', 'route001']);
    expect(postState?.setOrderKeys[MOCK_ROUTES_PATH].map((slot) => slot.itemId)).toEqual([
      'list0001',
      'routegql',
      'route001',
    ]);
  });

  it('replaces a route at its place when the write carries the key the post-state holds', async () => {
    const { oracle } = makeEngine();
    await oracle.apply(seedMock(mock, ctx()), 'inbound');
    const slot = projectMockByUid(oracle, mock.uid)?.setOrderKeys[MOCK_ROUTES_PATH][0];
    if (slot === undefined) throw new Error('expected the list route to hold an order key');

    const archived: ListMockRoute = { ...LIST, path: '/notes/archived' };
    const replaced = await oracle.apply(
      buildSetMockRouteBatch({ mockUid: mock.uid, route: archived, orderKey: slot.orderKey }, ctx()).batch,
      'person',
    );

    expect(replaced.failure).toBeUndefined();
    expect(held(oracle)?.routes).toEqual([archived, NEWER_ROUTE, NOTE]);
  });

  it('lets a rename through the local-write gate, the rows of an unknown kind as they came', async () => {
    const { oracle } = makeEngine();
    await oracle.apply(seedMock(mock, ctx()), 'inbound');

    const renamed = await oracle.apply(buildUpdateMockBatch(mock.uid, { name: 'Notes API' }, ctx()).batch, 'person');

    expect(renamed.failure).toBeUndefined();
    expect(held(oracle)).toEqual({ ...mock, name: 'Notes API' });
  });

  it('rolls back a local write of a port a mock may not hold', async () => {
    const { oracle } = makeEngine();
    await oracle.apply(seedMock(mock, ctx()), 'inbound');

    const result = await oracle.apply(buildUpdateMockBatch(mock.uid, { port: 80 }, ctx()).batch, 'person');

    expect(result.failure?.status).toBe('schema-rejected');
    expect(result.failure?.detail).toMatch(/port/);
    expect(held(oracle)?.port).toBe(8141);
  });

  it('rolls back a local write of a key with a character a key may not hold', async () => {
    const { oracle } = makeEngine();
    await oracle.apply(seedMock(mock, ctx()), 'inbound');

    const result = await oracle.apply(buildUpdateMockBatch(mock.uid, { key: 'notes api' }, ctx()).batch, 'person');

    expect(result.failure?.status).toBe('schema-rejected');
    expect(held(oracle)?.key).toBe('notes');
  });

  it('lets a delete through', async () => {
    const { oracle } = makeEngine();
    await oracle.apply(seedMock(mock, ctx()), 'inbound');

    const deleted = await oracle.apply(buildDeleteMockBatch(mock.uid, ctx()).batch, 'person');

    expect(deleted.ok).toBe(true);
    expect(held(oracle)).toBeNull();
  });

  it('keeps it on a stored read, and writes the slot back whole', async () => {
    storage.store.set(wsKeys('ws-1').mocks.key, [structuredClone(mock)]);
    const { oracle, broadcast } = makeEngine();
    const cache = createMockCache('ws-1', oracle, broadcast, ctx);

    await cache.hydrateFromStorage();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(cache.getMocks()).toEqual([mock]);
    expect(storage.store.get(wsKeys('ws-1').mocks.key)).toEqual([mock]);
  });
});
