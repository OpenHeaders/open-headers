/**
 * People cache + persistence sink.
 *
 * Thin adapter over the shared `singleton-entity-cache.ts` core, the
 * trusted-roots cache's shape. Persists to `wsKeys(scope).people`.
 */

import { PeopleSchema } from '@openheaders/core/schemas';
import { PEOPLE_ENTITY_TYPE } from '@openheaders/core/sync';
import { seedPeople } from '@openheaders/core/sync-builders/projections/people-projection';
import { EMPTY_PEOPLE, type People } from '@openheaders/core/types';
import { hostStorage, wsKeys } from '@openheaders/oracle/storage';
import type { InMemoryBroadcast } from '../broadcast';
import type { EntityOracle } from '../oracle';
import { projectPeopleSingleton } from '../post-state/people-post-state';
import { driftRecorder } from '../storage-drift';
import type { SwMutatorContextFactory } from '../sw-context';
import { createSingletonEntityCache, type SingletonEntityCache } from './singleton-entity-cache';

export type PeopleCacheListener = () => void;

export interface PeopleCache {
  readonly workspaceId: string;
  getPeople(): People;
  hydrateFromStorage(): Promise<void>;
  onChange(listener: PeopleCacheListener): () => void;
  dispose(): void;
}

export function createPeopleCache(
  workspaceId: string,
  oracle: EntityOracle,
  broadcast: InMemoryBroadcast,
  contextFactory: SwMutatorContextFactory,
): PeopleCache {
  const core: SingletonEntityCache<People, People> = createSingletonEntityCache(
    workspaceId,
    oracle,
    broadcast,
    contextFactory,
    {
      entityType: PEOPLE_ENTITY_TYPE,
      loggerTag: 'PeopleCache',
      emptySnapshot: EMPTY_PEOPLE,
      project: (o) => projectPeopleSingleton(o)?.people ?? null,
      buildSeedBatch: (people, ctx) => seedPeople(people, ctx),
      persist: (scope, people) => hostStorage.set(wsKeys(scope).people, people),
      forget: (scope) => hostStorage.remove(wsKeys(scope).people),
      loadFromStorage: (scope) =>
        hostStorage.getValidated(wsKeys(scope).people, PeopleSchema, {
          onError: driftRecorder({
            subsystem: 'workspace',
            storageKey: wsKeys(scope).people.key,
            workspaceId: scope,
          }),
        }),
    },
  );

  return {
    workspaceId: core.scope,
    getPeople: core.getSnapshot,
    hydrateFromStorage: core.hydrateFromStorage,
    onChange: core.onChange,
    dispose: core.dispose,
  };
}
