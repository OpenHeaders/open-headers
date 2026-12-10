/**
 * Per-envelope not-accepted post-state projection.
 *
 * Thin adapter over `flat-entity-post-state.ts` (singleton variant):
 * the entries a list shows now — those still kept, the latest refusal
 * first.
 */

import type { SyncNotAcceptedPostState } from '@openheaders/core/protocol';
import {
  NOT_ACCEPTED_ENTITY_TYPE,
  NOT_ACCEPTED_ENTRIES_PATH,
  NOT_ACCEPTED_ID,
  notAcceptedEntriesOf,
  notAcceptedEntriesShown,
} from '@openheaders/core/sync';
import type { EntityOracle } from '../oracle';
import { makeSingletonEntityProjectors } from './flat-entity-post-state';

type Reads = Pick<EntityOracle, 'materializeOne' | 'liveOrderedSetItems'>;

const projectors = makeSingletonEntityProjectors<Reads, SyncNotAcceptedPostState>({
  entityType: NOT_ACCEPTED_ENTITY_TYPE,
  entityId: NOT_ACCEPTED_ID,
  compose: (_materialized, oracle) => {
    const live = oracle.liveOrderedSetItems(NOT_ACCEPTED_ENTITY_TYPE, NOT_ACCEPTED_ID, NOT_ACCEPTED_ENTRIES_PATH);
    return { entries: notAcceptedEntriesShown(notAcceptedEntriesOf(live), Date.now()) };
  },
});

export const projectNotAcceptedPostState = projectors.projectPostState;
export const projectNotAcceptedSingleton = projectors.projectSingleton;
