/**
 * Workspace Store — authoritative list of extension workspaces and the
 * active workspace id.
 *
 * Single responsibility: read access to `ExtensionWorkspace[]` + the
 * active pointer, plus mirror upkeep against the global oracle's
 * `extensionWorkspace` cache. Per-workspace data (rules, templates,
 * test runs, etc.) stays owned by the respective stores.
 *
 * Sync engine session 53: cross-store coordination (per-workspace store
 * swap on active flip, per-workspace data purge on removal) is driven
 * by `SWAP_PER_WORKSPACE_STORES` + `PURGE_WORKSPACE_DATA` side-effect
 * intents emitted by the ExtensionWorkspace mutators. The
 * `workspace-coord-runner` drains them on every `extensionWorkspace`
 * broadcast and routes the work through the orchestrator. This module
 * stays out of the coordination loop entirely; cache.onChange is just
 * snapshot-mirroring + chrome.storage write + listener notify.
 *
 * Storage — the write-through cache of the global oracle's projection
 * (the engine boots from its durable log, never from these keys; the
 * cache sink writes them on every refresh and the synchronous early
 * readers take them before the engine is up):
 *   - `oh.workspaces`              — ExtensionWorkspace[], sorted by sortIndex
 *   - `oh.runtimeActive.active`    — string (always points at a live workspace)
 *   - `oh.preferences.defaultWorkspace` — user preference for new-tab seed (independent)
 *
 * Invariants:
 *   - seeding on an empty store is HOST POLICY, not a store invariant:
 *     {@link bootstrap} takes a required `seedOnEmpty` and every host
 *     declares its position at the boot seam. Hosts that declare `true`
 *     (extension SW, the shared daemon spine) keep the classic
 *     "non-empty after bootstrap"; the web host declares `false`, so an
 *     empty list + null active is a representable boot state there
 *   - no Org this host sees shrinks to zero through a delete (the
 *     renderer's `applyDeleteWorkspace` rejects the last workspace of
 *     its Org; UI gates the delete button the same way), and a host
 *     that declared `seedOnEmpty` keeps its home Org's floor at runtime
 *     too (`home-org-floor.ts` re-seeds after a peer's delete)
 *   - activeWorkspaceId always matches a workspace in the list — when
 *     the active id is deleted, the renderer composes the batch with a
 *     neighbour-pointing setActive in the same all-or-nothing batch
 */

import {
  deriveSyntheticUuidV7,
  ensureDaemonConfig,
  getIdentitySnapshot,
  SYNTHETIC_SEEDS,
} from '@openheaders/core/identity';
import { ExtensionWorkspaceSchema } from '@openheaders/core/schemas';
import {
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ID,
  EXTENSION_WORKSPACES_SET_PATH,
  type ExtensionWorkspaceSlot,
  keyBetween,
  type MutationBatch,
  type MutatorContext,
  PRE_BOOTSTRAP_ORG_ID,
  seedKey,
  tickHlc,
} from '@openheaders/core/sync';
import {
  buildRemoveExtensionWorkspaceBatch,
  buildSetActiveExtensionWorkspaceBatch,
  buildSetExtensionWorkspaceBatch,
} from '@openheaders/core/sync-builders/mutations/extension-workspace-mutations';
import { seedExtensionWorkspaces } from '@openheaders/core/sync-builders/projections/extension-workspace-projection';
import type {
  ExtensionWorkspace,
  ExtensionWorkspaceImportedFrom,
  ExtensionWorkspaceKind,
} from '@openheaders/core/types';
import { generateWorkspaceId, logger } from '@openheaders/core/utils';
import { hostStorage, OH } from '../storage';
import {
  type ExtensionWorkspaceCache,
  type ExtensionWorkspaceSnapshot,
  getActiveExtensionWorkspaceCache,
} from '../sync/caches/extension-workspace-cache';
import { getGlobalOracle, nextGlobalSwContext, whenGlobalHydrated } from '../sync/global-service';
import { driftRecorder } from '../sync/storage-drift';
import { type PersonWriteSource, personNamedBy, type WriteSource } from '../sync/write-source';
import { grantOwnerOnCreatedWorkspaces } from './created-workspace-owner';
import { WorkspaceWriteRejected } from './workspace-write-rejected';

// Exported for the web host's mount-time seed (the A8 offline-first
// mount creates the same default workspace through the ordinary
// `createWorkspace` path instead of the bootstrap seed).
export const DEFAULT_WORKSPACE_NAME = 'Workspace';
export const DEFAULT_WORKSPACE_COLOR = 'neutral';

// ── In-memory state ───────────────────────────────────────────────────

let workspaces: ExtensionWorkspace[] = [];
let activeWorkspaceId: string | null = null;

// ── Change listeners ──────────────────────────────────────────────────

type ChangeListener = () => void;
const listeners: Set<ChangeListener> = new Set();

export function onWorkspaceStoreChange(listener: ChangeListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyChange(): void {
  for (const fn of listeners) fn();
}

/**
 * Active-workspace-pointer listeners. Distinct from the generic
 * `onWorkspaceStoreChange` because the latter fires on EVERY mutation
 * (workspace renames, list reorders, vault edits), and reactive
 * subscribers — the live-refresh scheduler's switch-warm pass in
 * particular — care only about the active-pointer flip. Subscribing to
 * the generic event would refresh on every keystroke that touches a
 * workspace name; this typed event fires once per real switch.
 *
 * Listener receives `(newId, prevId)` so a subscriber that needs to
 * unwind state for the outgoing workspace can do so with one
 * subscription (no shadowed prev-id state in user-land).
 */
type ActiveWorkspaceListener = (newId: string, prevId: string | null) => void;
const activeListeners: Set<ActiveWorkspaceListener> = new Set();

export function onActiveWorkspaceChange(listener: ActiveWorkspaceListener): () => void {
  activeListeners.add(listener);
  return () => activeListeners.delete(listener);
}

function notifyActiveChange(newId: string, prevId: string | null): void {
  for (const fn of activeListeners) {
    try {
      fn(newId, prevId);
    } catch {
      // Subscriber failures don't unwind the switch — the active
      // pointer is already flipped. Errors here would be in the
      // subscriber's own handler; let them surface there.
    }
  }
}

// ── Reads ─────────────────────────────────────────────────────────────

/** Current workspace list, sorted by sortIndex (ascending), then createdAt. */
export function listWorkspaces(): ExtensionWorkspace[] {
  return [...workspaces].sort(compareWorkspaces);
}

/**
 * Every workspace the host holds → its Org, as the list stands now —
 * what a host hands the identity layer as its window onto the list. The
 * stored list lags this one by a write.
 */
export function listWorkspaceOrgs(): ReadonlyMap<string, string> {
  return new Map(workspaces.map((w) => [w.id, w.orgId]));
}

export function getActiveWorkspaceId(): string {
  if (!activeWorkspaceId) {
    throw new Error('WorkspaceStore: read before bootstrap — activeWorkspaceId is null');
  }
  return activeWorkspaceId;
}

/**
 * Variant for callers (the workspace-coord runner) that need to read
 * the active id during cold-wake races where the cache hasn't pushed
 * its first snapshot yet — returns `null` instead of throwing so the
 * caller can short-circuit and wait for the next broadcast.
 */
export function peekActiveWorkspaceId(): string | null {
  return activeWorkspaceId;
}

export function getActiveWorkspace(): ExtensionWorkspace {
  const id = getActiveWorkspaceId();
  const ws = workspaces.find((w) => w.id === id);
  if (!ws) {
    throw new Error(`WorkspaceStore: active id "${id}" not found in list`);
  }
  return ws;
}

export function getWorkspace(id: string): ExtensionWorkspace | null {
  return workspaces.find((w) => w.id === id) ?? null;
}

// ── Sort helpers ──────────────────────────────────────────────────────

function compareWorkspaces(a: ExtensionWorkspace, b: ExtensionWorkspace): number {
  if (a.sortIndex !== b.sortIndex) return a.sortIndex - b.sortIndex;
  return a.createdAt.localeCompare(b.createdAt);
}

// ── SW-internal create ────────────────────────────────────────────────

export interface CreateWorkspaceInput {
  /**
   * Identity override — set by the workspace-tree adopt verb, which
   * preserves a clone's manifest uid (the git-sync plan §4 join key).
   * Defaults to a fresh id; the caller owns the uniqueness check.
   */
  id?: string;
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  kind?: ExtensionWorkspaceKind;
  /**
   * Migration provenance — set when the workspace is minted as the 1:1
   * counterpart of a vendor workspace; a re-pull finds it by this id.
   */
  importedFrom?: ExtensionWorkspaceImportedFrom;
  /**
   * Target Org for the new workspace. Defaults to the user's home Org.
   * Set by Duplicate-into to land the copy under a different Org than
   * the source. Workspace.orgId is immutable post-create.
   */
  orgId?: string;
}

export interface WorkspaceWriteOptions {
  /** Envelope attribution — defaults to `'sw'`; agent surfaces pass their own (e.g. `'mcp'`). */
  surfaceId?: string;
}

/**
 * SW-internal workspace creation. Used by `workspace-orchestrator`
 * (`duplicateWorkspace`) and `workspace-import-orchestrator` to mint a
 * fresh workspace before populating its per-workspace data — both flows
 * stay SW-side because they touch stores the renderer can't reach.
 *
 * Renderer-driven creates go through `applyCreateWorkspace` in
 * `extension-workspace-write-client.ts`; this helper is intentionally
 * not bridge-exposed.
 *
 * A person's create — a duplicate, an import, an adopt, an agent's tool:
 * the host's own person's unless `by` names another, who is then granted
 * the owner's role on what they made.
 * A workspace the host makes on its own goes through {@link seedWorkspace}.
 */
export function createWorkspace(
  input: CreateWorkspaceInput,
  opts: WorkspaceWriteOptions = {},
  by: PersonWriteSource = 'person',
): Promise<ExtensionWorkspace> {
  return writeNewWorkspace(input, opts, by);
}

/**
 * The same write made by the host on its own, with no person's press
 * behind it: the default workspace of an Org that holds none, the
 * workspace a viewer's boot lands a published copy in.
 */
export function seedWorkspace(input: CreateWorkspaceInput): Promise<ExtensionWorkspace> {
  return writeNewWorkspace(input, {}, 'host');
}

async function writeNewWorkspace(
  input: CreateWorkspaceInput,
  opts: WorkspaceWriteOptions,
  source: WriteSource,
): Promise<ExtensionWorkspace> {
  const now = new Date().toISOString();
  const id = input.id ?? generateWorkspaceId();
  // Per §6.4 new workspaces default to the user's home-org. Falls back
  // to the `PRE_BOOTSTRAP_ORG_ID` sentinel when the snapshot isn't
  // installed yet (boot race / test harness); matches the envelope
  // mint helpers' sentinel convention.
  const orgId = input.orgId ?? getIdentitySnapshot()?.user.homeOrgId ?? PRE_BOOTSTRAP_ORG_ID;
  const slot: ExtensionWorkspaceSlot = {
    id,
    kind: input.kind ?? 'personal',
    name: input.name.trim() || 'Untitled Workspace',
    description: input.description,
    color: input.color,
    icon: input.icon,
    createdAt: now,
    updatedAt: now,
    importedFrom: input.importedFrom,
    orgId,
  };
  // The create envelope rides the channel of the Org the workspace
  // binds to, not the blanket home-Org channel the global scope
  // resolves — the outbound tenancy gate forwards consumed-Org
  // envelopes only, so a server-bound create (the access plan A5)
  // could otherwise never reach the backend that must gate and hold it.
  // The tail order key reads the live set, so it is minted inside the
  // factory, once the oracle holds its hydrated state.
  await applyExtensionWorkspaceMutationOrThrow(
    (ctx) => buildSetExtensionWorkspaceBatch({ slot, orderKey: nextOrderKey() }, { ...ctx, orgId }),
    'createWorkspace',
    source,
    opts.surfaceId,
  );
  const created = getWorkspace(id);
  if (!created) {
    throw new Error(`WorkspaceStore.createWorkspace: post-commit lookup failed for ${id}`);
  }
  const creator = personNamedBy(source);
  if (creator !== null) await grantOwnerOnCreatedWorkspaces(creator, [id]);
  logger.info('WorkspaceStore', `Created workspace ${id} "${slot.name}"`);
  return created;
}

// ── SW-internal delete ────────────────────────────────────────────────

export interface DeleteWorkspaceResult {
  /** True when the workspace was found and the remove batch committed. */
  ok: boolean;
  /** Active workspace id after the commit. `null` when the deleted entry was the last one (list is now empty). */
  activeWorkspaceId: string | null;
}

/**
 * SW-internal workspace deletion. Symmetric to {@link createWorkspace};
 * goes through the same global-oracle mutator path that the renderer's
 * `applyDeleteWorkspace` uses, so listeners + mirrors converge through
 * the standard broadcast pipeline.
 *
 * When the deleted workspace is the currently-active one AND there are
 * other workspaces remaining, the remove batch is bundled with a
 * `setActive(neighbour)` mutation under the same `batchId` so the
 * active pointer never references a deleted id mid-broadcast.
 *
 * When the deleted workspace is the LAST one in the list (e.g. M5
 * Discard wiping every workspace before the user pivots to a different
 * back-end) the active pointer is intentionally left dangling — the
 * next SW boot's {@link bootstrap} reseeds a fresh default workspace.
 * Renderer-driven deletes still go through `applyDeleteWorkspace` which
 * gates this case with `last-workspace`; the SW-only path skips the
 * gate so destructive flows the user has explicitly opted into (Discard)
 * can complete.
 *
 * Resolves to `{ ok: false, activeWorkspaceId }` when the workspace is
 * not in the in-memory list. Rejects with a {@link WorkspaceWriteRejected}
 * when the oracle rejects the batch — the caller (M5 orchestrator) should
 * report `delete-failed` and preserve the already-written backup.
 *
 * The delete is a person's: the host's own unless `by` names another.
 */
export async function deleteWorkspace(id: string, by: PersonWriteSource = 'person'): Promise<DeleteWorkspaceResult> {
  const target = workspaces.find((w) => w.id === id);
  if (!target) {
    return { ok: false, activeWorkspaceId };
  }

  const wasActive = activeWorkspaceId === id;
  const remaining = workspaces.filter((w) => w.id !== id).sort(compareWorkspaces);
  const neighbourId = wasActive && remaining.length > 0 ? remaining[0].id : null;

  await applyExtensionWorkspaceMutationOrThrow(
    (ctx) => {
      const remove = buildRemoveExtensionWorkspaceBatch({ id }, ctx);
      if (!neighbourId) return remove;
      // Bundle the host's pointer flip under the same batchId so the
      // global oracle commits both singletons atomically — listeners
      // never observe the active pointer aimed at the deleted id. The
      // flip's HLC ticks past the remove's so the log replays the batch
      // in mint order; the wire gates decide per envelope (the remove
      // goes up, the pointer never does).
      const sharedCtx: MutatorContext = {
        ...ctx,
        batchId: remove.batch.batchId,
        hlc: tickHlc(ctx.hlc, remove.batch.mutations.length),
      };
      const setActive = buildSetActiveExtensionWorkspaceBatch({ id: neighbourId }, sharedCtx);
      const merged: MutationBatch = {
        batchId: remove.batch.batchId,
        mutations: [...remove.batch.mutations, ...setActive.batch.mutations],
      };
      return { batch: merged };
    },
    'deleteWorkspace',
    by,
  );

  logger.info('WorkspaceStore', `Deleted workspace ${id} "${target.name}"`);
  return { ok: true, activeWorkspaceId };
}

/**
 * Promote a workspace to ACTIVE from SW-internal code (Phase U5.9 —
 * "join → adopt"). Emits the same `setActiveWorkspace` mutation on the
 * host-local pointer singleton the renderer's switcher path uses, so
 * listeners + the per-workspace store swap converge through the
 * standard pipeline — and nothing leaves this host. A no-op when the
 * workspace is already active. Rejects when the workspace is unknown —
 * the caller (the join-adopt wiring) only calls this once the target
 * has synced down, so an unknown id is a real bug worth surfacing.
 *
 * The pointer is this host's own state, whoever asked for the flip: it
 * is applied as the host's write.
 */
export async function setActiveWorkspaceById(id: string, opts: WorkspaceWriteOptions = {}): Promise<void> {
  if (!workspaces.some((w) => w.id === id)) {
    throw new Error(`WorkspaceStore.setActiveWorkspaceById: unknown workspace ${id}`);
  }
  if (activeWorkspaceId === id) return;
  await applyExtensionWorkspaceMutationOrThrow(
    (ctx) => buildSetActiveExtensionWorkspaceBatch({ id }, ctx),
    'setActiveWorkspaceById',
    'host',
    opts.surfaceId,
  );
  logger.info('WorkspaceStore', `Promoted workspace ${id} to active`);
}

// ── Sync engine plumbing ──────────────────────────────────────────────

async function applyExtensionWorkspaceMutationOrThrow(
  factory: (ctx: MutatorContext) => { batch: MutationBatch },
  op: string,
  source: WriteSource,
  surfaceId = 'sw',
): Promise<void> {
  const oracle = getGlobalOracle();
  if (!oracle) {
    throw new Error(`WorkspaceStore.${op}: global sync service not initialized`);
  }
  // The context mints after the replay so its HLC exceeds every logged
  // envelope's (the oracle folds the log's highest into the sequencer).
  await whenGlobalHydrated();
  const minted = nextGlobalSwContext({ surfaceId });
  // A write applied for a named person names them as its author, as a
  // hub stamps a peer's from its credential.
  const named = personNamedBy(source);
  const ctx = named === null ? minted : { ...minted, userId: named.userId };
  const { batch } = factory(ctx);
  if (batch.mutations.length === 0) return;
  const result = await oracle.apply(batch, source);
  if (!result.ok) throw new WorkspaceWriteRejected(op, result.failure?.status, result.failure?.detail);
}

function nextOrderKey(): string {
  const oracle = getGlobalOracle();
  if (!oracle) return seedKey();
  const entries = oracle.liveOrderedSetItems(
    EXTENSION_WORKSPACE_ENTITY_TYPE,
    EXTENSION_WORKSPACE_ID,
    EXTENSION_WORKSPACES_SET_PATH,
  );
  if (entries.length === 0) return seedKey();
  const max = entries[entries.length - 1].key;
  return keyBetween(max, null);
}

// ── Bootstrap ─────────────────────────────────────────────────────────

export interface BootstrapOptions {
  /**
   * The host's seed policy for an empty store — REQUIRED, no default,
   * so every host states its position explicitly at the boot seam.
   * `true` (extension SW, the shared daemon spine) seeds a default
   * home-Org workspace and sets it active; `false` (the web host)
   * resolves with an empty list and a null active pointer — the served
   * tab's workspaces are the server workspaces it is granted, and the
   * mount decision answers "is there anywhere to work".
   */
  seedOnEmpty: boolean;
}

/**
 * Load the workspace list from the stored projection. If absent, apply
 * the host's declared seed policy. Call exactly once at SW boot, before
 * any per-workspace store is hydrated — the stores key their reads off
 * the active workspace id.
 *
 * The keys are a write-through cache, not the engine's source: the
 * global oracle replays its durable log at init, and
 * {@link bridgeExtensionWorkspaceSyncEngine} then installs the cache
 * subscription that is the single writer of `oh.workspaces` +
 * `oh.runtimeActive.active`. What bootstrap stages in memory serves the
 * synchronous early readers and is the one-time migration's input when
 * the log holds nothing yet.
 */
export async function bootstrap(options: BootstrapOptions): Promise<void> {
  const [storedList, storedActive] = await Promise.all([
    hostStorage.getValidatedArray(OH.workspaces, ExtensionWorkspaceSchema, {
      onError: driftRecorder({ subsystem: 'workspace', storageKey: OH.workspaces.key }),
    }),
    hostStorage.get(OH.runtimeActive),
  ]);

  if (storedList.length > 0) {
    workspaces = storedList;
    // Stale-Active boot fallback: the stored global active workspace, or
    // the first workspace in sort order. `OH.runtimeActive` may point at
    // a deleted workspace after unclean SW shutdown. The per-Org default
    // (`OH.preferencesDefaultWorkspace`) is not consulted here — boot has
    // no active-Org context; it feeds the runtime Org-switch chain only.
    const validFor = (candidate: unknown): string | null =>
      typeof candidate === 'string' && workspaces.some((w) => w.id === candidate) ? candidate : null;
    activeWorkspaceId = validFor(storedActive) ?? [...workspaces].sort(compareWorkspaces)[0].id;
    logger.info('WorkspaceStore', `Loaded ${workspaces.length} workspace(s), active=${activeWorkspaceId}`);
    return;
  }

  if (!options.seedOnEmpty) {
    // Empty boot, declared by the host: zero workspaces is a
    // representable state of the boot plane. Readers use
    // `peekActiveWorkspaceId()`; the throwing `getActiveWorkspaceId()`
    // stays the contract for paths that require an active workspace.
    workspaces = [];
    activeWorkspaceId = null;
    logger.info('WorkspaceStore', 'Empty store, host declared seedOnEmpty=false — booting with no workspaces');
    return;
  }

  // First boot — stage a default personal workspace IN MEMORY ONLY.
  // The bridge commits it once the log has replayed and holds no list:
  // the ordinary list write plus the pointer flip, logged like any
  // other commit, and the cache sink then writes both storage keys.
  //
  // `bootstrap()` may run before `ensureSyntheticIdentity` has installed
  // the in-memory identity snapshot (each host's init sequence orders
  // workspace hydration earlier than identity hydration), so the
  // private home Org id is derived deterministically here from the
  // host-install-id seed — same input `ensureSyntheticIdentity` will
  // use moments later, so the two end up referencing identical UUIDs.
  // Per the unified-oracle model §5.1 this derivation is the recovery
  // key for orphan-data reconnection too.
  const config = await ensureDaemonConfig();
  const orgId = await deriveSyntheticUuidV7(SYNTHETIC_SEEDS.org(config.hostInstallId));
  const now = new Date().toISOString();
  const defaultWorkspace: ExtensionWorkspace = {
    schemaVersion: 5,
    id: generateWorkspaceId(),
    kind: 'personal',
    name: DEFAULT_WORKSPACE_NAME,
    color: DEFAULT_WORKSPACE_COLOR,
    sortIndex: 0,
    createdAt: now,
    updatedAt: now,
    orgId,
  };
  workspaces = [defaultWorkspace];
  activeWorkspaceId = defaultWorkspace.id;
  logger.info('WorkspaceStore', `Seeded default workspace ${defaultWorkspace.id}`);
}

// ── Sync engine bridge ────────────────────────────────────────────────

let cacheUnsubscribe: (() => void) | null = null;

/**
 * Wire the local mirror to the global {@link ExtensionWorkspaceCache}.
 * Idempotent — the prior subscription is dropped first. Three steps,
 * once the global oracle has replayed its log:
 *
 *   1. Re-project the cache from the hydrated oracle with no sink
 *      installed, so the migration below judges the log's content
 *      while the in-memory state still holds what `bootstrap()` read.
 *   2. Migrate once, guarded by that content and never by boot (see
 *      {@link migrateStoredProjection}).
 *   3. Install the cache.onChange subscription that mirrors the
 *      cache's snapshot into the local `workspaces` / `activeWorkspaceId`
 *      state AND writes both storage keys, then refresh once so the
 *      mirror and the keys take the oracle's state.
 *
 * Nothing is seeded: a boot over a hydrated log appends nothing. The
 * global service must already be init'd (caller is `bootSyncEngine` at
 * boot or `__initGlobalSyncServiceForTests` for test fixtures).
 */
export async function bridgeExtensionWorkspaceSyncEngine(): Promise<void> {
  const cache = getActiveExtensionWorkspaceCache();
  if (!cache) {
    logger.info('WorkspaceStore', 'bridgeExtensionWorkspaceSyncEngine: no global cache; skipping');
    return;
  }
  if (cacheUnsubscribe) {
    cacheUnsubscribe();
    cacheUnsubscribe = null;
  }
  await whenGlobalHydrated();
  cache.refresh();
  await migrateStoredProjection(cache.getSnapshot());
  cacheUnsubscribe = installCacheSink(cache);
  cache.refresh();
}

/**
 * The one-time migration from the stored projection into the log. Two
 * guards, each on the hydrated oracle's content:
 *
 *   - the list: when the log materializes no workspace and the stored
 *     projection holds some (a profile from before the log was the boot
 *     source, or the first boot's staged default), commit them once as
 *     the list record's ordinary shell + slot writes. A log that holds
 *     the list is left alone whatever the keys say — the log is truth.
 *   - the pointer: when the hydrated pointer names no live workspace
 *     (no row yet, or a row left dangling by a delete of the last
 *     workspace), commit one flip to the stored active, falling back
 *     to the first workspace in order. A usable pointer is never
 *     rewritten, so no boot derives a store swap.
 *
 * Both are real local commits: logged, broadcast, history from then on.
 */
async function migrateStoredProjection(hydrated: ExtensionWorkspaceSnapshot): Promise<void> {
  let list = hydrated.workspaces;
  if (list.length === 0 && workspaces.length > 0) {
    const staged = listWorkspaces();
    await applyExtensionWorkspaceMutationOrThrow(
      (ctx) => ({ batch: seedExtensionWorkspaces(staged, null, ctx) }),
      'migrateWorkspaceList',
      'host',
    );
    list = staged;
    logger.info('WorkspaceStore', `Migrated ${staged.length} workspace(s) from the stored projection into the log`);
  }
  const live = (id: string | null): id is string => id !== null && list.some((w) => w.id === id);
  if (live(hydrated.activeWorkspaceId)) return;
  const target = live(activeWorkspaceId) ? activeWorkspaceId : (list[0]?.id ?? null);
  if (!target) return;
  await applyExtensionWorkspaceMutationOrThrow(
    (ctx) => buildSetActiveExtensionWorkspaceBatch({ id: target }, ctx),
    'migrateActiveWorkspace',
    'host',
  );
  logger.info('WorkspaceStore', `Migrated the active pointer to ${target}`);
}

function installCacheSink(cache: ExtensionWorkspaceCache): () => void {
  return cache.onChange(() => {
    const snap = cache.getSnapshot();
    const prev = activeWorkspaceId;
    workspaces = snap.workspaces;
    activeWorkspaceId = snap.activeWorkspaceId;
    // Persist to chrome.storage. Errors get logged but don't unwind
    // the in-memory update — readers prefer fresh-but-unpersisted
    // state to stale-and-persisted state, and the next commit will
    // re-trigger persistence anyway.
    void persistFromCache(snap).catch((err) => {
      logger.warn('WorkspaceStore', 'persistFromCache failed', err);
    });
    notifyChange();
    if (activeWorkspaceId && activeWorkspaceId !== prev) {
      notifyActiveChange(activeWorkspaceId, prev);
    }
  });
}

async function persistFromCache(snap: {
  workspaces: ExtensionWorkspace[];
  activeWorkspaceId: string | null;
}): Promise<void> {
  const tasks: Array<Promise<void>> = [hostStorage.set(OH.workspaces, snap.workspaces)];
  if (snap.activeWorkspaceId) {
    tasks.push(hostStorage.set(OH.runtimeActive, snap.activeWorkspaceId));
    tasks.push(stampOrgActiveWorkspace(snap.activeWorkspaceId, snap.workspaces));
  }
  await Promise.all(tasks);
}

/**
 * Record the globally active workspace as its Org's remembered active
 * workspace (`OH.orgActiveWorkspace`, Phase U5.9). Switching the active
 * Org later restores this entry, so each Org keeps its own "where I left
 * off." A no-op when the entry is already current.
 */
async function stampOrgActiveWorkspace(activeId: string, list: ExtensionWorkspace[]): Promise<void> {
  const active = list.find((w) => w.id === activeId);
  if (!active) return;
  const map = (await hostStorage.get(OH.orgActiveWorkspace)) ?? {};
  if (map[active.orgId] === activeId) return;
  await hostStorage.set(OH.orgActiveWorkspace, { ...map, [active.orgId]: activeId });
}

// ── Test helpers ──────────────────────────────────────────────────────

/** Test-only: reset module state without touching storage. */
export function __resetForTests(): void {
  workspaces = [];
  activeWorkspaceId = null;
  listeners.clear();
  activeListeners.clear();
  if (cacheUnsubscribe) {
    cacheUnsubscribe();
    cacheUnsubscribe = null;
  }
}
