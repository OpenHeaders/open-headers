/**
 * Global-scope sync service — singleton lifecycle around an
 * {@link EntityOracle} dedicated to cross-workspace metadata (the
 * `extensionWorkspace` list and this host's `active-workspace`
 * pointer, §the sync-engine design §8).
 *
 * The per-workspace `service.ts` keys all of its IDB stores +
 * in-memory caches by the active workspace id and is reinit'd on
 * workspace switch — the wrong scope for an entity that lives ABOVE
 * any single workspace. This sibling module hosts a parallel oracle
 * whose `workspaceId` parameter is the sentinel
 * `EXTENSION_WORKSPACE_GLOBAL_SCOPE` (`'__global__'`); it boots once at
 * SW eval, persists across workspace switches, and tears down only on
 * SW shutdown (or test cleanup).
 *
 * Reuses the same primitives + the same registry helpers as the
 * per-workspace path. {@link GLOBAL_REGISTRY} declares the single
 * `extensionWorkspace` registration; {@link attachCaches} +
 * {@link buildProjectorPipeline} drive cache + projector wiring so
 * adding a second cross-workspace entity later is one push to the
 * registry, not a new wiring branch here.
 *
 * The oracle boots by replaying its durable log (§9.1): `wire` starts
 * the replay and {@link whenGlobalHydrated} is the gate every reader
 * of the oracle or its log awaits — the apply router's global branch,
 * the handshake readers through the scope-log accessor, the workspace
 * store's bridge and write path. Nothing is seeded at init; the
 * store's bridge migrates the stored projection once, guarded by what
 * the log holds.
 *
 * Out of scope this module (deferred):
 *   - DNR coalescer / resolver-invalidate runner — workspace-meta
 *     changes don't recompile DNR or invalidate the resolver.
 *   - Awareness — workspace-meta presence isn't interesting today;
 *     deferrable until a concrete UX gesture asks for it.
 */

import type { SyncExtensionWorkspacePostState } from '@openheaders/core/protocol';
import { EXTENSION_WORKSPACE_ENTITY_TYPE, EXTENSION_WORKSPACE_GLOBAL_SCOPE } from '@openheaders/core/sync';
import { logger } from '@openheaders/core/utils';
import { getOracleHostHooks } from '@openheaders/oracle/sync';
import { wireBroadcastToSink } from './bridge';
import { InMemoryBroadcast } from './broadcast';
import { type ExtensionWorkspaceCache, setActiveExtensionWorkspaceCache } from './caches/extension-workspace-cache';
import { judgePersonWrite } from './door';
import {
  buildCaches,
  buildLocalWriteValidator,
  buildProjectorPipeline,
  buildSchemaRegistry,
  disposeCaches,
  type EntityCacheLike,
  EXTENSION_WORKSPACE_REGISTRATION,
  GLOBAL_REGISTRY,
  singletonSnapshot,
} from './entity-registry';
import { hydrateOracleFromLog } from './hydrate-from-log';
import { ruleOracleLockAcquirer } from './lock-adapter';
import { InMemoryMutationLog, type MutationLog } from './mutation-log';
import { EntityOracle, type LockAcquirer } from './oracle';
import { InMemoryPendingIntents, type PendingIntents } from './pending-intents';
import { createSwContextHandle, type SwContextHandle } from './sw-context';
import { getSyncPersistenceProvider } from './sync-persistence-provider';
import { createWorkspaceCoordRunner, type WorkspaceCoordRunner } from './workspace-coord-runner';

interface GlobalServiceState {
  oracle: EntityOracle;
  log: MutationLog;
  /** Resolves once the oracle holds the log's replayed state; never rejects. */
  hydrated: Promise<void>;
  broadcast: InMemoryBroadcast;
  intents: PendingIntents;
  caches: EntityCacheLike[];
  context: SwContextHandle;
  unsubscribeBroadcast: () => void;
  workspaceCoordRunner: WorkspaceCoordRunner | null;
}

let state: GlobalServiceState | null = null;

/**
 * Initialize the global-scope sync service. Idempotent — repeat calls
 * are no-ops (unlike the per-workspace `initSyncService`, this one
 * should only ever be init'd once per SW lifetime). Safe to call
 * before any UI surface is open: IDB connections are lazy and the
 * broadcast subscription is a no-op until something publishes.
 */
export function initGlobalSyncService(): void {
  if (state) return;
  const persistence = getSyncPersistenceProvider();
  state = wire({
    log: persistence.createMutationLog(EXTENSION_WORKSPACE_GLOBAL_SCOPE),
    intents: persistence.createPendingIntents(EXTENSION_WORKSPACE_GLOBAL_SCOPE),
    lock: ruleOracleLockAcquirer,
    sink: (event) => getOracleHostHooks().broadcastSyncEvent?.(event),
    remadeSink: sayGlobalScopeRemade,
  });
  logger.info(
    'GlobalSyncService',
    `Initialized (entity=${EXTENSION_WORKSPACE_ENTITY_TYPE}, nodeId=${state.context.nodeId})`,
  );
}

/** Tear down the global service — used on SW shutdown + test cleanup. */
export function disposeGlobal(): void {
  if (!state) return;
  state.workspaceCoordRunner?.dispose();
  state.unsubscribeBroadcast();
  setActiveExtensionWorkspaceCache(null);
  disposeCaches(state.caches);
  logger.info('GlobalSyncService', 'Disposed');
  state = null;
}

/**
 * Attach the workspace coordination runner. Production wires the swap
 * + purge primitives (which depend on per-workspace stores +
 * `reinitForWorkspace` + bridge re-seeds — out of `global-service`'s
 * dependency reach by design) at boot time after every per-workspace
 * sync engine has been initialized for the first time. Idempotent —
 * a previous registration is disposed first.
 */
export function attachGlobalWorkspaceCoordRunner(deps: {
  getActiveWorkspaceId: () => string | null;
  swap: (newId: string) => Promise<void>;
  purge: (workspaceId: string) => Promise<void>;
}): void {
  if (!state) {
    throw new Error('GlobalSyncService.attachGlobalWorkspaceCoordRunner called before init');
  }
  state.workspaceCoordRunner?.dispose();
  state.workspaceCoordRunner = createWorkspaceCoordRunner({
    broadcast: state.broadcast,
    intents: state.intents,
    getActiveWorkspaceId: deps.getActiveWorkspaceId,
    swap: deps.swap,
    purge: deps.purge,
  });
}

/**
 * Resolves once the coordination runner has ended every pass a commit
 * to the list or the pointer has started by now — a purge a removal
 * left has then run. Resolved at once where no runner is attached.
 */
export function whenGlobalWorkspaceCoordRunnerAtRest(): Promise<void> {
  return state?.workspaceCoordRunner?.atRest() ?? Promise.resolve();
}

/**
 * Direct oracle access for SW-internal consumers (workspace-store's
 * write path emits mutations through this rather than the bridge layer
 * — they're already in-process). Returns null when the service hasn't
 * been initialized so cold-wake races don't crash callers.
 */
export function getGlobalOracle(): EntityOracle | null {
  return state?.oracle ?? null;
}

/**
 * The hydration gate: resolves once the global oracle has replayed its
 * log. Resolved immediately before init — callers that need the
 * service still check {@link getGlobalOracle} for null.
 */
export function whenGlobalHydrated(): Promise<void> {
  return state?.hydrated ?? Promise.resolve();
}

/**
 * The global-scope append-only mutation log. The handshake readers
 * fold + stream this for the `__global__` workspace-list scope (U6.3).
 * Returns null before the service is initialized.
 */
export function getGlobalMutationLog(): MutationLog | null {
  return state?.log ?? null;
}

/**
 * The global scope's pending intents: what a commit to the workspace
 * list or the active pointer left for the coordination runner to spend.
 * Returns null before the service is initialized.
 */
export function getGlobalPendingIntents(): PendingIntents | null {
  return state?.intents ?? null;
}

/**
 * The global scope's HLC writer identity. The web wire's HELLO reads
 * this when the tab holds zero workspaces (an empty boot): with no
 * active workspace there is no per-workspace nodeId to announce, and
 * the connection's only certain scope is `__global__`. Returns null
 * before the service is initialized.
 */
export function getGlobalNodeId(): string | null {
  return state?.context.nodeId ?? null;
}

/** Mint a `MutatorContext` for SW-internal global-scope emissions. */
export function nextGlobalSwContext(opts?: Parameters<SwContextHandle['next']>[0]) {
  if (!state) {
    throw new Error('GlobalSyncService.nextGlobalSwContext called before init');
  }
  return state.context.next(opts);
}

/**
 * Snapshot the global singleton — same shape the broadcast projector
 * attaches to live envelopes. Consumed by the
 * `oh.sync.snapshotExtensionWorkspaces` RPC for renderer mirror
 * bootstrap. Returns `[]` when the service isn't initialized; the
 * renderer treats that as "no snapshot yet" and falls back to
 * broadcast-only seeding.
 */
export function snapshotExtensionWorkspacePostStates(): SyncExtensionWorkspacePostState[] {
  return state ? singletonSnapshot(state.oracle, EXTENSION_WORKSPACE_REGISTRATION) : [];
}

// ── Test helpers ───────────────────────────────────────────────────

export interface GlobalSyncTestDeps {
  log?: MutationLog;
  intents?: PendingIntents;
  lock?: LockAcquirer;
}

/**
 * Test-only init — swaps the IDB-backed log + intents for the
 * in-memory references and reuses a sequential lock so unit tests
 * don't need fake-indexeddb. Mirrors `service.__initSyncServiceForTests`.
 */
export function __initGlobalSyncServiceForTests(deps: GlobalSyncTestDeps = {}): void {
  if (state) disposeGlobal();
  state = wire({
    log: deps.log ?? new InMemoryMutationLog(),
    intents: deps.intents ?? new InMemoryPendingIntents(),
    lock: deps.lock ?? ((_ws, _type, _id, fn) => fn()),
    // Same sink as production and as `service.__initSyncServiceForTests`:
    // route through the host hooks, which are a no-op unless a test
    // installs `broadcastSyncEvent` — rigs exercising the fan-out
    // (e.g. the F5 visibility-flip socket test) need the real seam.
    sink: (event) => getOracleHostHooks().broadcastSyncEvent?.(event),
    remadeSink: sayGlobalScopeRemade,
  });
}

// ── Internals ───────────────────────────────────────────────────────

interface WireDeps {
  log: MutationLog;
  intents: PendingIntents;
  lock: LockAcquirer;
  sink: (event: import('@openheaders/core/protocol').SyncBroadcastEvent) => void;
  /** Tells surfaces the global store was re-made; no envelope does. */
  remadeSink: () => void;
}

function sayGlobalScopeRemade(): void {
  getOracleHostHooks().broadcastScopeRemade?.(EXTENSION_WORKSPACE_GLOBAL_SCOPE);
}

function wire(deps: WireDeps): GlobalServiceState {
  const broadcast = new InMemoryBroadcast();
  const context = createSwContextHandle(EXTENSION_WORKSPACE_GLOBAL_SCOPE);
  const oracle = new EntityOracle({
    workspaceId: EXTENSION_WORKSPACE_GLOBAL_SCOPE,
    lock: deps.lock,
    log: deps.log,
    intents: deps.intents,
    broadcast,
    schemas: buildSchemaRegistry(GLOBAL_REGISTRY),
    validateLocalWrite: buildLocalWriteValidator(GLOBAL_REGISTRY),
    judgePersonWrite,
    // Fold every committed batch's max HLC into the sequencer so the
    // next mint strictly exceeds the batch's ticked envelopes.
    onBatchApplied: (hlc) => context.observe(hlc),
  });
  const caches = buildCaches(EXTENSION_WORKSPACE_GLOBAL_SCOPE, oracle, broadcast, context, GLOBAL_REGISTRY);
  // GLOBAL_REGISTRY only contains EXTENSION_WORKSPACE_REGISTRATION today;
  // the extension-workspace cache is the one true cross-workspace
  // singleton (workspace-store reads it directly via
  // `getActiveExtensionWorkspaceCache`). Per-workspace caches are no
  // longer module-level singletons (1d) — only this global one is.
  setActiveExtensionWorkspaceCache(caches[0] as ExtensionWorkspaceCache);
  const projector = buildProjectorPipeline(oracle, GLOBAL_REGISTRY);
  const unsubscribeEvents = wireBroadcastToSink(broadcast, deps.sink, projector);
  // After the caches above, as in a workspace's service.
  const unsubscribeRemadeSink = broadcast.subscribeRemade(deps.remadeSink);
  const unsubscribeBroadcast = (): void => {
    unsubscribeEvents();
    unsubscribeRemadeSink();
  };
  return {
    oracle,
    log: deps.log,
    hydrated: hydrateOracleFromLog(oracle, deps.log, 'GlobalSyncService', EXTENSION_WORKSPACE_GLOBAL_SCOPE),
    broadcast,
    intents: deps.intents,
    caches,
    context,
    unsubscribeBroadcast,
    workspaceCoordRunner: null,
  };
}
