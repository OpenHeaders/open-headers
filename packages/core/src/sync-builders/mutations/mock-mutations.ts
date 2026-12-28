/**
 * Mock write-site → oracle helpers.
 *
 * Pure transforms — no oracle reads, no IO — used by the renderer write
 * client (and any other write site) to produce `(batch, sideEffects)`
 * pairs from the catalog factories. Scalar fields flow through per-key
 * `setField` envelopes; the route set flows through the upsert / move /
 * remove triple. Side effects are always empty — a stored mock compiles
 * into nothing.
 */

import {
  canonicalJson,
  keyBetween,
  MOCK_ENTITY_TYPE,
  MOCK_ROUTES_PATH,
  type MoveMockRouteArgs,
  type MutationBatch,
  type MutationBody,
  type MutatorContext,
  type MutatorIntent,
  mintBatch,
  moveMockRoute,
  type RemoveMockRouteArgs,
  removeMockRoute,
  type SetMockRouteArgs,
  type SideEffectIntent,
  setMockRoute,
} from '@openheaders/core/sync';
import type { Mock, MockRoute } from '@openheaders/core/types';
import { seedMock } from '../projections/mock-projection';

/** The fields of a mock a write may set — everything but its identity and its routes. */
export type MockFieldUpdates = Partial<Omit<Mock, 'uid' | 'path' | 'schemaVersion' | 'routes'>>;

function fieldBodies(mockUid: string, updates: MockFieldUpdates): MutationBody[] {
  const bodies: MutationBody[] = [];
  for (const [key, value] of Object.entries(updates)) {
    if (value === undefined) continue;
    bodies.push({ kind: 'setField', type: MOCK_ENTITY_TYPE, id: mockUid, path: key, value });
  }
  return bodies;
}

export interface MockMutationPayload {
  batch: MutationBatch;
  sideEffects: SideEffectIntent[];
}

/**
 * New mock → seed batch (`create` for the scalar shell, one `setField`
 * for the origins, one `addToSet` per route keyed by `route.uid`).
 */
export function buildAddMockBatch(mock: Mock, ctx: MutatorContext): MockMutationPayload {
  return { batch: seedMock(mock, ctx), sideEffects: [] };
}

export function buildDeleteMockBatch(mockUid: string, ctx: MutatorContext): MockMutationPayload {
  const bodies: MutationBody[] = [{ kind: 'delete', type: MOCK_ENTITY_TYPE, id: mockUid }];
  return { batch: mintBatch(ctx, bodies), sideEffects: [] };
}

/**
 * Translate a patch of scalar fields into a single batch of per-field
 * `setField` envelopes. Undefined values skip — clearing `callerKey` is
 * an `unsetMockField`. The route set never rides this path — use the
 * route builders below.
 */
export function buildUpdateMockBatch(
  mockUid: string,
  updates: MockFieldUpdates,
  ctx: MutatorContext,
): MockMutationPayload {
  return { batch: mintBatch(ctx, fieldBodies(mockUid, updates)), sideEffects: [] };
}

/** What a save writes to a mock's route set — a route is named once, under one of the three. */
export interface MockRouteWrites {
  /** Routes added, or replaced whole, each with the order key it takes. */
  set: Array<{ route: MockRoute; orderKey: string }>;
  /** Routes that changed place and nothing else. */
  move: Array<{ uid: string; orderKey: string }>;
  remove: string[];
}

/**
 * The places of `keys` that hold their key: the longest run of them
 * whose keys already rise — and, between two runs as long, the one that
 * keeps more of the routes a save would not otherwise write.
 */
function placesKept(keys: readonly (string | undefined)[], unwritten: readonly boolean[]): Set<number> {
  const perPlace = keys.length + 1;
  const run: number[] = [];
  const before: number[] = [];
  let last = -1;
  for (let i = 0; i < keys.length; i += 1) {
    const key = keys[i];
    run[i] = 0;
    before[i] = -1;
    if (key === undefined) continue;
    const own = perPlace + (unwritten[i] ? 1 : 0);
    run[i] = own;
    for (let j = 0; j < i; j += 1) {
      const earlier = keys[j];
      if (earlier !== undefined && earlier < key && run[j] + own > run[i]) {
        run[i] = run[j] + own;
        before[i] = j;
      }
    }
    if (last === -1 || run[i] > run[last]) last = i;
  }
  const kept = new Set<number>();
  for (let i = last; i !== -1; i = before[i]) kept.add(i);
  return kept;
}

/**
 * The writes of an editor's save to a mock's routes.
 *
 * `base` is the routes the editor showed when its edits began, `next`
 * the routes it holds now, `heldKeys` the order keys the mock's routes
 * hold at the save — another surface may have written in between. Only
 * what the editor changed is written: a route as `base` had it is left
 * as it now stands, a route new to `next` or changed in it is written
 * whole, a route `base` had and `next` lacks is removed. Places are
 * written only where the editor moved a route: then the fewest routes
 * take a new key. A new route stands after the route before it.
 */
export function planMockRouteWrites(
  base: readonly MockRoute[],
  heldKeys: ReadonlyArray<{ itemId: string; orderKey: string }>,
  next: readonly MockRoute[],
): MockRouteWrites {
  const baseByUid = new Map(base.map((route) => [route.uid, route]));
  const keyByUid = new Map(heldKeys.map((held) => [held.itemId, held.orderKey]));
  const nextUids = new Set(next.map((route) => route.uid));
  const risingKeys = heldKeys.map((held) => held.orderKey).sort();

  const changed = next.map((route) => {
    const was = baseByUid.get(route.uid);
    return was === undefined || canonicalJson(was) !== canonicalJson(route);
  });
  // A route the editor did not touch and another surface removed stays removed.
  const gone = next.map((route, i) => !changed[i] && !keyByUid.has(route.uid));
  const held = next.map((route) => (baseByUid.has(route.uid) ? keyByUid.get(route.uid) : undefined));

  const stayed = base.filter((route) => nextUids.has(route.uid)).map((route) => route.uid);
  const standing = next.filter((route) => baseByUid.has(route.uid)).map((route) => route.uid);
  const moved = stayed.some((uid, i) => uid !== standing[i]);
  const kept = moved
    ? placesKept(
        held,
        changed.map((written) => !written),
      )
    : new Set(held.flatMap((key, i) => (key === undefined ? [] : [i])));

  // Where the editor moved a route, a new key stays under the next kept route's.
  const ceiling: Array<string | null> = [];
  let above: string | null = null;
  for (let i = next.length - 1; i >= 0; i -= 1) {
    ceiling[i] = moved ? above : null;
    if (kept.has(i)) above = held[i] ?? null;
  }

  const writes: MockRouteWrites = {
    set: [],
    move: [],
    remove: base.filter((route) => !nextUids.has(route.uid) && keyByUid.has(route.uid)).map((route) => route.uid),
  };
  let floor: string | null = null;
  for (let i = 0; i < next.length; i += 1) {
    if (gone[i]) continue;
    const route = next[i];
    const own = kept.has(i) ? held[i] : undefined;
    const orderKey: string = own ?? keyBetween(floor, keyBelow(risingKeys, floor, ceiling[i]));
    floor = orderKey;
    if (changed[i]) writes.set.push({ route, orderKey });
    else if (orderKey !== held[i]) writes.move.push({ uid: route.uid, orderKey });
  }
  return writes;
}

/** The lowest held key above `floor`, where it is under `ceiling` — else `ceiling`. */
function keyBelow(risingKeys: readonly string[], floor: string | null, ceiling: string | null): string | null {
  const above = risingKeys.find((key) => floor === null || key > floor);
  if (above === undefined) return ceiling;
  return ceiling === null || above < ceiling ? above : ceiling;
}

/** The fields of a mock a write may take away — the ones a mock may stand without. */
export type MockUnsetField = 'callerKey';

/**
 * One batch for an editor's save: the changed fields and the route
 * writes together, so a save lands whole or not at all. `unset` names
 * the fields the save takes away.
 */
export function buildSaveMockBatch(
  mockUid: string,
  fields: MockFieldUpdates,
  routes: MockRouteWrites,
  ctx: MutatorContext,
  unset: readonly MockUnsetField[] = [],
): MockMutationPayload {
  const bodies = fieldBodies(mockUid, fields);
  for (const path of unset) bodies.push({ kind: 'unsetField', type: MOCK_ENTITY_TYPE, id: mockUid, path });
  for (const uid of routes.remove) {
    bodies.push({ kind: 'removeFromSet', type: MOCK_ENTITY_TYPE, id: mockUid, path: MOCK_ROUTES_PATH, itemId: uid });
  }
  for (const { route, orderKey } of routes.set) {
    bodies.push({
      kind: 'addToSet',
      type: MOCK_ENTITY_TYPE,
      id: mockUid,
      path: MOCK_ROUTES_PATH,
      itemId: route.uid,
      item: route,
      orderKey,
    });
  }
  for (const { uid, orderKey } of routes.move) {
    bodies.push({
      kind: 'moveBefore',
      type: MOCK_ENTITY_TYPE,
      id: mockUid,
      path: MOCK_ROUTES_PATH,
      itemId: uid,
      orderKey,
    });
  }
  return { batch: mintBatch(ctx, bodies), sideEffects: [] };
}

/** Add a route, or replace one whole — a changed field, answer or seed rows. */
export function buildSetMockRouteBatch(input: SetMockRouteArgs, ctx: MutatorContext): MutatorIntent {
  return setMockRoute(ctx, input);
}

export function buildMoveMockRouteBatch(input: MoveMockRouteArgs, ctx: MutatorContext): MutatorIntent {
  return moveMockRoute(ctx, input);
}

export function buildRemoveMockRouteBatch(input: RemoveMockRouteArgs, ctx: MutatorContext): MutatorIntent {
  return removeMockRoute(ctx, input);
}
