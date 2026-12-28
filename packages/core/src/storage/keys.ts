/**
 * Typed key registry for the extension's persisted state.
 *
 * Every `chrome.storage.*` key the extension touches is declared here
 * with its payload type. Callers access storage exclusively through
 * `extensionStorage` and pass the key specs from this module — no raw
 * string literals, no untyped `result[KEY] as SomeType` casts.
 *
 * Namespaces:
 *   - `OH`       — global singletons (workspace list, active id,
 *                  view-mode, onboarding flag, etc.). Stable for the
 *                  install lifetime.
 *   - `UI`       — surface-local UI preferences that stay global
 *                  (not workspace-scoped by design).
 *   - `wsKeys()` — workspace-scoped key factory. Every field is
 *                  keyed under `oh.ws.<workspaceId>.*`.
 *
 * Session-only storage (e.g. `ruleStateObserver.snapshot`,
 * `tabTracker.tabsWithActiveRules`) is used exclusively by background
 * modules and declared in the respective module — not registered here.
 */

import type { ArrivalTrustRecord } from '../arrival-trust';
import type { KeptActs } from '../identity/acts/kept';
import type { BackendReach } from '../protocol';
import type { ScriptExecutionMode, ScriptSlotRecord } from '../scripts';
import type { TelemetryInstallContext } from '../telemetry/client';
import type { TelemetryInstallStateRecord } from '../telemetry/install-state';
import type {
  AuthConfig,
  AuthPoolEntry,
  BackendConnection,
  CliProvisionRecord,
  Collection,
  ContainerSettings,
  DaemonAuthToken,
  DaemonConfig,
  DaemonUserRecord,
  DeviceTrust,
  Environment,
  ExtensionWorkspace,
  GraphqlRequest,
  GrpcRequest,
  GrpcResponseExample,
  LiveFallbackPrioritySnapshot,
  LiveVariable,
  LiveWorkflow,
  LogEntry,
  Mock,
  MqttRequest,
  MqttResponseExample,
  Org,
  People,
  ProxyCaptureSettings,
  ProxyCaRecord,
  ProxyTrustChange,
  Request,
  ResponseExample,
  Rule,
  ScriptPackage,
  SecretManagerConnections,
  Spec,
  SpecRules,
  SyntheticIdentityRecord,
  SystemProxySettings,
  Template,
  TreeOrderRecord,
  TrustedRoots,
  Vault,
  ViewMode,
  WebSocketRequest,
  WorkspaceRoleAssignment,
  WorkspaceRoots,
  WorkspaceVariables,
  WsResponseExample,
} from '../types';
import type {
  ExecutionPlacesRecord,
  MockOtherDevicesRecord,
  PauseMarkersRecord,
  WorkflowNodePlacesRecord,
} from '../utils';

// ── Core key type ────────────────────────────────────────────────────

export type StorageArea = 'local' | 'sync' | 'session';

/**
 * Tagged specification for a single storage slot. The phantom `__value`
 * field carries the payload type through the type system — it is never
 * populated at runtime.
 *
 * `sensitive: true` marks slots that hold schema-marked sensitive content
 * (per the sync-engine design §12.1). Host-storage adapters that support
 * encryption-at-rest (Electron `safeStorage`, future keytar / KMS impls)
 * route reads + writes for these slots through their `SecretCipher` seam;
 * adapters without that capability persist them as plain JSON.
 *
 * The flag is a declarative property of the slot — auditing sensitivity
 * is local to the key definition, not a separate allowlist that drifts.
 */
export interface StorageKey<T> {
  readonly key: string;
  readonly area: StorageArea;
  readonly sensitive?: boolean;
  readonly __value?: T;
}

export interface StorageKeyOptions {
  area?: StorageArea;
  sensitive?: boolean;
}

export function storageKey<T>(key: string, area?: StorageArea, sensitive?: boolean): StorageKey<T>;
export function storageKey<T>(key: string, options: StorageKeyOptions): StorageKey<T>;
export function storageKey<T>(
  key: string,
  areaOrOptions: StorageArea | StorageKeyOptions = 'local',
  sensitive?: boolean,
): StorageKey<T> {
  if (typeof areaOrOptions === 'string') {
    return { key, area: areaOrOptions, sensitive: sensitive === true ? true : undefined };
  }
  return {
    key,
    area: areaOrOptions.area ?? 'local',
    sensitive: areaOrOptions.sensitive === true ? true : undefined,
  };
}

// ── UI-specific persisted shapes ─────────────────────────────────────
//
// Kept here (rather than inside the hooks that own them) so the
// storage schema lives in one place. Hooks import the types back
// from this module, not the other way around.

export interface PersistedPopupState {
  uiState?: {
    tableState?: {
      searchText?: string;
      sortMode?: string;
      filteredInfo?: Record<string, unknown>;
      sortedInfo?: Record<string, unknown>;
    };
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface PersistedTabSession<Tab = unknown> {
  tabs: Tab[];
  activeTabId: string | null;
}

/**
 * One restorable workbench terminal tab — identity only (numbered or
 * explicit title, and the command a titled tab types on first spawn).
 * Shell content never persists: a restored tab starts a fresh session
 * lazily when first attached.
 */
export interface PersistedTerminalTab {
  titleIndex: number;
  title?: string;
  runCommand?: string;
  /** Terminal profile this tab spawns with — resolved against the
   *  profiles setting at spawn time, so an edited profile applies on
   *  the next spawn and a deleted one falls back to the default. */
  profileId?: string;
}

export interface PersistedTerminalTabs {
  tabs: PersistedTerminalTab[];
  activeIndex: number;
}

export interface PersistedPanelLayout {
  /** Sidebar width as ratio of viewport width (0–1). */
  sidebarRatio: number;
  /** Inspector width as ratio of viewport width (0–1). */
  inspectorRatio: number;
  /** Bottom panel height as ratio of viewport height (0–1). */
  bottomRatio: number;
}

/**
 * Per-user org-binding preferences (the unified-oracle model §6.2).
 * `defaultNewWorkspaceOrgId` is the Org newly-created workspaces bind to;
 * when unset or stale the resolver falls back to the widest-reach Org.
 * Plain JSON — not security-sensitive.
 */
export interface OrgBindingPrefs {
  /** Org id new workspaces bind to; null = use the widest-reach Org. */
  defaultNewWorkspaceOrgId: string | null;
}

/**
 * One persisted row of `OH.joinedOrgs` — an Org consumed from another
 * backend, stamped with the {@link OH.backends} record it was consumed
 * from (the multi-backend plan §2 — Org provenance). The Org is the
 * routing key of the multi-backend model: every joined Org is
 * authoritative on exactly one backend.
 */
export interface JoinedOrgRecord {
  org: Org;
  /** `OH.backends` record id this Org was consumed from. */
  backendId: string;
}

/**
 * One persisted row of `OH.workspaceListDeliveries` — a workspace whose
 * `__global__` list-row history this hub has handed to a directory
 * principal in full (the workspace-list scope plan, Part 4). Keyed by
 * principal like the WRA rows beside it.
 */
export interface WorkspaceListDeliveryRecord {
  principalId: string;
  workspaceId: string;
}

/**
 * Reach tiers keyed per connection: `OH.backends` record ids for client
 * wires, {@link SELF_BACKEND_REACH_KEY} for the host's own server bind.
 */
export type BackendReachMap = Record<string, BackendReach>;

/**
 * `OH.backendReach` key for the host's OWN server-bind tier — tier zero
 * publishing how far it is reachable (the node ws-server writes it at
 * listen time). Not an `OH.backends` record id: the local engine is
 * never a registry entry.
 */
export const SELF_BACKEND_REACH_KEY = 'self';

/**
 * One persisted row of `OH.backendOrgConflicts` — a WELCOME refused
 * under the Org-uniqueness invariant (one Org, one backend). Keyed by
 * `(backendId, orgId)`; the writers live in
 * `@openheaders/core/backends` (`org-conflicts.ts`). `orgName` is
 * persisted because a refused Org never enters the identity snapshot;
 * `boundBackendId` stays an id — consumers resolve the provider's label
 * against the live registry at render time.
 */
export interface BackendOrgConflict {
  backendId: string;
  orgId: string;
  orgName: string;
  boundBackendId: string;
  /** ISO timestamp of the most recent refusal. */
  at: string;
}

/**
 * One persisted row of `OH.backendIdentityChanges` — the host behind a
 * connection record announced a different home Org than the one the
 * record was bound to (one record, one Org). Keyed by `backendId`; the
 * writers live in `@openheaders/core/backends` (`identity-changes.ts`).
 * Both Org names are persisted: the previous Org leaves the identity
 * snapshot with the replacement, and a refused Org never enters it.
 */
export interface BackendIdentityChange {
  backendId: string;
  previousOrgId: string;
  previousOrgName: string;
  nextOrgId: string;
  nextOrgName: string;
  /**
   * `replaced` — the join went through and the previous binding was
   * dropped (a trust-by-process wire); the row stays until dismissed.
   * `pending` — the join was refused and waits for the person to accept
   * the new identity (an authenticated wire); the row clears when the
   * record's next join succeeds.
   */
  resolution: 'replaced' | 'pending';
  /** ISO timestamp of the change. */
  at: string;
}

/**
 * One persisted row of `OH.workspaceTreeBindings` — a workspace bound
 * to an on-disk working tree on this Node host (the git-sync plan §4: the
 * workspace is the repo-bindable grain; the binding is HOST-LOCAL
 * config and never syncs). `rootDir` is an absolute path of the bound
 * folder; tree exclusivity itself is enforced by the `.oh/lock` file,
 * not by this registry.
 */
export interface WorkspaceTreeBindingRecord {
  workspaceId: string;
  rootDir: string;
  /**
   * The folder was opened as a workspace someone else made (an adopt),
   * not bound to one made on this host. Such a workspace arrives whole
   * and is trusted as a whole, so what its tree brings later is not
   * held collection by collection (`@openheaders/core/arrival-trust`).
   * Absent = bound to a workspace of this host's own.
   */
  adopted?: true;
  /**
   * Commit cadence for the git plane (the git-sync plan §3.2 / §6.5):
   * commit is an explicit act by default; every other value opts into
   * automation — `auto` on 2s batch quiescence, `on-blur` when focus
   * leaves the app, `every-Nm` on a wall-clock interval. All automated
   * commits pause while the user's own index is non-empty (§3.3).
   * Absent = `off`. Mirrors `WorkspaceTreeCommitCadence` in
   * `protocol/channels/workspace.ts`.
   */
  commitCadence?: 'off' | 'auto' | 'on-blur' | 'every-5m' | 'every-15m' | 'every-30m';
  /**
   * The explicit user setting behind `--no-verify` (the git-sync plan §3.3:
   * the engine never bypasses hooks on its own). Absent = false.
   */
  bypassHooks?: boolean;
  /**
   * Opt-in auto-push after every engine commit (the git-sync plan §3.2 /
   * §9: push is NEVER automatic except through this explicit toggle).
   * Absent = false.
   */
  autoPushOnCommit?: boolean;
  /**
   * The remote-head sha this engine last integrated (successful pull)
   * or produced (successful push), PER local branch — the §16
   * force-push watermark: on every fetch the runtime checks the
   * current branch's sha is still an ancestor of its remote head; a
   * rewrite raises the trichotomy dialog and holds pull/push until
   * resolved. Keyed by branch because each branch syncs against its
   * own upstream (the git-sync plan §6 — one active branch per binding, but
   * watermarks survive a switch-and-return). Absent until the first
   * sync on that branch.
   */
  syncedRemoteShas?: Record<string, string>;
}

export interface PersistedLocalFolder {
  /** Persisted format version for each `_folder.yaml` once the codec lands. */
  schemaVersion: number;
  uid: string;
  path: string;
  name: string;
  /** Ancestor script slots (request folders only) — see `FolderSchema`. */
  preRequestScript?: string;
  postResponseScript?: string;
  /** The session kinds' ancestor slots (request folders only) — see `FolderSchema`. */
  scripts?: ScriptSlotRecord;
  /** The auth pool (request folders only) — see `FolderSchema`. */
  auths?: AuthPoolEntry[];
  defaultAuthUid?: string;
  /** The pre-pool single default auth — read only, see `FolderSchema`. */
  auth?: AuthConfig;
  /** The inheritable request settings (request folders only) — see `FolderSchema`. */
  settings?: ContainerSettings;
}

/** See {@link OH.desktopWatchActivity}. */
export interface DesktopWatchActivity {
  /** Open desktop watch sessions across every telemetry plane. */
  sessions: number;
}

/** One tab's entry in {@link OH.tabGroupFeedback}. */
export interface TabGroupFeedbackEntry {
  /** The group the tab sat in before the reactor grouped it, or -1. */
  priorGroupId: number;
  /** The reactor-created group the tab was put in. */
  groupId: number;
}

// ── Global keys ──────────────────────────────────────────────────────

export const OH = {
  /** Full list of extension workspaces. */
  workspaces: storageKey<ExtensionWorkspace[]>('oh.workspaces'),
  /**
   * Runtime-Active workspace pointer — singular, browser-platform-bound.
   * The workspace whose rules are currently applied via DNR; read by
   * `dnr-manager`, `outgoing-ws-handler`, popup, side-panel, devpanel.
   * Distinct from {@link OH.preferencesDefaultWorkspace} (the user
   * preference for new-tab seed) — the two are independent storage
   * keys with independent gestures.
   */
  runtimeActive: storageKey<string>('oh.runtimeActive.active'),
  /**
   * Per-Org default workspace preference — `orgId → workspaceId`. The
   * Org is the top-level container; each Org keeps its own default (the
   * workspace an Org-switch lands on when that Org has no remembered
   * active workspace yet). A missing entry means "fall through to the
   * Org's first workspace." Independent of {@link OH.runtimeActive} and
   * {@link OH.orgActiveWorkspace}.
   */
  preferencesDefaultWorkspace: storageKey<Record<string, string>>('oh.preferences.defaultWorkspace'),
  /** Toolbar-action view mode (popup vs sidepanel). Synced across devices. */
  viewMode: storageKey<ViewMode>('oh.viewMode', 'sync'),
  /** User-scope settings dict (global — never per-workspace). */
  settingsUser: storageKey<Record<string, unknown>>('oh.settings.user'),
  /**
   * Live count of desktop watch sessions on this browser (the telemetry
   * stream hosts' lifecycle/storage/console watches). Written by the
   * service worker as sessions open and close; the popup's privacy
   * indicator reads it reactively. Ephemeral by nature — a stale
   * non-zero count left by a killed SW is corrected the moment the
   * hosts restart (they publish their empty state on install).
   */
  desktopWatchActivity: storageKey<DesktopWatchActivity>('oh.desktopWatchActivity'),
  /**
   * Tab-group feedback bookkeeping (the agent-traffic plan §4): tabId →
   * prior/current group for tabs the reactor grouped while a desktop
   * consumer observes them. chrome.storage-authoritative so a service-
   * worker restart mid-arm still restores the tab's prior grouping on
   * disarm.
   */
  tabGroupFeedback: storageKey<Record<string, TabGroupFeedbackEntry>>('oh.tabGroupFeedback'),
  /**
   * Product-telemetry install identity (the telemetry plan §4, amended
   * 2026-07-16): a random resettable id + mint date. Deleted whenever
   * the telemetry toggle goes off — off means no identity.
   */
  productTelemetryInstall: storageKey<TelemetryInstallContext>('oh.productTelemetry.install'),
  /**
   * The once-ever `first_run` sent-bit. Deliberately separate from the
   * identity record: it survives toggle-off wipes (a plain boolean, no
   * identity) so toggle cycles never inflate install counts.
   */
  productTelemetryFirstRunSent: storageKey<boolean>('oh.productTelemetry.firstRunSent'),
  /**
   * The install-state tracker's record (the telemetry v2 plan §3):
   * sent-bits, the activity bitmask, the tools used, the first import's
   * origin. Carries no identifier; wiped with the identity on toggle-off.
   */
  productTelemetryState: storageKey<TelemetryInstallStateRecord>('oh.productTelemetry.state'),
  /**
   * Observability ring-buffer snapshot. Capped at {@link DEFAULT_CAPACITY}
   * entries; persisted in full on each flush because a ring trimmed to
   * 500 structured records is still tiny. Global (not per-workspace)
   * so subsystem-level events during workspace switches aren't lost.
   */
  observabilityLog: storageKey<LogEntry[]>('oh.observability.log'),
  /**
   * Per-host daemon configuration record. Carries `hostInstallId` — the
   * seed for deterministic synthetic identity UUIDs
   * (the unified-oracle model §5.1). Minted once at first boot, persisted
   * here, never regenerated except on reinstall (§11 OQ1).
   *
   * `ensureDaemonConfig` (in `../identity`) is the host-neutral writer.
   */
  daemonConfig: storageKey<DaemonConfig>('oh.daemonConfig'),
  /**
   * Synthetic identity-row tuple materialized at host boot (User + Org +
   * UserIdentity + Session + OrgMembership + Principal + LocalAdmin per
   * the unified-oracle model §5.2). Persisted as one blob so a single
   * storage write satisfies the §5.2 "single transaction" requirement
   * even on backends without multi-row transactionality.
   *
   * `ensureSyntheticIdentity` (in `../identity`) is the host-neutral
   * writer; deterministic in `OH.daemonConfig.hostInstallId`.
   */
  syntheticIdentity: storageKey<SyntheticIdentityRecord>('oh.syntheticIdentity'),
  /**
   * Per-workspace `WorkspaceRoleAssignment` rows minted on every
   * workspace creation (the unified-oracle model §5.2 row 'WRA' / U1.8).
   * One owner-role row per (synthetic-principal, workspaceId); the list
   * is reconciled against the live workspace set by
   * `ensureWorkspaceRoleAssignments` (in `../identity`).
   */
  workspaceRoleAssignments: storageKey<WorkspaceRoleAssignment[]>('oh.workspaceRoleAssignments'),
  /**
   * The hub's delivered-row ledger (the workspace-list scope plan, Part
   * 4): one {@link WorkspaceListDeliveryRecord} per `(principal,
   * workspace)` pair whose full `__global__` row history a join has
   * streamed to that principal, written when the catch-up's SYNCED
   * frame goes out and cleared when the grant is revoked. The row-
   * filtered catch-up resumes from the peer's presented vector and
   * streams the full history only of granted workspaces this ledger
   * has not marked. Host-local vocabulary — never on a wire, never in
   * a mutation log, never in a snapshot. Not sensitive: ids only.
   */
  workspaceListDeliveries: storageKey<WorkspaceListDeliveryRecord[]>('oh.workspaceListDeliveries'),
  /**
   * Long-lived peer access tokens recognized by this daemon (U3.2,
   * the unified-oracle model §4.2 + the data-plane topologies design §11.4).
   * Consulted on every HELLO and every `/mcp` request, loopback and LAN
   * alike. Stores only SHA-256 hashes of high-entropy random secrets —
   * the raw secret is returned to the admin exactly once at mint time
   * and is never recoverable from this ledger. Deliberately NOT a
   * sensitive slot: the ledger is integrity data, not secret material,
   * and it must stay read/writable on hosts without a secret cipher
   * (the headless daemon) or pairing and token validation break.
   */
  daemonAuthTokens: storageKey<DaemonAuthToken[]>('oh.daemonAuthTokens'),
  /**
   * The CLI token this host last provisioned into `openheaders/cli.json`
   * (the Settings "Command-line access" flow). Re-provisioning rotates
   * that token — mint the replacement, write the file, revoke the id
   * remembered here — so the devices ledger never accumulates orphan
   * CLI rows. Holds only the ledger row's id, never secret material.
   */
  cliProvision: storageKey<CliProvisionRecord>('oh.cliProvision'),
  /**
   * The daemon's directory of daemon-local users (Phase 5 team tier).
   * Each record reuses the §5 identity rows (User + UserIdentity +
   * OrgMembership + Principal) anchored in the daemon's own Org; auth
   * tokens bind to a directory user via `DaemonAuthToken.userId`. The
   * operator's own identity stays in {@link OH.syntheticIdentity} and is
   * never duplicated here. Daemon-local by design (§5.6 — memberships
   * live on the daemons); never syncs. Not sensitive: names + membership
   * rows, no secret material, and it must stay writable on cipher-less
   * hosts (the headless daemon).
   */
  daemonUsers: storageKey<DaemonUserRecord[]>('oh.daemonUsers'),
  /**
   * Per-user org-binding preferences (the unified-oracle model §6.2 / U3.6)
   * — the two-personal-Orgs onboarding acknowledgement + the default Org
   * for newly-created workspaces. See {@link OrgBindingPrefs}.
   */
  orgBindingPrefs: storageKey<OrgBindingPrefs>('oh.orgBindingPrefs'),
  /**
   * Orgs this host joined by connecting to other backends (Phase U5.2 —
   * "consume-first join"). The handshake WELCOME carries the target
   * backend's home `Org`; `recordJoinedOrg` (in `../identity`) appends
   * it here as a {@link JoinedOrgRecord} stamped with the delivering
   * backend's {@link OH.backends} id, and
   * `refreshIdentitySnapshotFromHostStorage` folds the set into
   * `IdentitySnapshot.orgs` so `authorizedOrgIds` lets the joined
   * backend's workspaces sync down. The private home Org is NOT
   * stored here — it already rides {@link OH.syntheticIdentity}.
   */
  joinedOrgs: storageKey<JoinedOrgRecord[]>('oh.joinedOrgs'),
  /**
   * Registry of back-ends this app instance has joined
   * (the multi-backend plan §2). Ordered records; the Phase-1 cap-1
   * adapter reads entry #0 as "the" backend until the N-socket
   * connection plane lands. The local host engine is tier zero and is
   * never stored here. Sensitive: each record carries its per-backend
   * paired token.
   */
  backends: storageKey<BackendConnection[]>('oh.backends', { sensitive: true }),
  /**
   * The web tab's paired daemon access token. The tab has exactly one
   * backend — the daemon that served it (`wss://<location.host>`) — so
   * a single origin-scoped slot replaces the {@link OH.backends}
   * registry there. Deliberately NOT a sensitive slot: the web host has
   * no at-rest cipher (sensitive slots refuse writes), and the token
   * lives in the same origin-scoped IDB the daemon's own data already
   * occupies — the tab's trust boundary IS the origin.
   */
  webBackendToken: storageKey<string>('oh.webBackendToken'),
  /**
   * Per-Org remembered active workspace — `orgId → workspaceId` (Phase
   * U5.9, the org switcher). Each Org keeps its own last-active
   * workspace; switching the active Org restores its entry here so the
   * user lands back where they left off. Stamped by the workspace store
   * on every active-pointer flip. The *globally* active workspace stays
   * {@link OH.runtimeActive}; the active Org is derived from its
   * workspace's `orgId` — never stored as a separate pointer.
   */
  orgActiveWorkspace: storageKey<Record<string, string>>('oh.orgActiveWorkspace'),
  /**
   * Reach tiers, keyed per connection ({@link BackendReachMap}): one
   * entry per connected backend record (from its handshake WELCOME) plus
   * the host's own server-bind tier under {@link SELF_BACKEND_REACH_KEY}.
   * Live connection state, not a preference — each wire's entry clears
   * on its disconnect and the whole slot resets at SW init. Renderer
   * surfaces read it (via `useBackendReach`) to render accurate "extend
   * your reach" guidance and home-Org host hints; the writers live in
   * `@openheaders/core/backends` (`reach.ts`).
   */
  backendReach: storageKey<BackendReachMap>('oh.backendReach'),
  /**
   * The connected backends that run mocks, by `OH.backends` record id —
   * each said so on its handshake WELCOME. Live connection state, as
   * {@link OH.backendReach} is: a wire's entry clears on its disconnect
   * and the whole slot resets at SW init. A surface offers a place for
   * a mock only where its entry stands; the writers live in
   * `@openheaders/core/backends` (`mock-places.ts`).
   */
  backendMockPlaces: storageKey<Record<string, true>>('oh.backendMockPlaces'),
  /**
   * What each connected backend said of its one address for mocks, keyed
   * by backend record id: the address, or `null` where it runs mocks and
   * states none. Live connection state, as {@link OH.backendMockPlaces}
   * is; the writers live in `@openheaders/core/backends`
   * (`mock-addresses.ts`).
   */
  backendMockAddresses: storageKey<Record<string, string | null>>('oh.backendMockAddresses'),
  /**
   * A server's secret for the paths of its mocks (base64) — what the
   * eight letters a mock's address ends in are worked out under, with
   * the workspace and the mock. Made once and kept, so an address is
   * the same after a restart and rides the server's backup. Not a
   * sensitive slot: it must stay readable on a host with no cipher, and
   * it opens nothing by itself — an address is what a caller is given.
   */
  mockPathSecret: storageKey<string>('oh.mockPathSecret'),
  /**
   * Durable Org-conflict rows ({@link BackendOrgConflict}) — WELCOMEs
   * refused because the claimed Org is bound to another backend. One row
   * per `(backendId, orgId)`; written on refusal, cleared on that
   * backend's later successful claim, pruned on record removal. Rendered
   * by the connections list under the refused backend's row.
   */
  backendOrgConflicts: storageKey<BackendOrgConflict[]>('oh.backendOrgConflicts'),
  /**
   * Durable identity-change rows ({@link BackendIdentityChange}) — a
   * record whose host announced a different home Org than the one it
   * was bound to. One row per `backendId`; written by the handshake
   * (replaced on a trust-by-process wire, pending on an authenticated
   * one), a pending row cleared by the record's next successful join,
   * a replaced row cleared by the person's dismissal, both pruned on
   * record removal. Rendered by the connections list under the row.
   */
  backendIdentityChanges: storageKey<BackendIdentityChange[]>('oh.backendIdentityChanges'),
  /**
   * What each backend's server last told this host the person may do
   * ({@link KeptActs}), by the id of the wire that delivered it — an
   * `OH.backends` record id, or the web tab's one fixed id. Durable: the
   * server's last word stands across a disconnect and a restart, a whole
   * message replaces an entry, a WELCOME that does not say the server
   * tells acts clears it, and removing the record drops it. Names no
   * person and no role. The writers live in `@openheaders/core/backends`
   * (`acts.ts`).
   */
  backendActs: storageKey<Record<string, KeptActs>>('oh.backendActs'),
  /**
   * Whether each backend's server serves a published copy to anyone
   * with its link, by the id of the wire whose handshake WELCOME said it
   * — on or off. Durable, as {@link OH.backendActs} is: the word stands
   * across a disconnect and a restart, a WELCOME that does not say it
   * clears the entry, and removing the record drops it. The writer lives
   * in `@openheaders/core/backends` (`public-copies.ts`).
   */
  backendPublicCopies: storageKey<Record<string, boolean>>('oh.backendPublicCopies'),
  /**
   * Per-workspace script execution mode — `workspaceId → 'safe' |
   * 'developer'`. Deliberately a HOST-LOCAL global slot (not a
   * workspace-scoped synced key): the mode is a trust decision about
   * THIS device's runtime, and a synced workspace must never be able to
   * carry Developer mode onto another machine. Absent entries read as
   * `'safe'` via `readScriptExecutionMode` in `../scripts`.
   */
  scriptExecutionModes: storageKey<Record<string, ScriptExecutionMode>>('oh.scriptExecutionModes'),
  /**
   * System-plane proxy settings for THIS device
   * (the request-engine proxy design) — how this machine's egress
   * reaches the network: Off / System / Manual / PAC. Host-local by
   * design (the vault posture): machine state, never workspace data,
   * never synced. Absent reads as the tier default (System on the
   * desktop). Not sensitive — the manual credential is a vault entry
   * NAME; the value stays in the vault.
   */
  systemProxy: storageKey<SystemProxySettings>('oh.systemProxy'),
  /**
   * Certificates THIS device pins beside the workspace trust list —
   * self-signed localhost, a staging box (the Trusted Roots plan, device
   * scope). Host-local by design (the system-proxy posture): machine
   * state, never workspace data, never synced, never exported. Public
   * material, not sensitive.
   */
  deviceTrust: storageKey<DeviceTrust>('oh.deviceTrust'),
  /**
   * This device's secret-manager connections (the Secret Providers
   * plan): where each external manager is and as whom it is reached —
   * an account name, a profile and region, a vault URL, a server and
   * auth method. Never a credential value. Host-local like the pins
   * above: machine posture, never synced, never exported; the vault
   * rows that reference a connection by id are the workspace side.
   */
  secretManagerConnections: storageKey<SecretManagerConnections>('oh.secretManagerConnections'),
  /**
   * The proxy plane's per-machine CA (the proxy-security design §2.1/§2.2) —
   * cert PEM + private key, minted on this machine at first trust and
   * never shipped, shared, or transmitted. Sensitive: the slot rides
   * the host's `SecretCipher` seam, and on cipher-less hosts sensitive
   * writes are refused — a CA key is never persisted in plaintext. The
   * key never crosses the renderer or an RPC response; surfaces see
   * only the derived public projection (`ProxyCaPublicInfo`).
   */
  proxyCa: storageKey<ProxyCaRecord>('oh.proxyCa', { sensitive: true }),
  /**
   * Capture-proxy settings on this host (the proxy plan Phase 2) — the
   * bind-port preference and the §2.4 decrypt-scope list. Host-local by
   * design; not sensitive (host patterns + a port, no secret material).
   */
  proxyCaptureSettings: storageKey<ProxyCaptureSettings>('oh.proxyCaptureSettings'),
  /**
   * Durable "what we changed" rows for the proxy CA's trust-store
   * installs (the proxy-security design §2.5) — one row per concrete store the
   * CA went into, written BEFORE the install runs so a crash can never
   * orphan trust the record doesn't know about. Teardown undoes exactly
   * these rows and drops each on verified removal. Not sensitive:
   * store refs + fingerprints, no secret material.
   */
  proxyTrustChanges: storageKey<ProxyTrustChange[]>('oh.proxyTrustChanges'),
  /**
   * Workspace ↔ working-tree bindings on this Node host
   * ({@link WorkspaceTreeBindingRecord}). Host-local by design — a
   * binding is a statement about THIS machine's filesystem; peers and
   * clients of the workspace never see it (they consume tree-borne
   * changes as ordinary inbound mutations). Written by the
   * workspace-tree runtime's bind/unbind gestures.
   */
  workspaceTreeBindings: storageKey<WorkspaceTreeBindingRecord[]>('oh.workspaceTreeBindings'),
} as const;

// ── UI-global keys (not workspace-scoped by design) ─────────────────

export const UI = {
  /** Popup filter/sort UI state. Kept global because it's a per-user view pref. */
  popupState: storageKey<PersistedPopupState>('popupState'),
  /** Workbench terminal tab identities (machine-level, not workspace-
   *  scoped — the tabs are shells on this machine). */
  terminalTabs: storageKey<PersistedTerminalTabs>('terminalTabs'),
  /** Section → open (`true`) or shut, for the sections of the workflow view's panel whose caret was pressed
   *  on this device (the workflow runs plan). One view pref for every workflow and every step; a section
   *  with no entry follows its own default. */
  workflowSectionFolds: storageKey<Record<string, boolean>>('workflowSectionFolds'),
} as const;

// ── Workspace-scoped keys ────────────────────────────────────────────

export interface WorkspaceKeys {
  rules: StorageKey<Rule[]>;
  collections: StorageKey<Collection[]>;
  folders: StorageKey<PersistedLocalFolder[]>;
  requests: StorageKey<Request[]>;
  grpcRequests: StorageKey<GrpcRequest[]>;
  websocketRequests: StorageKey<WebSocketRequest[]>;
  mqttRequests: StorageKey<MqttRequest[]>;
  graphqlRequests: StorageKey<GraphqlRequest[]>;
  requestCollections: StorageKey<Collection[]>;
  requestFolders: StorageKey<PersistedLocalFolder[]>;
  templates: StorageKey<Template[]>;
  templateCollections: StorageKey<Collection[]>;
  templateFolders: StorageKey<PersistedLocalFolder[]>;
  environments: StorageKey<Environment[]>;
  activeEnvironmentId: StorageKey<string | null>;
  defaultEnvironmentId: StorageKey<string | null>;
  workspaceVars: StorageKey<WorkspaceVariables>;
  vault: StorageKey<Vault>;
  trustedRoots: StorageKey<TrustedRoots>;
  /** The workspace's rules file — the spec-rules singleton's projection; absent where the workspace has none. */
  specRules: StorageKey<SpecRules>;
  /** Who the workspace's work is by — the people singleton's projection. */
  people: StorageKey<People>;
  /** Collection order of the three trees — the workspace-roots singleton's projection. */
  workspaceRoots: StorageKey<WorkspaceRoots>;
  /** Child order of every container of the three trees — the sets' projection, read back at restart. */
  treeOrder: StorageKey<TreeOrderRecord>;
  pauseMarkers: StorageKey<PauseMarkersRecord>;
  /** Request uid → the execution place saved on THIS device (the Execution Place plan); absent = Automatic. */
  executionPlaces: StorageKey<ExecutionPlacesRecord>;
  /** Mock uid → `true` where THIS device starts it for the devices on its network too (the mocks plan); absent = this computer alone. */
  mockOtherDevices: StorageKey<MockOtherDevicesRecord>;
  /** Workflow uid → its steps' places on the graph on THIS device (the workflow runs plan); absent = computed. */
  workflowNodePlaces: StorageKey<WorkflowNodePlacesRecord>;
  tabSession: StorageKey<PersistedTabSession>;
  panelLayout: StorageKey<PersistedPanelLayout>;
  /** R2a — taste-scoped workspace settings. Always reads from the global active workspace. */
  settingsWorkspaceTaste: StorageKey<Record<string, unknown>>;
  /** R2b — behavioral-scoped workspace settings. Reads via the per-tab seam in MWPT per-tab mode. */
  settingsWorkspaceBehavioral: StorageKey<Record<string, unknown>>;
  /**
   * Ring of recent import reports (curl / HAR / Postman / Insomnia /
   * OpenAPI) for this workspace. Per ARCHITECTURE.md §23 every import
   * emits a structured report; we persist the last N (default 50) so
   * the user can audit drops + transforms long after the import and
   * so the re-import-diff flow has a prior snapshot to compare to.
   * Opaque at storage layer — shape is `ImportReport[]` from core.
   */
  importReports: StorageKey<unknown[]>;
  /**
   * OAuth 2.0 token store (ARCHITECTURE §18). Map of credentialRef →
   * `OAuth2TokenBundle`. Opaque at storage layer — shape lives in
   * `@openheaders/core/oauth`. Per-workspace so a workspace delete
   * drops its OAuth material alongside environments + files.
   */
  oauth: StorageKey<unknown>;
  /**
   * Live Workflow definitions (see the live-variables plan).
   * Refreshable multi-step data sources — each workflow owns its
   * steps + refresh schedule; the workflow-run cache lives under
   * {@link liveCache}.
   */
  liveWorkflows: StorageKey<LiveWorkflow[]>;
  /**
   * Live Variable definitions — `{{live.<name>}}` bindings. Thin
   * namespace projections referencing one workflow step capture.
   */
  liveVariables: StorageKey<LiveVariable[]>;
  /**
   * Script packages — named, reusable script modules loaded from
   * pre-request / post-response scripts via `oh.require('<name>')`.
   */
  scriptPackages: StorageKey<ScriptPackage[]>;
  /**
   * Response examples — frozen request/response exchange snapshots
   * saved under a request via "Save Response".
   */
  responseExamples: StorageKey<ResponseExample[]>;
  /**
   * gRPC response examples — captured gRPC exchange snapshots saved
   * under a GrpcRequest via "Save Response" (the `responseExamples`
   * sibling for the gRPC entity family).
   */
  grpcResponseExamples: StorageKey<GrpcResponseExample[]>;
  /**
   * WebSocket response examples — captured session snapshots saved
   * under a WebSocketRequest via "Save Response" (the
   * `responseExamples` sibling for the WebSocket entity family).
   */
  wsResponseExamples: StorageKey<WsResponseExample[]>;
  /**
   * MQTT response examples — captured session snapshots saved under an
   * MqttRequest via "Save Response" (the `responseExamples` sibling
   * for the MQTT entity family).
   */
  mqttResponseExamples: StorageKey<MqttResponseExample[]>;
  /**
   * Specs — first-class API specification documents (name + verbatim
   * source-file set) a collection can be generated from.
   */
  specs: StorageKey<Spec[]>;
  /**
   * Mocks — an address a request can dial, answered by the user's own
   * routes. The stored mock; a running one is the place's copy.
   */
  mocks: StorageKey<Mock[]>;
  /**
   * Live workflow-run cache. Blob keyed by `(workflowUid, environmentId)`
   * holds the most recent extraction per workflow per active env.
   * Opaque at storage layer — shape in `live-cache-store.ts`.
   * Ephemeral: never committed to git, purged on workspace delete.
   */
  liveCache: StorageKey<unknown>;
  /**
   * Offline-fallback host ranking (WS-C C14). The synced set of
   * `Principal.id`s eligible to become the single offline fallback runner
   * for an exclusive Live Workflow, ordered by user-assigned rank. The
   * scheduler's offline election reads the *frozen, last-synced* copy from
   * here. Not sensitive — members carry only identity hashes. Ephemeral:
   * never committed to git, purged on workspace delete.
   */
  liveFallbackPriority: StorageKey<LiveFallbackPrioritySnapshot>;
  /**
   * Recently-inserted `{{scope.name}}` references from the TemplateInput
   * autocomplete popover. LRU-capped at 8 per workspace; surfaced at the
   * top of the suggestion list when the user opens the popover with an
   * empty query. Opaque at storage layer — shape is `VariableRecents`
   * from `workbench/components/template-input/recents.ts`.
   * Ephemeral: never committed to git, purged on workspace delete.
   */
  variableRecents: StorageKey<unknown>;
  /**
   * Retired: the uids an earlier build's sidebar marked "scripts" after
   * an import. Nothing reads or writes it; it is named so a removed
   * workspace's purge takes what that build left.
   */
  requestScriptsReviewPending: StorageKey<string[]>;
  /**
   * What THIS device holds back of the workspace until the person there
   * trusts it — see `ArrivalTrustRecord`. Never synced, never in a tree
   * file or an export; purged on workspace delete. Read through
   * `readArrivalTrustRecord`: absent holds nothing.
   */
  arrivalTrust: StorageKey<ArrivalTrustRecord>;
  /**
   * Per-entity YAML snapshots from the most recent workspace import,
   * keyed by entity uid. Singletons live under
   * `__singleton.workspaceVars__` and `__singleton.vault__`.
   *
   * Consumed by the import preview's merge editor: when the next
   * import surfaces a collision on a uid present here, the snapshot
   * acts as the common ancestor (3-pane merge against the version we
   * last brought in vs. the new incoming vs. the local edits the user
   * has made since). Without this, every collision falls back to a
   * 2-pane diff per the merge-conflict-editor plan §7.
   *
   * Snapshots are written by `importWorkspace` after a successful
   * `setMany`. Skipped plan entries don't update their snapshot —
   * they keep whatever the prior import left.
   */
  lastImportedSnapshots: StorageKey<Record<string, string>>;
  /** Per-collection environment overrides: collectionId → envId (null = "No environment"). */
  collectionEnvOverrides: StorageKey<Record<string, string | null>>;
  /**
   * Last environment the user manually picked. Used only when the
   * `general.collectionEnvAutoSwitch` setting is `'apply-defaults'` —
   * the active env defers to this "base" whenever the current
   * collection has no default of its own.
   */
  manualEnvId: StorageKey<string | null>;
}

/**
 * Authoritative "is this key sensitive?" predicate, derived once from
 * the {@link wsKeys} factory by walking its output with a placeholder
 * workspace id and converting each `sensitive: true` entry into a regex
 * pattern. Wire-level adapters (the host-storage dispatcher in
 * `@openheaders/oracle/host-storage`) use this so the renderer can't
 * downgrade a sensitive slot by claiming it isn't.
 *
 * If a new sensitive slot is added to {@link WorkspaceKeys} or the
 * {@link OH}/{@link UI} namespaces, no code change is needed here —
 * the regex set re-derives on first call.
 */
let cachedSensitivePatterns: RegExp[] | null = null;
function getSensitiveKeyPatterns(): RegExp[] {
  if (cachedSensitivePatterns) return cachedSensitivePatterns;
  const patterns: RegExp[] = [];
  const escapeRegExp = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const PLACEHOLDER = '__oh_sensitive_probe__';
  const collectFlat = (specs: Record<string, unknown>): void => {
    for (const spec of Object.values(specs)) {
      if (spec && typeof spec === 'object' && (spec as StorageKey<unknown>).sensitive === true) {
        const key = (spec as StorageKey<unknown>).key;
        patterns.push(new RegExp(`^${escapeRegExp(key)}$`));
      }
    }
  };
  const collectWs = (specs: Record<string, unknown>): void => {
    for (const spec of Object.values(specs)) {
      if (spec && typeof spec === 'object' && (spec as StorageKey<unknown>).sensitive === true) {
        const key = (spec as StorageKey<unknown>).key;
        const pattern = key.split(PLACEHOLDER).map(escapeRegExp).join('[^.]+');
        patterns.push(new RegExp(`^${pattern}$`));
      }
    }
  };
  collectFlat(OH as unknown as Record<string, unknown>);
  collectFlat(UI as unknown as Record<string, unknown>);
  collectWs(wsKeys(PLACEHOLDER) as unknown as Record<string, unknown>);
  cachedSensitivePatterns = patterns;
  return patterns;
}

export function isSensitiveKey(key: string): boolean {
  return getSensitiveKeyPatterns().some((re) => re.test(key));
}

export function wsKeys(workspaceId: string): WorkspaceKeys {
  const p = `oh.ws.${workspaceId}`;
  return {
    rules: storageKey<Rule[]>(`${p}.rules`),
    collections: storageKey<Collection[]>(`${p}.collections`),
    folders: storageKey<PersistedLocalFolder[]>(`${p}.folders`),
    requests: storageKey<Request[]>(`${p}.requests`),
    grpcRequests: storageKey<GrpcRequest[]>(`${p}.grpcRequests`),
    websocketRequests: storageKey<WebSocketRequest[]>(`${p}.websocketRequests`),
    mqttRequests: storageKey<MqttRequest[]>(`${p}.mqttRequests`),
    graphqlRequests: storageKey<GraphqlRequest[]>(`${p}.graphqlRequests`),
    requestCollections: storageKey<Collection[]>(`${p}.requestCollections`),
    requestFolders: storageKey<PersistedLocalFolder[]>(`${p}.requestFolders`),
    templates: storageKey<Template[]>(`${p}.templates`),
    templateCollections: storageKey<Collection[]>(`${p}.templateCollections`),
    templateFolders: storageKey<PersistedLocalFolder[]>(`${p}.templateFolders`),
    environments: storageKey<Environment[]>(`${p}.environments`),
    activeEnvironmentId: storageKey<string | null>(`${p}.activeEnvironmentId`),
    defaultEnvironmentId: storageKey<string | null>(`${p}.defaultEnvironmentId`),
    workspaceVars: storageKey<WorkspaceVariables>(`${p}.workspaceVars`),
    vault: storageKey<Vault>(`${p}.vault`, { sensitive: true }),
    trustedRoots: storageKey<TrustedRoots>(`${p}.trustedRoots`),
    specRules: storageKey<SpecRules>(`${p}.specRules`),
    people: storageKey<People>(`${p}.people`),
    workspaceRoots: storageKey<WorkspaceRoots>(`${p}.workspaceRoots`),
    treeOrder: storageKey<TreeOrderRecord>(`${p}.treeOrder`),
    pauseMarkers: storageKey<PauseMarkersRecord>(`${p}.pauseMarkers`),
    executionPlaces: storageKey<ExecutionPlacesRecord>(`${p}.executionPlaces`),
    mockOtherDevices: storageKey<MockOtherDevicesRecord>(`${p}.mockOtherDevices`),
    workflowNodePlaces: storageKey<WorkflowNodePlacesRecord>(`${p}.workflowNodePlaces`),
    tabSession: storageKey<PersistedTabSession>(`${p}.tabSession`),
    panelLayout: storageKey<PersistedPanelLayout>(`${p}.panelLayout`),
    settingsWorkspaceTaste: storageKey<Record<string, unknown>>(`${p}.settings.workspaceTaste`),
    settingsWorkspaceBehavioral: storageKey<Record<string, unknown>>(`${p}.settings.workspaceBehavioral`),
    importReports: storageKey<unknown[]>(`${p}.importReports`),
    oauth: storageKey<unknown>(`${p}.oauth`, { sensitive: true }),
    liveWorkflows: storageKey<LiveWorkflow[]>(`${p}.liveWorkflows`),
    liveVariables: storageKey<LiveVariable[]>(`${p}.liveVariables`),
    scriptPackages: storageKey<ScriptPackage[]>(`${p}.scriptPackages`),
    responseExamples: storageKey<ResponseExample[]>(`${p}.responseExamples`),
    grpcResponseExamples: storageKey<GrpcResponseExample[]>(`${p}.grpcResponseExamples`),
    wsResponseExamples: storageKey<WsResponseExample[]>(`${p}.wsResponseExamples`),
    mqttResponseExamples: storageKey<MqttResponseExample[]>(`${p}.mqttResponseExamples`),
    specs: storageKey<Spec[]>(`${p}.specs`),
    mocks: storageKey<Mock[]>(`${p}.mocks`),
    liveCache: storageKey<unknown>(`${p}.liveCache`),
    liveFallbackPriority: storageKey<LiveFallbackPrioritySnapshot>(`${p}.liveFallbackPriority`),
    variableRecents: storageKey<unknown>(`${p}.variableRecents`),
    requestScriptsReviewPending: storageKey<string[]>(`${p}.requestScriptsReviewPending`),
    arrivalTrust: storageKey<ArrivalTrustRecord>(`${p}.arrivalTrust`),
    lastImportedSnapshots: storageKey<Record<string, string>>(`${p}.lastImportedSnapshots`),
    collectionEnvOverrides: storageKey<Record<string, string | null>>(`${p}.collectionEnvOverrides`),
    manualEnvId: storageKey<string | null>(`${p}.manualEnvId`),
  };
}
