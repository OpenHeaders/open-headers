/**
 * Shared contract for the tab-opener family hooks — the tab plumbing
 * every family closes over, the composed API surface `useTabOpeners`
 * returns, and the helpers used by more than one family.
 */

import type { TelemetryRuleCreatedOrigin } from '@openheaders/core/telemetry';
import type { Collection, Request, Rule, RuleDraft } from '@openheaders/core/types';
import type { MessageKey } from '@openheaders/i18n';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type {
  AdministrationSection,
  GitDiffSource,
  LiveStorageDocRef,
  WorkbenchTab,
  WorkflowSeedStep,
} from '../../types';

/** Tab plumbing every opener family closes over. */
export interface TabOpenerContext {
  allTabs: WorkbenchTab[];
  addTab: (tab: WorkbenchTab) => void;
  switchTab: (tabId: string) => void;
  updateTab: (tabId: string, updates: Partial<WorkbenchTab>) => void;
  setPendingRenameTabId: (id: string | null) => void;
}

/**
 * Resolve the parent path for a context-create gesture: explicit
 * `folderPath` wins; otherwise look up the collection's path. Returns
 * `undefined` when context is missing OR the collectionId doesn't
 * resolve. Callers add their own fallback (e.g. "first collection")
 * outside this helper to keep its semantic narrow.
 */
export function resolveContextParentPath(
  context: { collectionId?: string; folderPath?: string } | undefined,
  collections: readonly Collection[],
): string | undefined {
  if (context?.folderPath) return context.folderPath;
  if (!context?.collectionId) return undefined;
  return collections.find((c) => c.uid === context.collectionId)?.path;
}

export const RULE_TYPE_NAME_KEYS: Record<string, MessageKey> = {
  header: 'workbench.shell.ruleTypeName.header',
  block: 'workbench.shell.ruleTypeName.block',
  redirect: 'workbench.shell.ruleTypeName.redirect',
  'query-param': 'workbench.shell.ruleTypeName.queryParam',
  inject: 'workbench.shell.ruleTypeName.inject',
  delay: 'workbench.shell.ruleTypeName.delay',
  'request-body': 'workbench.shell.ruleTypeName.requestBody',
  response: 'workbench.shell.ruleTypeName.response',
  ws: 'workbench.shell.ruleTypeName.ws',
  sse: 'workbench.shell.ruleTypeName.sse',
  auth: 'workbench.shell.ruleTypeName.auth',
};

export function getRuleTypeLabel(type: string, t: Translate): string {
  const key = RULE_TYPE_NAME_KEYS[type];
  return key ? t(key) : t('workbench.shell.ruleTypeName.fallback');
}

export interface UseTabOpenersApi {
  pendingRenameTabId: string | null;
  setPendingRenameTabId: (id: string | null) => void;
  generateDraftName: (type: string) => string;

  openCreateTab: (
    type: string,
    context?: { collectionId: string; folderPath?: string },
    templateKey?: string,
    initialDraft?: RuleDraft,
    origin?: TelemetryRuleCreatedOrigin,
  ) => void;
  openEditTab: (uid: string) => void;
  openCollectionOverview: (uid: string, name: string, autoRename?: boolean) => void;
  openFolderOverview: (uid: string, name: string, autoRename?: boolean) => void;
  /**
   * Open the request-collection overview tab. Same `mode:
   * 'collection-overview'` as the rule variant — the tab's id says the
   * family (`container-tab.ts`).
   */
  openRequestCollectionOverview: (uid: string, name: string, autoRename?: boolean) => void;
  /** Open the request-folder overview tab. Same `mode: 'folder-overview'`
   *  as the rule + template variants; the tab's id says the family. */
  openRequestFolderOverview: (uid: string, name: string, autoRename?: boolean) => void;
  openTemplateEditTab: (uid: string) => void;
  openTemplateCollectionOverview: (uid: string, name: string, autoRename?: boolean) => void;
  openTemplateFolderOverview: (uid: string, name: string, autoRename?: boolean) => void;
  openSettingsTab: (options?: { settingKey?: string; categoryId?: string }) => void;
  /** Open the bundled release-notes tab (singleton; desktop-only —
   *  callers gate on the `getWhatsNew` capability). */
  openWhatsNew: () => void;
  openWorkspaceManager: () => void;
  /** Open the daemon administration console (singleton tab; the CTA is
   *  probe-gated, the server gates every call regardless). */
  openServerAdmin: (section?: AdministrationSection) => void;
  openEnvironmentEdit: (uid: string, name: string, autoRename?: boolean) => void;
  /** Open a spec document's editor tab (Specs sidebar section). */
  openSpecEdit: (uid: string, name: string, autoRename?: boolean) => void;
  /** Open the workspace's rules file (singleton tab). */
  openRulesFile: () => void;
  /** Open a mock's tab (Mocks sidebar section) — on the route named, where one is. */
  openMockEdit: (uid: string, name: string, autoRename?: boolean, routeUid?: string) => void;
  openWorkspaceVariables: () => void;
  openVault: () => void;
  /** Open the workspace's trusted-certificates editor (singleton tab). */
  openScriptPackages: () => void;
  openLiveVariables: () => void;
  /** Open a rule collection's tab on its Variables section. */
  openCollectionVariables: (uid: string, name: string) => void;
  /** Open a request collection's tab on its Variables section. */
  openRequestCollectionVariables: (uid: string, name: string) => void;
  /** Open a request collection's tab on its Scripts section. */
  openRequestCollectionScripts: (uid: string, name: string) => void;
  /** Open a request folder's tab on its Scripts section. */
  openRequestFolderScripts: (uid: string, name: string) => void;
  /** Open a request collection's tab on its Authorization section. */
  openRequestCollectionAuth: (uid: string, name: string) => void;
  /** Open a request folder's tab on its Authorization section. */
  openRequestFolderAuth: (uid: string, name: string) => void;
  /** Open a request collection's tab on its Settings section. */
  openRequestCollectionSettings: (uid: string, name: string) => void;
  /** Open a request folder's tab on its Settings section. */
  openRequestFolderSettings: (uid: string, name: string) => void;
  /** Open a template collection's tab on its Variables section. */
  openTemplateCollectionVariables: (uid: string, name: string) => void;
  openRequestEditTab: (uid: string, name: string, method?: string, autoRename?: boolean) => void;
  /**
   * Open an unsaved request draft. Mirrors `openCreateTab` for rules —
   * the tab starts dirty, nothing is persisted until the user clicks
   * Save. `context` carries the destination the user picked (sidebar
   * "Add Request" inside a collection/folder); the SaveToCollectionModal
   * fills in when no context is available.
   */
  openCreateRequestTab: (context?: { collectionId?: string; folderPath?: string }) => void;
  /** Open a GrpcRequest in its dedicated edit tab. */
  openGrpcRequestEditTab: (uid: string, name: string, autoRename?: boolean) => void;
  /**
   * Context-create a gRPC request. Unlike {@link openCreateRequestTab}
   * there is no draft mode — the gesture always originates from a
   * container's "+" menu with a known destination, so the entity is
   * persisted immediately and opened as `grpc-edit` (born clean).
   */
  openCreateGrpcRequestTab: (context: { collectionId?: string; folderPath?: string }) => void;
  /** Open a WebSocketRequest in its dedicated edit tab. */
  openWebSocketRequestEditTab: (uid: string, name: string, flavor?: 'raw' | 'socketio', autoRename?: boolean) => void;
  /**
   * Context-create a WebSocket request. Same posture as
   * {@link openCreateGrpcRequestTab} — no draft mode, persisted
   * immediately, opened as `websocket-edit` (born clean). The creation
   * menu's two entries (WebSocket / Socket.IO) pre-set `flavor`.
   */
  openCreateWebSocketRequestTab: (context: {
    collectionId?: string;
    folderPath?: string;
    flavor: 'raw' | 'socketio';
  }) => void;
  /** Open an MqttRequest in its dedicated edit tab. */
  openMqttRequestEditTab: (uid: string, name: string, autoRename?: boolean) => void;
  /**
   * Context-create an MQTT request. Same posture as
   * {@link openCreateGrpcRequestTab} — no draft mode, persisted
   * immediately, opened as `mqtt-edit` (born clean).
   */
  openCreateMqttRequestTab: (context: { collectionId?: string; folderPath?: string }) => void;
  /** Open a GraphqlRequest in its dedicated edit tab. */
  openGraphqlRequestEditTab: (uid: string, name: string, autoRename?: boolean) => void;
  /**
   * Context-create a GraphQL request. Same posture as
   * {@link openCreateGrpcRequestTab} — no draft mode, persisted
   * immediately, opened as `graphql-edit` (born clean).
   */
  openCreateGraphqlRequestTab: (context: { collectionId?: string; folderPath?: string }) => void;
  /**
   * Open a fresh `rule-create` scratch seeded with another tab's current
   * rule content ("Duplicate Tab"). The copy is a scratch regardless of
   * whether the source was live or draft — nothing persists until the
   * user saves and picks a destination. `opts.pinnedEnvId` carries the
   * source tab's env pin onto the copy.
   */
  openDuplicateRuleScratch: (content: Omit<Rule, 'uid' | 'path'>, opts?: { pinnedEnvId?: string | null }) => void;
  /**
   * Open a fresh `request-create` scratch seeded with another tab's
   * current request content ("Duplicate Tab") or a frozen example's
   * captured request shape ("Try" — `opts.fromExampleName` carries the
   * chrome-only provenance shown in the tab tooltip + footer). Mirrors
   * {@link openDuplicateRuleScratch} for the request family.
   */
  openDuplicateRequestScratch: (
    content: Omit<Request, 'uid' | 'path' | 'schemaVersion'>,
    opts?: { pinnedEnvId?: string | null; fromExampleName?: string },
  ) => void;
  /**
   * Open a saved response example in its read-only viewer tab. Tab id
   * `resp-example-<uid>` matches the sidebar node id so selection
   * highlight follows the active tab.
   */
  openResponseExampleTab: (uid: string, name: string, requestUid: string) => void;
  /**
   * Open a saved gRPC response example in its viewer tab. Tab id
   * `grpc-example-<uid>` matches the sidebar node id so selection
   * highlight follows the active tab.
   */
  openGrpcResponseExampleTab: (uid: string, name: string, grpcRequestUid: string) => void;
  openWsResponseExampleTab: (uid: string, name: string, websocketRequestUid: string) => void;
  openMqttResponseExampleTab: (uid: string, name: string, mqttRequestUid: string) => void;
  /**
   * Open a captured proxy request's read-only inspector tab. Tab id
   * `proxy-req-<requestId>` — reopening the same capture switches to
   * the existing tab. `label` carries the request's display name
   * (method + URL leaf) resolved by the caller from the capture row.
   */
  openProxyRequestInspect: (requestId: string, label: string) => void;
  openLiveNetworkRequestInspect: (nodeId: string, tabId: number, requestId: string, label: string) => void;
  /**
   * Open a watched browser tab's storage document (cookie / DOM storage
   * entry / IndexedDB record / cache entry) as an editor tab. Tab id
   * derives from the document identity — reopening the same document
   * switches to the existing tab.
   */
  openLiveStorageDocInspect: (nodeId: string, tabId: number, doc: LiveStorageDocRef, label: string) => void;
  /**
   * Open one recorded request from an archived session's Traffic
   * Monitor tab as an editor tab — the replay twin of
   * {@link openLiveNetworkRequestInspect}, fed from the sealed log
   * instead of a live wire.
   */
  openSessionReplayRequestInspect: (
    sessionId: string,
    partitionTabId: number,
    requestId: string,
    label: string,
  ) => void;
  /**
   * Open one file's diff as a read-only editor tab. Tab id derives from
   * the pair (the workspace, the path, the two revisions) — opening the
   * same pair again switches to the existing tab.
   */
  openGitDiff: (source: GitDiffSource) => void;
  /** Open an existing Live Variable in a dedicated edit tab. */
  openLiveVariableEdit: (uid: string, name: string) => void;
  /**
   * Open a Live Workflow in its dedicated edit tab. Optional `seedSteps`
   * preseeds a pending append — the editor stages (but does not persist)
   * a new step per given request, in declared order; the user reviews
   * and saves as usual. Ignored when the tab is already open (the
   * existing draft wins — reopening doesn't overwrite in-flight state).
   */
  openLiveWorkflowEdit: (uid: string, name: string, seedSteps?: WorkflowSeedStep[]) => void;
  /** Open an unsaved Live Variable binding draft — reachable from the Live Variables list page. */
  openCreateLiveVariable: () => void;
  /**
   * Open an unsaved Live Workflow draft. Mirrors `openCreateRequestTab`
   * for requests: the tab starts dirty, nothing is persisted until the
   * user clicks Save. `seedSteps` preseeds the draft's steps in declared
   * order — one from the Request editor's "Use response in workflow →
   * New workflow" action, many from the request tree's "Create
   * Workflow…" picker. `name` pre-names the draft (e.g. after the
   * source collection / folder) instead of the "New Workflow" default.
   */
  openCreateLiveWorkflow: (context?: { seedSteps?: WorkflowSeedStep[]; name?: string }) => void;
}
