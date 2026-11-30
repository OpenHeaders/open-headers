/**
 * Mock cache + persistence sink. Thin adapter over
 * `flat-entity-cache.ts`.
 */

import { MockSchema } from '@openheaders/core/schemas';
import { MOCK_ENTITY_TYPE } from '@openheaders/core/sync';
import { projectMock, seedMock } from '@openheaders/core/sync-builders/projections/mock-projection';
import type { Mock } from '@openheaders/core/types';
import { hostStorage, wsKeys } from '@openheaders/oracle/storage';
import type { InMemoryBroadcast } from '../broadcast';
import type { EntityOracle } from '../oracle';
import { driftRecorder } from '../storage-drift';
import type { SwMutatorContextFactory } from '../sw-context';
import { createFlatEntityCache } from './flat-entity-cache';

export type MockCacheListener = () => void;

export interface MockCache {
  readonly workspaceId: string;
  getMocks(): Mock[];
  seedFromPersistedMocks(items: Mock[]): Promise<void>;
  hydrateFromStorage(): Promise<void>;
  onChange(listener: MockCacheListener): () => void;
  dispose(): void;
}

export function createMockCache(
  workspaceId: string,
  oracle: EntityOracle,
  broadcast: InMemoryBroadcast,
  contextFactory: SwMutatorContextFactory,
): MockCache {
  const core = createFlatEntityCache<Mock, typeof MOCK_ENTITY_TYPE>(workspaceId, oracle, broadcast, contextFactory, {
    entityType: MOCK_ENTITY_TYPE,
    loggerTag: 'MockCache',
    storageKey: (ws) => wsKeys(ws).mocks,
    project: projectMock,
    seed: seedMock,
    loadFromStorage: (ws) =>
      hostStorage.getValidatedArray(wsKeys(ws).mocks, MockSchema, {
        onError: driftRecorder({
          subsystem: 'workspace',
          storageKey: wsKeys(ws).mocks.key,
          workspaceId: ws,
        }),
      }),
  });
  return {
    workspaceId: core.workspaceId,
    getMocks: core.getEntities,
    seedFromPersistedMocks: core.seedFromPersisted,
    hydrateFromStorage: core.hydrateFromStorage,
    onChange: core.onChange,
    dispose: core.dispose,
  };
}
