/**
 * RequestsContext — bundled request + request-collection + request-folder
 * provider for popup, sidepanel, panel, and workbench surfaces.
 *
 * Mirrors `RuleProvider`'s shape (per MWPT-FULL § 4.1 + § 8.3.7): one
 * Provider owns all three storage subscriptions (`wsKeys.requests`,
 * `wsKeys.requestCollections`, `wsKeys.requestFolders`) and composes
 * `requestCollectionTrees` in the renderer via `buildRequestCollectionTrees`.
 *
 *   - `activeWorkspaceIdOverride` set ⇒ workbench (override) branch:
 *     reads the three storage keys via `hostStorage.subscribe`;
 *     request entity CRUD routes through `request-write-client` with
 *     the explicit workspaceId. Diverged tabs editing workspace W2
 *     see and write to W2's data, regardless of the runtime-Active
 *     workspace.
 *   - `activeWorkspaceIdOverride` unset ⇒ legacy (system surface)
 *     branch: reads via `getLocalRequests` / `getLocalRequestCollections`
 *     / `getLocalRequestCollectionTrees` RPCs + `requestsUpdated`
 *     broadcast; CRUD via the legacy `hostBridge.call('createLocalRequest'|...)`
 *     handlers.
 *
 * Override-branch coverage: collection + folder CRUD (create / rename /
 * delete) all route through Phase B helpers with the explicit
 * editing-scope workspaceId. Folder parent-ref resolution reads the
 * per-workspace SYNC MIRRORS (not the React snapshots) to mirror the
 * SW's `resolveRequestFolderParent` — the mirrors are post-ack
 * consistent, so a folder can be created inside a collection minted in
 * the same gesture (the Generate Collection flow). Folder reorder/move
 * is not yet wired (no UI gesture in v1; deferred to a separate pass).
 */

import {
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_FOLDER_CHILDREN_PATH,
  REQUEST_FOLDER_ENTITY_TYPE,
  REQUEST_FOLDER_ITEMS_PATH,
  type RequestFolderParentRef,
} from '@openheaders/core/sync';
import type {
  Collection,
  CollectionTree,
  GraphqlRequest,
  GrpcRequest,
  MqttRequest,
  Request,
  SpecLink,
  Variable,
  WebSocketRequest,
} from '@openheaders/core/types';
import { withDefaultAuthConfig } from '@openheaders/core/auth-inheritance';
import { HTTP_INHERITABLE_SETTING_KEYS } from '@openheaders/core/schemas';
import { generateUid, toFolderName } from '@openheaders/core/utils';
import { hostBridge, type BridgeRpcResponse } from '@openheaders/core/bridge';
import type React from 'react';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AuthConfig,
  ExecutedGrpcSnapshot,
  ExecutedMqttSnapshot,
  ExecutedRequestSnapshot,
  ExecutedWsSnapshot,
} from '@openheaders/core/types';
import { buildRequestCollectionTrees, mirrorSlotReader } from '../shared/local-tree-builder';
import { hostStorage, type PersistedLocalFolder, wsKeys } from '@openheaders/core/storage';
import { trackProductTelemetryEvent } from '../shared/product-telemetry';
import { isSseResponse } from '../workbench/components/request-editor/response/response-sse';
import {
  applyRequestCollectionCreate,
  applyRequestCollectionDelete,
  applyRequestCollectionRename,
  applyRequestCollectionSetAuthPool,
  applyRequestCollectionSetScripts,
  applyRequestCollectionSetSpecLink,
  applyRequestCollectionVariablesReplacement,
} from '../shared/sync/request-collection-write-client';
import {
  applyRequestFolderCreate,
  applyRequestFolderDelete,
  applyRequestFolderRename,
  applyRequestFolderSetAuthPool,
  applyRequestFolderSetScripts,
} from '../shared/sync/request-folder-write-client';
import {
  applyGrpcRequestCreate,
  applyGrpcRequestDelete,
  applyGrpcRequestUpdate,
  type GrpcRequestUpdates,
} from '../shared/sync/grpc-request-write-client';
import {
  applyWebSocketRequestCreate,
  applyWebSocketRequestDelete,
  applyWebSocketRequestUpdate,
  type WebSocketRequestUpdates,
} from '../shared/sync/websocket-request-write-client';
import {
  applyMqttRequestCreate,
  applyMqttRequestDelete,
  applyMqttRequestUpdate,
  type MqttRequestUpdates,
} from '../shared/sync/mqtt-request-write-client';
import {
  applyGraphqlRequestCreate,
  applyGraphqlRequestDelete,
  applyGraphqlRequestUpdate,
  type GraphqlRequestUpdates,
} from '../shared/sync/graphql-request-write-client';
import {
  applyConvertRequestToGraphql,
  type ConvertRequestToGraphqlResult,
} from '../shared/sync/convert-request-to-graphql';
import { applyRequestCreate, applyRequestDelete, applyRequestUpdate } from '../shared/sync/request-write-client';
import { getRequestCollectionSyncMirrorForWorkspace } from './mirrors/request-collection-sync-mirror';
import { getRequestFolderSyncMirrorForWorkspace } from './mirrors/request-folder-sync-mirror';
import { requestTreeMirrors, resolveFolderParentBySlot, resolveTreeParentRef } from '../shared/sync/tree-placement';

export type RequestWriteResult = BridgeRpcResponse<'updateLocalRequest'>;

/** Structured ack for gRPC request writes (no legacy RPC shape to mirror). */
export type GrpcRequestWriteResult =
  | { ok: true }
  | { ok: false; reason: 'not-found' }
  | { ok: false; reason: 'other'; message?: string };

/** Structured ack for WebSocket request writes — same anatomy as {@link GrpcRequestWriteResult}. */
export type WebSocketRequestWriteResult = GrpcRequestWriteResult;

/** Structured ack for MQTT request writes — same anatomy as {@link GrpcRequestWriteResult}. */
export type MqttRequestWriteResult = GrpcRequestWriteResult;

/** Structured ack for GraphQL request writes — same anatomy as {@link GrpcRequestWriteResult}. */
export type GraphqlRequestWriteResult = GrpcRequestWriteResult;

export interface RequestsContextValue {
  requests: Request[];
  /**
   * gRPC requests — the sibling entity kind sharing the collection
   * tree. Populated on the override branch (workbench surfaces);
   * system surfaces have no gRPC gesture and leave it empty.
   */
  grpcRequests: GrpcRequest[];
  /**
   * WebSocket requests — the session-shaped sibling entity kind
   * sharing the collection tree. Same population rules as
   * {@link grpcRequests}.
   */
  websocketRequests: WebSocketRequest[];
  /**
   * MQTT requests — the pub/sub session-shaped sibling entity kind
   * sharing the collection tree. Same population rules as
   * {@link grpcRequests}.
   */
  mqttRequests: MqttRequest[];
  /**
   * GraphQL requests — the own entity kind executed as an HTTP send
   * through the compile, sharing the collection tree. Same population
   * rules as {@link grpcRequests}.
   */
  graphqlRequests: GraphqlRequest[];
  collections: Collection[];
  /**
   * Flat request-folder list. Populated on the override branch
   * (workbench surfaces — per-key storage subscribe); the legacy
   * branch renders folders only through `collectionTrees` and leaves
   * this empty. Consumers that need folder-entity fields the tree
   * nodes don't carry (the ancestor script slots) read this.
   */
  folders: PersistedLocalFolder[];
  collectionTrees: CollectionTree[];
  isReady: boolean;

  getRequest: (requestUid: string) => Promise<Request | null>;

  createRequest: (input: {
    name: string;
    collectionUid?: string;
    parentPath?: string;
    seed?: Partial<Request>;
  }) => Promise<Request | null>;
  updateRequest: (
    requestUid: string,
    updates: Partial<Omit<Request, 'uid' | 'path' | 'schemaVersion' | 'version'>>,
  ) => Promise<RequestWriteResult>;
  deleteRequest: (requestUid: string) => Promise<boolean>;

  /**
   * gRPC request CRUD — override branch only (the workbench is the
   * only surface with gRPC gestures); the legacy branch resolves
   * null/false.
   */
  createGrpcRequest: (input: {
    name: string;
    parentPath: string;
    seed?: Partial<GrpcRequest>;
  }) => Promise<GrpcRequest | null>;
  updateGrpcRequest: (grpcRequestUid: string, updates: GrpcRequestUpdates) => Promise<GrpcRequestWriteResult>;
  deleteGrpcRequest: (grpcRequestUid: string) => Promise<boolean>;

  /**
   * WebSocket request CRUD — override branch only (the workbench is
   * the only surface with WebSocket gestures); the legacy branch
   * resolves null/false. `seed.flavor` distinguishes the creation
   * menu's WebSocket / Socket.IO entries (absent = raw).
   */
  createWebSocketRequest: (input: {
    name: string;
    parentPath: string;
    seed?: Partial<WebSocketRequest>;
  }) => Promise<WebSocketRequest | null>;
  updateWebSocketRequest: (
    webSocketRequestUid: string,
    updates: WebSocketRequestUpdates,
  ) => Promise<WebSocketRequestWriteResult>;
  deleteWebSocketRequest: (webSocketRequestUid: string) => Promise<boolean>;

  /**
   * MQTT request CRUD — override branch only (the workbench is the
   * only surface with MQTT gestures); the legacy branch resolves
   * null/false.
   */
  createMqttRequest: (input: {
    name: string;
    parentPath: string;
    seed?: Partial<MqttRequest>;
  }) => Promise<MqttRequest | null>;
  updateMqttRequest: (mqttRequestUid: string, updates: MqttRequestUpdates) => Promise<MqttRequestWriteResult>;
  deleteMqttRequest: (mqttRequestUid: string) => Promise<boolean>;

  /**
   * GraphQL request CRUD — override branch only (the workbench is the
   * only surface with GraphQL gestures); the legacy branch resolves
   * null/false.
   */
  createGraphqlRequest: (input: {
    name: string;
    parentPath: string;
    seed?: Partial<GraphqlRequest>;
  }) => Promise<GraphqlRequest | null>;
  updateGraphqlRequest: (
    graphqlRequestUid: string,
    updates: GraphqlRequestUpdates,
  ) => Promise<GraphqlRequestWriteResult>;
  deleteGraphqlRequest: (graphqlRequestUid: string) => Promise<boolean>;

  /**
   * "Convert to GraphQL request" — the explicit tree operation: the
   * HTTP request (graphql body mode) becomes a GraphqlRequest in the
   * same slot, its saved responses following, and the HTTP entity is
   * removed. Override branch only; the legacy branch resolves null.
   */
  convertRequestToGraphql: (requestUid: string) => Promise<ConvertRequestToGraphqlResult | null>;

  /**
   * `arrival`: a door brings the collection in (an import, a spec's
   * generation) — the person did not make it by hand, and the host
   * holds it until it is trusted. A surface whose write carries no such
   * word makes nothing when asked for one.
   */
  createCollection: (name: string, options?: { arrival?: boolean }) => Promise<Collection | null>;
  renameCollection: (collectionUid: string, name: string) => Promise<boolean>;
  deleteCollection: (collectionUid: string) => Promise<boolean>;

  createFolder: (name: string, parentPath: string) => Promise<{ uid: string; path: string; name: string } | null>;
  renameFolder: (folderUid: string, name: string) => Promise<boolean>;
  deleteFolder: (folderUid: string) => Promise<boolean>;

  /**
   * Set a request collection's / folder's ancestor script slots.
   * Override branch only (workbench surfaces — the import modals and
   * the scripts editor); the legacy branch resolves `false` (system
   * surfaces never edit ancestor scripts).
   */
  setCollectionScripts: (
    collectionUid: string,
    scripts: { preRequestScript?: string; postResponseScript?: string },
  ) => Promise<boolean>;
  setFolderScripts: (
    folderUid: string,
    scripts: { preRequestScript?: string; postResponseScript?: string },
  ) => Promise<boolean>;

  /** Ancestor default auth — same override-branch discipline as the
   *  script setters (import modals + the Authorization editor). */
  /** Land one config as the container pool's default entry (imports,
   *  spec updates). An `inherit` config lands nothing — the level stays
   *  transparent. */
  setCollectionAuth: (collectionUid: string, auth: AuthConfig) => Promise<boolean>;
  setFolderAuth: (folderUid: string, auth: AuthConfig) => Promise<boolean>;

  /** Replace a collection's variables list — import-modal landing leg
   *  (fresh collections; rows arrive uid-minted). Same override-branch
   *  discipline as the other ancestor setters. */
  setCollectionVariables: (collectionUid: string, variables: Variable[]) => Promise<boolean>;

  /** Spec generation bookkeeping — written once by the spec editor's
   *  Generate Collection landing. Same override-branch discipline. */
  setCollectionSpecLink: (collectionUid: string, specLink: SpecLink) => Promise<boolean>;

  execute: (input: {
    requestUid?: string;
    draft?: Request;
    environmentId?: string;
    /** Caller-minted id — lets the send push `requestStreamEvent` live
     *  frames and be stopped via `abortRequestSend` (hosts without the
     *  streaming leg ignore it). */
    sendId?: string;
  }) => Promise<ExecutedRequestSnapshot | null>;

  /** gRPC Invoke — the GrpcRequest entity's executor channel; executed
   *  on node-runtime hosts and, on the extension workbench, in the
   *  page realm over the delegating transport to the place the frame
   *  names (the editor gates the button off the `requestRuntime` /
   *  `delegatedGrpcDispatch` capabilities). `sendId`
   *  joins the same active-send registry, so the in-flight call
   *  cancels via `abortRequestSend`. */
  executeGrpc: (input: {
    grpcRequestUid?: string;
    draft?: GrpcRequest;
    environmentId?: string;
    sendId?: string;
  }) => Promise<ExecutedGrpcSnapshot | null>;

  /** WebSocket Connect — the WebSocketRequest entity's executor
   *  channel; executed on node-runtime hosts, and IN the page realm on
   *  surfaces carrying the `wsPageSession` capability (the extension
   *  workbench answers the channel locally over the platform socket —
   *  the editor gates Connect off `requestRuntime` OR that marker;
   *  browser surfaces with neither keep the honest disabled posture).
   *  `sendId` is required: it keys the `sendWsMessage` /
   *  `closeWsSession` riders and the shared active-send registry
   *  (`abortRequestSend` = Stop). The promise resolves when the
   *  SESSION settles, with the whole-session snapshot. */
  executeWebSocket: (input: {
    webSocketRequestUid?: string;
    draft?: WebSocketRequest;
    environmentId?: string;
    sendId: string;
  }) => Promise<ExecutedWsSnapshot | null>;

  /** MQTT Connect — the MqttRequest entity's executor channel, the
   *  `executeWebSocket` sibling: executed on node-runtime hosts (the
   *  scheme picks the transport there); browser surfaces keep the
   *  honest disabled posture until the page-realm leg lands. `sendId`
   *  is required: it keys the `publishMqttMessage` /
   *  `setMqttSubscription` / `closeMqttSession` riders and the shared
   *  active-send registry (`abortRequestSend` = Stop). The promise
   *  resolves when the SESSION settles, with the whole-session
   *  snapshot. */
  executeMqtt: (input: {
    mqttRequestUid?: string;
    draft?: MqttRequest;
    environmentId?: string;
    sendId: string;
  }) => Promise<ExecutedMqttSnapshot | null>;

  /** GraphQL Query — the GraphqlRequest entity's executor channel. The
   *  executing host compiles the entity ONCE into its HTTP send and
   *  runs the HTTP pipeline (the SW natively, the node hosts in-process,
   *  the web tab forwarded to its daemon), so the answer IS an HTTP
   *  snapshot. `operationName` overrides the stored pick for this send;
   *  `sendId` joins the same live-stream + `abortRequestSend` registry
   *  as `execute`. */
  executeGraphql: (input: {
    graphqlRequestUid?: string;
    draft?: GraphqlRequest;
    operationName?: string;
    environmentId?: string;
    sendId?: string;
  }) => Promise<ExecutedRequestSnapshot | null>;

  /** GraphQL subscription — the `executeWebSocket` sibling for a
   *  GraphqlRequest whose picked operation is a subscription: the
   *  executing host compiles the entity into the WebSocket session it
   *  rides and runs it on the WebSocket plane with the
   *  `graphql-transport-ws` client mounted, so the answer IS a WebSocket
   *  snapshot and the frames ride `wsStreamEvent`. Answered where
   *  `executeWebSocket` is answered. `sendId` is required: it keys the
   *  `closeWsSession` rider (Stop) and the shared active-send registry.
   *  The promise resolves when the SESSION settles. */
  executeGraphqlSubscription: (input: {
    graphqlRequestUid?: string;
    draft?: GraphqlRequest;
    operationName?: string;
    environmentId?: string;
    sendId: string;
  }) => Promise<ExecutedWsSnapshot | null>;
}

const defaultContextValue: RequestsContextValue = {
  requests: [],
  grpcRequests: [],
  websocketRequests: [],
  mqttRequests: [],
  graphqlRequests: [],
  collections: [],
  folders: [],
  collectionTrees: [],
  isReady: false,
  getRequest: () => Promise.resolve(null),
  createRequest: () => Promise.resolve(null),
  updateRequest: () => Promise.resolve({ ok: false, reason: 'other', message: 'no provider' }),
  deleteRequest: () => Promise.resolve(false),
  createGrpcRequest: () => Promise.resolve(null),
  updateGrpcRequest: () => Promise.resolve({ ok: false, reason: 'other', message: 'no provider' }),
  deleteGrpcRequest: () => Promise.resolve(false),
  createWebSocketRequest: () => Promise.resolve(null),
  updateWebSocketRequest: () => Promise.resolve({ ok: false, reason: 'other', message: 'no provider' }),
  deleteWebSocketRequest: () => Promise.resolve(false),
  createMqttRequest: () => Promise.resolve(null),
  updateMqttRequest: () => Promise.resolve({ ok: false, reason: 'other', message: 'no provider' }),
  deleteMqttRequest: () => Promise.resolve(false),
  createGraphqlRequest: () => Promise.resolve(null),
  convertRequestToGraphql: () => Promise.resolve(null),
  updateGraphqlRequest: () => Promise.resolve({ ok: false, reason: 'other', message: 'no provider' }),
  deleteGraphqlRequest: () => Promise.resolve(false),
  createCollection: () => Promise.resolve(null),
  renameCollection: () => Promise.resolve(false),
  deleteCollection: () => Promise.resolve(false),
  createFolder: () => Promise.resolve(null),
  renameFolder: () => Promise.resolve(false),
  deleteFolder: () => Promise.resolve(false),
  setCollectionScripts: () => Promise.resolve(false),
  setFolderScripts: () => Promise.resolve(false),
  setCollectionAuth: () => Promise.resolve(false),
  setFolderAuth: () => Promise.resolve(false),
  setCollectionVariables: () => Promise.resolve(false),
  setCollectionSpecLink: () => Promise.resolve(false),
  execute: () => Promise.resolve(null),
  executeGrpc: () => Promise.resolve(null),
  executeWebSocket: () => Promise.resolve(null),
  executeMqtt: () => Promise.resolve(null),
  executeGraphql: () => Promise.resolve(null),
  executeGraphqlSubscription: () => Promise.resolve(null),
};

export const RequestsContext = createContext<RequestsContextValue>(defaultContextValue);

interface RequestsProviderProps {
  children: React.ReactNode;
  surfaceId: string;
  /**
   * Editing-scope workspace id override (workbench surface only).
   * See `RuleProvider` / `EnvironmentProvider` for the full discipline
   * contract. System surfaces (popup / sidepanel / panel) MUST NOT
   * pass this prop.
   */
  activeWorkspaceIdOverride?: string | null;
}

export const RequestsProvider: React.FC<RequestsProviderProps> = ({
  children,
  surfaceId,
  activeWorkspaceIdOverride,
}) => {
  const isOverridden = activeWorkspaceIdOverride !== undefined;
  const [requests, setRequests] = useState<Request[]>([]);
  const [grpcRequests, setGrpcRequests] = useState<GrpcRequest[]>([]);
  const [websocketRequests, setWebSocketRequests] = useState<WebSocketRequest[]>([]);
  const [mqttRequests, setMqttRequests] = useState<MqttRequest[]>([]);
  const [graphqlRequests, setGraphqlRequests] = useState<GraphqlRequest[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [folders, setFolders] = useState<PersistedLocalFolder[]>([]);
  const [collectionTrees, setCollectionTrees] = useState<CollectionTree[]>([]);
  const [isReady, setIsReady] = useState(false);
  const overrideIdRef = useRef<string | null>(null);

  // ── Read path (legacy branch) ──────────────────────────────────
  //
  // Bootstraps via the same RPCs `useRequests` used pre-migration;
  // `requestsUpdated` + `workspaceChanged` broadcasts drive live updates.
  // The override branch ignores both — the per-key storage subscribes
  // own the workspace-scoped state.

  const reloadLegacy = useCallback(async () => {
    const [reqResp, colResp, treesResp] = await Promise.all([
      hostBridge.call('getLocalRequests').catch(() => null),
      hostBridge.call('getLocalRequestCollections').catch(() => null),
      hostBridge.call('getLocalRequestCollectionTrees').catch(() => null),
    ]);
    if (reqResp) setRequests(reqResp.requests);
    if (colResp) setCollections(colResp.collections);
    if (treesResp) setCollectionTrees(treesResp.collectionTrees);
  }, []);

  useEffect(() => {
    if (isOverridden) return;
    let cancelled = false;
    void reloadLegacy().then(() => {
      if (!cancelled) setIsReady(true);
    });

    const unsub = hostBridge.subscribe('requestsUpdated', () => {
      if (!isOverridden) void reloadLegacy();
    });
    const unsubWs = hostBridge.subscribe('workspaceChanged', () => {
      if (!isOverridden) void reloadLegacy();
    });

    return () => {
      cancelled = true;
      unsub();
      unsubWs();
    };
  }, [isOverridden, reloadLegacy]);

  // ── Read path (override branch) ─────────────────────────────────
  //
  // Workbench-only: subscribe to the three persisted arrays under
  // `wsKeys(override).*` and recompose `collectionTrees` purely in the
  // renderer. Same shape as `RuleContext` rules+collections+folders.
  // Mirror writes by the cache layer drive the host storage layer's
  // change events regardless of which oracle is currently running, so a
  // diverged tab editing workspace W2 sees W2's data without any SW
  // round-trip.

  useEffect(() => {
    if (!isOverridden) return;
    const wsId = activeWorkspaceIdOverride ?? null;
    overrideIdRef.current = wsId;
    if (!wsId) {
      setRequests([]);
      setGrpcRequests([]);
      setWebSocketRequests([]);
      setMqttRequests([]);
      setGraphqlRequests([]);
      setCollections([]);
      setFolders([]);
      setCollectionTrees([]);
      setIsReady(true);
      return;
    }

    setIsReady(false);
    let currentRequests: Request[] = [];
    let currentGrpcRequests: GrpcRequest[] = [];
    let currentWebSocketRequests: WebSocketRequest[] = [];
    let currentMqttRequests: MqttRequest[] = [];
    let currentGraphqlRequests: GraphqlRequest[] = [];
    let currentCollections: Collection[] = [];
    let currentFolders: PersistedLocalFolder[] = [];

    // A container's children are one order — folders and the four
    // request kinds interleaved — which the persisted per-kind arrays
    // cannot carry, so the container mirrors' merged slots order them.
    const collectionMirror = getRequestCollectionSyncMirrorForWorkspace(wsId);
    const folderMirror = getRequestFolderSyncMirrorForWorkspace(wsId);
    const slotsOf = mirrorSlotReader(
      collectionMirror,
      folderMirror,
      REQUEST_FOLDER_CHILDREN_PATH,
      REQUEST_FOLDER_ITEMS_PATH,
    );

    const recomputeTrees = () => {
      setCollectionTrees(
        buildRequestCollectionTrees(
          currentCollections,
          currentFolders,
          currentRequests,
          currentGrpcRequests,
          currentWebSocketRequests,
          currentMqttRequests,
          currentGraphqlRequests,
          slotsOf,
        ),
      );
    };
    const unsubCollectionSlots = collectionMirror.subscribeAny(recomputeTrees);
    const unsubFolderSlots = folderMirror.subscribeAny(recomputeTrees);

    const unsubRequests = hostStorage.subscribe(wsKeys(wsId).requests, (record) => {
      currentRequests = record ?? [];
      setRequests(currentRequests);
      recomputeTrees();
    });
    const unsubGrpcRequests = hostStorage.subscribe(wsKeys(wsId).grpcRequests, (record) => {
      currentGrpcRequests = record ?? [];
      setGrpcRequests(currentGrpcRequests);
      recomputeTrees();
    });
    const unsubWebSocketRequests = hostStorage.subscribe(wsKeys(wsId).websocketRequests, (record) => {
      currentWebSocketRequests = record ?? [];
      setWebSocketRequests(currentWebSocketRequests);
      recomputeTrees();
    });
    const unsubMqttRequests = hostStorage.subscribe(wsKeys(wsId).mqttRequests, (record) => {
      currentMqttRequests = record ?? [];
      setMqttRequests(currentMqttRequests);
      recomputeTrees();
    });
    const unsubGraphqlRequests = hostStorage.subscribe(wsKeys(wsId).graphqlRequests, (record) => {
      currentGraphqlRequests = record ?? [];
      setGraphqlRequests(currentGraphqlRequests);
      recomputeTrees();
    });
    const unsubCollections = hostStorage.subscribe(wsKeys(wsId).requestCollections, (record) => {
      currentCollections = record ?? [];
      setCollections(currentCollections);
      recomputeTrees();
    });
    const unsubFolders = hostStorage.subscribe(wsKeys(wsId).requestFolders, (record) => {
      currentFolders = record ?? [];
      setFolders(currentFolders);
      recomputeTrees();
    });

    void Promise.all([
      hostStorage.get(wsKeys(wsId).requests),
      hostStorage.get(wsKeys(wsId).grpcRequests),
      hostStorage.get(wsKeys(wsId).websocketRequests),
      hostStorage.get(wsKeys(wsId).mqttRequests),
      hostStorage.get(wsKeys(wsId).graphqlRequests),
      hostStorage.get(wsKeys(wsId).requestCollections),
      hostStorage.get(wsKeys(wsId).requestFolders),
    ]).then(([reqRecord, grpcRecord, wsRecord, mqttRecord, graphqlRecord, colRecord, foldersRecord]) => {
      if (overrideIdRef.current !== wsId) return;
      currentRequests = reqRecord ?? [];
      currentGrpcRequests = grpcRecord ?? [];
      currentWebSocketRequests = wsRecord ?? [];
      currentMqttRequests = mqttRecord ?? [];
      currentGraphqlRequests = graphqlRecord ?? [];
      currentCollections = colRecord ?? [];
      currentFolders = foldersRecord ?? [];
      setRequests(currentRequests);
      setGrpcRequests(currentGrpcRequests);
      setWebSocketRequests(currentWebSocketRequests);
      setMqttRequests(currentMqttRequests);
      setGraphqlRequests(currentGraphqlRequests);
      setCollections(currentCollections);
      setFolders(currentFolders);
      recomputeTrees();
      setIsReady(true);
    });

    return () => {
      unsubRequests();
      unsubGrpcRequests();
      unsubWebSocketRequests();
      unsubMqttRequests();
      unsubGraphqlRequests();
      unsubCollections();
      unsubFolders();
      unsubCollectionSlots();
      unsubFolderSlots();
    };
  }, [isOverridden, activeWorkspaceIdOverride]);

  // ── Mutators ──────────────────────────────────────────────────
  //
  // Override branch: every CRUD path routes through the Phase B
  // *-write-client modules with the explicit editing-scope workspaceId.
  // Legacy branch: every gesture against the SW's runtime-Active
  // workspace via `call(...)`.

  const getRequest = useCallback<RequestsContextValue['getRequest']>(async (requestUid) => {
    const resp = await hostBridge.call('getLocalRequest', { requestUid }).catch(() => null);
    return resp?.success ? (resp.request ?? null) : null;
  }, []);

  const createRequest = useCallback<RequestsContextValue['createRequest']>(
    async (input) => {
      if (isOverridden) {
        const wsId = activeWorkspaceIdOverride ?? null;
        if (!wsId) return null;
        // Resolve target collection: explicit `parentPath` wins; else
        // resolve `collectionUid` against the override branch's local
        // `collections` snapshot. If neither resolves, fall back to the
        // legacy RPC — that path uses `ensureDefaultRequestCollection`
        // SW-side which writes to runtime-Active (BC-MWPT-FULL-10
        // residual edge — accepted because the override branch's
        // typical gesture comes from the sidebar with a known parent).
        const parentPath =
          input.parentPath ??
          (input.collectionUid ? collections.find((c) => c.uid === input.collectionUid)?.path : undefined);
        if (!parentPath) {
          const resp = await hostBridge.call('createLocalRequest', input).catch(() => null);
          return resp?.success ? (resp.request ?? null) : null;
        }
        const uid = generateUid();
        const folderName = toFolderName(input.name, uid);
        const seed = input.seed;
        const created: Request = {
          schemaVersion: 5,
          uid,
          path: `${parentPath}/${folderName}`,
          name: input.name,
          method: seed?.method ?? 'GET',
          url: seed?.url ?? '',
          headers: seed?.headers ?? [],
          params: seed?.params ?? [],
          auth: seed?.auth ?? { type: 'inherit' },
          body: seed?.body ?? { type: 'none' },
          ...(seed?.pathParams !== undefined ? { pathParams: seed.pathParams } : {}),
          ...(seed?.description ? { description: seed.description } : {}),
          ...(seed?.credentialsMode ? { credentialsMode: seed.credentialsMode } : {}),
          ...(seed?.followRedirects !== undefined ? { followRedirects: seed.followRedirects } : {}),
          ...(seed?.sslVerification !== undefined ? { sslVerification: seed.sslVerification } : {}),
          ...(seed?.tlsMinVersion !== undefined ? { tlsMinVersion: seed.tlsMinVersion } : {}),
          ...(seed?.tlsMaxVersion !== undefined ? { tlsMaxVersion: seed.tlsMaxVersion } : {}),
          ...(seed?.tlsCipherSuites !== undefined ? { tlsCipherSuites: seed.tlsCipherSuites } : {}),
          ...(seed?.sniServerName !== undefined ? { sniServerName: seed.sniServerName } : {}),
          ...(seed?.httpVersion !== undefined ? { httpVersion: seed.httpVersion } : {}),
          ...(seed?.resolveToAddress !== undefined ? { resolveToAddress: seed.resolveToAddress } : {}),
          ...(seed?.clientCertificateRef !== undefined ? { clientCertificateRef: seed.clientCertificateRef } : {}),
          ...(seed?.proxyMode !== undefined ? { proxyMode: seed.proxyMode } : {}),
          ...(seed?.proxyUrl !== undefined ? { proxyUrl: seed.proxyUrl } : {}),
          ...(seed?.proxyCredentialRef !== undefined ? { proxyCredentialRef: seed.proxyCredentialRef } : {}),
          ...(seed?.unixSocketPath !== undefined ? { unixSocketPath: seed.unixSocketPath } : {}),
          ...(seed?.cookieJar !== undefined ? { cookieJar: seed.cookieJar } : {}),
          ...(seed?.timeoutMs !== undefined ? { timeoutMs: seed.timeoutMs } : {}),
          ...(seed?.maxResponseBytes !== undefined ? { maxResponseBytes: seed.maxResponseBytes } : {}),
          ...(seed?.maxRedirects !== undefined ? { maxRedirects: seed.maxRedirects } : {}),
          ...(seed?.followOriginalHttpMethod !== undefined
            ? { followOriginalHttpMethod: seed.followOriginalHttpMethod }
            : {}),
          ...(seed?.followAuthorizationHeader !== undefined
            ? { followAuthorizationHeader: seed.followAuthorizationHeader }
            : {}),
          ...(seed?.preRequestScript ? { preRequestScript: seed.preRequestScript } : {}),
          ...(seed?.postResponseScript ? { postResponseScript: seed.postResponseScript } : {}),
        };
        const result = await applyRequestCreate(created, { workspaceId: wsId, surfaceId });
        return result.ok ? created : null;
      }
      const resp = await hostBridge.call('createLocalRequest', input).catch(() => null);
      return resp?.success ? (resp.request ?? null) : null;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId, collections],
  );

  const updateRequest = useCallback<RequestsContextValue['updateRequest']>(
    async (requestUid, updates) => {
      if (isOverridden) {
        const wsId = activeWorkspaceIdOverride ?? null;
        if (!wsId) return { ok: false, reason: 'other', message: 'no workspace' };
        const result = await applyRequestUpdate(requestUid, updates, { workspaceId: wsId, surfaceId });
        if (result.ok) return { ok: true, request: result.request };
        if (result.reason === 'not-found') return { ok: false, reason: 'not-found' };
        return { ok: false, reason: 'other', message: result.message ?? '' };
      }
      return hostBridge.call('updateLocalRequest', { requestUid, updates }).catch(
        (err: Error) => ({ ok: false, reason: 'other', message: err.message }) as RequestWriteResult,
      );
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const deleteRequest = useCallback<RequestsContextValue['deleteRequest']>(
    async (requestUid) => {
      if (isOverridden) {
        const wsId = activeWorkspaceIdOverride ?? null;
        if (!wsId) return false;
        const result = await applyRequestDelete(requestUid, { workspaceId: wsId, surfaceId });
        return result.ok;
      }
      const resp = await hostBridge.call('deleteLocalRequest', { requestUid }).catch(() => null);
      return Boolean(resp?.success);
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const createGrpcRequest = useCallback<RequestsContextValue['createGrpcRequest']>(
    async (input) => {
      if (!isOverridden) return null;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return null;
      const uid = generateUid();
      const created: GrpcRequest = {
        schemaVersion: 5,
        uid,
        path: `${input.parentPath}/${toFolderName(input.name, uid)}`,
        name: input.name,
        url: input.seed?.url ?? '',
        tls: input.seed?.tls ?? true,
        message: input.seed?.message ?? '',
        metadata: input.seed?.metadata ?? [],
        ...(input.seed?.description !== undefined ? { description: input.seed.description } : {}),
        ...(input.seed?.method !== undefined ? { method: input.seed.method } : {}),
        ...(input.seed?.auth !== undefined ? { auth: input.seed.auth } : {}),
        ...(input.seed?.specLink !== undefined ? { specLink: input.seed.specLink } : {}),
        ...(input.seed?.timeoutMs !== undefined ? { timeoutMs: input.seed.timeoutMs } : {}),
        ...(input.seed?.sslVerification !== undefined ? { sslVerification: input.seed.sslVerification } : {}),
      };
      const result = await applyGrpcRequestCreate(created, { workspaceId: wsId, surfaceId });
      return result.ok ? created : null;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const updateGrpcRequest = useCallback<RequestsContextValue['updateGrpcRequest']>(
    async (grpcRequestUid, updates) => {
      if (!isOverridden) return { ok: false, reason: 'other', message: 'no provider' };
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return { ok: false, reason: 'other', message: 'no workspace' };
      const result = await applyGrpcRequestUpdate(grpcRequestUid, updates, { workspaceId: wsId, surfaceId });
      if (result.ok) return { ok: true };
      if (result.reason === 'not-found') return { ok: false, reason: 'not-found' };
      return { ok: false, reason: 'other', message: result.message ?? '' };
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const deleteGrpcRequest = useCallback<RequestsContextValue['deleteGrpcRequest']>(
    async (grpcRequestUid) => {
      if (!isOverridden) return false;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return false;
      const result = await applyGrpcRequestDelete(grpcRequestUid, { workspaceId: wsId, surfaceId });
      return result.ok;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const createWebSocketRequest = useCallback<RequestsContextValue['createWebSocketRequest']>(
    async (input) => {
      if (!isOverridden) return null;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return null;
      const uid = generateUid();
      const created: WebSocketRequest = {
        schemaVersion: 5,
        uid,
        path: `${input.parentPath}/${toFolderName(input.name, uid)}`,
        name: input.name,
        url: input.seed?.url ?? '',
        flavor: input.seed?.flavor ?? 'raw',
        subprotocols: input.seed?.subprotocols ?? [],
        headers: input.seed?.headers ?? [],
        params: input.seed?.params ?? [],
        message: input.seed?.message ?? '',
        ...(input.seed?.description !== undefined ? { description: input.seed.description } : {}),
        ...(input.seed?.namespace !== undefined ? { namespace: input.seed.namespace } : {}),
        ...(input.seed?.handshakePath !== undefined ? { handshakePath: input.seed.handshakePath } : {}),
        ...(input.seed?.socketioProtocol !== undefined ? { socketioProtocol: input.seed.socketioProtocol } : {}),
        ...(input.seed?.ackTimeoutMs !== undefined ? { ackTimeoutMs: input.seed.ackTimeoutMs } : {}),
        ...(input.seed?.auth !== undefined ? { auth: input.seed.auth } : {}),
        ...(input.seed?.events !== undefined ? { events: input.seed.events } : {}),
        ...(input.seed?.savedMessages !== undefined ? { savedMessages: input.seed.savedMessages } : {}),
        ...(input.seed?.eventName !== undefined ? { eventName: input.seed.eventName } : {}),
        ...(input.seed?.ackEnabled !== undefined ? { ackEnabled: input.seed.ackEnabled } : {}),
        ...(input.seed?.messageFormat !== undefined ? { messageFormat: input.seed.messageFormat } : {}),
        ...(input.seed?.binaryEncoding !== undefined ? { binaryEncoding: input.seed.binaryEncoding } : {}),
        ...(input.seed?.specLink !== undefined ? { specLink: input.seed.specLink } : {}),
        ...(input.seed?.scripts !== undefined ? { scripts: input.seed.scripts } : {}),
        ...(input.seed?.unixSocketPath !== undefined ? { unixSocketPath: input.seed.unixSocketPath } : {}),
        ...(input.seed?.resolveToAddress !== undefined ? { resolveToAddress: input.seed.resolveToAddress } : {}),
        ...(input.seed?.proxyMode !== undefined ? { proxyMode: input.seed.proxyMode } : {}),
        ...(input.seed?.proxyUrl !== undefined ? { proxyUrl: input.seed.proxyUrl } : {}),
        ...(input.seed?.proxyCredentialRef !== undefined
          ? { proxyCredentialRef: input.seed.proxyCredentialRef }
          : {}),
        ...(input.seed?.timeoutMs !== undefined ? { timeoutMs: input.seed.timeoutMs } : {}),
        ...(input.seed?.maxMessageBytes !== undefined ? { maxMessageBytes: input.seed.maxMessageBytes } : {}),
        ...(input.seed?.followRedirects !== undefined ? { followRedirects: input.seed.followRedirects } : {}),
        ...(input.seed?.maxRedirects !== undefined ? { maxRedirects: input.seed.maxRedirects } : {}),
        ...(input.seed?.autoReconnect !== undefined ? { autoReconnect: input.seed.autoReconnect } : {}),
        ...(input.seed?.reconnectPeriodMs !== undefined ? { reconnectPeriodMs: input.seed.reconnectPeriodMs } : {}),
        ...(input.seed?.reconnectMaxAttempts !== undefined
          ? { reconnectMaxAttempts: input.seed.reconnectMaxAttempts }
          : {}),
        ...(input.seed?.reconnectBackoff !== undefined ? { reconnectBackoff: input.seed.reconnectBackoff } : {}),
        ...(input.seed?.idleTimeoutMs !== undefined ? { idleTimeoutMs: input.seed.idleTimeoutMs } : {}),
        ...(input.seed?.heartbeatMessage !== undefined ? { heartbeatMessage: input.seed.heartbeatMessage } : {}),
        ...(input.seed?.heartbeatIntervalMs !== undefined
          ? { heartbeatIntervalMs: input.seed.heartbeatIntervalMs }
          : {}),
        ...(input.seed?.sslVerification !== undefined ? { sslVerification: input.seed.sslVerification } : {}),
        ...(input.seed?.clientCertificateRef !== undefined
          ? { clientCertificateRef: input.seed.clientCertificateRef }
          : {}),
        ...(input.seed?.tlsMinVersion !== undefined ? { tlsMinVersion: input.seed.tlsMinVersion } : {}),
        ...(input.seed?.tlsMaxVersion !== undefined ? { tlsMaxVersion: input.seed.tlsMaxVersion } : {}),
        ...(input.seed?.tlsCipherSuites !== undefined ? { tlsCipherSuites: input.seed.tlsCipherSuites } : {}),
        ...(input.seed?.sniServerName !== undefined ? { sniServerName: input.seed.sniServerName } : {}),
      };
      const result = await applyWebSocketRequestCreate(created, { workspaceId: wsId, surfaceId });
      return result.ok ? created : null;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const updateWebSocketRequest = useCallback<RequestsContextValue['updateWebSocketRequest']>(
    async (webSocketRequestUid, updates) => {
      if (!isOverridden) return { ok: false, reason: 'other', message: 'no provider' };
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return { ok: false, reason: 'other', message: 'no workspace' };
      const result = await applyWebSocketRequestUpdate(webSocketRequestUid, updates, {
        workspaceId: wsId,
        surfaceId,
      });
      if (result.ok) return { ok: true };
      if (result.reason === 'not-found') return { ok: false, reason: 'not-found' };
      return { ok: false, reason: 'other', message: result.message ?? '' };
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const deleteWebSocketRequest = useCallback<RequestsContextValue['deleteWebSocketRequest']>(
    async (webSocketRequestUid) => {
      if (!isOverridden) return false;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return false;
      const result = await applyWebSocketRequestDelete(webSocketRequestUid, { workspaceId: wsId, surfaceId });
      return result.ok;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const createMqttRequest = useCallback<RequestsContextValue['createMqttRequest']>(
    async (input) => {
      if (!isOverridden) return null;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return null;
      const uid = generateUid();
      const created: MqttRequest = {
        schemaVersion: 5,
        uid,
        path: `${input.parentPath}/${toFolderName(input.name, uid)}`,
        name: input.name,
        url: input.seed?.url ?? '',
        topic: input.seed?.topic ?? '',
        payload: input.seed?.payload ?? '',
        topics: input.seed?.topics ?? [],
        savedMessages: input.seed?.savedMessages ?? [],
        userProperties: input.seed?.userProperties ?? [],
        ...(input.seed?.description !== undefined ? { description: input.seed.description } : {}),
        ...(input.seed?.protocolVersion !== undefined ? { protocolVersion: input.seed.protocolVersion } : {}),
        ...(input.seed?.payloadFormat !== undefined ? { payloadFormat: input.seed.payloadFormat } : {}),
        ...(input.seed?.qos !== undefined ? { qos: input.seed.qos } : {}),
        ...(input.seed?.retain !== undefined ? { retain: input.seed.retain } : {}),
        ...(input.seed?.publishProperties !== undefined ? { publishProperties: input.seed.publishProperties } : {}),
        ...(input.seed?.lastWill !== undefined ? { lastWill: input.seed.lastWill } : {}),
        ...(input.seed?.specLink !== undefined ? { specLink: input.seed.specLink } : {}),
        ...(input.seed?.timeoutMs !== undefined ? { timeoutMs: input.seed.timeoutMs } : {}),
      };
      const result = await applyMqttRequestCreate(created, { workspaceId: wsId, surfaceId });
      return result.ok ? created : null;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const updateMqttRequest = useCallback<RequestsContextValue['updateMqttRequest']>(
    async (mqttRequestUid, updates) => {
      if (!isOverridden) return { ok: false, reason: 'other', message: 'no provider' };
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return { ok: false, reason: 'other', message: 'no workspace' };
      const result = await applyMqttRequestUpdate(mqttRequestUid, updates, { workspaceId: wsId, surfaceId });
      if (result.ok) return { ok: true };
      if (result.reason === 'not-found') return { ok: false, reason: 'not-found' };
      return { ok: false, reason: 'other', message: result.message ?? '' };
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const deleteMqttRequest = useCallback<RequestsContextValue['deleteMqttRequest']>(
    async (mqttRequestUid) => {
      if (!isOverridden) return false;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return false;
      const result = await applyMqttRequestDelete(mqttRequestUid, { workspaceId: wsId, surfaceId });
      return result.ok;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const createGraphqlRequest = useCallback<RequestsContextValue['createGraphqlRequest']>(
    async (input) => {
      if (!isOverridden) return null;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return null;
      const uid = generateUid();
      // The seed's content leaves ride verbatim — the bridges (Generate
      // Collection, the Bruno leg, Convert) carry docs, scripts and the
      // settings knobs, never just the endpoint and the document.
      const seed = input.seed ?? {};
      const settings: Partial<GraphqlRequest> = {};
      for (const key of HTTP_INHERITABLE_SETTING_KEYS) {
        if (seed[key] !== undefined) Object.assign(settings, { [key]: seed[key] });
      }
      const created: GraphqlRequest = {
        schemaVersion: 5,
        uid,
        path: `${input.parentPath}/${toFolderName(input.name, uid)}`,
        name: input.name,
        url: seed.url ?? '',
        query: seed.query ?? '',
        headers: seed.headers ?? [],
        auth: seed.auth ?? { type: 'inherit' },
        ...(seed.description !== undefined ? { description: seed.description } : {}),
        ...(seed.variables !== undefined ? { variables: seed.variables } : {}),
        ...(seed.operationName !== undefined ? { operationName: seed.operationName } : {}),
        ...(seed.specLink !== undefined ? { specLink: seed.specLink } : {}),
        ...settings,
        ...(seed.preRequestScript !== undefined ? { preRequestScript: seed.preRequestScript } : {}),
        ...(seed.postResponseScript !== undefined ? { postResponseScript: seed.postResponseScript } : {}),
      };
      const result = await applyGraphqlRequestCreate(created, { workspaceId: wsId, surfaceId });
      return result.ok ? created : null;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const convertRequestToGraphql = useCallback<RequestsContextValue['convertRequestToGraphql']>(
    async (requestUid) => {
      if (!isOverridden) return null;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return null;
      return applyConvertRequestToGraphql(requestUid, { workspaceId: wsId, surfaceId });
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const updateGraphqlRequest = useCallback<RequestsContextValue['updateGraphqlRequest']>(
    async (graphqlRequestUid, updates) => {
      if (!isOverridden) return { ok: false, reason: 'other', message: 'no provider' };
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return { ok: false, reason: 'other', message: 'no workspace' };
      const result = await applyGraphqlRequestUpdate(graphqlRequestUid, updates, { workspaceId: wsId, surfaceId });
      if (result.ok) return { ok: true };
      if (result.reason === 'not-found') return { ok: false, reason: 'not-found' };
      return { ok: false, reason: 'other', message: result.message ?? '' };
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const deleteGraphqlRequest = useCallback<RequestsContextValue['deleteGraphqlRequest']>(
    async (graphqlRequestUid) => {
      if (!isOverridden) return false;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return false;
      const result = await applyGraphqlRequestDelete(graphqlRequestUid, { workspaceId: wsId, surfaceId });
      return result.ok;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const createCollection = useCallback<RequestsContextValue['createCollection']>(
    async (name, options) => {
      const arrival = options?.arrival === true;
      if (isOverridden) {
        const wsId = activeWorkspaceIdOverride ?? null;
        if (!wsId) return null;
        const result = await applyRequestCollectionCreate(
          { name, ...(arrival ? { arrival } : {}) },
          { workspaceId: wsId, surfaceId },
        );
        return result.ok ? result.collection : null;
      }
      // A system surface's channel says nothing of arrival: asked for
      // one, it makes nothing rather than a collection nobody holds.
      if (arrival) return null;
      const resp = await hostBridge.call('createLocalRequestCollection', { name }).catch(() => null);
      return resp?.success ? (resp.collection ?? null) : null;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const renameCollection = useCallback<RequestsContextValue['renameCollection']>(
    async (collectionUid, name) => {
      if (isOverridden) {
        const wsId = activeWorkspaceIdOverride ?? null;
        if (!wsId) return false;
        const result = await applyRequestCollectionRename({ collectionUid, name }, { workspaceId: wsId, surfaceId });
        return result.ok;
      }
      const resp = await hostBridge.call('renameLocalRequestCollection', { collectionUid, name }).catch(() => null);
      return Boolean(resp?.success);
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const deleteCollection = useCallback<RequestsContextValue['deleteCollection']>(
    async (collectionUid) => {
      if (isOverridden) {
        const wsId = activeWorkspaceIdOverride ?? null;
        if (!wsId) return false;
        const result = await applyRequestCollectionDelete({ collectionUid }, { workspaceId: wsId, surfaceId });
        return result.ok;
      }
      const resp = await hostBridge.call('deleteLocalRequestCollection', { collectionUid }).catch(() => null);
      return Boolean(resp?.success);
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  // Resolve `parentPath` to a {@link RequestFolderParentRef} through
  // the shared resolver over the per-workspace sync mirrors — exact
  // list match, then the path's own `<slug>-<uid>` tail. The mirrors,
  // not the React state snapshots, are the source: state lands via
  // async storage subscriptions, so a collection created earlier in
  // the SAME gesture (Generate Collection) is only visible mirror-side
  // here. The tail is what makes a MOVED container resolvable: the
  // sidebar hands over the fresh projected path while the folder
  // mirror's `path` is stale (a move emits envelopes on the containers,
  // never on the folder). Returns null when neither knows the parent —
  // caller falls back to legacy RPC, the runtime-Active-workspace path.
  const resolveOverrideFolderParent = useCallback(
    (wsId: string, parentPath: string): Promise<RequestFolderParentRef | null> =>
      resolveTreeParentRef(requestTreeMirrors(wsId, {}), parentPath),
    [],
  );

  const createFolder = useCallback<RequestsContextValue['createFolder']>(
    async (name, parentPath) => {
      if (isOverridden) {
        const wsId = activeWorkspaceIdOverride ?? null;
        if (!wsId) return null;
        const parent = await resolveOverrideFolderParent(wsId, parentPath);
        if (!parent) return null;
        const folderUid = generateUid();
        const folderName = toFolderName(name, folderUid);
        const result = await applyRequestFolderCreate({ folderUid, parent, name }, { workspaceId: wsId, surfaceId });
        if (!result.ok) return null;
        return { uid: folderUid, path: `${parentPath}/${folderName}`, name };
      }
      const resp = await hostBridge.call('createLocalRequestFolder', { name, parentPath }).catch(() => null);
      return resp?.success ? (resp.folder ?? null) : null;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId, resolveOverrideFolderParent],
  );

  const renameFolder = useCallback<RequestsContextValue['renameFolder']>(
    async (folderUid, name) => {
      if (isOverridden) {
        const wsId = activeWorkspaceIdOverride ?? null;
        if (!wsId) return false;
        const result = await applyRequestFolderRename({ folderUid, name }, { workspaceId: wsId, surfaceId });
        return result.ok;
      }
      const resp = await hostBridge.call('renameLocalRequestFolder', { folderUid, name }).catch(() => null);
      return Boolean(resp?.success);
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const deleteFolder = useCallback<RequestsContextValue['deleteFolder']>(
    async (folderUid) => {
      if (isOverridden) {
        const wsId = activeWorkspaceIdOverride ?? null;
        if (!wsId) return false;
        // The parent for the slot tombstone comes from the live slot,
        // not the folder's (stale after a move) mirror path.
        const parent = await resolveFolderParentBySlot(requestTreeMirrors(wsId, {}), folderUid);
        if (!parent) return false;
        const result = await applyRequestFolderDelete({ folderUid, parent }, { workspaceId: wsId, surfaceId });
        return result.ok;
      }
      const resp = await hostBridge.call('deleteLocalRequestFolder', { folderUid }).catch(() => null);
      return Boolean(resp?.success);
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const setCollectionScripts = useCallback<RequestsContextValue['setCollectionScripts']>(
    async (collectionUid, scripts) => {
      if (!isOverridden) return false;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return false;
      const updates: Array<{ path: 'preRequestScript' | 'postResponseScript'; value: string | undefined }> = [];
      if (scripts.preRequestScript !== undefined) {
        updates.push({ path: 'preRequestScript', value: scripts.preRequestScript });
      }
      if (scripts.postResponseScript !== undefined) {
        updates.push({ path: 'postResponseScript', value: scripts.postResponseScript });
      }
      if (updates.length === 0) return true;
      const result = await applyRequestCollectionSetScripts(
        { collectionUid, updates },
        { workspaceId: wsId, surfaceId },
      );
      return result.ok;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const setFolderScripts = useCallback<RequestsContextValue['setFolderScripts']>(
    async (folderUid, scripts) => {
      if (!isOverridden) return false;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return false;
      const updates: Array<{ path: 'preRequestScript' | 'postResponseScript'; value: string | undefined }> = [];
      if (scripts.preRequestScript !== undefined) {
        updates.push({ path: 'preRequestScript', value: scripts.preRequestScript });
      }
      if (scripts.postResponseScript !== undefined) {
        updates.push({ path: 'postResponseScript', value: scripts.postResponseScript });
      }
      if (updates.length === 0) return true;
      const result = await applyRequestFolderSetScripts({ folderUid, updates }, { workspaceId: wsId, surfaceId });
      return result.ok;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const setCollectionAuth = useCallback<RequestsContextValue['setCollectionAuth']>(
    async (collectionUid, auth) => {
      if (!isOverridden) return false;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return false;
      // One landed config becomes the pool's default entry — the
      // existing default keeps its uid and name, other entries survive.
      const current = collections.find((c) => c.uid === collectionUid);
      if (!current || auth.type === 'inherit') return false;
      const result = await applyRequestCollectionSetAuthPool(
        { collectionUid, ...withDefaultAuthConfig(current, auth, generateUid) },
        { workspaceId: wsId, surfaceId },
      );
      return result.ok;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId, collections],
  );

  const setFolderAuth = useCallback<RequestsContextValue['setFolderAuth']>(
    async (folderUid, auth) => {
      if (!isOverridden) return false;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return false;
      const current = folders.find((f) => f.uid === folderUid);
      if (!current || auth.type === 'inherit') return false;
      const result = await applyRequestFolderSetAuthPool(
        { folderUid, ...withDefaultAuthConfig(current, auth, generateUid) },
        { workspaceId: wsId, surfaceId },
      );
      return result.ok;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId, folders],
  );

  const setCollectionVariables = useCallback<RequestsContextValue['setCollectionVariables']>(
    async (collectionUid, variables) => {
      if (!isOverridden) return false;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return false;
      const result = await applyRequestCollectionVariablesReplacement(collectionUid, variables, [], {
        workspaceId: wsId,
        surfaceId,
      });
      return result.ok;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  const setCollectionSpecLink = useCallback<RequestsContextValue['setCollectionSpecLink']>(
    async (collectionUid, specLink) => {
      if (!isOverridden) return false;
      const wsId = activeWorkspaceIdOverride ?? null;
      if (!wsId) return false;
      const result = await applyRequestCollectionSetSpecLink({ collectionUid, specLink }, { workspaceId: wsId, surfaceId });
      return result.ok;
    },
    [isOverridden, activeWorkspaceIdOverride, surfaceId],
  );

  // Every send is the API-client activation signal (the telemetry v2
  // plan §4): one `request_sent` per send by protocol, the gesture
  // itself — whatever the wire answers. An HTTP send that came back as
  // an event stream counts as SSE.
  const execute = useCallback<RequestsContextValue['execute']>(
    async (input) => {
      const resp = await hostBridge.call('executeRequest', input).catch(() => null);
      const snapshot = resp?.success ? (resp.snapshot ?? null) : null;
      trackProductTelemetryEvent({
        name: 'request_sent',
        protocol: snapshot && isSseResponse(snapshot.headers) ? 'sse' : 'http',
      });
      return snapshot;
    },
    [],
  );

  const executeGrpc = useCallback<RequestsContextValue['executeGrpc']>(
    async (input) => {
      trackProductTelemetryEvent({ name: 'request_sent', protocol: 'grpc' });
      const resp = await hostBridge.call('executeGrpcRequest', input).catch(() => null);
      return resp?.success ? (resp.snapshot ?? null) : null;
    },
    [],
  );

  const executeWebSocket = useCallback<RequestsContextValue['executeWebSocket']>(
    async (input) => {
      trackProductTelemetryEvent({ name: 'request_sent', protocol: 'ws' });
      const resp = await hostBridge.call('executeWebSocketRequest', input).catch(() => null);
      return resp?.success ? (resp.snapshot ?? null) : null;
    },
    [],
  );

  const executeMqtt = useCallback<RequestsContextValue['executeMqtt']>(
    async (input) => {
      trackProductTelemetryEvent({ name: 'request_sent', protocol: 'mqtt' });
      const resp = await hostBridge.call('executeMqttRequest', input).catch(() => null);
      return resp?.success ? (resp.snapshot ?? null) : null;
    },
    [],
  );

  const executeGraphql = useCallback<RequestsContextValue['executeGraphql']>(
    async (input) => {
      trackProductTelemetryEvent({ name: 'request_sent', protocol: 'graphql' });
      const resp = await hostBridge.call('executeGraphqlRequest', input).catch(() => null);
      return resp?.success ? (resp.snapshot ?? null) : null;
    },
    [],
  );

  const executeGraphqlSubscription = useCallback<RequestsContextValue['executeGraphqlSubscription']>(
    async (input) => {
      trackProductTelemetryEvent({ name: 'request_sent', protocol: 'graphql' });
      const resp = await hostBridge.call('executeGraphqlSubscription', input).catch(() => null);
      return resp?.success ? (resp.snapshot ?? null) : null;
    },
    [],
  );

  const value = useMemo<RequestsContextValue>(
    () => ({
      requests,
      grpcRequests,
      websocketRequests,
      mqttRequests,
      graphqlRequests,
      collections,
      folders,
      collectionTrees,
      isReady,
      getRequest,
      createRequest,
      updateRequest,
      deleteRequest,
      createGrpcRequest,
      updateGrpcRequest,
      deleteGrpcRequest,
      createWebSocketRequest,
      updateWebSocketRequest,
      deleteWebSocketRequest,
      createMqttRequest,
      updateMqttRequest,
      deleteMqttRequest,
      createGraphqlRequest,
      convertRequestToGraphql,
      updateGraphqlRequest,
      deleteGraphqlRequest,
      createCollection,
      renameCollection,
      deleteCollection,
      createFolder,
      renameFolder,
      deleteFolder,
      setCollectionScripts,
      setFolderScripts,
      setCollectionAuth,
      setFolderAuth,
      setCollectionVariables,
      setCollectionSpecLink,
      execute,
      executeGrpc,
      executeWebSocket,
      executeMqtt,
      executeGraphql,
      executeGraphqlSubscription,
    }),
    [
      requests,
      grpcRequests,
      websocketRequests,
      mqttRequests,
      graphqlRequests,
      collections,
      folders,
      collectionTrees,
      isReady,
      getRequest,
      createRequest,
      updateRequest,
      deleteRequest,
      createGrpcRequest,
      updateGrpcRequest,
      deleteGrpcRequest,
      createWebSocketRequest,
      updateWebSocketRequest,
      deleteWebSocketRequest,
      createMqttRequest,
      updateMqttRequest,
      deleteMqttRequest,
      createGraphqlRequest,
      convertRequestToGraphql,
      updateGraphqlRequest,
      deleteGraphqlRequest,
      createCollection,
      renameCollection,
      deleteCollection,
      createFolder,
      renameFolder,
      deleteFolder,
      setCollectionScripts,
      setFolderScripts,
      setCollectionAuth,
      setFolderAuth,
      setCollectionVariables,
      setCollectionSpecLink,
      execute,
      executeGrpc,
      executeWebSocket,
      executeMqtt,
      executeGraphql,
      executeGraphqlSubscription,
    ],
  );

  return <RequestsContext.Provider value={value}>{children}</RequestsContext.Provider>;
};

export function useRequestsContext(): RequestsContextValue {
  return useContext(RequestsContext);
}
