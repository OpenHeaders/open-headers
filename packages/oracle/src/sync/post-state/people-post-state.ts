/**
 * Per-envelope people post-state projection.
 *
 * Thin adapter over `flat-entity-post-state.ts` (singleton variant):
 * the folded record, its rows ordered by the person's id.
 */

import type { SyncPeoplePostState } from '@openheaders/core/protocol';
import { PEOPLE_ENTITY_TYPE, PEOPLE_ID, PEOPLE_ROWS_PATH } from '@openheaders/core/sync';
import { projectPeople } from '@openheaders/core/sync-builders/projections/people-projection';
import type { EntityOracle } from '../oracle';
import { makeSingletonEntityProjectors } from './flat-entity-post-state';

type Reads = Pick<EntityOracle, 'materializeOne' | 'liveOrderedSetItems'>;

const projectors = makeSingletonEntityProjectors<Reads, SyncPeoplePostState>({
  entityType: PEOPLE_ENTITY_TYPE,
  entityId: PEOPLE_ID,
  compose: (materialized, oracle) => {
    const live = oracle.liveOrderedSetItems(PEOPLE_ENTITY_TYPE, PEOPLE_ID, PEOPLE_ROWS_PATH);
    const people = projectPeople(materialized, live);
    return people ? { people } : null;
  },
});

export const projectPeoplePostState = projectors.projectPostState;
export const projectPeopleSingleton = projectors.projectSingleton;
