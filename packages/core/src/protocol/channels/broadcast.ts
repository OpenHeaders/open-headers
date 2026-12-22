/**
 * Broadcast contract — fire-and-forget pushes from the host reactor to
 * every open UI surface. Consumers subscribe via
 * `bridge.subscribe(type, handler)`; "no listeners" is not an error.
 */

import type { FileRef } from '../../files';
import type { PostmanPullEvent } from '../../import/api-pull/types';
import type { LicenseSnapshot } from '../../licensing';
import type { OAuth2DeviceState } from '../../oauth';
import type { SecretBrokerKind } from '../../secret-providers/types';
import type { ActivityEntry, MutationEnvelope, MutatorOutcome } from '../../sync';
import type {
  BackendSyncStatusSnapshot,
  LiveVariable,
  LiveWorkflow,
  Request,
  Rule,
  StatusSnapshot,
  Template,
} from '../../types';
import type { WorkspaceIntent } from '../../workspace-intent';
import type { AwarenessState } from '../awareness-bridge';
import type { DelegatedSocketEvent } from '../delegated-sockets';
import type { CompanionRevealTarget } from '../messages';
import type {
  SyncCollectionPostState,
  SyncEnvironmentPostState,
  SyncExtensionWorkspacePostState,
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
  SyncNotAcceptedPostState,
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
} from '../sync-bridge';
import type { WorkspaceSnapshot } from './common';
import type { EnvironmentsSnapshot } from './environments';
import type { LiveWorkflowRunEventWire, LiveWorkflowStepSignalWire } from './live';
import type { MockCallsChangedWire } from './mock';
import type { PackageSwitchState } from './package-switch';
import type { GrpcStreamEventWire, MqttStreamEventWire, RequestStreamEventWire, WsStreamEventWire } from './requests';
import type { SecretsStorageState } from './secrets';
import type { AppUpdateState } from './updates';
import type { WorkspaceTreeGitStatusWire } from './workspace';

/** Which storage type a `storageInvalidated` push says went stale. */
export type StorageInvalidationKind = 'indexeddb' | 'cachestorage';

/**
 * Broadcast contract: map of message-type → payload shape (without `type`).
 *
 * Consumers subscribe via `bridge.subscribe(type, handler)`. The SW broadcasts
 * via `bridge.broadcast(type, payload)` — fire-and-forget; "no listeners"
 * is not an error.
 */
export interface BridgeBroadcastContract {
  rulesUpdated: { rules: Rule[]; timestamp?: number };
  templatesUpdated: { templates: Template[] };
  requestsUpdated: { requests: Request[] };
  connectionStatus: { connected: boolean };
  trackedUrlsUpdated: { tabId?: number };
  /** What a site’s service worker did to a tab’s rules changed; the panel asks again. */
  siteWorkerStateChanged: { tabId: number };
  /**
   * Storage tool window: a CDP-attached tab's tracked storage changed
   * (`Storage.indexedDB*Updated` / `Storage.cacheStorage*Updated`).
   * Invalidation only — `kind` says WHAT went stale; the panel refetches
   * through the same read RPCs it polls with.
   */
  storageInvalidated: { tabId: number; kind: StorageInvalidationKind };
  /**
   * This device's pinned-certificate list changed (a trust-on-failure
   * pin, a settings add or remove). Invalidation only — readers refetch
   * through `oh.deviceTrust.list`.
   */
  deviceTrustChanged: { count: number };
  /**
   * This device's secret-manager connection list changed (a settings
   * add, update or remove). Invalidation only — readers refetch through
   * `oh.secretManager.list`.
   */
  secretManagerConnectionsChanged: { count: number };
  /**
   * Who answers this surface's secret-manager calls changed — the
   * desktop app's wire opened or closed under a browser host. The
   * connections list and every standing chip refetch; the compile's
   * strip and re-ask ride the same event service-worker side.
   */
  secretManagerBrokerChanged: { broker: SecretBrokerKind };
  /**
   * Fires on any workspace list mutation (create/rename/delete/reorder)
   * AND on active-workspace switch. UI surfaces re-read rules, templates,
   * environments, and pause markers on this event — one atomic refetch
   * instead of four separate broadcasts.
   */
  workspaceChanged: WorkspaceSnapshot;
  /**
   * A consumed workspace was evicted by host-local state surgery
   * (`workspace-eviction.ts` — a backend Discard, or a server
   * revoke/leave retraction). The eviction deliberately mints no
   * mutation envelope (a tombstone's HLC would poison the re-join
   * state vector), so no `syncBroadcast` fires for it — renderer
   * workspace mirrors drop the workspace on this signal instead.
   * Hosts wire the oracle's `broadcastWorkspaceEvicted` hook here.
   */
  workspaceEvicted: { workspaceId: string };
  /**
   * A scope's engine was re-made in place from its log — writes were
   * taken out of the log and the store folded again. Like an eviction,
   * a re-make mints no envelope, so no `syncBroadcast` says what
   * changed: every renderer mirror of that scope reads its snapshot
   * again and holds exactly what it returns. `workspaceId` is a
   * workspace's id or the global scope's. Hosts wire the oracle's
   * `broadcastScopeRemade` hook here.
   */
  scopeRemade: { workspaceId: string };
  /**
   * Fires on any environment / workspace-variables / vault / active-env
   * mutation in the active workspace. Carries the full 4-scope snapshot
   * so `useEnvironments` stays in lockstep without per-field broadcasts.
   */
  environmentsChanged: EnvironmentsSnapshot;
  /**
   * Fires whenever the observability log records or clears entries.
   * Payload carries the current size only — full entry reads happen
   * via the `getObservabilityLog` RPC so we don't push the buffer
   * on every record.
   */
  observabilityLogUpdated: { size: number };
  /**
   * Fires on every Status snapshot change — a subsystem reported a new
   * state, or the snapshot was cleared. Payload is the full snapshot so
   * listeners don't have to re-query after each event.
   */
  statusUpdated: StatusSnapshot;
  /**
   * Traffic tap invalidation: an armed source or capture session
   * changed state (arm, disarm, idle expiry, capture start/stop/seal).
   * Invalidation only, like `storageInvalidated` — the Traffic Monitor
   * refetches through the same `oh.daemon.traffic.status` /
   * `oh.daemon.traffic.capture.status` RPCs it reads at mount, so the
   * armed/recording indicators converge instantly instead of on a poll.
   */
  trafficStatusChanged: Record<string, never>;
  /**
   * Fires whenever the host's license slot re-evaluates to a different
   * entitlement snapshot — install/remove, an external file change, or
   * a validity/grace boundary crossing. Payload is the full snapshot;
   * the `oh.daemon.license.status` RPC answers the same shape on
   * demand.
   */
  licenseUpdated: LicenseSnapshot;
  /**
   * Fires on every per-backend `sync` slot change (report or drop) —
   * the connections-list row dots' feed. Payload is the full slot map
   * so listeners never have to re-query; the worst-of roll-up still
   * arrives via `statusUpdated`.
   */
  backendSyncStatusUpdated: BackendSyncStatusSnapshot;
  /**
   * Fires on every updater state transition (check started, update
   * available, download progress, downloaded, error) — the settings
   * dot's + update row's feed. Payload is the full state so listeners
   * never re-query. Desktop-only today; hosts without an updater
   * simply never emit it.
   */
  appUpdateState: AppUpdateState;
  /**
   * Fires when a classic Windows install's switch to the Windows package
   * starts, and when one stops with the install as it was. Payload is the
   * full state so listeners never re-query. Only that install emits it.
   */
  packageSwitchState: PackageSwitchState;
  /**
   * Fires on every observed at-rest-cipher status transition — the
   * secrets-storage banner's feed. Payload is the full state so
   * listeners never re-query; late joiners hydrate via the
   * `oh.secrets.getState` RPC. Hosts without an at-rest cipher seam
   * never emit it.
   */
  secretsStorageState: SecretsStorageState;
  /**
   * Fires on every Device Authorization Grant transition for one
   * credential (started, granted, denied, expired, failed, cancelled)
   * — the OAuth 2.0 editor's "waiting for you to approve" feed.
   * Payload is the full state so listeners never re-query; late
   * joiners hydrate via the `oauthDeviceStatus` RPC. `null` clears.
   * `workspaceId` is the one the start carried — absent when the flow
   * ran against the host's active workspace.
   */
  oauthDeviceState: { workspaceId?: string; credentialRef: string; state: OAuth2DeviceState | null };
  /**
   * Migration pull progress — ONE message for every connected surface
   * (the migration status log S5 addendum): each `PostmanPullEvent` the run
   * produces, in order. `seq` is a per-run monotonic counter so mirrors
   * can drop stale/duplicate deliveries; late joiners hydrate via the
   * `oh.migration.postmanPull.getState` RPC and fold from there with
   * the same core `foldPullEvent` reducer. Hosts without the migration
   * ladder never emit it.
   */
  migrationPullEvent: { runId: string; seq: number; event: PostmanPullEvent };
  /**
   * Live frames of an in-flight interactive send (head as soon as it
   * arrives, flush-batched body chunks, done) — the response panel's
   * live-tail feed. Tagged with the caller-minted `sendId`; consumers
   * filter on the id they passed to `executeRequest`. Display-only
   * hints: the resolving RPC's snapshot supersedes every frame.
   */
  requestStreamEvent: RequestStreamEventWire;
  /**
   * Live frames of an in-flight gRPC streaming call (head, direction-
   * tagged message batches, end) — the message timeline's feed, the
   * `requestStreamEvent` sibling for the GrpcRequest executor plane.
   * Same discipline: tagged with the caller-minted `sendId`, display-
   * only hints superseded by the resolving RPC's snapshot.
   */
  grpcStreamEvent: GrpcStreamEventWire;
  /**
   * Live frames of an open WebSocket session (open, direction-tagged
   * message batches, end) — the message timeline's feed, the
   * `grpcStreamEvent` sibling for the WebSocketRequest executor plane.
   * Same discipline: tagged with the caller-minted `sendId`, display-
   * only hints superseded by the resolving RPC's snapshot.
   */
  wsStreamEvent: WsStreamEventWire;
  /**
   * Live frames of an open MQTT session (open with the CONNACK facts,
   * batched timeline items — PUBLISH messages both directions plus
   * subscription lifecycle facts — and end) — the message timeline's
   * feed, the `wsStreamEvent` sibling for the MqttRequest executor
   * plane. Same discipline: tagged with the caller-minted `sendId`,
   * display-only hints superseded by the resolving RPC's snapshot.
   */
  mqttStreamEvent: MqttStreamEventWire;
  /**
   * One event of a delegated socket (the Execution Place plan's
   * socket family) relayed off the backend wire to the page realm
   * whose session executor opened it — tagged by the socket id that
   * executor minted; other ids are not this realm's.
   */
  delegatedSocketEvent: DelegatedSocketEvent;
  /**
   * A workspace's in-memory cookie jar changed on the host that holds
   * it — a send stored cookies, or the jar was cleared or an entry
   * dropped. The jar inspection row re-reads its summary on it; the
   * payload names the jar alone, never its contents.
   */
  cookieJarChanged: { workspaceId: string };
  /**
   * Host-shell navigation request: open the Settings surface, optionally
   * at a category or a specific setting. Emitted by the desktop main
   * process for its native menu items (application menu "Settings…",
   * tray / menu-bar update actions); hosts without native chrome never
   * send it.
   */
  openSettings: { categoryId?: string; settingKey?: string };
  /**
   * Host-shell navigation request: move the focused editor group to the
   * next / previous tab. Emitted by the desktop main process for its
   * Window-menu "Next Tab" / "Previous Tab" items; hosts without native
   * chrome never send it.
   */
  tabNavigate: { direction: 'next' | 'previous' };
  /**
   * Host-shell menu command, routed to the window the user is
   * acting in. Emitted by the desktop main process; hosts without
   * native chrome never send it.
   *   - `newItem`  → open the +create menu
   *   - `newTab`   → open a draft API-request tab
   *   - `import`   → open the import hub
   *   - `closeTab` → close the active editor tab (dirty-confirm applies)
   *   - `openSettings` → open Settings, as the menu's own item asks it
   *   - `saveDiagnostics` → compose and save the diagnostic bundle
   *   - `reportIssue` / `requestFeature` → open the report dialog on that kind
   *   - `openActivityMonitor` → open the Activity Monitor tool window, or front it where it is open
   */
  menuCommand: {
    command:
      | 'newItem'
      | 'newTab'
      | 'import'
      | 'closeTab'
      | 'openSettings'
      | 'saveDiagnostics'
      | 'reportIssue'
      | 'requestFeature'
      | 'openActivityMonitor';
  };

  /**
   * A download the document started (an anchor with `download` — the
   * diagnostic bundle, an export) has left the host's native save
   * routine: `completed` with the file where the person put it, or
   * `interrupted`. A cancelled dialog sends nothing. Emitted by the
   * desktop main process, which alone sees the save dialog's outcome;
   * browser hosts show their own download shelf and never send it.
   */
  downloadDone: {
    filename: string;
    path: string;
    state: 'completed' | 'interrupted';
  };

  /**
   * Host-shell lifecycle: the tray-resident primary window was hidden
   * by its close affordance instead of being destroyed, so the renderer
   * survives what the user experiences as quitting the app. Session-
   * scoped UI state (the terminal's recently-closed tab ring) resets on
   * this signal. Hosts whose surfaces die on close never send it — a
   * real teardown clears renderer state anyway.
   */
  windowHiddenToTray: Record<string, never>;

  /**
   * Host-shell navigation request: reveal the named companion target in
   * this window — activate the matching dock tool window (or Settings
   * category), after the shell already fronted the window itself.
   * Emitted by the desktop main process when a connected browser
   * surface sends the `companionReveal` peer RPC; hosts without a
   * shell around them never send it.
   */
  revealToolWindow: { target: CompanionRevealTarget };

  /**
   * Phase C F5 — live tail for the Activity Feed panel. Fires per
   * classified entry the receiver-side installer produces (one or
   * more per inbound envelope, depending on highlight kinds). The
   * payload is the same {@link ActivityEntry} the `oh.sync.listActivity`
   * RPC returns, so the panel can prepend without re-fetching.
   * Listeners filter on `entry.workspaceId` against the surface's
   * active workspace.
   */
  activityEntry: ActivityEntry;

  /**
   * Phase C F6.b — live tail for the per-entity mute list. Fires
   * whenever the host's mute cache observes a mute / unmute (RPC or
   * otherwise). Renderer surfaces filter on `workspaceId`; the panel
   * uses the change to flip its local "muted" badge without re-fetching.
   */
  activityMuteChanged: {
    workspaceId: string;
    entityType: string;
    entityId: string;
    /** True for mute, false for unmute. */
    muted: boolean;
    /** Wall-clock millis the change happened. */
    at: number;
  };

  /**
   * Workspace Intent — warm-path delivery from the SW navigator to an
   * already-open workspace tab. Declared on the broadcast contract
   * because `bridge.subscribe` is the renderer's shared subscription
   * primitive; the SW dispatcher actually routes via `tabs.sendMessage`
   * to a specific tab, but the listener shape is identical (both land
   * in `chrome.runtime.onMessage`).
   *
   * Intent is schema-validated at the navigator + again at the
   * renderer's router so malformed payloads can never propagate
   * past the boundary. See Phase 9.
   */
  'workspace-intent': { intent: WorkspaceIntent };

  /**
   * Fired by the SW's `workspace-tab-registry` whenever a workspace
   * tab is assigned, freed, or swapped (tab-discard restore). Every
   * open workspace surface uses this to recompose `document.title`
   * via the `useWorkspaceTabTitle` hook.
   *
   * `ordinals` is a plain object keyed by numeric tab id so the wire
   * shape is JSON-safe; renderers look up their own ordinal by the
   * tab-id they learned from `getWorkspaceTabOrdinal` at mount.
   */
  workspaceTabsChanged: { ordinals: Record<number, number>; count: number };

  /**
   * Fires on every active-workspace file-blob mutation (put / delete /
   * bulk purge). Carries the current `FileRef[]` snapshot so
   * consumers never render stale lists after a sibling tab uploads,
   * and so the multipart body editor's file picker stays live.
   *
   * Bytes are NOT included — hooks fetch them on demand via `getFile`.
   */
  filesChanged: { files: FileRef[] };

  /**
   * Fires on every Live Workflow definition mutation. Carries the full
   * workflow list so consumers (sidebar, editor, rule-editor picker)
   * stay in sync without per-workflow subscriptions.
   */
  liveWorkflowsChanged: { workflows: LiveWorkflow[] };

  /**
   * Fires on every Live Variable definition mutation. Carries the full
   * LV list so the sidebar + variable picker + resolver update
   * together.
   */
  liveVariablesChanged: { variables: LiveVariable[] };

  /**
   * Fires on every live-cache mutation (successful refresh, recorded
   * error, clear, purge). `workflowUid === null` signals a bulk
   * mutation (workspace purge). Consumers that care about a specific
   * workflow's countdown filter on the uid; broader consumers (Status
   * pill, observability) refetch on every event.
   */
  liveCacheChanged: { workflowUid: string | null };

  /**
   * One step event of a workflow run, as the run goes — whoever started
   * it (a press, a schedule, an agent). Display facts only; consumers
   * filter on `workspaceId` and `workflowUid`.
   */
  liveWorkflowRunEvent: LiveWorkflowRunEventWire;

  /**
   * The rate limit's fact about one call of a run that lives in a page
   * (`callLiveWorkflowStep`). The page that sent the call knows it by
   * `callId`; every other consumer passes it over.
   */
  liveWorkflowStepSignal: LiveWorkflowStepSignalWire;

  /**
   * What runs at this engine's place changed: a mock started, stopped,
   * or took the saved mock, new values or its seed rows again. It
   * carries nothing — a surface reads the list again.
   */
  runningMocksChanged: Record<string, never>;

  /**
   * A mock took calls, told a few times a second at most. It carries the
   * latest call's number and no row: a surface reads the calls after the
   * number it holds.
   */
  mockCallsChanged: MockCallsChangedWire;

  /**
   * Workspace-tree git plane (the git-sync plan §9): the bound workspace's
   * git slot changed — dirty count, cadence, bypass-hooks, or repo
   * availability. Fired by the Node host's workspace-tree runtime
   * after every pass that can move `git status` (materialize flush,
   * sweep, commit) and on setting changes; consumers filter on
   * `workspaceId`. A `bound: false` status is the unbind signal —
   * listeners clear their git surface for that workspace.
   */
  workspaceTreeGitStatus: { workspaceId: string; status: WorkspaceTreeGitStatusWire };

  /**
   * The Git Console's feed gained rows for a bound workspace — `seq` is
   * the id of its newest row. Fired by the Node host once per burst of
   * git commands the feed lists, whether or not they moved the status
   * (a background fetch that brought nothing, a check of a url); the
   * Console reads its feed again on it.
   */
  workspaceTreeGitConsole: { workspaceId: string; seq: number };

  /**
   * A bound workspace's history was read anew — a ref or the
   * checked-out commit had moved. Fired by the Node host once the new
   * reading stands (the one before it answered meanwhile); a log reads
   * its rows again on it.
   */
  workspaceTreeLogHistory: { workspaceId: string };

  /**
   * A backend this host consumes a workspace from answered a (re)connect's
   * catch-up on a different checked-out HEAD than it answered the last
   * time (the git-sync plan §3.5 — reconnect across a checkout). Fired
   * by the client plane's head tracker once per change, never on the
   * first SYNCED for a workspace; `gitHead` is the §6.3 stamp (a branch
   * name or `@{<sha>}` detached). The workbench names the workspace and
   * the branch in one toast.
   */
  workspaceGitHeadChanged: { workspaceId: string; gitHead: string };

  /**
   * Sync-engine broadcast — every committed mutation envelope and its
   * mutator outcome, re-published from the local oracle's broadcast
   * bus (Phase A). Surfaces dedup by `envelope.mutationId` and replay
   * on top of their optimistic state. The wire shape mirrors
   * `SyncBroadcastEvent` from `@openheaders/core/protocol` but stays a
   * `bridge` broadcast type so it travels alongside the other UI
   * change channels with no extra plumbing.
   */
  syncBroadcast: {
    envelope: MutationEnvelope;
    outcome: MutatorOutcome;
    batchId?: string;
    /**
     * Post-commit projection for Rule envelopes (Fw7). Renderer-side
     * rule mirrors fold this into their local view to track itemIds
     * for set-modeled paths without an oracle round-trip.
     */
    rulePostState?: SyncRulePostState;
    /**
     * Post-commit projection for Environment envelopes (Phase B).
     * Renderer-side environment mirrors fold this in lockstep with the
     * SW oracle.
     */
    environmentPostState?: SyncEnvironmentPostState;
    /**
     * Post-commit projection for Collection envelopes (Phase B).
     * Renderer-side collection mirrors fold this in lockstep with the
     * SW oracle.
     */
    collectionPostState?: SyncCollectionPostState;
    /**
     * Post-commit projection for workspace-variables envelopes (Phase B).
     * Renderer-side workspace-variables mirror folds this in lockstep
     * with the SW oracle.
     */
    workspaceVariablesPostState?: SyncWorkspaceVariablesPostState;
    /**
     * Post-commit projection for vault envelopes (Phase B). Singleton
     * entity. Local-only by §12.3 — never crosses any sync transport.
     */
    vaultPostState?: SyncVaultPostState;
    /**
     * Post-commit projection for trusted-roots envelopes. Singleton
     * entity. Trust material, not a secret — rides every transport.
     */
    trustedRootsPostState?: SyncTrustedRootsPostState;
    /**
     * Post-commit projection for spec-rules envelopes — the workspace's
     * rules file, or that it has none. Singleton entity.
     */
    specRulesPostState?: SyncSpecRulesPostState;
    /**
     * Post-commit projection for workspace-roots envelopes — the three
     * trees' collection order. Singleton entity.
     */
    workspaceRootsPostState?: SyncWorkspaceRootsPostState;
    /**
     * Post-commit projection for Folder envelopes (Phase B). Renderer
     * mirrors fold this so sidebar tree consumers see post-commit
     * shape (full reconstructed path) without round-tripping the SW.
     */
    folderPostState?: SyncFolderPostState;
    /**
     * Post-commit projection for Request envelopes (Phase B). Renderer
     * mirrors fold this so request editor surfaces see post-commit
     * shape + live itemIds for set-modeled paths without round-tripping.
     */
    requestPostState?: SyncRequestPostState;
    /**
     * Post-commit projection for GrpcRequest envelopes. Renderer
     * mirrors fold this so the gRPC editor sees post-commit shape +
     * live itemIds for the set-modeled `metadata` path without
     * round-tripping.
     */
    grpcRequestPostState?: SyncGrpcRequestPostState;
    /**
     * Post-commit projection for WebSocketRequest envelopes. Renderer
     * mirrors fold this so the WebSocket editor sees post-commit shape
     * + live itemIds for the set-modeled `headers` / `params` paths
     * without round-tripping.
     */
    websocketRequestPostState?: SyncWebSocketRequestPostState;
    /**
     * Post-commit projection for MqttRequest envelopes. Renderer
     * mirrors fold this so the MQTT editor sees post-commit shape +
     * live itemIds for the set-modeled `topics` / `savedMessages` /
     * `userProperties` paths without round-tripping.
     */
    mqttRequestPostState?: SyncMqttRequestPostState;
    /**
     * Post-commit projection for GraphqlRequest envelopes. Renderer
     * mirrors fold this so the GraphQL editor sees post-commit shape +
     * live itemIds for the set-modeled `headers` path without
     * round-tripping.
     */
    graphqlRequestPostState?: SyncGraphqlRequestPostState;
    /**
     * Post-commit projection for WebSocket response-example envelopes.
     * Frozen flat record — no itemId map.
     */
    wsResponseExamplePostState?: SyncWsResponseExamplePostState;
    /**
     * Post-commit projection for MQTT response-example envelopes.
     * Frozen flat record — no itemId map.
     */
    mqttResponseExamplePostState?: SyncMqttResponseExamplePostState;
    /**
     * Post-commit projection for request-collection envelopes (Phase B).
     * Mirrors fold this so the request sidebar sees post-commit shape
     * without a round-trip.
     */
    requestCollectionPostState?: SyncRequestCollectionPostState;
    /**
     * Post-commit projection for request-folder envelopes (Phase B).
     * Same shape semantics as `folderPostState` — full reconstructed
     * path included.
     */
    requestFolderPostState?: SyncRequestFolderPostState;
    /**
     * Post-commit projection for Template envelopes (Phase B). Renderer
     * mirrors fold this so template editor surfaces see post-commit
     * shape + live itemIds for the set-modeled `conditions` path
     * without round-tripping.
     */
    templatePostState?: SyncTemplatePostState;
    /**
     * Post-commit projection for template-collection envelopes (Phase B).
     */
    templateCollectionPostState?: SyncTemplateCollectionPostState;
    /**
     * Post-commit projection for template-folder envelopes (Phase B).
     * Same shape semantics as `requestFolderPostState` — full
     * reconstructed path included.
     */
    templateFolderPostState?: SyncTemplateFolderPostState;
    /**
     * Post-commit projection for Live-Variable envelopes (Phase B).
     * Flat-scalar entity — no itemId map.
     */
    liveVariablePostState?: SyncLiveVariablePostState;
    /**
     * Post-commit projection for Live-Workflow envelopes (Phase B).
     * `steps` rides as a whole-array scalar — no itemId map.
     */
    liveWorkflowPostState?: SyncLiveWorkflowPostState;
    /**
     * Post-commit projection for script-package envelopes. Flat-scalar
     * entity — no itemId map.
     */
    scriptPackagePostState?: SyncScriptPackagePostState;
    /**
     * Post-commit projection for response-example envelopes. Frozen
     * flat record — no itemId map.
     */
    responseExamplePostState?: SyncResponseExamplePostState;
    /**
     * Post-commit projection for gRPC response-example envelopes.
     * Frozen flat record — no itemId map.
     */
    grpcResponseExamplePostState?: SyncGrpcResponseExamplePostState;
    /**
     * Post-commit projection for spec envelopes. Carries the live
     * member view of the `files` set alongside the entity.
     */
    specPostState?: SyncSpecPostState;
    /**
     * Post-commit projection for mock envelopes. Carries the live
     * member view of the `routes` set alongside the entity.
     */
    mockPostState?: SyncMockPostState;
    /**
     * Post-commit projection for live-value envelopes (WS-C C6).
     * Singleton entity. Sensitive — stripped from snapshots crossing a
     * trust zone, but converges across same-machine surfaces.
     */
    liveValuePostState?: SyncLiveValuePostState;
    /**
     * Post-commit projection for live-fallback-priority envelopes (WS-C
     * C14). Singleton entity. Not sensitive — members carry only
     * `Principal.id`s, so it rides the normal trust-zone-wide forwarder.
     */
    liveFallbackPriorityPostState?: SyncLiveFallbackPriorityPostState;
    /**
     * Post-commit projection for oauth-bundle envelopes (Phase B).
     * Singleton entity. Local-only by §12.3 — never crosses any sync
     * transport.
     */
    oauthBundlePostState?: SyncOAuthBundlePostState;
    /**
     * Post-commit projection for pause-markers envelopes (Phase B).
     * Singleton entity. User-visible UX state, not secrets — broadcast
     * + sync transports carry it freely.
     */
    pauseMarkersPostState?: SyncPauseMarkersPostState;
    /**
     * Post-commit projection for people envelopes. Singleton entity —
     * a name and a kind for each person a write of the workspace names.
     */
    peoplePostState?: SyncPeoplePostState;
    /**
     * Post-commit projection for not-accepted envelopes. Singleton
     * entity, host-local — the entries a list shows of what a person
     * changed here and the server refused.
     */
    notAcceptedPostState?: SyncNotAcceptedPostState;
    /**
     * Post-commit projection for layout-state envelopes (Phase B).
     * Singleton entity. Pure UX state, not secrets — broadcast + sync
     * transports carry it freely.
     */
    layoutStatePostState?: SyncLayoutStatePostState;
    /**
     * Post-commit projection for files envelopes (Phase B). Singleton
     * entity. Catalog only — bytes live in the platform `BlobStore` IDB
     * and are read lazily on demand.
     */
    filesPostState?: SyncFilesPostState;
    /**
     * Post-commit projection for extensionWorkspace envelopes (Phase B).
     * Singleton entity at the GLOBAL scope (lives above the per-workspace
     * oracle). Published by the global-scope oracle, not the
     * per-workspace one; renderer-side mirrors filter by `body.type` so
     * source-of-broadcast is transparent.
     */
    extensionWorkspacePostState?: SyncExtensionWorkspacePostState;
  };

  /**
   * Awareness broadcast — canonical per-workspace presence list,
   * re-emitted by the SW on every publish/GC change. Ephemeral; never
   * persisted. Lives on a separate channel from `syncBroadcast` because
   * awareness is high-frequency and entangling presence flicker with
   * mutation projection would couple two unrelated lifecycles
   * (the sync-engine design §14).
   */
  awarenessBroadcast: {
    workspaceId: string;
    presence: AwarenessState[];
  };
}
