/**
 * OAuth 2.0 token store — singleton-per-workspace blob holding three
 * parallel maps keyed by `credentialRef`:
 *
 *   • `tokens`         — `OAuth2TokenBundle` (access/refresh/expiry).
 *   • `configs`        — `OAuth2Auth` sidecar captured at last
 *                        authorize/refresh; lets the scheduler rebuild
 *                        a refresh POST without walking the request tree.
 *   • `refreshErrors`  — `OAuthRefreshErrorState` failure counters for
 *                        exponential backoff across SW lifetimes.
 *
 * Persisted at `oh.ws.<workspaceId>.oauth`. Per-workspace so deleting a
 * workspace purges its OAuth material alongside environments + files.
 *
 * Every write goes through the engine of the workspace it names (catalog
 * factory → MutationBatch → `oracle.apply`), its service built where it
 * is not resident and let go after: the log holds what the slot holds,
 * so a service built again and a re-made engine read a bundle back as it
 * was written. The {@link OAuthBundleCache} owns the stored slot — its
 * write-through copy — and drives the local mirror of the active
 * workspace. A read of that workspace is off the mirror; a read of any
 * other is off its own engine's cache.
 *
 * A realm that holds no engine — a page that runs beside its host —
 * says so ({@link readOAuthBundlesOffStoredSlots}): its reads are off
 * the stored slot, and it makes no write.
 *
 * Sensitivity: the entity is §12.1 schema-marked sensitive in full
 * (access/refresh tokens, embedded `clientSecret`). The bundle is
 * non-syncing in v1 (§12.3) — local convergence only across same-machine
 * surfaces.
 */

import type { OAuth2TokenBundle } from '@openheaders/core/oauth';
import type { MutationBatch, MutatorContext } from '@openheaders/core/sync';
import {
  buildDeleteOAuthTokenBatch,
  buildRecordOAuthRefreshErrorBatch,
  buildSetOAuthTokenBatch,
} from '@openheaders/core/sync-builders/mutations/oauth-bundle-mutations';
import type { OAuthBundleSnapshot } from '@openheaders/core/sync-builders/projections/oauth-bundle-projection';
import type { OAuth2Auth } from '@openheaders/core/types';
import { logger } from '@openheaders/core/utils';
import { hostStorage, OH, wsKeys } from '@openheaders/oracle/storage';
import { requireActiveWorkspaceId } from '@openheaders/oracle/sync';
import type { OAuthBundleCache } from '@openheaders/oracle/sync/caches/oauth-bundle-cache';
import { OAUTH_BUNDLE_REGISTRATION } from '@openheaders/oracle/sync/entity-registry';
import { acquireScopeEngine, type ScopeEngineHandle } from '@openheaders/oracle/sync/scope-engine-accessor';
import { getActiveCacheForRegistration, getCacheForWorkspace } from '@openheaders/oracle/sync/service/accessors';
import type { LocalWriteSource } from '@openheaders/oracle/sync/write-source';

// ── Storage shape ─────────────────────────────────────────────────

export interface OAuthRefreshErrorState {
  /** Consecutive failures since last success. Reset on success. */
  consecutiveFailures: number;
  /** Wall-clock ms of the last failure. */
  lastErrorAt: number;
  /** Human-readable last error message (truncated). */
  lastErrorMessage: string;
}

const EMPTY_SNAPSHOT: OAuthBundleSnapshot = {
  schemaVersion: 5,
  tokens: {},
  configs: {},
  refreshErrors: {},
};

// ── In-memory mirror (active workspace) ───────────────────────────

let mirror: OAuthBundleSnapshot = EMPTY_SNAPSHOT;
let mirrorWorkspaceId: string | null = null;

// ── A realm with no engine ────────────────────────────────────────

let offStoredSlots = false;

/**
 * Say this realm holds no sync engine: every read here is off the
 * workspace's stored slot, which the host's engine keeps, and no
 * service is built for one.
 */
export function readOAuthBundlesOffStoredSlots(): void {
  offStoredSlots = true;
}

// ── Change listeners ──────────────────────────────────────────────

type ChangeListener = (workspaceId: string) => void;
const listeners: Set<ChangeListener> = new Set();

export function onOAuthStoreChange(listener: ChangeListener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notifyChange(workspaceId: string): void {
  for (const fn of listeners) fn(workspaceId);
}

// ── Reads ──────────────────────────────────────────────────────────

export async function getTokenBundle(credentialRef: string, workspaceId?: string): Promise<OAuth2TokenBundle | null> {
  const held = await bundleOf(workspaceId ?? requireActiveWorkspaceId());
  return (held.tokens[credentialRef] as OAuth2TokenBundle | undefined) ?? null;
}

export async function getRefreshConfig(credentialRef: string, workspaceId?: string): Promise<OAuth2Auth | null> {
  const held = await bundleOf(workspaceId ?? requireActiveWorkspaceId());
  return (held.configs[credentialRef] as OAuth2Auth | undefined) ?? null;
}

export async function listTokenBundles(workspaceId?: string): Promise<Record<string, OAuth2TokenBundle>> {
  const held = await bundleOf(workspaceId ?? requireActiveWorkspaceId());
  return { ...(held.tokens as Record<string, OAuth2TokenBundle>) };
}

export interface WorkspaceCredentialEntry {
  workspaceId: string;
  credentialRef: string;
  bundle: OAuth2TokenBundle;
  config: OAuth2Auth | null;
  errorState: OAuthRefreshErrorState | null;
}

/**
 * Scheduler entry-point: snapshot every workspace's OAuth store. Reads
 * each workspace's stored slot, so no service is built to enumerate.
 */
export async function listAllWorkspaceCredentials(): Promise<WorkspaceCredentialEntry[]> {
  const workspaces = (await hostStorage.get(OH.workspaces)) ?? [];
  const out: WorkspaceCredentialEntry[] = [];
  for (const ws of workspaces) {
    const blob = await readSnapshot(ws.id);
    for (const [credentialRef, bundle] of Object.entries(blob.tokens)) {
      out.push({
        workspaceId: ws.id,
        credentialRef,
        bundle: bundle as OAuth2TokenBundle,
        config: (blob.configs[credentialRef] as OAuth2Auth | undefined) ?? null,
        errorState: (blob.refreshErrors[credentialRef] as OAuthRefreshErrorState | undefined) ?? null,
      });
    }
  }
  return out;
}

// ── Writes ─────────────────────────────────────────────────────────

/**
 * Persist a token bundle. When `config` is provided, the sidecar map is
 * updated so the scheduler can refresh this credential later without
 * looking up the originating request. Successful put clears any stashed
 * refresh-error state for this credential. `source` is who got the
 * token: a person who pressed for it, or the host renewing one on its
 * own at a send or on its schedule.
 */
export async function putTokenBundle(
  credentialRef: string,
  bundle: OAuth2TokenBundle,
  source: LocalWriteSource,
  config?: OAuth2Auth,
  workspaceId?: string,
): Promise<void> {
  const wsId = workspaceId ?? requireActiveWorkspaceId();
  await inWorkspace(wsId, (scope) =>
    applyOAuthMutationOrThrow(
      scope,
      (ctx) => buildSetOAuthTokenBatch({ credentialRef, bundle, ...(config !== undefined ? { config } : {}) }, ctx),
      'putTokenBundle',
      source,
    ),
  );
  logger.debug('OAuthStore', `Stored token for ${credentialRef} (expiresAt=${bundle.expiresAt ?? 'none'})`);
  notifyChange(wsId);
}

export async function deleteTokenBundle(credentialRef: string, workspaceId?: string): Promise<boolean> {
  const wsId = workspaceId ?? requireActiveWorkspaceId();
  const removed = await inWorkspace(wsId, async (scope) => {
    if (!(credentialRef in bundleHeldIn(wsId).tokens)) return false;
    await applyOAuthMutationOrThrow(
      scope,
      (ctx) => buildDeleteOAuthTokenBatch({ credentialRef }, ctx),
      'deleteTokenBundle',
      'person',
    );
    return true;
  });
  if (!removed) return false;
  logger.info('OAuthStore', `Deleted token for ${credentialRef}`);
  notifyChange(wsId);
  return true;
}

/**
 * Drop every OAuth token for a workspace. Called by the workspace
 * orchestrator on workspace delete — direct storage removal because the
 * sync service is being torn down for that workspace.
 */
export async function purgeOAuthForWorkspace(workspaceId: string): Promise<void> {
  await hostStorage.remove(wsKeys(workspaceId).oauth);
  logger.info('OAuthStore', `Purged all OAuth tokens for workspace ${workspaceId}`);
  if (workspaceId === mirrorWorkspaceId) {
    mirror = EMPTY_SNAPSHOT;
  }
  notifyChange(workspaceId);
}

/**
 * Scheduler-only: record a refresh failure so backoff can widen. Keeps
 * the token bundle intact — the stale access token is still the best
 * thing to attach until a successful refresh lands.
 */
export async function recordRefreshError(
  credentialRef: string,
  errorMessage: string,
  workspaceId: string,
): Promise<OAuthRefreshErrorState> {
  const latest = await inWorkspace(workspaceId, async (scope) => {
    const previous = bundleHeldIn(workspaceId).refreshErrors[credentialRef] as OAuthRefreshErrorState | undefined;
    const errorState: OAuthRefreshErrorState = {
      consecutiveFailures: (previous?.consecutiveFailures ?? 0) + 1,
      lastErrorAt: Date.now(),
      lastErrorMessage: truncate(errorMessage, 200),
    };
    await applyOAuthMutationOrThrow(
      scope,
      (ctx) => buildRecordOAuthRefreshErrorBatch({ credentialRef, errorState }, ctx),
      'recordRefreshError',
      'host',
    );
    return errorState;
  });
  notifyChange(workspaceId);
  return latest;
}

// ── Sync engine plumbing ──────────────────────────────────────────

/** Run `run` over the engine of `workspaceId`, its service built where it is not resident and let go after. */
async function inWorkspace<T>(workspaceId: string, run: (scope: ScopeEngineHandle) => Promise<T>): Promise<T> {
  const scope = acquireScopeEngine(workspaceId);
  try {
    await scope.hydrated;
    return await run(scope);
  } finally {
    scope.release();
  }
}

/** The bundle the engine of a held workspace reads. */
function bundleHeldIn(workspaceId: string): OAuthBundleSnapshot {
  const cache = getCacheForWorkspace<OAuthBundleCache>(OAUTH_BUNDLE_REGISTRATION, workspaceId);
  return cache ? cache.getSnapshot() : EMPTY_SNAPSHOT;
}

/**
 * The bundle of `workspaceId`: the mirror's for the workspace it
 * follows, its own engine's for any other — and its stored slot's in a
 * realm that holds no engine.
 */
async function bundleOf(workspaceId: string): Promise<OAuthBundleSnapshot> {
  if (offStoredSlots) return readSnapshot(workspaceId);
  if (workspaceId === mirrorWorkspaceId) return mirror;
  return inWorkspace(workspaceId, async () => bundleHeldIn(workspaceId));
}

async function applyOAuthMutationOrThrow(
  scope: ScopeEngineHandle,
  factory: (ctx: MutatorContext) => { batch: MutationBatch },
  op: string,
  source: LocalWriteSource,
): Promise<void> {
  const { batch } = factory(scope.mintContext());
  if (batch.mutations.length === 0) return;
  const result = await scope.oracle.apply(batch, source);
  if (!result.ok) {
    throw new Error(
      `OAuthStore.${op}: oracle rejected batch (${result.failure?.status} — ${result.failure?.detail ?? 'no detail'})`,
    );
  }
}

// ── Hydration / bridge ────────────────────────────────────────────

async function readSnapshot(workspaceId: string): Promise<OAuthBundleSnapshot> {
  const raw = await hostStorage.get(wsKeys(workspaceId).oauth);
  return normalizeBlob(raw);
}

function normalizeBlob(raw: unknown): OAuthBundleSnapshot {
  if (!raw || typeof raw !== 'object') return EMPTY_SNAPSHOT;
  const blob = raw as Partial<OAuthBundleSnapshot>;
  return {
    schemaVersion: typeof blob.schemaVersion === 'number' ? blob.schemaVersion : 5,
    tokens: (blob.tokens && typeof blob.tokens === 'object' ? blob.tokens : {}) as Record<string, unknown>,
    configs: (blob.configs && typeof blob.configs === 'object' ? blob.configs : {}) as Record<string, unknown>,
    refreshErrors: (blob.refreshErrors && typeof blob.refreshErrors === 'object' ? blob.refreshErrors : {}) as Record<
      string,
      unknown
    >,
  };
}

let cacheUnsubscribe: (() => void) | null = null;

function subscribeMirror(cache: OAuthBundleCache, workspaceId: string): void {
  if (cacheUnsubscribe) {
    cacheUnsubscribe();
    cacheUnsubscribe = null;
  }
  cacheUnsubscribe = cache.onChange(() => {
    mirror = cache.getSnapshot();
    notifyChange(workspaceId);
  });
}

/**
 * Wire the local mirror to the active workspace's
 * {@link OAuthBundleCache} without seeding — the service's `hydrated`
 * gate replayed the workspace's log, which the cache projects.
 * Idempotent — the prior subscription is dropped first.
 */
export function wireOAuthSyncEngine(): void {
  const cache = getActiveCacheForRegistration<OAuthBundleCache>(OAUTH_BUNDLE_REGISTRATION);
  if (!cache) return;
  const workspaceId = requireActiveWorkspaceId();
  subscribeMirror(cache, workspaceId);
  mirror = cache.getSnapshot();
  mirrorWorkspaceId = workspaceId;
}

/**
 * Wire the local mirror to the active workspace's
 * {@link OAuthBundleCache} AND seed the oracle from the current
 * persisted blob — for callers whose store state is fresher than the
 * oracle (the active-workspace import path). Idempotent.
 */
export async function bridgeOAuthSyncEngine(): Promise<void> {
  const cache = getActiveCacheForRegistration<OAuthBundleCache>(OAUTH_BUNDLE_REGISTRATION);
  if (!cache) return;
  const workspaceId = requireActiveWorkspaceId();
  subscribeMirror(cache, workspaceId);
  const persisted = await readSnapshot(workspaceId);
  await cache.seedFromPersistedOAuthBundle(persisted);
  mirror = cache.getSnapshot();
  mirrorWorkspaceId = workspaceId;
}

// ── Helpers ───────────────────────────────────────────────────────

function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max)}…`;
}

// ── Test helpers ──────────────────────────────────────────────────

export function __resetForTests(): void {
  mirror = EMPTY_SNAPSHOT;
  mirrorWorkspaceId = null;
  offStoredSlots = false;
  listeners.clear();
  if (cacheUnsubscribe) {
    cacheUnsubscribe();
    cacheUnsubscribe = null;
  }
}
