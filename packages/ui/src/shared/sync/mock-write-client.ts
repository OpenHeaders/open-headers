/**
 * Renderer-side imperative entry point for mock writes.
 *
 * Mirrors `spec-write-client`: write sites build a `MutationBatch` via
 * the shared mock-mutation builders and fire `oh.sync.apply` directly.
 * A field of the mock rides a per-key `setField`; a route is written
 * whole, keyed by `route.uid` — the row edits of
 * `@openheaders/core/mock` make the row to write. A stored mock
 * compiles into nothing, so every batch carries zero side effects.
 *
 * A new mock is given a key no mock of the workspace answers to and
 * the first port none holds; a duplicate is given both anew, so it is
 * never a duplicate key and never refused its port at Start.
 *
 * A replaced route keeps the order key it holds (§23.5); a new one is
 * added after the last.
 */

import {
  type ExchangeRouteWrite,
  type MockExchange,
  nextMockPort,
  routeFromExchange,
  suggestMockKey,
} from '@openheaders/core/mock';
import { canonicalJson, keyBetween } from '@openheaders/core/sync';
import {
  buildAddMockBatch,
  buildDeleteMockBatch,
  buildMoveMockRouteBatch,
  buildRemoveMockRouteBatch,
  buildSaveMockBatch,
  buildSetMockRouteBatch,
  buildUpdateMockBatch,
  planMockRouteWrites,
} from '@openheaders/core/sync-builders/mutations/mock-mutations';
import type { Mock, MockRoute } from '@openheaders/core/types';
import { generateUid, toFolderName } from '@openheaders/core/utils';
import { getMockSyncMirrorForWorkspace, type MockSyncMirror } from '../../context/mirrors/mock-sync-mirror';
import { uniqueName } from '../naming';
import {
  applySyncPayload,
  type BaseSyncWriteOptions,
  resolveMirror,
  resolveRendererContext,
  type SyncSimpleResult,
} from './apply-payload';

export type MockUpdates = Partial<Pick<Mock, 'name' | 'key' | 'port' | 'allowedOrigins' | 'callerKey'>>;

export type MockMutationResult =
  | { ok: true; mock: Mock }
  | { ok: false; reason: 'not-found' }
  /** Every port a mock may be given is held by a mock of the workspace. */
  | { ok: false; reason: 'no-free-port' }
  | { ok: false; reason: 'other'; message?: string };

export type MockSimpleResult = SyncSimpleResult;

export interface MockWriteOptions extends BaseSyncWriteOptions {
  mirror?: MockSyncMirror;
}

/** What a new mock is made of beside its identity, its key and its port. */
type MockContent = Pick<Mock, 'name' | 'allowedOrigins' | 'callerKey' | 'routes'>;

async function createMock(
  content: MockContent,
  mirror: MockSyncMirror,
  opts: MockWriteOptions,
): Promise<MockMutationResult> {
  const held = mirror.listMocks();
  const port = nextMockPort(held.map((mock) => mock.port));
  if (port === null) return { ok: false, reason: 'no-free-port' };
  const uid = generateUid();
  const created: Mock = {
    ...content,
    schemaVersion: 5 as const,
    uid,
    path: `mocks/${toFolderName(content.name, uid)}`,
    key: suggestMockKey(
      content.name,
      held.map((mock) => mock.key),
    ),
    port,
  };
  const ctx = resolveRendererContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  const ack = await applySyncPayload(buildAddMockBatch(created, ctx));
  if (ack.ok) return { ok: true, mock: created };
  if (ack.reason === 'not-found') return { ok: false, reason: 'not-found' };
  return { ok: false, reason: 'other', message: ack.message };
}

/** A new mock with no route. */
export async function applyMockCreate(request: { name: string }, opts: MockWriteOptions): Promise<MockMutationResult> {
  const mirror = resolveMirror(opts, getMockSyncMirrorForWorkspace);
  await mirror.hydrated;
  return createMock({ name: request.name, allowedOrigins: [], routes: [] }, mirror, opts);
}

/** A fresh mock with another mock's routes, origins and caller key, under a name of its own. */
export async function applyMockDuplicate(mockUid: string, opts: MockWriteOptions): Promise<MockMutationResult> {
  const mirror = resolveMirror(opts, getMockSyncMirrorForWorkspace);
  await mirror.hydrated;
  const entry = mirror.getMockMirror(mockUid);
  if (!entry) return { ok: false, reason: 'not-found' };
  const { name, allowedOrigins, callerKey, routes } = entry.mock;
  const taken = new Set(mirror.listMocks().map((mock) => mock.name));
  return createMock(
    {
      name: uniqueName(name, taken),
      allowedOrigins,
      ...(callerKey !== undefined ? { callerKey } : {}),
      routes,
    },
    mirror,
    opts,
  );
}

export async function applyMockUpdate(
  mockUid: string,
  updates: MockUpdates,
  opts: MockWriteOptions,
): Promise<MockMutationResult> {
  const mirror = resolveMirror(opts, getMockSyncMirrorForWorkspace);
  await mirror.hydrated;
  const entry = mirror.getMockMirror(mockUid);
  if (!entry) return { ok: false, reason: 'not-found' };
  const ctx = resolveRendererContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  const ack = await applySyncPayload(buildUpdateMockBatch(mockUid, updates, ctx));
  if (ack.ok) return { ok: true, mock: { ...entry.mock, ...updates } };
  if (ack.reason === 'not-found') return { ok: false, reason: 'not-found' };
  return { ok: false, reason: 'other', message: ack.message };
}

/**
 * What a mock's editor edits: its key, its port, the pages it names,
 * the key it asks of its callers, and its routes in the order they
 * stand.
 */
export type MockEdited = Pick<Mock, 'key' | 'port' | 'allowedOrigins' | 'callerKey'> & {
  routes: readonly MockRoute[];
};

/**
 * The editor's save, in one batch. `base` is what the editor showed
 * when its edits began, `next` what it holds now: only what changed
 * between the two is written — a field, a route whole at the key it
 * holds, a new, moved or removed route — so what another surface wrote
 * to the rest of the mock meanwhile stands. The pages are one value,
 * written whole; a caller key the editor no longer asks is taken off
 * the mock. A save with no change writes nothing.
 */
export async function applyMockSave(
  mockUid: string,
  base: MockEdited,
  next: MockEdited,
  opts: MockWriteOptions,
): Promise<MockSimpleResult> {
  const mirror = resolveMirror(opts, getMockSyncMirrorForWorkspace);
  await mirror.hydrated;
  if (!mirror.getMockMirror(mockUid)) return { ok: false, reason: 'not-found' };
  const fields: MockUpdates = {
    ...(next.key !== base.key ? { key: next.key } : {}),
    ...(next.port !== base.port ? { port: next.port } : {}),
    ...(canonicalJson(next.allowedOrigins) !== canonicalJson(base.allowedOrigins)
      ? { allowedOrigins: next.allowedOrigins }
      : {}),
    ...(next.callerKey !== undefined && next.callerKey !== base.callerKey ? { callerKey: next.callerKey } : {}),
  };
  const unset = next.callerKey === undefined && base.callerKey !== undefined ? (['callerKey'] as const) : [];
  const writes = planMockRouteWrites(base.routes, mirror.liveRouteOrderKeys(mockUid), next.routes);
  const ctx = resolveRendererContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  return applySyncPayload(buildSaveMockBatch(mockUid, fields, writes, ctx, unset));
}

/** The mock an exchange is made a route of: one the workspace holds, or a new one of this name. */
export type MockExchangeTarget = { mockUid: string } | { newMockName: string };

export type MockExchangeResult =
  | { ok: true; mock: Pick<Mock, 'uid' | 'name'>; write: ExchangeRouteWrite }
  /** The exchange makes no route: its status is none an answer holds, or its address names no path. */
  | { ok: false; reason: 'status' | 'path' }
  | { ok: false; reason: 'not-found' | 'no-free-port' }
  | { ok: false; reason: 'other'; message?: string };

/**
 * Make an exchange — a call and the answer it got — a route of a mock.
 * Where the mock holds a route that takes the same calls, the route is
 * written whole with the new answer first; else the route is added
 * after the last. A new mock is made with the route as its only one.
 */
export async function applyMockAddExchange(
  target: MockExchangeTarget,
  exchange: MockExchange,
  opts: MockWriteOptions,
): Promise<MockExchangeResult> {
  const mirror = resolveMirror(opts, getMockSyncMirrorForWorkspace);
  await mirror.hydrated;
  if ('newMockName' in target) {
    const made = routeFromExchange([], exchange, generateUid);
    if (!made.ok) return made;
    const taken = new Set(mirror.listMocks().map((mock) => mock.name));
    const created = await createMock(
      { name: uniqueName(target.newMockName, taken), allowedOrigins: [], routes: [made.write.route] },
      mirror,
      opts,
    );
    if (!created.ok) return created;
    return { ok: true, mock: created.mock, write: made.write };
  }
  const entry = mirror.getMockMirror(target.mockUid);
  if (!entry) return { ok: false, reason: 'not-found' };
  const made = routeFromExchange(entry.mock.routes, exchange, generateUid);
  if (!made.ok) return made;
  const ack = await applyMockSetRoute(target.mockUid, made.write.route, opts);
  if (ack.ok) return { ok: true, mock: entry.mock, write: made.write };
  if (ack.reason === 'not-found') return { ok: false, reason: 'not-found' };
  return { ok: false, reason: 'other', message: ack.message };
}

export type MockRoutesResult =
  | { ok: true; mock: Pick<Mock, 'uid' | 'name' | 'port'> }
  | { ok: false; reason: 'not-found' | 'no-free-port' }
  | { ok: false; reason: 'other'; message?: string };

/**
 * Add routes to a mock in one write, each after the last and in the
 * order given; what the mock holds is left as it stands. A new mock is
 * made with them as its routes.
 */
export async function applyMockAddRoutes(
  target: MockExchangeTarget,
  routes: readonly MockRoute[],
  opts: MockWriteOptions,
): Promise<MockRoutesResult> {
  const mirror = resolveMirror(opts, getMockSyncMirrorForWorkspace);
  await mirror.hydrated;
  if ('newMockName' in target) {
    const taken = new Set(mirror.listMocks().map((mock) => mock.name));
    return createMock(
      { name: uniqueName(target.newMockName, taken), allowedOrigins: [], routes: [...routes] },
      mirror,
      opts,
    );
  }
  const entry = mirror.getMockMirror(target.mockUid);
  if (!entry) return { ok: false, reason: 'not-found' };
  const held = entry.mock.routes;
  const writes = planMockRouteWrites(held, mirror.liveRouteOrderKeys(target.mockUid), [...held, ...routes]);
  const ctx = resolveRendererContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  const ack = await applySyncPayload(buildSaveMockBatch(target.mockUid, {}, writes, ctx));
  if (ack.ok) return { ok: true, mock: entry.mock };
  if (ack.reason === 'not-found') return { ok: false, reason: 'not-found' };
  return { ok: false, reason: 'other', message: ack.message };
}

export async function applyMockDelete(mockUid: string, opts: MockWriteOptions): Promise<MockSimpleResult> {
  const mirror = resolveMirror(opts, getMockSyncMirrorForWorkspace);
  await mirror.hydrated;
  if (!mirror.getMockMirror(mockUid)) return { ok: false, reason: 'not-found' };
  const ctx = resolveRendererContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  return applySyncPayload(buildDeleteMockBatch(mockUid, ctx));
}

/** Add a route, or replace one whole at the place it holds. */
export async function applyMockSetRoute(
  mockUid: string,
  route: MockRoute,
  opts: MockWriteOptions,
): Promise<MockSimpleResult> {
  const mirror = resolveMirror(opts, getMockSyncMirrorForWorkspace);
  await mirror.hydrated;
  if (!mirror.getMockMirror(mockUid)) return { ok: false, reason: 'not-found' };
  const orderKeys = mirror.liveRouteOrderKeys(mockUid);
  const existing = orderKeys.find((e) => e.itemId === route.uid);
  const tail = orderKeys.length > 0 ? orderKeys[orderKeys.length - 1].orderKey : null;
  const orderKey = existing ? existing.orderKey : keyBetween(tail, null);
  const ctx = resolveRendererContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  return applySyncPayload(buildSetMockRouteBatch({ mockUid, route, orderKey }, ctx));
}

/** Move a route before the route named, or last. */
export async function applyMockMoveRoute(
  mockUid: string,
  routeUid: string,
  beforeUid: string | undefined,
  opts: MockWriteOptions,
): Promise<MockSimpleResult> {
  const mirror = resolveMirror(opts, getMockSyncMirrorForWorkspace);
  await mirror.hydrated;
  if (!mirror.getMockMirror(mockUid)) return { ok: false, reason: 'not-found' };
  const held = mirror.liveRouteOrderKeys(mockUid);
  if (!held.some((e) => e.itemId === routeUid)) return { ok: false, reason: 'not-found' };
  const rest = held.filter((e) => e.itemId !== routeUid);
  const found = beforeUid === undefined ? -1 : rest.findIndex((e) => e.itemId === beforeUid);
  const at = found === -1 ? rest.length : found;
  const orderKey = keyBetween(rest[at - 1]?.orderKey ?? null, rest[at]?.orderKey ?? null);
  const ctx = resolveRendererContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  return applySyncPayload(buildMoveMockRouteBatch({ mockUid, uid: routeUid, orderKey }, ctx));
}

export async function applyMockRemoveRoute(
  mockUid: string,
  routeUid: string,
  opts: MockWriteOptions,
): Promise<MockSimpleResult> {
  const mirror = resolveMirror(opts, getMockSyncMirrorForWorkspace);
  await mirror.hydrated;
  if (!mirror.getMockMirror(mockUid)) return { ok: false, reason: 'not-found' };
  const ctx = resolveRendererContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  return applySyncPayload(buildRemoveMockRouteBatch({ mockUid, uid: routeUid }, ctx));
}
