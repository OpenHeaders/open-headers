/**
 * Per-envelope mock post-state projection.
 *
 * Thin adapter over `flat-entity-post-state.ts`. The one set-modeled
 * path (`routes`, identity = route uid) rides along as
 * `{ setItemIds, setOrderKeys }`: a route is written whole and must
 * carry the order key it holds, so renderer-side mirrors read that key
 * here to replace a route at its place (§23.5) without a round-trip.
 */

import type { SyncMockPostState } from '@openheaders/core/protocol';
import { MOCK_ENTITY_TYPE, MOCK_ROUTES_PATH } from '@openheaders/core/sync';
import { projectMock } from '@openheaders/core/sync-builders/projections/mock-projection';
import type { Mock } from '@openheaders/core/types';
import type { EntityOracle } from '../oracle';
import { buildSetMembersExtras, makeFlatEntityProjectors } from './flat-entity-post-state';

type Reads = Pick<EntityOracle, 'materializeOne' | 'liveOrderedSetItems'>;

const projectors = makeFlatEntityProjectors<Reads, Mock, SyncMockPostState>({
  entityType: MOCK_ENTITY_TYPE,
  project: projectMock,
  composeResult: (mock, oracle, uid) => ({
    mock,
    ...buildSetMembersExtras(oracle, MOCK_ENTITY_TYPE, uid, [MOCK_ROUTES_PATH]),
  }),
});

export const projectMockPostState = projectors.projectPostState;
export const projectMockByUid = projectors.projectByUid;
