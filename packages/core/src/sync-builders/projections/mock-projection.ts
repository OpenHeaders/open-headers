/**
 * Mock projection — `Mock ⇄ MutationBatch / MaterializedEntity`.
 *
 * Mirrors `spec-projection.ts`. The oracle stores routes as set members
 * at `routes` (set member identity = `route.uid`, see
 * `mutators/mock/types.ts`); persisted `Mock.routes` is a plain array.
 * `seedMock` therefore strips the `routes` array off the create payload
 * and emits one `addToSet` per route (itemId = uid); `projectMock` is
 * the inverse.
 *
 * `allowedOrigins` is a whole-list scalar. The generic `create` would
 * flatten it into per-index leaves, which a later
 * `setField('allowedOrigins', wholeList)` cannot replace — so the seed
 * strips it too and writes it as one `setField` in the same batch (the
 * live-workflow projection's posture for `steps`).
 */

import {
  type MaterializedEntity,
  MOCK_ALLOWED_ORIGINS_PATH,
  MOCK_ENTITY_TYPE,
  MOCK_ROUTES_PATH,
  type MutationBatch,
  type MutationBody,
  type MutatorContext,
  mintBatch,
  orderKeyMinter,
} from '@openheaders/core/sync';
import type { Mock } from '@openheaders/core/types';

/**
 * Convert a persisted `Mock` into a `MutationBatch`: one `create` for
 * the scalar shell, one `setField` for the origins, one `addToSet` per
 * route. All-or-nothing under the oracle's per-entity lock.
 */
export function seedMock(mock: Mock, ctx: MutatorContext): MutationBatch {
  const { routes, allowedOrigins, ...scalars } = mock;
  // An absent optional field stays absent: `create` flattens every key
  // it is handed, an `undefined` one included.
  const shell = Object.fromEntries(Object.entries(scalars).filter(([, value]) => value !== undefined));

  const bodies: MutationBody[] = [
    { kind: 'create', type: MOCK_ENTITY_TYPE, id: mock.uid, payload: shell },
    {
      kind: 'setField',
      type: MOCK_ENTITY_TYPE,
      id: mock.uid,
      path: MOCK_ALLOWED_ORIGINS_PATH,
      value: allowedOrigins,
    },
  ];
  // Sequential orderKeys — a keyless addToSet defaults every row to the
  // same seedKey(), collapsing stored order to the uid tie-break at
  // materialize time. Stored order is what path precedence ties on.
  const nextKey = orderKeyMinter();
  for (const route of routes) {
    bodies.push({
      kind: 'addToSet',
      type: MOCK_ENTITY_TYPE,
      id: mock.uid,
      path: MOCK_ROUTES_PATH,
      itemId: route.uid,
      item: route,
      orderKey: nextKey(),
    });
  }
  return mintBatch(ctx, bodies);
}

/**
 * Convert a `MaterializedEntity` (the oracle's per-mock snapshot) back
 * into a `Mock`. Returns `null` when the materialized data fails basic
 * shape checks.
 */
export function projectMock(materialized: MaterializedEntity): Mock | null {
  if (materialized.type !== MOCK_ENTITY_TYPE) return null;
  const data = materialized.data;
  if (!isPlainObject(data)) return null;
  // Materialized data already carries `routes: MockRoute[]` thanks to
  // the oracle emitting set members under the same path. The cast is
  // honest because seedMock committed to that shape on the way in and
  // per-(setPath, itemId) LWW preserves it.
  return data as Mock;
}

const isPlainObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
