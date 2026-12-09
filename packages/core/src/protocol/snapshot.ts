/**
 * Snapshot bootstrap — wire types for the `SNAPSHOT_AT_HLC` blob sent
 * during the C5 cold-start path.
 *
 * When a peer's `STATE_VECTOR` is empty (fresh install) AND the local
 * history is non-trivial — `mutationCountSinceLastSnapshot > N` or
 * `estimated replay duration > 500ms` (C6 heuristic) — the sender
 * ships a {@link WorkspaceSnapshot} blob first, then deltas since.
 * This collapses cold-start from "replay 50k mutations" to "load one
 * blob + replay last 24h."
 *
 * The blob is per-workspace post-state: one array per entity-type
 * matching the shapes the per-entity caches already project. The
 * receiver re-seeds its caches from these projections, then applies
 * the delta-stream that follows (C4). The HLC watermark in
 * {@link WorkspaceSnapshot.takenAtHlc} is the state vector the
 * sender held when the blob was captured — the peer's STATE_VECTOR
 * for catch-up purposes after apply.
 *
 * What lives where:
 *
 * - **Per-workspace entities** — every registered per-workspace kind
 *   is included in the blob; a kind missing here silently vanishes on
 *   snapshot-bootstrap AND on workspace duplicate, and the SYNCED
 *   watermark then covers its mutations so no delta ever backfills it.
 * - **Global-scope `extensionWorkspace`** — NOT included; it's not
 *   per-workspace and ships through its own host-level seeding.
 * - **Sensitive entities** (`vault`, `oauth-bundle`) — per §12.3 are
 *   local-only / non-syncing in v1. The blob fields are present so
 *   the local-loopback path (replay a snapshot from disk on the same
 *   host) is uniform, but cross-host transports MUST strip them
 *   before send. Stripping is the sender's responsibility (it knows
 *   the transport's trust posture); the wire type doesn't enforce
 *   it because a future cross-host-with-shared-secret topology may
 *   permit it under explicit user consent.
 *
 * Schema-version field is the snapshot envelope's own version, not
 * any entity's `schemaVersion`. Bumps on a breaking shape change
 * here (e.g. adding a required field, renaming an array). Peers
 * older than {@link MIN_SNAPSHOT_SCHEMA_VERSION} reject the blob
 * and fall back to delta-stream replay.
 */

import * as v from 'valibot';

import { type StateVector, StateVectorSchema } from '../sync/state-vector';
import type {
  SyncCollectionPostState,
  SyncEnvironmentPostState,
  SyncFilesPostState,
  SyncFolderPostState,
  SyncGraphqlRequestPostState,
  SyncGrpcRequestPostState,
  SyncGrpcResponseExamplePostState,
  SyncLayoutStatePostState,
  SyncLiveFallbackPriorityPostState,
  SyncLiveValuePostState,
  SyncLiveVariablePostState,
  SyncLiveWorkflowPostState,
  SyncMockPostState,
  SyncMqttRequestPostState,
  SyncMqttResponseExamplePostState,
  SyncOAuthBundlePostState,
  SyncPauseMarkersPostState,
  SyncPeoplePostState,
  SyncRequestCollectionPostState,
  SyncRequestFolderPostState,
  SyncRequestPostState,
  SyncResponseExamplePostState,
  SyncRulePostState,
  SyncScriptPackagePostState,
  SyncSpecPostState,
  SyncSpecRulesPostState,
  SyncTemplateCollectionPostState,
  SyncTemplateFolderPostState,
  SyncTemplatePostState,
  SyncTrustedRootsPostState,
  SyncVaultPostState,
  SyncWebSocketRequestPostState,
  SyncWorkspaceRootsPostState,
  SyncWorkspaceVariablesPostState,
  SyncWsResponseExamplePostState,
} from './sync-bridge';

/** Current snapshot envelope schema version. Bumps on breaking shape changes. */
export const SNAPSHOT_SCHEMA_VERSION = 1;

/** Oldest envelope schema this code can parse. Receivers reject below this and fall back to delta replay. */
export const MIN_SNAPSHOT_SCHEMA_VERSION = 1;

export interface WorkspaceSnapshot {
  /** Envelope schema version; see {@link SNAPSHOT_SCHEMA_VERSION}. */
  schemaVersion: number;
  workspaceId: string;
  /** Sender's state vector at capture time. Becomes the receiver's starting point. */
  takenAtHlc: StateVector;
  // ── Per-workspace entity post-states ────────────────────────────
  rules: SyncRulePostState[];
  environments: SyncEnvironmentPostState[];
  collections: SyncCollectionPostState[];
  workspaceVariables: SyncWorkspaceVariablesPostState[];
  vault: SyncVaultPostState[];
  /** Workspace trust list. Not sensitive — rides every transport. */
  trustedRoots: SyncTrustedRootsPostState[];
  /** The workspace's rules file. Not sensitive — rides every transport. */
  specRules: SyncSpecRulesPostState[];
  /** Collection order of the three trees. Not sensitive — rides every transport. */
  workspaceRoots: SyncWorkspaceRootsPostState[];
  /** Who the workspace's work is by. Not sensitive; the server's alone to write. */
  people: SyncPeoplePostState[];
  folders: SyncFolderPostState[];
  requests: SyncRequestPostState[];
  requestCollections: SyncRequestCollectionPostState[];
  requestFolders: SyncRequestFolderPostState[];
  grpcRequests: SyncGrpcRequestPostState[];
  websocketRequests: SyncWebSocketRequestPostState[];
  mqttRequests: SyncMqttRequestPostState[];
  graphqlRequests: SyncGraphqlRequestPostState[];
  responseExamples: SyncResponseExamplePostState[];
  grpcResponseExamples: SyncGrpcResponseExamplePostState[];
  wsResponseExamples: SyncWsResponseExamplePostState[];
  mqttResponseExamples: SyncMqttResponseExamplePostState[];
  scriptPackages: SyncScriptPackagePostState[];
  specs: SyncSpecPostState[];
  mocks: SyncMockPostState[];
  templates: SyncTemplatePostState[];
  templateCollections: SyncTemplateCollectionPostState[];
  templateFolders: SyncTemplateFolderPostState[];
  liveVariables: SyncLiveVariablePostState[];
  liveWorkflows: SyncLiveWorkflowPostState[];
  /** Resolved live-workflow values (WS-C C6). Sensitive — redacted on
   *  transports crossing a trust zone; converges same-machine. */
  liveValues: SyncLiveValuePostState[];
  /** Offline-fallback host ranking (WS-C C14). Not sensitive — rides
   *  trust-zone-wide, never redacted. */
  liveFallbackPriority: SyncLiveFallbackPriorityPostState[];
  oauthBundles: SyncOAuthBundlePostState[];
  pauseMarkers: SyncPauseMarkersPostState[];
  layoutState: SyncLayoutStatePostState[];
  files: SyncFilesPostState[];
}

/**
 * Envelope-level valibot. Per-entity arrays stay as opaque `unknown[]`
 * at the boundary — the per-entity schemas already validate item
 * payloads when the seed mutators run. Doing it twice would be a
 * waste of CPU on a hot cold-start path and would couple this file
 * to every entity schema.
 */
export const WorkspaceSnapshotSchema = v.object({
  schemaVersion: v.pipe(v.number(), v.integer(), v.minValue(MIN_SNAPSHOT_SCHEMA_VERSION)),
  workspaceId: v.pipe(v.string(), v.minLength(1)),
  takenAtHlc: StateVectorSchema,
  rules: v.array(v.unknown()),
  environments: v.array(v.unknown()),
  collections: v.array(v.unknown()),
  workspaceVariables: v.array(v.unknown()),
  vault: v.array(v.unknown()),
  folders: v.array(v.unknown()),
  requests: v.array(v.unknown()),
  requestCollections: v.array(v.unknown()),
  requestFolders: v.array(v.unknown()),
  // Kinds added after the first snapshot cut — optional with an empty
  // default so a blob from an older sender (which omits them) still
  // parses; the receiver simply has nothing of those kinds to seed.
  grpcRequests: v.optional(v.array(v.unknown()), []),
  websocketRequests: v.optional(v.array(v.unknown()), []),
  mqttRequests: v.optional(v.array(v.unknown()), []),
  graphqlRequests: v.optional(v.array(v.unknown()), []),
  responseExamples: v.optional(v.array(v.unknown()), []),
  grpcResponseExamples: v.optional(v.array(v.unknown()), []),
  wsResponseExamples: v.optional(v.array(v.unknown()), []),
  mqttResponseExamples: v.optional(v.array(v.unknown()), []),
  scriptPackages: v.optional(v.array(v.unknown()), []),
  specs: v.optional(v.array(v.unknown()), []),
  mocks: v.optional(v.array(v.unknown()), []),
  trustedRoots: v.optional(v.array(v.unknown()), []),
  specRules: v.optional(v.array(v.unknown()), []),
  workspaceRoots: v.optional(v.array(v.unknown()), []),
  people: v.optional(v.array(v.unknown()), []),
  templates: v.array(v.unknown()),
  templateCollections: v.array(v.unknown()),
  templateFolders: v.array(v.unknown()),
  liveVariables: v.array(v.unknown()),
  liveWorkflows: v.array(v.unknown()),
  liveValues: v.array(v.unknown()),
  liveFallbackPriority: v.array(v.unknown()),
  oauthBundles: v.array(v.unknown()),
  pauseMarkers: v.array(v.unknown()),
  layoutState: v.array(v.unknown()),
  files: v.array(v.unknown()),
});
// NOTE: no `satisfies v.GenericSchema<WorkspaceSnapshot>` — the per-entity
// arrays are intentionally `unknown[]` at the transport boundary
// (item-level validation happens when the seed mutators run), which
// is incompatible with the typed array fields. Callers that need a
// typed value should cast after a successful parse.

export const SYNC_SNAPSHOT_TYPE = 'oh.sync.snapshot' as const;

/**
 * Wire message carrying a snapshot blob. Sender emits one after a
 * STATE_VECTOR exchange when the receiver is cold and the local
 * history exceeds the C6 threshold; receiver applies it before
 * processing the subsequent delta stream.
 */
export interface SyncSnapshotMessage {
  type: typeof SYNC_SNAPSHOT_TYPE;
  workspaceId: string;
  snapshot: WorkspaceSnapshot;
}

export const SyncSnapshotMessageSchema = v.object({
  type: v.literal(SYNC_SNAPSHOT_TYPE),
  workspaceId: v.pipe(v.string(), v.minLength(1)),
  snapshot: WorkspaceSnapshotSchema,
});

/**
 * Names of the keys in {@link WorkspaceSnapshot} that carry sensitive
 * entity post-states. Cross-host transports MUST strip these to empty
 * arrays before sending (§12.3 — vault + oauth-bundle are local-only
 * in v1). Listed as a constant so the producer + transport layers
 * don't drift.
 */
export const SENSITIVE_SNAPSHOT_KEYS = ['vault', 'oauthBundles', 'liveValues'] as const satisfies ReadonlyArray<
  keyof WorkspaceSnapshot
>;

export type SensitiveSnapshotKey = (typeof SENSITIVE_SNAPSHOT_KEYS)[number];

/**
 * Return a copy of `snapshot` with every {@link SENSITIVE_SNAPSHOT_KEYS}
 * array replaced by an empty array. Pure; the input is not mutated.
 *
 * Call sites: any transport that crosses a trust-zone boundary
 * (Phase D LAN daemon, Phase D WAN multi-user) before writing to the
 * socket. Within-process loopback and same-user-same-device paths can
 * skip this — the strip is about transport, not storage.
 */
export function redactSensitiveSnapshotKeys(snapshot: WorkspaceSnapshot): WorkspaceSnapshot {
  const out = { ...snapshot };
  for (const key of SENSITIVE_SNAPSHOT_KEYS) out[key] = [];
  return out;
}

/**
 * Snapshot keys carrying a *same-device-only* secret — the vault, whose
 * entries hold root secrets (TOTP seeds) that must never leave the
 * device. A strict subset of {@link SENSITIVE_SNAPSHOT_KEYS}: OAuth
 * bundles + live values are derived artifacts whose boundary is the
 * user's trust zone (paired devices, possibly LAN), not the device, so
 * they are NOT stripped here. Mirrors `isSameDeviceOnlyEntityType` in
 * `@openheaders/core/sync` at the snapshot-array granularity.
 */
export const SAME_DEVICE_ONLY_SNAPSHOT_KEYS = ['vault'] as const satisfies ReadonlyArray<keyof WorkspaceSnapshot>;

export type SameDeviceOnlySnapshotKey = (typeof SAME_DEVICE_ONLY_SNAPSHOT_KEYS)[number];

/**
 * Return a copy of `snapshot` with every {@link SAME_DEVICE_ONLY_SNAPSHOT_KEYS}
 * array replaced by an empty array. Pure; the input is not mutated.
 *
 * Call site: the state-vector catch-up responder, when the receiving
 * peer is off-device (non-loopback) — the WS-B reach gate. Unlike
 * {@link redactSensitiveSnapshotKeys} (cross-trust-zone, strips all
 * sensitive entities), this strips only the vault, so a paired LAN peer
 * still bootstraps derived OAuth/live values.
 */
export function redactSameDeviceOnlySnapshotKeys(snapshot: WorkspaceSnapshot): WorkspaceSnapshot {
  const out = { ...snapshot };
  for (const key of SAME_DEVICE_ONLY_SNAPSHOT_KEYS) out[key] = [];
  return out;
}

/**
 * Snapshot keys carrying *host-local* entity post-states — per-surface
 * UI state (the dock layout singleton) that only makes sense to the
 * host that wrote it. Not a secrecy boundary: an ownership one — a
 * peer bootstrapping from this snapshot must start with its own blank
 * layout, not inherit the sender's. Mirrors `isHostLocalEntityType` in
 * `@openheaders/core/sync` at the snapshot-array granularity.
 */
export const HOST_LOCAL_SNAPSHOT_KEYS = ['layoutState'] as const satisfies ReadonlyArray<keyof WorkspaceSnapshot>;

export type HostLocalSnapshotKey = (typeof HOST_LOCAL_SNAPSHOT_KEYS)[number];

/**
 * Return a copy of `snapshot` with every {@link HOST_LOCAL_SNAPSHOT_KEYS}
 * array replaced by an empty array. Pure; the input is not mutated.
 *
 * Call site: the state-vector catch-up responder, unconditionally on
 * the wire path — every peer, loopback included, keeps its own layout.
 * The local snapshot pipeline (workspace duplicate) is not a wire and
 * does not strip.
 */
export function redactHostLocalSnapshotKeys(snapshot: WorkspaceSnapshot): WorkspaceSnapshot {
  const out = { ...snapshot };
  for (const key of HOST_LOCAL_SNAPSHOT_KEYS) out[key] = [];
  return out;
}

/**
 * Snapshot keys carrying a record the server writes by itself — the
 * people record. Not a secrecy boundary: an authorship one. A host that
 * replays a snapshot as writes of its own must not replay these, since
 * no person's write to them is accepted. Mirrors `isServerAloneKind` in
 * `@openheaders/core/identity` at the snapshot-array granularity.
 */
export const SERVER_ALONE_SNAPSHOT_KEYS = ['people'] as const satisfies ReadonlyArray<keyof WorkspaceSnapshot>;

export type ServerAloneSnapshotKey = (typeof SERVER_ALONE_SNAPSHOT_KEYS)[number];

/**
 * Return a copy of `snapshot` with every {@link SERVER_ALONE_SNAPSHOT_KEYS}
 * array replaced by an empty array. Pure; the input is not mutated.
 *
 * Call sites: the public copy, and a workspace's duplicate. The wire
 * path does not call it: a joining host is sent the record as the
 * server wrote it.
 */
export function redactServerAloneSnapshotKeys(snapshot: WorkspaceSnapshot): WorkspaceSnapshot {
  const out = { ...snapshot };
  for (const key of SERVER_ALONE_SNAPSHOT_KEYS) out[key] = [];
  return out;
}
