/**
 * Renderer-side imperative entry point for ExtensionWorkspace writes.
 *
 * Mirrors the per-entity write-client pattern (rule, env, request,
 * etc.) but operates at the GLOBAL scope — every helper threads
 * `ensureGlobalRendererContext` for the per-surface HLC sequencer and
 * resolves the global ExtensionWorkspace sync mirror for orderKey
 * lookups + last-workspace / active-pointer orchestration that lived
 * in the SW's `workspace-store.ts` write functions.
 *
 * Per-batch all-or-nothing at the global oracle (§11.2) keeps observers
 * from seeing a half-applied delete (slot removed, active dangling).
 *
 * `duplicateWorkspace` stays on the bridge: it copies per-workspace
 * data across SW-owned stores (rule / template / files / etc.) which
 * the renderer can't touch. The other six write paths (create / update
 * / delete / setActive / move / rename) are renderer-direct here
 * and are the authoritative path used by `useWorkspaces.ts`.
 */

import { isLastWorkspaceInOrg } from '@openheaders/core/identity';
import {
  type ExtensionWorkspaceSlot,
  keyBetween,
  type MutationBatch,
  type MutatorContext,
  seedKey,
  tickHlc,
} from '@openheaders/core/sync';
import {
  buildMoveExtensionWorkspaceBeforeBatch,
  buildRemoveExtensionWorkspaceBatch,
  buildSetActiveExtensionWorkspaceBatch,
  buildSetExtensionWorkspaceBatch,
} from '@openheaders/core/sync-builders/mutations/extension-workspace-mutations';
import type { ExtensionWorkspace, ExtensionWorkspaceKind } from '@openheaders/core/types';
import { generateWorkspaceId } from '@openheaders/core/utils';
import {
  type ExtensionWorkspaceSyncMirror,
  getActiveExtensionWorkspaceSyncMirror,
} from '../../context/mirrors/extension-workspace-sync-mirror';
import { ensureGlobalRendererContext, type RendererContextHandle } from '../../context/renderer-mutator-context';
import { applySyncPayload, type SyncMutationPayload, type SyncSimpleResult } from './apply-payload';

export type ExtensionWorkspaceSimpleResult = SyncSimpleResult;

/**
 * Common shape for every helper in this module. The global write path
 * doesn't carry `workspaceId` (every emission targets the global scope)
 * — instead the surface attribution alone keys the per-surface
 * sequencer.
 */
export interface ExtensionWorkspaceWriteOptions {
  surfaceId: string;
  /** Override the renderer context handle for tests. */
  context?: RendererContextHandle;
  /** Override the active mirror for tests. */
  mirror?: ExtensionWorkspaceSyncMirror;
  /** Optional batchId so multi-mutation gestures share one all-or-nothing batch. */
  batchId?: string;
}

function resolveContext(opts: ExtensionWorkspaceWriteOptions): RendererContextHandle {
  if (opts.context) return opts.context;
  return ensureGlobalRendererContext({ surfaceId: opts.surfaceId });
}

function tailOrderKey(mirror: ExtensionWorkspaceSyncMirror): string {
  // Rendererside mirror exposes orderKeys keyed by id. The last entry
  // in `liveWorkspaces()` carries the maximum key (post-state already
  // sorts ascending). Fall back to seedKey when the mirror is empty.
  const ws = mirror.liveWorkspaces();
  if (ws.length === 0) return seedKey();
  const last = ws[ws.length - 1];
  const maxKey = mirror.liveOrderKey(last.id);
  if (!maxKey) return seedKey();
  return keyBetween(maxKey, null);
}

// ── create ──────────────────────────────────────────────────────────

export interface ApplyCreateWorkspaceInput {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  kind?: ExtensionWorkspaceKind;
  /**
   * The place the workspace is made in. The surface that offers the
   * create names it, from the places that take a new workspace
   * (`useNewWorkspacePlaces`): a create is never sent to a place the
   * person was not offered.
   */
  orgId: string;
}

export type ApplyCreateWorkspaceResult =
  | { ok: true; workspace: ExtensionWorkspace }
  | { ok: false; reason: 'other'; message?: string };

/**
 * Mint a new workspace at the tail of the list. Returns the
 * post-broadcast `ExtensionWorkspace` projection (sortIndex assigned
 * by the post-state) — the caller is expected to await the next mirror
 * tick for the projected entry; this helper returns the synthetic slot
 * mapped to `ExtensionWorkspace` shape so navigation can proceed
 * without a round-trip wait.
 */
export async function applyCreateWorkspace(
  input: ApplyCreateWorkspaceInput,
  opts: ExtensionWorkspaceWriteOptions,
): Promise<ApplyCreateWorkspaceResult> {
  const mirror = opts.mirror ?? getActiveExtensionWorkspaceSyncMirror();
  const { orgId } = input;
  const ctx = resolveContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  const now = new Date().toISOString();
  const id = generateWorkspaceId();
  const slot: ExtensionWorkspaceSlot = {
    id,
    kind: input.kind ?? 'personal',
    name: input.name.trim() || 'Untitled Workspace',
    description: input.description,
    color: input.color,
    icon: input.icon,
    createdAt: now,
    updatedAt: now,
    orgId,
  };
  const orderKey = tailOrderKey(mirror);
  const payload = buildSetExtensionWorkspaceBatch({ slot, orderKey }, ctx);
  const result = await applySyncPayload(payload);
  if (!result.ok)
    return { ok: false, reason: 'other', message: result.reason === 'other' ? result.message : undefined };
  // Synthetic projection — sortIndex matches post-state's monotonic
  // assignment for the new tail position. The mirror will overwrite
  // this on the next broadcast tick.
  const sortIndex = mirror.liveWorkspaces().length;
  const workspace: ExtensionWorkspace = {
    schemaVersion: 5,
    id,
    kind: slot.kind,
    name: slot.name,
    description: slot.description,
    color: slot.color,
    icon: slot.icon,
    sortIndex,
    createdAt: now,
    updatedAt: now,
    orgId,
  };
  return { ok: true, workspace };
}

// ── update / rename ─────────────────────────────────────────────────

export interface ApplyUpdateWorkspaceInput {
  id: string;
  /**
   * Patch shape mirrors `UpdateWorkspaceInput` from `workspace-store`.
   * Icon `null` clears the icon; `undefined` leaves it untouched; a
   * string value sets it.
   *
   * `orgId` is intentionally absent — a workspace's Org binding is set
   * at create time and never changes. Moving entities across Orgs is
   * the Duplicate-into gesture, which mints a new workspace under the
   * target Org rather than re-homing the existing one.
   *
   * `visibility` (the access-foundation plan §8 F5) rides the same
   * whole-slot write; a flip asks `workspace:visibility` on top of the
   * slot's ordinary `workspace:update`, so the UI offers the control
   * only where both are held.
   */
  updates: {
    name?: string;
    description?: string;
    color?: string;
    icon?: string | null;
    visibility?: string;
  };
}

export type ApplyUpdateWorkspaceResult =
  | { ok: true; workspace: ExtensionWorkspace }
  | { ok: false; reason: 'not-found' }
  | { ok: false; reason: 'other'; message?: string };

export async function applyUpdateWorkspace(
  input: ApplyUpdateWorkspaceInput,
  opts: ExtensionWorkspaceWriteOptions,
): Promise<ApplyUpdateWorkspaceResult> {
  const mirror = opts.mirror ?? getActiveExtensionWorkspaceSyncMirror();
  const prev = mirror.liveWorkspaces().find((w) => w.id === input.id);
  if (!prev) return { ok: false, reason: 'not-found' };

  const orderKey = mirror.liveOrderKey(input.id) ?? seedKey();
  const ctx = resolveContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  const updates = input.updates;
  // Whole-record replace: every field the patch doesn't touch must be
  // carried from the pre-image, or the addToSet clears it —
  // `importedFrom` (re-pull matching) and `visibility` included.
  const next: ExtensionWorkspaceSlot = {
    id: input.id,
    kind: prev.kind,
    name: updates.name !== undefined ? updates.name.trim() || prev.name : prev.name,
    description: updates.description !== undefined ? updates.description : prev.description,
    color: updates.color !== undefined ? updates.color : prev.color,
    icon: updates.icon === null ? undefined : updates.icon !== undefined ? updates.icon : prev.icon,
    createdAt: prev.createdAt,
    updatedAt: new Date().toISOString(),
    source: prev.source,
    importedFrom: prev.importedFrom,
    orgId: prev.orgId,
    visibility: updates.visibility !== undefined ? updates.visibility : prev.visibility,
  };
  const payload = buildSetExtensionWorkspaceBatch({ slot: next, orderKey }, ctx);
  const result = await applySyncPayload(payload);
  if (!result.ok)
    return { ok: false, reason: 'other', message: result.reason === 'other' ? result.message : undefined };
  // Project the new slot onto the live shape — sortIndex preserved
  // from the pre-image (rename doesn't change position).
  const workspace: ExtensionWorkspace = {
    schemaVersion: 5,
    id: input.id,
    kind: next.kind,
    name: next.name,
    description: next.description,
    color: next.color,
    icon: next.icon,
    sortIndex: prev.sortIndex,
    createdAt: next.createdAt,
    updatedAt: next.updatedAt,
    source: next.source,
    importedFrom: next.importedFrom,
    orgId: next.orgId,
    visibility: next.visibility,
  };
  return { ok: true, workspace };
}

export async function applyRenameWorkspace(
  input: { id: string; name: string },
  opts: ExtensionWorkspaceWriteOptions,
): Promise<ApplyUpdateWorkspaceResult> {
  return applyUpdateWorkspace({ id: input.id, updates: { name: input.name } }, opts);
}

// ── delete ──────────────────────────────────────────────────────────

export interface ApplyDeleteWorkspaceInput {
  id: string;
}

export type ApplyDeleteWorkspaceResult =
  | { ok: true; activeWorkspaceId: string }
  | { ok: false; reason: 'last-workspace' }
  | { ok: false; reason: 'not-found' }
  | { ok: false; reason: 'other'; message?: string };

/**
 * Delete a workspace, bundling the active-pointer flip into the same
 * batch when the active workspace is the target — per-batch
 * all-or-nothing keeps the active pointer from dangling on a deleted id.
 *
 * `last-workspace` is the floor: no Org this host sees shrinks to zero
 * through a delete — not the host's own home Org, and not a joined
 * place's, whose owning host refuses the same delete on its own
 * surface. UI disables the delete button on the last workspace of its
 * Org (`isLastWorkspaceInOrg`).
 */
export async function applyDeleteWorkspace(
  input: ApplyDeleteWorkspaceInput,
  opts: ExtensionWorkspaceWriteOptions,
): Promise<ApplyDeleteWorkspaceResult> {
  const mirror = opts.mirror ?? getActiveExtensionWorkspaceSyncMirror();
  const list = mirror.liveWorkspaces();
  const idx = list.findIndex((w) => w.id === input.id);
  if (idx === -1) return { ok: false, reason: 'not-found' };
  if (isLastWorkspaceInOrg(list, input.id)) return { ok: false, reason: 'last-workspace' };

  const activeId = mirror.liveActiveWorkspaceId();
  const wasActive = activeId === input.id;
  let neighbourId: string | null = null;
  if (wasActive) {
    // Pick neighbour: previous in sort order, else first remaining.
    // The mirror's list is already sorted by orderKey ascending, so
    // index-based selection matches the SW's `compareWorkspaces`
    // outcome.
    const remaining = list.filter((w) => w.id !== input.id);
    neighbourId = remaining[Math.max(0, idx - 1)]?.id ?? remaining[0]?.id ?? null;
  }

  const ctx = resolveContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  const remove = buildRemoveExtensionWorkspaceBatch({ id: input.id }, ctx);
  let payload: SyncMutationPayload = remove;
  let nextActive = wasActive ? (neighbourId ?? input.id) : (activeId ?? input.id);
  if (wasActive && neighbourId) {
    // The host's pointer flip rides the remove's batch (one global-scope
    // batch, two singletons) with a ticked HLC so the log replays it in
    // mint order; the wire gates decide per envelope — the remove goes
    // up, the pointer never does.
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
    payload = { batch: merged };
    nextActive = neighbourId;
  }
  const result = await applySyncPayload(payload);
  if (!result.ok)
    return { ok: false, reason: 'other', message: result.reason === 'other' ? result.message : undefined };
  return { ok: true, activeWorkspaceId: nextActive };
}

// ── setActive ───────────────────────────────────────────────────────

export interface ApplySetActiveWorkspaceInput {
  id: string;
}

export type ApplySetActiveWorkspaceResult =
  | { ok: true }
  | { ok: false; reason: 'not-found' }
  | { ok: false; reason: 'other'; message?: string };

export async function applySetActiveWorkspace(
  input: ApplySetActiveWorkspaceInput,
  opts: ExtensionWorkspaceWriteOptions,
): Promise<ApplySetActiveWorkspaceResult> {
  const mirror = opts.mirror ?? getActiveExtensionWorkspaceSyncMirror();
  if (!mirror.liveWorkspaces().some((w) => w.id === input.id)) {
    return { ok: false, reason: 'not-found' };
  }
  if (mirror.liveActiveWorkspaceId() === input.id) return { ok: true };
  const ctx = resolveContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  const payload = buildSetActiveExtensionWorkspaceBatch({ id: input.id }, ctx);
  const result = await applySyncPayload(payload);
  if (!result.ok)
    return { ok: false, reason: 'other', message: result.reason === 'other' ? result.message : undefined };
  return { ok: true };
}

// ── move ────────────────────────────────────────────────────────────

export interface ApplyMoveWorkspaceInput {
  /** The workspace that moves. */
  id: string;
  /** The listed workspace it lands after; `null` where it lands first. */
  afterId: string | null;
  /** The listed workspace it lands before; `null` where it lands last. */
  beforeId: string | null;
}

const LIST_CHANGED: ExtensionWorkspaceSimpleResult = { ok: false, reason: 'not-found' };

/**
 * Move one workspace to a place between two listed neighbours. Only the
 * moved workspace's key is written, so the move asks its update alone,
 * whatever the person holds on the workspaces around it. Where the list
 * changed under the gesture — the workspace or a neighbour gone, the
 * neighbours no longer in order — nothing is written.
 */
export async function applyMoveWorkspace(
  input: ApplyMoveWorkspaceInput,
  opts: ExtensionWorkspaceWriteOptions,
): Promise<ExtensionWorkspaceSimpleResult> {
  const mirror = opts.mirror ?? getActiveExtensionWorkspaceSyncMirror();
  if (!mirror.liveWorkspaces().some((w) => w.id === input.id)) return LIST_CHANGED;
  if (input.afterId === null && input.beforeId === null) return { ok: true };

  const low = input.afterId === null ? null : mirror.liveOrderKey(input.afterId);
  const high = input.beforeId === null ? null : mirror.liveOrderKey(input.beforeId);
  if (low === undefined || high === undefined) return LIST_CHANGED;
  if (low !== null && high !== null && low >= high) return LIST_CHANGED;

  const ctx = resolveContext(opts).next(opts.batchId ? { batchId: opts.batchId } : undefined);
  const payload = buildMoveExtensionWorkspaceBeforeBatch({ id: input.id, orderKey: keyBetween(low, high) }, ctx);
  const result = await applySyncPayload(payload);
  if (!result.ok)
    return { ok: false, reason: 'other', message: result.reason === 'other' ? result.message : undefined };
  return { ok: true };
}
