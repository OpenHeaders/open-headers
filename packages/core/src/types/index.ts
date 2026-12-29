// ── Common ─────────────────────────────────────────────────────────

// ── Backend connection (one joined back-end; the multi-backend plan §2) ──
export type { BackendConnection } from './backend-connection';
// ── CDP attach-scope vocabulary ────────────────────────────────────
export type {
  CdpRosterTab,
  CdpScopeMode,
  CdpTabStanding,
  NetworkThrottleConditions,
  TabEmulatedMedia,
  TabSystemOverrides,
} from './cdp';
export {
  cdpRosterTabSchema,
  cdpScopeModeSchema,
  networkThrottleConditionsSchema,
  readCdpAttachingTabs,
  readCdpPausedRoster,
  readCdpPinnedTabs,
  readCdpRoster,
  readCdpTabStanding,
  readNetworkThrottleConditions,
  readTabSystemOverrides,
  tabEmulatedMediaSchema,
  tabSystemOverridesSchema,
} from './cdp';
// ── CLI provisioning memory (last token written into cli.json) ──────
export type { CliProvisionRecord } from './cli-provision';
// ── Collection ─────────────────────────────────────────────────────
export type {
  AuthPoolEntry,
  Collection,
  CollectionTree,
  ContainerSettings,
  Folder,
  FolderNode,
  GraphqlRequestNode,
  GrpcRequestNode,
  InheritableSettingKey,
  InheritableSettings,
  MqttRequestNode,
  RequestNode,
  RuleNode,
  SpecGenerationChoices,
  SpecLink,
  TemplateNode,
  TreeNode,
  WebSocketRequestNode,
} from './collection';
export type {
  JsonArray,
  JsonObject,
  JsonPrimitive,
  JsonValue,
  OperationResult,
} from './common';
export { errorMessage, toError } from './common';
// ── Daemon auth token (long-lived peer credential; hashed) ──────────
export type {
  DaemonAuthToken,
  DaemonAuthTokenKind,
  DaemonClientFacts,
  DaemonClientKind,
  SaidDaemonClientFacts,
} from './daemon-auth-token';
// ── Daemon config (per-host configuration; carries host-install-id) ────
export type { DaemonConfig } from './daemon-config';
// ── Daemon-local users (the daemon's directory; Phase 5 team tier) ──
export type { DaemonPrincipalKind, DaemonUserRecord } from './daemon-users';
export { type DeviceTrust, type DeviceTrustedCertificate, EMPTY_DEVICE_TRUST } from './device-trust';
// ── Editing-scope view state (per-tab snapshots + donor record) ──
export type {
  DonorRecord,
  EditingScopeViewStateApi,
  EditingScopeViewStateEnvelope,
  SurfaceType,
  UseEditingScopeViewStateOptions,
} from './editing-scope-view-state';
// ── Extension workspace (browser-side multi-workspace record) ─────
export type {
  ExtensionWorkspace,
  ExtensionWorkspaceImportedFrom,
  ExtensionWorkspaceKind,
  ExtensionWorkspaceSource,
  WorkspaceVisibility,
} from './extension-workspace';
// ── GraphQL request ────────────────────────────────────────────────
export type { GraphqlAuth, GraphqlRequest, GraphqlRequestSeed } from './graphql-request';
// ── gRPC request ───────────────────────────────────────────────────
export type {
  ExecutedGrpcMessageFrame,
  ExecutedGrpcScriptMark,
  ExecutedGrpcScripts,
  ExecutedGrpcSnapshot,
} from './grpc-execution';
export type {
  ExecutedGrpcReflection,
  GrpcReflectedDefinition,
  GrpcReflectedFile,
  GrpcReflectionFailure,
  GrpcReflectionRefusedName,
} from './grpc-reflection';
export type {
  GrpcAuth,
  GrpcMetadataPair,
  GrpcMethodRef,
  GrpcRequest,
  GrpcRequestSeed,
  GrpcSpecLink,
} from './grpc-request';
export type {
  CapturedGrpcMessageFrame,
  CapturedGrpcRequest,
  CapturedGrpcResponse,
  GrpcResponseExample,
} from './grpc-response-example';
export type {
  HarEventSourceMessage,
  HarSourceMessage,
  HarWebSocketMessage,
  InspectorHarBody,
  InspectorHarEntry,
  InspectorHarEntrySource,
  InspectorHarHeaderCapture,
  InspectorHarLog,
  InspectorHarPage,
  InspectorHarPageTimings,
  InspectorNavTiming,
  InspectorRawTiming,
} from './har-source';
// ── DevTools HAR-source wire ───────────────────────────────────────
export {
  HAR_SOURCE_PORT_PREFIX,
  harSourcePortName,
  parseHarSourcePortName,
} from './har-source';
// ── Identity (universal schema; synthetic in Mode 1 / Mode 2 localhost) ─
export type {
  HostKind,
  Org,
  Session,
  SessionSource,
  SyntheticIdentityRecord,
  User,
  UserIdentity,
  UserIdentityKind,
} from './identity';
// ── Identity ACL (membership, principal, workspace-role, daemon-admin) ─
export type {
  AuditCapability,
  AuditCapabilityDenyReason,
  AuditDecision,
  AuditLogEntry,
  DaemonAdmin,
  OrgMembership,
  OrgPrimaryRole,
  Principal,
  WorkspaceRole,
  WorkspaceRoleAssignment,
  WorkspaceRoleOrigin,
} from './identity-acl';
// ── Live Variables + Workflows ────────────────────────────────────
export type {
  CallWorkflowStep,
  Capture,
  ChainWorkflow,
  Criterion,
  ExpectWorkflowStep,
  Extractor,
  ExtractorKind,
  KnownWorkflowStep,
  ListenWorkflowStep,
  LiveVariable,
  LiveVariableOverride,
  LiveWorkflow,
  PriorityRef,
  PrioritySortMode,
  RefreshPolicy,
  RefreshPolicyKind,
  RetryBackoff,
  RunnableWorkflow,
  SendWorkflowStep,
  SessionWorkflowStep,
  StatusClass,
  StatusMatch,
  StepGate,
  StepGateClause,
  StepGateClauseKind,
  StepPoll,
  StepRetryPolicy,
  UnknownWorkflowStep,
  WorkflowStep,
} from './live';
// ── Live cache row ─────────────────────────────────────────────────
export type {
  LiveValueRecord,
  RefreshHealth,
  WorkflowPlaceWait,
  WorkflowRunCache,
  WorkflowStepOutcome,
} from './live-cache';
// ── Offline-fallback priority list (WS-C C14) ──────────────────────
export type { LiveFallbackPriorityMember, LiveFallbackPrioritySnapshot } from './live-fallback-priority';
// ── Mocks ──────────────────────────────────────────────────────────
export type {
  AnswersMockRoute,
  FixedMockAnswer,
  KnownMockRoute,
  KnownMockWhenRow,
  ListMockRoute,
  Mock,
  MockAnswer,
  MockRoute,
  MockWhenRow,
  UnknownMockAnswer,
  UnknownMockRoute,
  UnknownMockWhenRow,
} from './mock';
export type {
  ExecutedMqttConnack,
  ExecutedMqttEnd,
  ExecutedMqttEvent,
  ExecutedMqttGrant,
  ExecutedMqttLost,
  ExecutedMqttMessage,
  ExecutedMqttOutcome,
  ExecutedMqttReconnected,
  ExecutedMqttReconnecting,
  ExecutedMqttScriptMark,
  ExecutedMqttScripts,
  ExecutedMqttSnapshot,
  ExecutedMqttSubscribed,
  ExecutedMqttUnsubscribed,
} from './mqtt-execution';
// ── MQTT request ───────────────────────────────────────────────────
export type {
  MqttAuth,
  MqttLastWill,
  MqttMessageProperties,
  MqttPayloadFormat,
  MqttRequest,
  MqttRequestProtocolVersion,
  MqttRequestQos,
  MqttRequestSeed,
  MqttRetainHandling,
  MqttSavedMessage,
  MqttSpecLink,
  MqttTopicRow,
  MqttUserPropertyRow,
} from './mqtt-request';
// ── MQTT response example ──────────────────────────────────────────
export type {
  CapturedMqttEnd,
  CapturedMqttEvent,
  CapturedMqttRequest,
  CapturedMqttResponse,
  MqttResponseExample,
} from './mqtt-response-example';
// ── Observability (local-first log ring) ──────────────────────────
export type { LogEntry, LogEntryContext, LogLevel, LogSubsystem } from './observability';
// ── People (who a workspace's work is by) ──────────────────────────
export { EMPTY_PEOPLE, type People, type Person } from './people';
export type {
  ProxyCaptureSettings,
  ProxyCaptureStatus,
  ProxyRoutingMode,
  ProxyRoutingPeerState,
  ProxyRoutingStatus,
} from './proxy-capture';
export type {
  ProxyCaPublicInfo,
  ProxyCaRecord,
  ProxyTrustChange,
  ProxyTrustStoreId,
  ProxyTrustStoreState,
} from './proxy-trust';
// ── Request ────────────────────────────────────────────────────────
export type {
  AuthConfig,
  AuthType,
  BodyType,
  ConcreteAuthConfig,
  CredentialsMode,
  DialPolicy,
  ExecutionPlaceRole,
  FileRef,
  FormField,
  HttpMethod,
  HttpVersion,
  InheritAuth,
  MultipartPart,
  OAuth2Auth,
  OAuth2Flow,
  PathParam,
  ProxyMode,
  QueryParam,
  Request,
  RequestBody,
  RequestHeader,
  RequestSeed,
  RequestSpecLink,
  ResiliencePolicy,
  TlsPolicy,
  TlsVersion,
} from './request';
// ── Request execution ──────────────────────────────────────────────
export type {
  AuthSource,
  ExecutedAuthAttribution,
  ExecutedHeldBack,
  ExecutedPeerCertificate,
  ExecutedProxyRoute,
  ExecutedRedirectHop,
  ExecutedRequestErrorHint,
  ExecutedRequestSize,
  ExecutedRequestSnapshot,
  ExecutedScriptChainStep,
  ExecutedScriptFold,
  ExecutedSessionScriptMark,
  ExecutedTlsFacts,
  ExecutedWireCapture,
  HeldBackEntries,
  HeldBackScript,
  InheritedSettingSource,
  LiveHeldBack,
  OpenInTabErrorHint,
  ScriptEventLevelSummary,
  ScriptEventSummary,
  SentAsWrittenReference,
  TrustCertificateErrorHint,
} from './request-execution';
export { MAX_SESSION_SCRIPT_MARKS } from './request-execution';
// ── Response example ───────────────────────────────────────────────
export type { CapturedRequest, CapturedResponse, ResponseExample } from './response-example';
// ── Rule ───────────────────────────────────────────────────────────
export type {
  ApiResourceType,
  AuthAction,
  AuthRule,
  BlockAction,
  BlockRule,
  ConditionType,
  DelayAction,
  DelayRule,
  DnrRuleType,
  ExtensionRuleType,
  FetchCapableRuleType,
  HeaderAction,
  HeaderModification,
  HeaderOperation,
  HeaderRule,
  InjectAction,
  InjectRule,
  InjectSource,
  InjectTrigger,
  InjectType,
  MessageFilter,
  MessageOperation,
  QueryParamAction,
  QueryParamEntry,
  QueryParamOperation,
  QueryParamRule,
  RedirectAction,
  RedirectRule,
  RequestBodyAction,
  RequestBodyRule,
  RequestBodyType,
  ResourceType,
  ResponseAction,
  ResponseBodyType,
  ResponseRule,
  ResponseSource,
  Rule,
  RuleBase,
  RuleCondition,
  RuleType,
  SseAction,
  SseRule,
  WsAction,
  WsDirection,
  WsRule,
} from './rule';
// ── Rule draft (pre-fill handoff) ─────────────────────────────────
export type {
  BlockRuleDraft,
  DelayRuleDraft,
  HeaderRuleDraft,
  HeaderRuleDraftHeader,
  InjectRuleDraft,
  QueryParamDraftEntry,
  QueryParamRuleDraft,
  RedirectRuleDraft,
  RequestBodyRuleDraft,
  ResponseRuleDraft,
  RuleDraft,
  RuleDraftBase,
  RuleDraftType,
  SseRuleDraft,
  WsRuleDraft,
} from './rule-draft';
// ── Script packages ────────────────────────────────────────────────
export type { ScriptPackage } from './script-package';
export {
  EMPTY_SECRET_MANAGER_CONNECTIONS,
  type HashicorpAuthMethod,
  type OnePasswordAuthLane,
  type SecretManagerConnection,
  type SecretManagerConnectionConfig,
  type SecretManagerConnections,
} from './secret-manager-connections';
// ── Shadow arbitration ─────────────────────────────────────────────
export type { ShadowAttribution, ShadowKind } from './shadow';
// ── A site’s service worker and the rules of a tab ────────────────
export type { SiteWorkerHandling, SiteWorkerState } from './site-worker';
// ── Specs ──────────────────────────────────────────────────────────
export type { Spec, SpecFile, SpecFormat } from './spec';
export type { SpecRules } from './spec-rules';
// ── Subsystem status snapshot ──────────────────────────────────────
export type {
  BackendSyncStatus,
  BackendSyncStatusSnapshot,
  StatusEntry,
  StatusLevel,
  StatusSnapshot,
  StatusSubsystem,
  SyncPeerEntry,
} from './status';
// ── Storage ────────────────────────────────────────────────────────
export { GITIGNORE } from './storage';
// ── System-plane proxy (per-device, never synced) ─────────────
export type {
  DesktopSystemProxyMode,
  NodeSystemProxyMode,
  SystemProxyMode,
  SystemProxyOsSnapshot,
  SystemProxyResolution,
  SystemProxyResolvedEntry,
  SystemProxyResolvedSource,
  SystemProxySettings,
} from './system-proxy';
// ── Telemetry ──────────────────────────────────────────────────────
export type {
  DeliveryMode,
  Evidence,
  RequestRecord,
  RuleSnapshot,
  RuleSnapshotHeaderMod,
  TabTelemetrySnapshot,
  TrackedResourceType,
} from './telemetry';

// ── Template ──────────────────────────────────────────────────────
export type { Template } from './template';
// ── Per-tab tracked-resource state ─────────────────────────────────
export type { ObservationSource, TrackedResource } from './tracking';
export {
  EMPTY_TREE_ORDER,
  isMergedTreeOrder,
  type LegacyTreeContainerOrder,
  type TreeContainerChildren,
  type TreeContainerOrder,
  type TreeOrderRecord,
  treeContainerKey,
  treeOrderChildren,
} from './tree-order';
export { EMPTY_TRUSTED_ROOTS, type TrustedRoot, type TrustedRoots } from './trusted-roots';
// ── Variable ───────────────────────────────────────────────────────
export type {
  Environment,
  ResolutionContext,
  ResolvedVariable,
  SecretLocator,
  SecretProviderId,
  TotpAlgorithm,
  Variable,
  VariableScope,
  Vault,
  VaultSecret,
  VaultSecretClientCertificate,
  VaultSecretKind,
  VaultSecretManager,
  VaultSecretString,
  VaultSecretTotp,
  WorkspaceVariables,
} from './variable';
// ── Rule verdict (per-tab "applicable rule" rulings) ──────────────
export type { ActiveRule, RuleVerdict, SilentMatchRecord } from './verdict';
// ── View mode (popup vs sidepanel) ────────────────────────────────
export type { ViewMode } from './view-mode';
export { DEFAULT_VIEW_MODE, VIEW_MODE_STORAGE_KEY } from './view-mode';
// ── WebSocket execution ────────────────────────────────────────────
export type {
  ExecutedWsAckTimeout,
  ExecutedWsClose,
  ExecutedWsLifecycle,
  ExecutedWsLost,
  ExecutedWsMessage,
  ExecutedWsOutcome,
  ExecutedWsReconnected,
  ExecutedWsReconnecting,
  ExecutedWsScriptMark,
  ExecutedWsScripts,
  ExecutedWsSnapshot,
} from './websocket-execution';
// ── WebSocket request ──────────────────────────────────────────────
export type {
  SocketIoProtocol,
  WebSocketAuth,
  WebSocketBinaryEncoding,
  WebSocketEventRow,
  WebSocketFlavor,
  WebSocketHeaderPair,
  WebSocketMessageFormat,
  WebSocketQueryParam,
  WebSocketRequest,
  WebSocketRequestSeed,
  WebSocketSavedMessage,
  WebSocketSpecLink,
} from './websocket-request';
// ── Workspace ──────────────────────────────────────────────────────
export type { Workspace, WorkspaceOrder, WorkspaceSection } from './workspace';
// ── Workspace export selection ─────────────────────────────────────
export type { ExportSelection } from './workspace-export-selection';
// ── Workspace import dedup ─────────────────────────────────────────
export type { DedupMatchEntry, DedupMatchesResult, FindMatchesArgs } from './workspace-import';
export { EMPTY_WORKSPACE_ROOTS, type WorkspaceRoots } from './workspace-roots';
// ── WebSocket response example ─────────────────────────────────────
export type {
  CapturedWsClose,
  CapturedWsMessage,
  CapturedWsRequest,
  CapturedWsResponse,
  WsResponseExample,
} from './ws-response-example';
