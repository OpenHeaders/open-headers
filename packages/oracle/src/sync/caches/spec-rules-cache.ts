/**
 * Spec-rules cache + persistence sink.
 *
 * Thin adapter over the shared `singleton-entity-cache.ts` core. The
 * snapshot is the workspace's rules file, null where it has none, and
 * the stored key follows it both ways: a save writes
 * `wsKeys(scope).specRules`, a removal clears it — a host that plans
 * the workspace's folder from the stored projections then writes the
 * file no more.
 *
 * No stored projection predates the log for this kind, so the boot pass
 * has nothing to migrate: it re-projects from the oracle or leaves the
 * snapshot empty.
 */

import { SPEC_RULES_ENTITY_TYPE } from '@openheaders/core/sync';
import { seedSpecRules } from '@openheaders/core/sync-builders/projections/spec-rules-projection';
import type { SpecRules } from '@openheaders/core/types';
import { hostStorage, wsKeys } from '@openheaders/oracle/storage';
import type { InMemoryBroadcast } from '../broadcast';
import type { EntityOracle } from '../oracle';
import { projectSpecRulesSingleton } from '../post-state/spec-rules-post-state';
import type { SwMutatorContextFactory } from '../sw-context';
import { createSingletonEntityCache, type SingletonEntityCache } from './singleton-entity-cache';

export type SpecRulesCacheListener = () => void;

export interface SpecRulesCache {
  readonly workspaceId: string;
  /** The workspace's rules file — null where it has none. */
  getSpecRules(): SpecRules | null;
  hydrateFromStorage(): Promise<void>;
  onChange(listener: SpecRulesCacheListener): () => void;
  dispose(): void;
}

export function createSpecRulesCache(
  workspaceId: string,
  oracle: EntityOracle,
  broadcast: InMemoryBroadcast,
  contextFactory: SwMutatorContextFactory,
): SpecRulesCache {
  const core: SingletonEntityCache<SpecRules | null, SpecRules> = createSingletonEntityCache(
    workspaceId,
    oracle,
    broadcast,
    contextFactory,
    {
      entityType: SPEC_RULES_ENTITY_TYPE,
      loggerTag: 'SpecRulesCache',
      emptySnapshot: null,
      project: (o) => projectSpecRulesSingleton(o)?.specRules ?? null,
      buildSeedBatch: (specRules, ctx) => seedSpecRules(specRules, ctx),
      persist: (scope, specRules) =>
        specRules === null
          ? hostStorage.remove(wsKeys(scope).specRules)
          : hostStorage.set(wsKeys(scope).specRules, specRules),
    },
  );

  return {
    workspaceId: core.scope,
    getSpecRules: core.getSnapshot,
    hydrateFromStorage: core.hydrateFromStorage,
    onChange: core.onChange,
    dispose: core.dispose,
  };
}
