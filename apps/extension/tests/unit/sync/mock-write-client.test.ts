/**
 * Renderer-side write client for Mock mutations.
 *
 * Each helper builds a `MutationBatch` via the shared `mock-mutations`
 * factories and fires `oh.sync.apply` on the bridge. We verify:
 *   - create mints a uid and a `mocks/<folder>` path, a key no mock of
 *     the workspace answers to and the first port none holds, with no
 *     route; a mock compiles into nothing
 *   - duplicate carries the routes, origins and caller key under a name,
 *     a key and a port of its own
 *   - update emits one setField per defined key
 *   - delete emits a single `delete` envelope; unknown uid → not-found
 *   - a replaced route keeps the order key it holds, a new one lands
 *     after the last, a moved one between its new neighbours
 *   - an exchange becomes a route after the last, the first answer of
 *     the route that takes the same calls, or the one route of a new
 *     mock; one that makes no route fires nothing
 *   - several routes land in one batch, each after the last, with what
 *     the mock holds left as it stands; or as the routes of a new mock
 */

import type { MockExchange } from '@openheaders/core/mock';
import type { MutationBatch, MutatorContext } from '@openheaders/core/sync';
import {
  advanceHlc,
  deriveSideEffectsForEnvelope,
  initialHlc,
  MOCK_ALLOWED_ORIGINS_PATH,
  MOCK_ENTITY_TYPE,
  MOCK_ROUTES_PATH,
} from '@openheaders/core/sync';
import type { AnswersMockRoute, ListMockRoute, Mock } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: mockCall,
    subscribe: vi.fn(() => () => undefined),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

vi.mock('@utils/logger', () => ({
  logger: { info: vi.fn(), debug: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import type { RendererContextHandle } from '@openheaders/ui/context';
import type { MockSyncMirror } from '@openheaders/ui/context/mirrors/mock-sync-mirror';
import {
  applyMockAddExchange,
  applyMockAddRoutes,
  applyMockCreate,
  applyMockDelete,
  applyMockDuplicate,
  applyMockMoveRoute,
  applyMockRemoveRoute,
  applyMockSave,
  applyMockSetRoute,
  applyMockUpdate,
} from '@openheaders/ui/shared/sync/mock-write-client';

function makeRoute(overrides: Partial<AnswersMockRoute> = {}): AnswersMockRoute {
  return {
    uid: 'route001',
    kind: 'answers',
    method: 'GET',
    path: '/notes/:id',
    answers: [{ uid: 'answer01', name: 'Otherwise', when: [], status: 200, headers: [], body: '{}' }],
    ...overrides,
  };
}

function makeListRoute(overrides: Partial<ListMockRoute> = {}): ListMockRoute {
  return { uid: 'list0001', kind: 'list', path: '/notes', seedRows: '[{"id":"1","title":"Buy milk"}]', ...overrides };
}

function makeMock(overrides: Partial<Mock> = {}): Mock {
  return {
    schemaVersion: 5,
    uid: 'mock0001',
    path: 'mocks/notes-mock0001',
    name: 'Notes',
    key: 'notes',
    port: 8141,
    allowedOrigins: [],
    routes: [makeListRoute(), makeRoute()],
    ...overrides,
  };
}

/** Minimal MockSyncMirror stub — the given mocks, each route at a monotonic single-char order key. */
function mockMirror(mocks: readonly Mock[]): MockSyncMirror {
  const orderKeysOf = (mock: Mock) =>
    mock.routes.map((route, i) => ({ itemId: route.uid, orderKey: String.fromCharCode(0x6d + i) }));
  const find = (uid: string) => mocks.find((mock) => mock.uid === uid);
  return {
    hydrated: Promise.resolve(),
    getMockMirror: (uid) => {
      const mock = find(uid);
      return mock ? { mock, setOrderKeys: { [MOCK_ROUTES_PATH]: orderKeysOf(mock) } } : null;
    },
    listMocks: () => [...mocks],
    liveRouteOrderKeys: (uid) => {
      const mock = find(uid);
      return mock ? orderKeysOf(mock) : [];
    },
    subscribeMockMirror: () => () => undefined,
    subscribeAny: () => () => undefined,
    dispose: () => undefined,
  };
}

function makeContextHandle(workspaceId = 'ws-1', surfaceId = 'workbench'): RendererContextHandle {
  let hlc = initialHlc(`${surfaceId}-test`, 0);
  return {
    nodeId: `${surfaceId}-test`,
    surfaceId,
    workspaceId,
    peekHlc: () => hlc,
    next: (opts = {}) => {
      hlc = advanceHlc(hlc, hlc.physicalMs + 1, opts.observed);
      const ctx: MutatorContext = {
        workspaceId,
        hlc,
        surfaceId: opts.surfaceId ?? surfaceId,
        deviceId: `${surfaceId}-test`,
        ...(opts.batchId ? { batchId: opts.batchId } : {}),
      };
      return ctx;
    },
  };
}

function optsFor(mocks: readonly Mock[]) {
  return { workspaceId: 'ws-1', surfaceId: 'workbench', context: makeContextHandle(), mirror: mockMirror(mocks) };
}

function lastBatch(): MutationBatch {
  return (mockCall.mock.calls[mockCall.mock.calls.length - 1][1] as { batch: MutationBatch }).batch;
}

beforeEach(() => {
  mockCall.mockReset();
  mockCall.mockResolvedValue({ ok: true, outcomes: [] });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('applyMockCreate', () => {
  it('mints a uid and a path, the first key and port, and no route', async () => {
    const result = await applyMockCreate({ name: 'Notes API' }, optsFor([]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mock.uid).toMatch(/^[0-9a-z]{8,}$/);
    expect(result.mock).toMatchObject({
      schemaVersion: 5,
      path: `mocks/notes-api-${result.mock.uid}`,
      name: 'Notes API',
      key: 'notes-api',
      port: 8141,
      allowedOrigins: [],
      routes: [],
    });

    const batch = lastBatch();
    expect(batch.mutations.flatMap(deriveSideEffectsForEnvelope)).toHaveLength(0);
    expect(batch.mutations.map((m) => m.body.kind)).toEqual(['create', 'setField']);
    expect(batch.mutations[0].body).toMatchObject({ kind: 'create', type: MOCK_ENTITY_TYPE, id: result.mock.uid });
    expect(batch.mutations[1].body).toMatchObject({ path: MOCK_ALLOWED_ORIGINS_PATH, value: [] });
  });

  it('gives a key no mock answers to and the first port none holds', async () => {
    const held = [makeMock(), makeMock({ uid: 'mock0002', name: 'Tasks', key: 'NOTES-2', port: 8143 })];
    const result = await applyMockCreate({ name: 'Notes' }, optsFor(held));
    expect(result.ok && result.mock.key).toBe('notes-3');
    expect(result.ok && result.mock.port).toBe(8142);
  });
});

describe('applyMockDuplicate', () => {
  it('carries the routes, origins and caller key under a name, a key and a port of its own', async () => {
    const source = makeMock({ allowedOrigins: ['https://openheaders.io'], callerKey: '{{vault.mockKey}}' });
    const result = await applyMockDuplicate(source.uid, optsFor([source]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mock.uid).not.toBe(source.uid);
    expect(result.mock).toMatchObject({
      name: 'Notes (2)',
      key: 'notes-2',
      port: 8142,
      allowedOrigins: ['https://openheaders.io'],
      callerKey: '{{vault.mockKey}}',
      routes: source.routes,
    });

    const batch = lastBatch();
    const adds = batch.mutations.filter((m) => m.body.kind === 'addToSet');
    expect(adds.map((m) => (m.body as { itemId: string }).itemId)).toEqual(['list0001', 'route001']);
    const orderKeys = adds.map((m) => (m.body as { orderKey?: string }).orderKey ?? '');
    expect(orderKeys[0] < orderKeys[1]).toBe(true);
  });

  it('leaves an absent caller key absent', async () => {
    const source = makeMock();
    const result = await applyMockDuplicate(source.uid, optsFor([source]));
    expect(result.ok && 'callerKey' in result.mock).toBe(false);
  });

  it('reports not-found for an unknown uid without firing the bridge', async () => {
    expect(await applyMockDuplicate('missing1', optsFor([]))).toEqual({ ok: false, reason: 'not-found' });
    expect(mockCall).not.toHaveBeenCalled();
  });
});

describe('applyMockUpdate', () => {
  it('emits one setField per defined key', async () => {
    const mock = makeMock();
    const result = await applyMockUpdate(mock.uid, { name: 'Renamed', key: undefined }, optsFor([mock]));
    expect(result.ok && result.mock.name).toBe('Renamed');
    const batch = lastBatch();
    expect(batch.mutations).toHaveLength(1);
    expect(batch.mutations[0].body).toMatchObject({
      kind: 'setField',
      type: MOCK_ENTITY_TYPE,
      id: mock.uid,
      path: 'name',
      value: 'Renamed',
    });
  });

  it('reports not-found for an unknown uid without firing the bridge', async () => {
    expect(await applyMockUpdate('missing1', { name: 'X' }, optsFor([]))).toEqual({ ok: false, reason: 'not-found' });
    expect(mockCall).not.toHaveBeenCalled();
  });
});

describe('applyMockSave', () => {
  const mock = makeMock();
  const [list, read] = mock.routes;
  const base = { key: mock.key, port: mock.port, allowedOrigins: mock.allowedOrigins, routes: mock.routes };

  it('fires nothing where nothing was edited', async () => {
    expect(await applyMockSave(mock.uid, base, base, optsFor([mock]))).toEqual({ ok: true });
    expect(mockCall).not.toHaveBeenCalled();
  });

  it('sends the changed fields and every route write in one batch', async () => {
    const edited = makeRoute({ path: '/notes/:noteId' });
    const added = makeRoute({ uid: 'route002', method: 'POST', path: '/notes' });
    const result = await applyMockSave(
      mock.uid,
      base,
      { ...base, key: 'notes-v2', routes: [added, edited] },
      optsFor([mock]),
    );
    expect(result).toEqual({ ok: true });
    expect(mockCall).toHaveBeenCalledTimes(1);

    const bodies = lastBatch().mutations.map((m) => m.body);
    expect(bodies.map((body) => body.kind)).toEqual(['setField', 'removeFromSet', 'addToSet', 'addToSet']);
    expect(bodies[0]).toMatchObject({ path: 'key', value: 'notes-v2' });
    expect(bodies[1]).toMatchObject({ path: MOCK_ROUTES_PATH, itemId: list.uid });
    expect(bodies[2]).toMatchObject({ itemId: 'route002', item: added });
    expect(bodies[3]).toMatchObject({ itemId: read.uid, item: edited, orderKey: 'n' });
    const addedKey = (bodies[2] as { orderKey?: string }).orderKey ?? '';
    expect(addedKey < 'n').toBe(true);
  });

  it('writes the pages whole and the caller key, each only where it changed', async () => {
    const pages = ['https://app.openheaders.io'];
    await applyMockSave(
      mock.uid,
      base,
      { ...base, allowedOrigins: pages, callerKey: '{{vault.mockKey}}' },
      optsFor([mock]),
    );
    const bodies = lastBatch().mutations.map((m) => m.body);
    expect(bodies.map((body) => body.kind)).toEqual(['setField', 'setField']);
    expect(bodies[0]).toMatchObject({ path: 'allowedOrigins', value: pages });
    expect(bodies[1]).toMatchObject({ path: 'callerKey', value: '{{vault.mockKey}}' });

    mockCall.mockClear();
    const keyed = { ...base, allowedOrigins: pages, callerKey: '{{vault.mockKey}}' };
    expect(await applyMockSave(mock.uid, keyed, { ...keyed, allowedOrigins: [...pages] }, optsFor([mock]))).toEqual({
      ok: true,
    });
    expect(mockCall).not.toHaveBeenCalled();
  });

  it('takes the caller key off the mock where the editor no longer asks one', async () => {
    const keyed = { ...base, callerKey: '{{vault.mockKey}}' };
    await applyMockSave(mock.uid, keyed, base, optsFor([makeMock({ callerKey: keyed.callerKey })]));
    const bodies = lastBatch().mutations.map((m) => m.body);
    expect(bodies).toEqual([expect.objectContaining({ kind: 'unsetField', path: 'callerKey' })]);
  });

  it('moves a route that only changed place', async () => {
    await applyMockSave(mock.uid, base, { ...base, routes: [read, list] }, optsFor([mock]));
    const bodies = lastBatch().mutations.map((m) => m.body);
    expect(bodies.map((body) => body.kind)).toEqual(['moveBefore']);
  });

  it('writes nothing over what another surface saved since the edits began', async () => {
    const theirs = makeMock({ port: 8150, routes: [list, makeRoute({ method: 'PUT' })] });
    const mine = { ...base, routes: [makeListRoute({ path: '/notes-v2' }), read] };
    await applyMockSave(mock.uid, base, mine, optsFor([theirs]));
    const bodies = lastBatch().mutations.map((m) => m.body);
    expect(bodies).toHaveLength(1);
    expect(bodies[0]).toMatchObject({ kind: 'addToSet', itemId: list.uid, orderKey: 'm' });
  });

  it('reports not-found for an unknown uid without firing the bridge', async () => {
    expect(await applyMockSave('missing1', base, { ...base, routes: [] }, optsFor([]))).toEqual({
      ok: false,
      reason: 'not-found',
    });
    expect(mockCall).not.toHaveBeenCalled();
  });
});

describe('applyMockDelete', () => {
  it('emits a single delete envelope with no side effects', async () => {
    const mock = makeMock();
    expect((await applyMockDelete(mock.uid, optsFor([mock]))).ok).toBe(true);
    const batch = lastBatch();
    expect(batch.mutations.flatMap(deriveSideEffectsForEnvelope)).toHaveLength(0);
    expect(batch.mutations.map((m) => m.body)).toEqual([{ kind: 'delete', type: MOCK_ENTITY_TYPE, id: mock.uid }]);
  });

  it('reports not-found for an unknown uid', async () => {
    expect(await applyMockDelete('missing1', optsFor([]))).toEqual({ ok: false, reason: 'not-found' });
    expect(mockCall).not.toHaveBeenCalled();
  });
});

describe('applyMockSetRoute', () => {
  it('replaces a route whole at the order key it holds', async () => {
    const mock = makeMock();
    const route = makeRoute({ path: '/notes/:noteId' });
    expect((await applyMockSetRoute(mock.uid, route, optsFor([mock]))).ok).toBe(true);
    expect(lastBatch().mutations[0].body).toEqual({
      kind: 'addToSet',
      type: MOCK_ENTITY_TYPE,
      id: mock.uid,
      path: MOCK_ROUTES_PATH,
      itemId: 'route001',
      item: route,
      orderKey: 'n',
    });
  });

  it('adds a new route after the last', async () => {
    const mock = makeMock();
    await applyMockSetRoute(mock.uid, makeRoute({ uid: 'route002', method: 'POST' }), optsFor([mock]));
    const body = lastBatch().mutations[0].body as { itemId: string; orderKey?: string };
    expect(body.itemId).toBe('route002');
    expect(body.orderKey && body.orderKey > 'n').toBe(true);
  });
});

describe('applyMockMoveRoute', () => {
  const mock = makeMock({ routes: [makeListRoute(), makeRoute(), makeRoute({ uid: 'route002', method: 'POST' })] });

  it('moves a route between its new neighbours', async () => {
    expect((await applyMockMoveRoute(mock.uid, 'route002', 'route001', optsFor([mock]))).ok).toBe(true);
    const body = lastBatch().mutations[0].body as { kind: string; itemId: string; orderKey: string };
    expect(body).toMatchObject({
      kind: 'moveBefore',
      type: MOCK_ENTITY_TYPE,
      path: MOCK_ROUTES_PATH,
      itemId: 'route002',
    });
    expect(body.orderKey > 'm' && body.orderKey < 'n').toBe(true);
  });

  it('moves a route last when no route is named', async () => {
    await applyMockMoveRoute(mock.uid, 'list0001', undefined, optsFor([mock]));
    const body = lastBatch().mutations[0].body as { orderKey: string };
    expect(body.orderKey > 'o').toBe(true);
  });

  it('reports not-found for a route the mock does not hold', async () => {
    expect(await applyMockMoveRoute(mock.uid, 'missing1', undefined, optsFor([mock]))).toEqual({
      ok: false,
      reason: 'not-found',
    });
    expect(mockCall).not.toHaveBeenCalled();
  });
});

describe('applyMockRemoveRoute', () => {
  it('emits removeFromSet keyed by the route uid', async () => {
    const mock = makeMock();
    expect((await applyMockRemoveRoute(mock.uid, 'route001', optsFor([mock]))).ok).toBe(true);
    expect(lastBatch().mutations[0].body).toEqual({
      kind: 'removeFromSet',
      type: MOCK_ENTITY_TYPE,
      id: mock.uid,
      path: MOCK_ROUTES_PATH,
      itemId: 'route001',
    });
  });
});

describe('applyMockAddExchange', () => {
  const exchange: MockExchange = {
    name: '404 — not found',
    method: 'GET',
    address: '{{baseUrl}}/orders/:id',
    status: 404,
    headers: [
      { key: 'Content-Type', value: 'application/json' },
      { key: 'Set-Cookie', value: 'session=abc' },
    ],
    body: '{"error":"No such order"}',
  };

  it('adds a route after the last of a mock that holds none for the method and the path', async () => {
    const mock = makeMock();
    const result = await applyMockAddExchange({ mockUid: mock.uid }, exchange, optsFor([mock]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mock).toMatchObject({ uid: mock.uid, name: 'Notes' });
    expect(result.write).toMatchObject({ kind: 'new-route', headersLeftOut: 1, behindList: false });
    expect(mockCall).toHaveBeenCalledTimes(1);
    const [envelope] = lastBatch().mutations;
    expect(envelope.body).toMatchObject({
      kind: 'addToSet',
      type: MOCK_ENTITY_TYPE,
      id: mock.uid,
      path: MOCK_ROUTES_PATH,
      itemId: result.write.route.uid,
      item: { kind: 'answers', method: 'GET', path: '/orders/:id' },
    });
    const body = envelope.body as { orderKey?: string; item: AnswersMockRoute };
    expect(body.orderKey && body.orderKey > 'n').toBe(true);
    expect(body.item.answers).toMatchObject([
      { name: '404 — not found', when: [], status: 404, body: '{"error":"No such order"}' },
    ]);
  });

  it('writes the route that takes the same calls whole, at its own place, the new answer first', async () => {
    const held = makeRoute({ uid: 'route001', path: '/orders/:orderId' });
    const mock = makeMock({ routes: [makeListRoute(), held] });
    const result = await applyMockAddExchange({ mockUid: mock.uid }, exchange, optsFor([mock]));
    expect(result.ok && result.write.kind).toBe('new-answer');
    const body = lastBatch().mutations[0].body as { itemId: string; orderKey?: string; item: AnswersMockRoute };
    expect([body.itemId, body.orderKey]).toEqual(['route001', 'n']);
    expect(body.item.answers.map((answer) => ('name' in answer ? answer.name : ''))).toEqual([
      '404 — not found',
      'Otherwise',
    ]);
  });

  it('makes a new mock with the route as its only one, under a name no mock holds', async () => {
    const result = await applyMockAddExchange({ newMockName: 'Notes' }, exchange, optsFor([makeMock()]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mock.name).toBe('Notes (2)');
    const kinds = lastBatch().mutations.map((m) => m.body.kind);
    expect(kinds).toEqual(['create', 'setField', 'addToSet']);
    expect(lastBatch().mutations[2].body).toMatchObject({ itemId: result.write.route.uid, path: MOCK_ROUTES_PATH });
  });

  it('fires nothing for an exchange that makes no route, or a mock the workspace does not hold', async () => {
    const mock = makeMock();
    expect(await applyMockAddExchange({ mockUid: mock.uid }, { ...exchange, status: 0 }, optsFor([mock]))).toEqual({
      ok: false,
      reason: 'status',
    });
    expect(
      await applyMockAddExchange(
        { newMockName: 'Orders' },
        { ...exchange, address: '{{baseUrl}}/{{path}}' },
        optsFor([]),
      ),
    ).toEqual({ ok: false, reason: 'path' });
    expect(await applyMockAddExchange({ mockUid: 'missing1' }, exchange, optsFor([mock]))).toEqual({
      ok: false,
      reason: 'not-found',
    });
    expect(mockCall).not.toHaveBeenCalled();
  });
});

describe('applyMockAddRoutes', () => {
  const orders = makeRoute({ uid: 'route101', path: '/orders' });
  const order = makeRoute({ uid: 'route102', path: '/orders/:id' });

  it('adds every route in one batch, each after the last, and writes nothing the mock holds', async () => {
    const mock = makeMock();
    const result = await applyMockAddRoutes({ mockUid: mock.uid }, [orders, order], optsFor([mock]));
    expect(result).toEqual({ ok: true, mock });
    expect(mockCall).toHaveBeenCalledTimes(1);
    const bodies = lastBatch().mutations.map(
      (m) =>
        m.body as { kind: string; id: string; path: string; itemId: string; orderKey: string; item: AnswersMockRoute },
    );
    expect(bodies.map((body) => [body.kind, body.id, body.path, body.itemId])).toEqual([
      ['addToSet', mock.uid, MOCK_ROUTES_PATH, 'route101'],
      ['addToSet', mock.uid, MOCK_ROUTES_PATH, 'route102'],
    ]);
    expect(bodies.map((body) => body.item)).toEqual([orders, order]);
    // The mock's two routes hold 'm' and 'n': the new ones stand after both, in the order given.
    expect(bodies[0].orderKey > 'n' && bodies[1].orderKey > bodies[0].orderKey).toBe(true);
  });

  it('makes a new mock with the routes as its own, under a name no mock holds', async () => {
    const result = await applyMockAddRoutes({ newMockName: 'Notes' }, [orders, order], optsFor([makeMock()]));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.mock.name).toBe('Notes (2)');
    expect(mockCall).toHaveBeenCalledTimes(1);
    const added = lastBatch().mutations.filter((m) => m.body.kind === 'addToSet');
    expect(added.map((m) => (m.body as { itemId: string }).itemId)).toEqual(['route101', 'route102']);
  });

  it('fires nothing for a mock the workspace does not hold', async () => {
    expect(await applyMockAddRoutes({ mockUid: 'missing1' }, [orders], optsFor([makeMock()]))).toEqual({
      ok: false,
      reason: 'not-found',
    });
    expect(mockCall).not.toHaveBeenCalled();
  });
});
