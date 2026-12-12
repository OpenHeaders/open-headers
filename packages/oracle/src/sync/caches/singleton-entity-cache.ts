/**
 * Generic singleton-entity cache + persistence sink (Phase B, session 44).
 *
 * Counterpart to `flat-entity-cache.ts` for entities with one record per
 * scope (vault, workspace-variables, layout-state, pause-markers,
 * oauth-bundle, files, extension-workspace). Hosts the broadcast →
 * re-project → persist → notify pipeline, the boot pass over the
 * replayed oracle (`hydrateFromStorage`: re-project, or migrate the
 * stored projection once when the log never mentions the entity), the
 * follow of a store re-made from its log (re-project, or forget the
 * stored projection where the re-made store holds no row), and
 * the `seedFromPersisted` → `oracle.apply(buildSeedBatch)` → refresh
 * loop the migration and the import path's seeding bridges share.
 *
 * Each per-entity adapter declares its `entityType`, `loggerTag`,
 * `emptySnapshot`, projection composer, seed batch builder, optional
 * persistence sink, and optional pre-seed snapshot hook (oauth retains
 * `schemaVersion` across the seed). The neutral core exposes
 * `getSnapshot` / `seedFromPersisted` / `onChange` / `dispose`; adapters
 * alias these to entity-named API surfaces (`getVault` /
 * `seedFromPersistedVault`, etc.) so call sites stay unchanged.
 *
 * Verified pre-extraction (session 43c lesson): the session 42 deferral
 * reasoning ("snapshot composition + persistence + schemaVersion
 * stewardship + Map-shaped state forces opt-in callbacks") cited a
 * variation surface that's bounded — five callbacks cover all seven
 * entities, and 4 of those callbacks (entityType, loggerTag,
 * emptySnapshot, project) are present in every consumer. The persist
 * and beforeSeed hooks are genuinely optional (files + ext-workspace
 * skip persist; only oauth uses beforeSeed).
 */

import type { GuardedRead } from '@openheaders/core/storage';
import type { MutationBatch, MutatorContext } from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import type { BroadcastEvent, InMemoryBroadcast } from '../broadcast';
import type { EntityOracle } from '../oracle';
import type { SwMutatorContextFactory } from '../sw-context';

export interface SingletonEntityCacheConfig<T, I> {
  /** Broadcast filter — only events whose envelope body type matches
   *  trigger a re-projection. */
  entityType: string;
  /** Companion singleton types whose commits also re-project this
   *  cache (the registry's `companionEntityTypes`): the extension-
   *  workspace cache composes the host-local active pointer in. */
  companionEntityTypes?: readonly string[];
  /** Logger subsystem tag ('VaultCache', 'OAuthBundleCache', etc.). */
  loggerTag: string;
  /** Empty default returned by `getSnapshot()` until the oracle's
   *  first commit lands. */
  emptySnapshot: T;
  /** Compose the next snapshot from the oracle. The `current` argument
   *  enables retention of fields the materialized state doesn't carry
   *  (oauth-bundle's `schemaVersion`). Returns `null` when nothing has
   *  been materialized yet — caller substitutes `emptySnapshot`. */
  project: (oracle: EntityOracle, current: T) => T | null;
  /** Build the seed batch from persisted input. Return `null` to skip
   *  the apply — layout-state uses this when nothing is persisted. */
  buildSeedBatch: (input: I, ctx: MutatorContext) => MutationBatch | null;
  /** Optional persistence sink. Files + extension-workspace caches skip
   *  it — files because the durable record lives in the platform
   *  `BlobStore`; extension-workspace because the legacy direct-write
   *  path still owns the chrome.storage keys until commit 3 of the
   *  workspace-store cutover. */
  persist?: (scope: string, snapshot: T) => Promise<void>;
  /**
   * Remove the stored projection — {@link persist}'s other half, given
   * by every entity that gives one. A re-made engine that holds no row
   * of this entity reads as one that never held it, and so must storage:
   * a projection left there is the next boot's migration input, and a
   * document to whoever reads the stored key.
   */
  forget?: (scope: string) => Promise<void>;
  /** Optional pre-seed snapshot override applied before
   *  `oracle.apply(seedBatch)`. Used by oauth-bundle to remember the
   *  persisted `schemaVersion` across the immediately-following
   *  refresh; the post-state projection doesn't carry it. */
  beforeSeed?: (input: I) => T | null;
  /**
   * Read this singleton's persisted projection for `scope` from
   * `chrome.storage.local`. Symmetric to {@link persist}. The one-time
   * migration's input: {@link SingletonEntityCache.hydrateFromStorage}
   * seeds it into the oracle only when the replayed log holds no row of
   * this entity. Returns `null` when nothing is persisted (the cache
   * stays at `emptySnapshot`).
   */
  loadFromStorage?: (scope: string) => Promise<I | null>;
  /**
   * Guarded variant of {@link loadFromStorage}. When provided,
   * {@link SingletonEntityCache.hydrateFromStorage} uses it instead so a
   * present-but-undecryptable persisted blob — the at-rest key was lost out
   * from under the surviving ciphertext — is told apart from an absent slot.
   * Consulted only when the log holds no row of the entity: a log that
   * holds it restores the content whatever the blob says, and the next
   * refresh rewrites the blob. With no row and an `undecryptable` blob the
   * secrets are unrecoverable; the cache enters
   * {@link SingletonEntityCache.isLocked} and surfaces the condition via
   * `onChange` rather than masquerading as empty. Only entities holding
   * irreplaceable secrets (the vault) wire this.
   */
  loadGuardedFromStorage?: (scope: string) => Promise<GuardedRead<I>>;
  /**
   * Predicate paired with {@link loadGuardedFromStorage}: does this snapshot
   * carry no real content? It governs when the undecryptable-baseline lock
   * lifts. The lock holds while the snapshot stays empty and lifts the
   * moment authoritative content lands (the user re-enters and writes),
   * after which deleting everything won't re-lock. Required for the lock
   * to ever clear; omit it and the entity never locks.
   */
  isEmptySnapshot?: (snapshot: T) => boolean;
}

export interface SingletonEntityCache<T, I> {
  /** The scope id (per-workspace `workspaceId`, or the
   *  extension-workspace global sentinel). */
  readonly scope: string;
  getSnapshot(): T;
  /**
   * True when {@link hydrateFromStorage} found the log holding no row of
   * this entity and a present-but-undecryptable persisted blob (the
   * at-rest key was lost; the secrets are unrecoverable). The snapshot
   * stays at `emptySnapshot`, but consumers must treat this as "locked —
   * secrets unreadable, re-entry required", NOT "empty". Clears once
   * authoritative content lands (the user re-enters and writes); see
   * {@link SingletonEntityCacheConfig.isEmptySnapshot}.
   */
  isLocked(): boolean;
  /**
   * Seed the oracle from a projection as a real commit (logged,
   * broadcast). The one-time migration's and the import path's seeding
   * bridges' mechanism; the boot pass never seeds over a log that
   * already holds the entity.
   */
  seedFromPersisted(input: I): Promise<void>;
  /**
   * Re-project from the oracle outside the broadcast pipeline. Needed
   * after store surgery that mints no envelope (workspace eviction) —
   * there is no broadcast to trigger the re-projection, but the
   * snapshot, persistence sink, and listeners must still converge.
   */
  refresh(): void;
  /**
   * The boot pass over the replayed oracle, run by {@link buildService}'s
   * `hydrated` promise. When the log holds a row of this entity, re-project
   * from the oracle (the persisted key is the write-through cache and is
   * rewritten). Otherwise the stored projection is the migration's input:
   * seeded once as a real commit when present, left alone when absent, and
   * an undecryptable blob locks the cache instead (see {@link isLocked}).
   */
  hydrateFromStorage(): Promise<void>;
  onChange(listener: () => void): () => void;
  dispose(): void;
}

export function createSingletonEntityCache<T, I>(
  scope: string,
  oracle: EntityOracle,
  broadcast: InMemoryBroadcast,
  contextFactory: SwMutatorContextFactory,
  config: SingletonEntityCacheConfig<T, I>,
): SingletonEntityCache<T, I> {
  let snapshot: T = config.emptySnapshot;
  let locked = false;
  const listeners = new Set<() => void>();
  // Persist-failure log collapse: re-projections fire per broadcast event, so
  // a standing failure (e.g. the at-rest cipher unavailable) would otherwise
  // log once per event per scope. Only the first failure of a message logs;
  // identical repeats count until the message changes or a persist succeeds.
  let lastPersistFailure: string | null = null;
  let persistFailuresSuppressed = 0;

  const notePersistOutcome = (failure: string | null): void => {
    if (failure === null) {
      if (lastPersistFailure === null) return;
      logger.info(
        config.loggerTag,
        `persist recovered (scope=${scope}); ${persistFailuresSuppressed} repeat failure(s) were suppressed`,
      );
      lastPersistFailure = null;
      persistFailuresSuppressed = 0;
      return;
    }
    if (failure === lastPersistFailure) {
      persistFailuresSuppressed += 1;
      return;
    }
    lastPersistFailure = failure;
    persistFailuresSuppressed = 0;
    logger.info(config.loggerTag, `persist failed (scope=${scope}, repeats suppressed):`, failure);
  };

  const notify = (): void => {
    for (const l of listeners) {
      try {
        l();
      } catch (err) {
        logger.info(config.loggerTag, 'listener threw:', (err as Error).message);
      }
    }
  };

  const refreshFromOracle = (): void => {
    const next = config.project(oracle, snapshot) ?? config.emptySnapshot;
    snapshot = next;
    // The undecryptable-baseline lock lifts only when authoritative content
    // lands — an empty re-projection leaves it, a genuine re-entry clears
    // it for good.
    if (locked && config.isEmptySnapshot && !config.isEmptySnapshot(next)) {
      locked = false;
    }
    if (config.persist) {
      void config.persist(scope, next).then(
        () => notePersistOutcome(null),
        (err: unknown) => notePersistOutcome((err as Error).message),
      );
    }
    notify();
  };

  const observed: ReadonlySet<string> = new Set([config.entityType, ...(config.companionEntityTypes ?? [])]);
  const unsubscribe = broadcast.subscribe((event: BroadcastEvent) => {
    if (!observed.has(event.envelope.body.type)) return;
    refreshFromOracle();
  });

  // A re-made store reads as it would after a restart, and the boot pass
  // writes nothing for an entity the log never mentions: where the
  // re-made store holds no row, the stored projection is one of rows the
  // log no longer holds and goes. An undecryptable blob is no projection
  // of ours — it waits for its key, as the boot pass left it.
  const followRemake = (): void => {
    if (oracle.hasEntityOfType(config.entityType)) {
      refreshFromOracle();
      return;
    }
    snapshot = config.emptySnapshot;
    if (config.forget && !locked) {
      void config.forget(scope).then(
        () => notePersistOutcome(null),
        (err: unknown) => notePersistOutcome((err as Error).message),
      );
    }
    notify();
  };
  const unsubscribeRemade = broadcast.subscribeRemade(followRemake);

  const seedFromPersisted = async (input: I): Promise<void> => {
    const batch = config.buildSeedBatch(input, contextFactory());
    if (!batch) return;
    if (config.beforeSeed) {
      const override = config.beforeSeed(input);
      if (override !== null && override !== undefined) {
        snapshot = override;
      }
    }
    const result = await oracle.apply(batch, 'inbound');
    if (!result.ok) {
      logger.info(
        config.loggerTag,
        `seedFromPersisted failed (${result.failure?.status} — ${result.failure?.detail ?? 'no detail'})`,
      );
    }
    refreshFromOracle();
    logger.debug(config.loggerTag, `Seeded singleton for scope=${scope}`);
  };

  return {
    scope,
    getSnapshot: () => snapshot,
    isLocked: () => locked,

    seedFromPersisted: (input) => seedFromPersisted(input),

    refresh: refreshFromOracle,

    async hydrateFromStorage(): Promise<void> {
      // The log is the source: an entity the replay touched re-projects
      // from the oracle, whatever the stored key holds. A projection
      // failure on a malformed historical row must not block the service.
      if (oracle.hasEntityOfType(config.entityType)) {
        try {
          refreshFromOracle();
        } catch (err) {
          logger.info(config.loggerTag, `hydrateFromStorage(scope=${scope}) failed: ${(err as Error).message}`);
        }
        return;
      }
      // The log never mentions this entity: the stored projection is the
      // one-time migration's input, committed through the seed path.
      if (config.loadGuardedFromStorage) {
        try {
          const result = await config.loadGuardedFromStorage(scope);
          if (result.status === 'undecryptable') {
            locked = true;
            logger.warn(
              config.loggerTag,
              `persisted ${config.entityType} is present but undecryptable and the log holds none (scope=${scope}); ` +
                'at-rest key lost, re-entry required',
            );
            notify();
            return;
          }
          if (result.status === 'absent' || result.value === null) return;
          await seedFromPersisted(result.value);
        } catch (err) {
          logger.info(config.loggerTag, `hydrateFromStorage(scope=${scope}) failed: ${(err as Error).message}`);
        }
        return;
      }
      if (!config.loadFromStorage) return;
      try {
        const persisted = await config.loadFromStorage(scope);
        if (persisted === null) return;
        await seedFromPersisted(persisted);
      } catch (err) {
        logger.info(config.loggerTag, `hydrateFromStorage(scope=${scope}) failed: ${(err as Error).message}`);
      }
    },

    onChange(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },

    dispose() {
      unsubscribe();
      unsubscribeRemade();
      listeners.clear();
    },
  };
}
