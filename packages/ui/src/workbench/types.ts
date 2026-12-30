/**
 * Types for the workbench.html full-page editor.
 */

import type { TelemetryRuleCreatedOrigin } from '@openheaders/core/telemetry';
import type {
  GraphqlRequest,
  GrpcRequest,
  MqttRequest,
  Request,
  Rule,
  RuleDraft,
  WebSocketRequest,
} from '@openheaders/core/types';
import type { JarCookieKey } from '../panel/host-cookie-jar';
import type { DomStorageArea } from '../panel/host-storage-inspector';

/**
 * Which storage document a `live-storage-doc-inspect` tab shows — the
 * Traffic Monitor storage pane's four editor-tab kinds, carrying the
 * document identity the shared editor components re-fetch by.
 */
export type LiveStorageDocRef =
  | { kind: 'cookie'; cookieKey: JarCookieKey; scopeUrl: string }
  | { kind: 'dom'; storeKey: string; frameId: number; area: DomStorageArea; entryKey: string }
  | {
      kind: 'idb';
      storeKey: string;
      frameId: number;
      database: string;
      store: string;
      primaryKeyWire: string;
      keyPreview: string;
    }
  | { kind: 'cache'; storeKey: string; frameId: number; cache: string; url: string; method: string };

/**
 * Which pair of a file's text a `git-diff` tab shows — what its viewer
 * reads the pair again by: the workspace, the file's path in its tree,
 * and the two revisions (the working tree against HEAD, or a commit
 * against its first parent or a named base).
 */
export type GitDiffSource =
  | { kind: 'working'; workspaceId: string; path: string }
  | { kind: 'commit'; workspaceId: string; path: string; sha: string; base?: string };

/**
 * One pending workflow step handed to the Live Workflow editor by a
 * seeding surface (a Request's "Extract → workflow" action, or the
 * request tree's "Create Workflow…" container action). The editor
 * stages — but never persists — a step per seed; the user reviews and
 * Saves as usual.
 */
export interface WorkflowSeedStep {
  requestUid: string;
  requestName: string;
  /** The HTTP verb — or the kind's code, `GQL` or `MQTT`. */
  method: string;
  /** Present for a request of a kind: a GraphQL request seeds a call, an MQTT request a listen. */
  kind?: 'graphql' | 'mqtt';
}

/**
 * The server-admin domains — one per row of the Administration panel's
 * Organization group. The presentation registry (icons, copy keys) lives
 * in `components/server-admin/sections.tsx`.
 */
export type ServerAdminDomain = 'users' | 'devices' | 'git' | 'mocks' | 'audit' | 'server';

/** The lists of a server's token ledger, each a page under the nav's Paired devices row. */
export type PairedDevicesSection = 'devices' | 'sessions' | 'ended';

/** The organization's pages: one a domain, and Paired devices' three. */
export type ServerAdminSection = ServerAdminDomain | PairedDevicesSection;

/** The pages of the Administration panel's Workspace group — they speak of the shown workspace. */
export type WorkspaceAdminSection = 'members' | 'access' | 'roles';

/** Every page the Administration tab can show. */
export type AdministrationSection = WorkspaceAdminSection | ServerAdminSection;

/** A request of one of the four kinds whose tab holds it until Save gives it a place (`unsaved-request.ts`). */
export type UnsavedRequest =
  | { kind: 'grpc'; request: GrpcRequest }
  | { kind: 'websocket'; request: WebSocketRequest }
  | { kind: 'mqtt'; request: MqttRequest }
  | { kind: 'graphql'; request: GraphqlRequest };

export type TabMode =
  | 'edit'
  | 'collection-overview'
  | 'folder-overview'
  | 'template-edit'
  | 'settings'
  | 'whats-new'
  | 'workspace-manager'
  | 'server-admin'
  | 'env-edit'
  | 'spec-edit'
  | 'rules-file'
  | 'mock-edit'
  | 'workspace-vars'
  | 'vault'
  | 'script-packages'
  | 'live-vars'
  | 'request-edit'
  | 'request-create'
  | 'grpc-edit'
  | 'websocket-edit'
  | 'mqtt-edit'
  | 'graphql-edit'
  | 'response-example'
  | 'grpc-response-example'
  | 'ws-response-example'
  | 'mqtt-response-example'
  | 'rule-create'
  | 'live-variable-edit'
  | 'live-variable-create'
  | 'live-workflow-edit'
  | 'live-workflow-create'
  | 'proxy-request-inspect'
  | 'live-network-request-inspect'
  | 'live-storage-doc-inspect'
  | 'session-replay-request-inspect'
  | 'git-diff';

/**
 * Sub-tabs of a container editor (a collection's or a folder's
 * `collection-overview` / `folder-overview` tab): one tab per
 * container, the concerns as sections — never a tab mode per concern.
 * A request container offers all of them (a folder none of Variables);
 * a rule collection and a template collection offer Overview and
 * Variables, their folders the Overview alone.
 */
export type RequestContainerSection = 'overview' | 'authorization' | 'scripts' | 'settings' | 'variables';

export interface WorkbenchTab {
  /** Unique tab identifier. Format: 'create-{counter}', 'edit-{uid}', 'col-{uid}', 'folder-{uid}'. */
  id: string;
  /** Display label. */
  label: string;
  /** The rule type for icon display (rules only). */
  ruleType: string;
  /** Whether the editor has unsaved changes. */
  dirty: boolean;
  /** Tab mode. */
  mode: TabMode;
  /** For rule edit tabs opened via a `+ New Rule` gesture: optional
   *  template key to pre-apply on mount. Honored only while the rule
   *  is unpublished — published rules ignore the prop. */
  templateKey?: string;
  /**
   * Pre-filled rule draft from an external caller (inspector-panel
   * "override this header" CTA, future import/paste flows). The editor
   * overlays it on the form on first mount when the rule is still
   * unpublished. After publish (or on subsequent mounts) the prop is
   * inert.
   */
  initialDraft?: RuleDraft;
  /**
   * Full-fidelity seed for a `rule-create` tab minted by "Duplicate Tab".
   * Carries the source rule's current editor content (conditions +
   * per-type action, incl. unsaved edits) minus identity. The create
   * editor hydrates its whole form from this on first mount — distinct
   * from `initialDraft`, which is a partial pre-fill. Nothing is
   * persisted until the user saves the scratch and picks a destination.
   */
  seedRuleContent?: Omit<Rule, 'uid' | 'path'>;
  /**
   * Full-fidelity seed for a `request-create` tab minted by "Duplicate
   * Tab". Carries the source request's current editor content (URL,
   * method, headers, params, auth, body, scripts, …) plus name, minus
   * identity. The create editor seeds its draft from this on first mount.
   */
  seedRequestContent?: Omit<Request, 'uid' | 'path' | 'schemaVersion'>;
  /**
   * For request-create tabs opened from a specific collection/folder
   * (sidebar "Add Request", a container's Overview): the
   * destination the user picked. When set, the Save flow skips the
   * SaveToCollectionModal and persists directly to this location.
   */
  preferredCollectionId?: string;
  preferredFolderPath?: string;
  /**
   * For rule-create tabs: which affordance opened the draft, carried to
   * the eventual Save so `rule_created` telemetry attributes the create
   * (plan §3, S16). Absent = the write client's `editor` default.
   */
  createOrigin?: TelemetryRuleCreatedOrigin;
  /**
   * Environment pinned to this tab. While the tab is focused the pinned
   * env takes over the active environment with the highest precedence
   * (above every collection auto-switch mode); leaving the tab falls
   * back to normal mode resolution. `undefined` = no pin, `null` =
   * pinned to "No environment", string = env uid. Duplicate Tab carries
   * the pin; a pin to a deleted env is dropped on focus.
   */
  pinnedEnvId?: string | null;
  /** For edit tabs: the rule uid being edited. */
  ruleUid?: string;
  /** Auto-generated draft name for non-rule create tabs (request-create,
   *  live-workflow-create, live-variable-create). Rule drafts no longer
   *  use this — `+ New Rule` mints a real entity at click time and the
   *  rule's own `name` field carries the placeholder. */
  draftName?: string;
  /** For collection/folder overview tabs: the entity uid. */
  entityId?: string;
  /** For template-edit tabs: the template uid. */
  templateUid?: string;
  /**
   * For the Administration tab: the page it shows (the registries in
   * `components/server-admin/`). Absent — a layout persisted before
   * the console had pages — reads as the Users domain.
   */
  serverAdminSection?: AdministrationSection;
  /** For settings tabs: optional deep-link target key to scroll to on mount. */
  settingsInitialKey?: string;
  /** For settings tabs: optional deep-link target category to scroll to on mount. */
  settingsInitialCategory?: string;
  /**
   * For env-edit tabs: the environment uid being edited.
   */
  environmentUid?: string;
  /** For spec-edit tabs: the Spec uid being edited. */
  specUid?: string;
  /** For mock-edit tabs: the Mock uid being edited. */
  mockUid?: string;
  /** For mock-edit tabs: the route the Routes tab shows. A route's
   *  sidebar row and a press in the tab's own list write it; absent =
   *  the mock's first route. */
  mockRouteUid?: string;
  /** On a saved session's retired variables tab (`coll-vars-<uid>`,
   *  `tpl-coll-vars-<uid>`): the collection it was of — read where the
   *  session is, to open that collection's tab at Variables. */
  collectionUid?: string;
  /** For a request, rule or template container's overview tab: the section the
   *  container editor shows. An opener that targets a section
   *  (the env selector's Collection footer, an intent link) writes it;
   *  absent = the editor's own choice (Overview on first mount). */
  containerSection?: RequestContainerSection;
  /** For request-edit tabs: the Request uid being edited. For
   *  response-example tabs: the parent request's uid (drives the
   *  breadcrumb trail through the request tree). */
  requestUid?: string;
  /** For grpc-edit tabs: the GrpcRequest uid being edited. For
   *  grpc-response-example tabs: the parent gRPC request's uid (drives
   *  the breadcrumb trail through the request tree). */
  grpcRequestUid?: string;
  /** For websocket-edit tabs: the WebSocketRequest uid being edited. */
  websocketRequestUid?: string;
  /** For mqtt-edit tabs: the MqttRequest uid being edited. */
  mqttRequestUid?: string;
  /** For graphql-edit tabs: the GraphqlRequest uid being edited. */
  graphqlRequestUid?: string;
  /**
   * For a grpc-edit, websocket-edit, mqtt-edit or graphql-edit tab opened
   * with no place named: the request itself, under the tab's uid, until
   * Save writes it into a collection. Absent once the workspace holds it.
   * Kept with the tab's session as the tab opened it — what is typed
   * stays with the editor.
   */
  unsavedRequest?: UnsavedRequest;
  /** For response-example tabs: the frozen example being viewed. */
  responseExampleUid?: string;
  /** For grpc-response-example tabs: the captured example being viewed. */
  grpcResponseExampleUid?: string;
  /** For ws-response-example tabs: the captured session being viewed. */
  wsResponseExampleUid?: string;
  /** For mqtt-response-example tabs: the captured session being viewed. */
  mqttResponseExampleUid?: string;
  /**
   * For request-create tabs minted by an example's "Try" action: the
   * source example's name at fork time. Chrome-only provenance — it
   * rides the tab tooltip and footer breadcrumb ("from ‹example›") and
   * is dropped when the draft is saved; the created Request carries no
   * provenance field.
   */
  seedFromExampleName?: string;
  /** For proxy-request-inspect tabs: the captured lifecycle's requestId on
   *  the proxy partition. Ephemeral by nature — the row lives in the
   *  daemon's in-memory capture log, so the tab renders a "request gone"
   *  empty state once the capture is cleared or evicted. */
  proxyRequestId?: string;
  /** For live-network-request-inspect tabs: the watched browser tab and
   *  the owning extension peer (the qualified-lifeline coordinates),
   *  plus the row to inspect. Ephemeral like the proxy detail — the
   *  rows live in the extension's in-memory engine store. */
  liveNetworkTabId?: number;
  liveNetworkNodeId?: string;
  liveNetworkRequestId?: string;
  /** For live-storage-doc-inspect tabs: the watched browser tab, the
   *  owning extension peer, and which storage document to show.
   *  Ephemeral like the live-network detail — the document re-fetches
   *  through the storage relay and renders its unavailable state once
   *  the entry (or the peer) is gone. */
  liveStorageTabId?: number;
  liveStorageNodeId?: string;
  liveStorageDoc?: LiveStorageDocRef;
  /** For session-replay-request-inspect tabs: the archived session's
   *  directory-basename id, the lifecycle partition its recorded
   *  envelopes address, and the recorded request to show. Unlike the
   *  live inspect tabs these are NOT ephemeral — the archive is
   *  durable, and the tab re-streams the sealed log on every mount. */
  sessionReplayId?: string;
  sessionReplayTabId?: number;
  sessionReplayRequestId?: string;
  /** For git-diff tabs: the pair the tab shows. Not ephemeral — the tab
   *  reads the pair again from the workspace's repository on every
   *  mount. */
  gitDiff?: GitDiffSource;
  /** For live-variable-edit tabs: the LV uid being edited. */
  liveVariableUid?: string;
  /** For live-workflow-edit tabs: the workflow uid being edited. */
  liveWorkflowUid?: string;
  /**
   * For live-workflow-create tabs opened from a Request's "Extract
   * variables to workflow → New workflow" action or the request tree's
   * "Create Workflow…" container action, and for live-workflow-edit
   * tabs opened from "Extract → Attach to <workflow>" (the editor
   * stages but does not persist a step per seed; the user reviews +
   * Saves as usual). Declared order = step order.
   */
  liveWorkflowSeedSteps?: WorkflowSeedStep[];
  /**
   * For request-create (draft) tabs opened from a specific collection
   * or folder in the sidebar. When set, Save persists directly there;
   * otherwise the SaveToCollectionModal prompts for a destination.
   * Rule create no longer uses these fields — `+ New Rule` mints the
   * entity directly via `applyRuleCreate(parentPath)` at click time.
   */
}

/**
 * Legacy three-booleans view of panel visibility. Retained because
 * StatusBar.tsx still speaks this vocabulary; App.tsx derives it from
 * the new WorkspaceLayout state machine via a small adapter. New code
 * should read `WorkspaceLayout` directly.
 */
export interface PanelVisibility {
  sidebar: boolean;
  bottomPanel: boolean;
  inspector: boolean;
}

/**
 * Left-side panel keys. Top group panels open in the left Allotment pane;
 * bottom group panels open in the bottom Allotment pane. Only one key from
 * the top group and one key from the bottom group may be "active" at a
 * time (dockable tool-window model).
 *
 * Three left-top tool windows share the same slot and stack as tabs:
 *   - `http-workbench`   — rules + templates + environment quick-reference
 *   - `api-requests` — api-request collections + environment quick-reference
 *   - `variables`    — full variable management (vault, workspace-vars, envs)
 */
export type LeftPanelKey = 'http-rules' | 'api-requests' | 'variables' | 'workflows' | 'workflow-status';

/**
 * Right-side panel keys — all shown in the right Allotment pane.
 * `var-scope` is the in-request / all-scopes variable resolution
 * inspector (historically ID'd as `variables`; renamed to avoid
 * collision with the left-pane `variables` management surface).
 */
export type RightPanelKey = 'docs' | 'var-scope';

/**
 * Which screen region the user is currently interacting with. Drives the
 * focus accent on activity-bar icons and panels. Null means
 * no region has been focused yet this session.
 */
export type FocusRegion = 'left' | 'right' | 'bottom' | 'editor' | null;

/**
 * Authoritative layout state for workbench.html. Replaces the old
 * PanelVisibility booleans. `leftPanel` and `rightPanel` are null when
 * collapsed; `bottomOpen` decouples bottom-panel visibility from which
 * left-bottom key drove it so the user can drag-collapse without losing
 * the selection.
 */
export interface WorkspaceLayout {
  leftPanel: LeftPanelKey | null;
  rightPanel: RightPanelKey | null;
  bottomOpen: boolean;
  focusedRegion: FocusRegion;
  /**
   * When false, activity-bar icons render without their text labels (narrow
   * ~36px strip). Toggled via the right-click context menu on either bar.
   */
  activityBarLabels: boolean;
}

/** Snapshot of a tab when it was closed, for "recently closed" recovery. */
export interface ClosedTab {
  tab: WorkbenchTab;
  closedAt: number;
}

// ── Dockable tool-window model ────────────────────────────────────────
//
// Shared dock types are defined in @openheaders/ui/shared/dock-layout and re-exported
// here for backwards compatibility. Workspace-specific types (ToolWindowId)
// stay here because they define which windows THIS surface has.

export type { DockSlot, SidebarLayoutVariant, ToolRegion } from '@openheaders/ui/shared/dock-layout';

import type {
  DockState as GenericDockState,
  ToolLayoutState as GenericToolLayoutState,
} from '@openheaders/ui/shared/dock-layout';

/** Identifiers for every tool window known to the extension shell. */
export type ToolWindowId =
  | 'server-admin'
  | 'http-rules'
  | 'commit'
  | 'api-requests'
  | 'variables'
  | 'workflows'
  | 'workflow-status'
  | 'docs'
  | 'spec-preview'
  | 'var-scope'
  | 'traffic-monitor'
  | 'activity'
  | 'activity-monitor'
  | 'notifications'
  | 'terminal'
  | 'git';

/** Runtime state for one dock, bound to workspace's ToolWindowId. */
export type DockState = GenericDockState<ToolWindowId>;

/** Full tool-window layout state, bound to workspace's ToolWindowId. */
export type ToolLayoutState = GenericToolLayoutState<ToolWindowId>;
