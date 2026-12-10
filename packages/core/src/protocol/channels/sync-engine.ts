/**
 * Sync-engine bridge RPCs (Phase A) — the all-or-nothing mutation-batch
 * apply plus the per-entity post-state snapshot calls a freshly-mounted
 * renderer surface uses to bootstrap its mirror.
 */

import type { NotAcceptedApplyOutcome, NotAcceptedItem } from '../../sync';
import type { NotAcceptedVersionRead } from '../not-accepted-version';
import type {
  SyncApplyRequest,
  SyncApplyResponse,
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
  SyncRpcNotReadyResponse,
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

export interface SyncEngineRpc {
  /**
   * Apply a `MutationBatch` against the local oracle all-or-nothing
   * under the per-entity Web Lock. Mirrors `SyncApplyRequest` from
   * `@openheaders/core/protocol` — the `type` field is added by the
   * bridge layer, so the `req` shape is the request minus `type`. The
   * response is the oracle's structured ack (success → per-envelope
   * outcomes; failure → the offending mutationId + reason).
   */
  'oh.sync.apply': {
    req: Omit<SyncApplyRequest, 'type'>;
    res: SyncApplyResponse;
  };
  /**
   * Snapshot the active workspace's full Rule oracle state for a
   * freshly-mounted renderer surface — `(rule, setItemIds)` per uid,
   * matching the broadcast `rulePostState` payload. The renderer-side
   * mirror calls this on construction so subsequent writes can
   * synchronously enumerate live itemIds without round-tripping per
   * envelope (§19.4). Subsequent broadcasts overwrite per-uid; the
   * snapshot is only authoritative for ids the SW hasn't broadcast
   * since the surface mounted.
   */
  'oh.sync.snapshotRules': {
    req: { workspaceId?: string };
    res: { entries: SyncRulePostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full Environment oracle state.
   * Same semantics as `oh.sync.snapshotRules` for the Environment
   * entity — `(environment, varUids)` per envId, matching the
   * broadcast `environmentPostState` payload. Renderer-side env
   * mirrors call this on construction.
   */
  'oh.sync.snapshotEnvironments': {
    req: { workspaceId?: string };
    res: { entries: SyncEnvironmentPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full Collection oracle state.
   * Same semantics as `oh.sync.snapshotEnvironments` —
   * `(collection, varUids)` per uid, matching the broadcast
   * `collectionPostState` payload.
   */
  'oh.sync.snapshotCollections': {
    req: { workspaceId?: string };
    res: { entries: SyncCollectionPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's singleton workspace-variables
   * oracle state. Same semantics as the other snapshot RPCs;
   * `entries` carries 0 or 1 element (singleton — present once seeded,
   * absent on a cold oracle prior to the first seed).
   */
  'oh.sync.snapshotWorkspaceVariables': {
    req: { workspaceId?: string };
    res: { entries: SyncWorkspaceVariablesPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's singleton vault oracle state.
   * Same semantics as `oh.sync.snapshotWorkspaceVariables` — singleton
   * `entries` carries 0 or 1 element. Local-only by §12.3; the
   * payload never crosses any sync transport.
   */
  'oh.sync.snapshotVault': {
    req: { workspaceId?: string };
    res: { entries: SyncVaultPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's singleton trusted-roots oracle
   * state. Same semantics as `oh.sync.snapshotVault` — singleton
   * `entries` carries 0 or 1 element. Not sensitive.
   */
  'oh.sync.snapshotTrustedRoots': {
    req: { workspaceId?: string };
    res: { entries: SyncTrustedRootsPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the workspace's singleton spec-rules oracle state — its
   * rules file. Singleton `entries` carries 0 or 1 element, whose text
   * is null where the file was removed.
   */
  'oh.sync.snapshotSpecRules': {
    req: { workspaceId?: string };
    res: { entries: SyncSpecRulesPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the workspace's singleton workspace-roots oracle state —
   * the collection order of the three trees. Singleton `entries`
   * carries 0 or 1 element.
   */
  'oh.sync.snapshotWorkspaceRoots': {
    req: { workspaceId?: string };
    res: { entries: SyncWorkspaceRootsPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full Folder oracle state. Same
   * semantics as `oh.sync.snapshotCollections` — `(folder)` per uid,
   * matching the broadcast `folderPostState` payload. Folders whose
   * parent linkage isn't currently resolvable are skipped; they
   * republish on the next folder/parent broadcast that resolves the
   * chain.
   */
  'oh.sync.snapshotFolders': {
    req: { workspaceId?: string };
    res: { entries: SyncFolderPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full Request oracle state. Same
   * semantics as `oh.sync.snapshotRules` — `(request, setItemIds)` per
   * uid, matching the broadcast `requestPostState` payload.
   */
  'oh.sync.snapshotRequests': {
    req: { workspaceId?: string };
    res: { entries: SyncRequestPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full GrpcRequest oracle state. Same
   * semantics as `oh.sync.snapshotRequests` — `(grpcRequest, setItemIds)`
   * per uid, matching the broadcast `grpcRequestPostState` payload.
   */
  'oh.sync.snapshotGrpcRequests': {
    req: { workspaceId?: string };
    res: { entries: SyncGrpcRequestPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full WebSocketRequest oracle state.
   * Same semantics as `oh.sync.snapshotRequests` —
   * `(websocketRequest, setItemIds)` per uid, matching the broadcast
   * `websocketRequestPostState` payload.
   */
  'oh.sync.snapshotWebSocketRequests': {
    req: { workspaceId?: string };
    res: { entries: SyncWebSocketRequestPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full MqttRequest oracle state.
   * Same semantics as `oh.sync.snapshotRequests` —
   * `(mqttRequest, setItemIds)` per uid, matching the broadcast
   * `mqttRequestPostState` payload.
   */
  'oh.sync.snapshotMqttRequests': {
    req: { workspaceId?: string };
    res: { entries: SyncMqttRequestPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full GraphqlRequest oracle state.
   * Same semantics as `oh.sync.snapshotRequests` —
   * `(graphqlRequest, setItemIds)` per uid, matching the broadcast
   * `graphqlRequestPostState` payload.
   */
  'oh.sync.snapshotGraphqlRequests': {
    req: { workspaceId?: string };
    res: { entries: SyncGraphqlRequestPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full WebSocket response-example
   * oracle state. Each entry carries `{ wsResponseExample }` — frozen
   * flat record so no itemId map rides along.
   */
  'oh.sync.snapshotWsResponseExamples': {
    req: { workspaceId?: string };
    res: { entries: SyncWsResponseExamplePostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full MQTT response-example oracle
   * state. Each entry carries `{ mqttResponseExample }` — frozen flat
   * record so no itemId map rides along.
   */
  'oh.sync.snapshotMqttResponseExamples': {
    req: { workspaceId?: string };
    res: { entries: SyncMqttResponseExamplePostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full request-collection oracle
   * state. Mirror of `oh.sync.snapshotCollections` for the
   * request-collection entity type. Each entry carries the materialized
   * `{ collection, varUids, setOrderKeys }` triple.
   */
  'oh.sync.snapshotRequestCollections': {
    req: { workspaceId?: string };
    res: { entries: SyncRequestCollectionPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full request-folder oracle state.
   * Mirror of `oh.sync.snapshotFolders` for the request-folder entity
   * type. Folders whose parent linkage isn't currently resolvable are
   * skipped; they republish on the next folder/parent broadcast that
   * resolves the chain.
   */
  'oh.sync.snapshotRequestFolders': {
    req: { workspaceId?: string };
    res: { entries: SyncRequestFolderPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full Template oracle state. Same
   * semantics as `oh.sync.snapshotRequests` — `(template, setItemIds)`
   * per uid, matching the broadcast `templatePostState` payload.
   */
  'oh.sync.snapshotTemplates': {
    req: { workspaceId?: string };
    res: { entries: SyncTemplatePostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full template-collection oracle
   * state. Mirror of `oh.sync.snapshotRequestCollections` for the
   * template-collection entity type. Each entry carries the materialized
   * `{ collection, varUids, setOrderKeys }` triple.
   */
  'oh.sync.snapshotTemplateCollections': {
    req: { workspaceId?: string };
    res: { entries: SyncTemplateCollectionPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full template-folder oracle state.
   * Mirror of `oh.sync.snapshotRequestFolders` for the template-folder
   * entity type. Folders whose parent linkage isn't currently
   * resolvable are skipped.
   */
  'oh.sync.snapshotTemplateFolders': {
    req: { workspaceId?: string };
    res: { entries: SyncTemplateFolderPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full Live-Variable oracle state.
   * Each entry carries `{ liveVariable }` — LV is fully flat-scalar so
   * no itemId map rides along.
   */
  'oh.sync.snapshotLiveVariables': {
    req: { workspaceId?: string };
    res: { entries: SyncLiveVariablePostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full Live-Workflow oracle state.
   * Each entry carries `{ workflow }` — `steps` is a whole-array scalar
   * so no itemId map rides along.
   */
  'oh.sync.snapshotLiveWorkflows': {
    req: { workspaceId?: string };
    res: { entries: SyncLiveWorkflowPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full script-package oracle state.
   * Each entry carries `{ scriptPackage }` — fully flat-scalar so no
   * itemId map rides along.
   */
  'oh.sync.snapshotScriptPackages': {
    req: { workspaceId?: string };
    res: { entries: SyncScriptPackagePostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full response-example oracle state.
   * Each entry carries `{ responseExample }` — frozen flat record so no
   * itemId map rides along.
   */
  'oh.sync.snapshotResponseExamples': {
    req: { workspaceId?: string };
    res: { entries: SyncResponseExamplePostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full gRPC response-example oracle
   * state. Each entry carries `{ grpcResponseExample }` — frozen flat
   * record so no itemId map rides along.
   */
  'oh.sync.snapshotGrpcResponseExamples': {
    req: { workspaceId?: string };
    res: { entries: SyncGrpcResponseExamplePostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full spec oracle state. Each entry
   * carries `{ spec, setItemIds, setOrderKeys }` — the `files` set is
   * set-modeled (identity = file uid), matching the broadcast
   * `specPostState` payload.
   */
  'oh.sync.snapshotSpecs': {
    req: { workspaceId?: string };
    res: { entries: SyncSpecPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's full mock oracle state. Each entry
   * carries `{ mock, setItemIds, setOrderKeys }` — the `routes` set is
   * set-modeled (identity = route uid), matching the broadcast
   * `mockPostState` payload.
   */
  'oh.sync.snapshotMocks': {
    req: { workspaceId?: string };
    res: { entries: SyncMockPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's singleton oauth-bundle oracle
   * state. Same semantics as `oh.sync.snapshotVault` — singleton
   * `entries` carries 0 or 1 element. Local-only by §12.3; the
   * payload (token + secret material) never crosses any sync transport.
   */
  'oh.sync.snapshotOAuthBundle': {
    req: { workspaceId?: string };
    res: { entries: SyncOAuthBundlePostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's singleton pause-markers oracle
   * state. Same semantics as `oh.sync.snapshotVault` — singleton
   * `entries` carries 0 or 1 element. User-visible UX state, not
   * secrets.
   */
  'oh.sync.snapshotPauseMarkers': {
    req: { workspaceId?: string };
    res: { entries: SyncPauseMarkersPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the workspace's singleton people oracle state — a name
   * and a kind for each person a write of the workspace names. Same
   * semantics as `oh.sync.snapshotPauseMarkers` — singleton `entries`
   * carries 0 or 1 element. Not sensitive.
   */
  'oh.sync.snapshotPeople': {
    req: { workspaceId?: string };
    res: { entries: SyncPeoplePostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the workspace's singleton "Not accepted" record — the
   * entries a list shows now. Singleton `entries` carries 0 or 1
   * element. The record is the host's own: its own surfaces are
   * answered, a peer a hub serves is not.
   */
  'oh.sync.snapshotNotAccepted': {
    req: { workspaceId?: string };
    res: { entries: SyncNotAcceptedPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Apply "Not accepted" entries again. The host mints each named
   * entry's writes fresh and applies them with the entry's own discard,
   * a batch an entry, the oldest change first; what the person may
   * write is the door's to judge. One outcome an item named, in the
   * order applied: an entry that is not applied stays in the record.
   * The record is the host's own, so a peer a hub serves is not
   * answered.
   */
  'oh.sync.applyNotAcceptedAgain': {
    req: { workspaceId: string; items: NotAcceptedItem[] };
    res: { outcomes: NotAcceptedApplyOutcome[] };
  };
  /**
   * Read the person's version of a "Not accepted" entry's item: the
   * item as it would read with the entry's writes applied again. The
   * host folds the writes it holds over the item as it is now and keeps
   * nothing of the fold. The record is the host's own, so a peer a hub
   * serves is not answered.
   */
  'oh.sync.readNotAcceptedVersion': {
    req: { workspaceId: string } & NotAcceptedItem;
    res: NotAcceptedVersionRead;
  };
  /**
   * Snapshot the active workspace's singleton layout-state oracle
   * state. Same semantics as `oh.sync.snapshotPauseMarkers` — singleton
   * `entries` carries 0 or 1 element. Pure UX state, not secrets.
   */
  'oh.sync.snapshotLayoutState': {
    req: { workspaceId?: string };
    res: { entries: SyncLayoutStatePostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's singleton live-fallback-priority
   * oracle state (WS-C C14). Same semantics as
   * `oh.sync.snapshotPauseMarkers` — singleton `entries` carries 0 or 1
   * element. The renderer management UI's mirror calls this on mount
   * before the first broadcast lands. Not sensitive — members carry a
   * `Principal.id` + a self-reported host label, no secret.
   */
  'oh.sync.snapshotFallbackPriority': {
    req: { workspaceId?: string };
    res: { entries: SyncLiveFallbackPriorityPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the active workspace's singleton files oracle state. Same
   * semantics as `oh.sync.snapshotPauseMarkers` — singleton `entries`
   * carries 0 or 1 element. The catalog only governs `(fileId, hash,
   * filename, mimeType, size)` shells; the actual blob bytes live in
   * the platform `BlobStore` IDB and are read lazily on demand.
   */
  'oh.sync.snapshotFiles': {
    req: { workspaceId?: string };
    res: { entries: SyncFilesPostState[] } | SyncRpcNotReadyResponse;
  };
  /**
   * Snapshot the global-scope extensionWorkspace oracle's singleton
   * record. Same semantics as `oh.sync.snapshotFiles` — singleton
   * `entries` carries 0 or 1 element. Published by the global oracle
   * (lives above the per-workspace oracle so workspace switches don't
   * tear it down). Renderer mirrors call this on mount before the
   * first broadcast lands.
   */
  'oh.sync.snapshotExtensionWorkspaces': {
    req: Record<string, never>;
    res: { entries: SyncExtensionWorkspacePostState[] } | SyncRpcNotReadyResponse;
  };
}
