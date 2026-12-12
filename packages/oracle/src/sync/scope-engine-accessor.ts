/**
 * Resolve a scope's engine together with its log and its pending
 * intents.
 *
 * The sibling of `scope-log-accessor.ts` for work that changes a scope
 * rather than reads it: log surgery needs the engine that folds the log
 * as well as the log itself, and the intents a removed write left. A
 * workspace's scope lives in the refcounted service map and the
 * `__global__` workspace-list scope in the singleton `global-service.ts`;
 * one acquire/release handle hides the split.
 */
import { EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import {
  getGlobalMutationLog,
  getGlobalOracle,
  getGlobalPendingIntents,
  nextGlobalSwContext,
  whenGlobalHydrated,
} from './global-service';
import type { MutationLog } from './mutation-log';
import type { EntityOracle } from './oracle';
import type { PendingIntents } from './pending-intents';
import { getOrCreateWorkspaceService, releaseWorkspaceService } from './service';
import type { SwMutatorContextFactory } from './sw-context';

export interface ScopeEngineHandle {
  oracle: EntityOracle;
  log: MutationLog;
  /** What this scope's commits left for a runner to spend. */
  intents: PendingIntents;
  /** Mints the context of a write the host makes in this scope, from the scope's own sequencer. */
  mintContext: SwMutatorContextFactory;
  /** Resolves once the engine holds the log's replayed state and every cache has read it. */
  hydrated: Promise<void>;
  /** Drops the reference acquired here. Always call in `finally`. */
  release: () => void;
}

/**
 * Acquire the engine of `workspaceId`. A workspace's service is built
 * when it is not resident and its refcount bumped (the caller MUST
 * `release()`); the `__global__` sentinel answers with the singleton's
 * and a no-op release, and throws before that service is initialized.
 */
export function acquireScopeEngine(workspaceId: string): ScopeEngineHandle {
  if (workspaceId === EXTENSION_WORKSPACE_GLOBAL_SCOPE) {
    const oracle = getGlobalOracle();
    const log = getGlobalMutationLog();
    const intents = getGlobalPendingIntents();
    if (!oracle || !log || !intents) {
      throw new Error('acquireScopeEngine: global sync service not initialized');
    }
    return {
      oracle,
      log,
      intents,
      mintContext: () => nextGlobalSwContext(),
      hydrated: whenGlobalHydrated(),
      release: () => {},
    };
  }
  const svc = getOrCreateWorkspaceService(workspaceId);
  return {
    oracle: svc.oracle,
    log: svc.log,
    intents: svc.intents,
    mintContext: () => svc.context.next(),
    hydrated: svc.hydrated,
    release: () => releaseWorkspaceService(workspaceId),
  };
}
