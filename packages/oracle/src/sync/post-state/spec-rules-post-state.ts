/**
 * Per-envelope spec-rules post-state projection.
 *
 * Thin adapter over `flat-entity-post-state.ts` (singleton variant),
 * the layout-state shape: one scalar read off the materialized record.
 * A record whose text is unset projects `specRules: null` — a removal
 * is a post-state like a save, so the cache drops its stored copy and
 * every reader of the last text learns the file is gone.
 */

import type { SyncSpecRulesPostState } from '@openheaders/core/protocol';
import { SPEC_RULES_ENTITY_TYPE, SPEC_RULES_ID } from '@openheaders/core/sync';
import { projectSpecRules } from '@openheaders/core/sync-builders/projections/spec-rules-projection';
import type { EntityOracle } from '../oracle';
import { makeSingletonEntityProjectors } from './flat-entity-post-state';

type Reads = Pick<EntityOracle, 'materializeOne'>;

const projectors = makeSingletonEntityProjectors<Reads, SyncSpecRulesPostState>({
  entityType: SPEC_RULES_ENTITY_TYPE,
  entityId: SPEC_RULES_ID,
  compose: (materialized) => ({ specRules: projectSpecRules(materialized) }),
});

export const projectSpecRulesPostState = projectors.projectPostState;
export const projectSpecRulesSingleton = projectors.projectSingleton;
