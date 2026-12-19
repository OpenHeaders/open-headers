import { FolderOpenOutlined, FolderOutlined, PlusOutlined } from '@ant-design/icons';
import type { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import {
  GRAPHQL_REQUEST_ENTITY_TYPE,
  GRPC_REQUEST_ENTITY_TYPE,
  GRPC_RESPONSE_EXAMPLE_ENTITY_TYPE,
  MQTT_REQUEST_ENTITY_TYPE,
  MQTT_RESPONSE_EXAMPLE_ENTITY_TYPE,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  REQUEST_FOLDER_ENTITY_TYPE,
  RESPONSE_EXAMPLE_ENTITY_TYPE,
  WEBSOCKET_REQUEST_ENTITY_TYPE,
  WS_RESPONSE_EXAMPLE_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type {
  GraphqlRequest,
  GrpcRequest,
  GrpcResponseExample,
  MqttRequest,
  Request,
  ResponseExample,
  TreeNode as CoreTreeNode,
  WebSocketRequest,
  MqttResponseExample,
  WsResponseExample,
} from '@openheaders/core/types';
import { isRequestComplete, isRequestResolvable } from '@openheaders/core/utils';
import { useCallback, useMemo } from 'react';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { isLeafHeld } from '@openheaders/core/arrival-trust';
import { compileGraphqlRequest, isConvertibleToGraphql } from '@openheaders/core/graphql';
import { useWorkbenchEditingScopeWorkspaceId } from '../../hooks/EditingScopeWorkspaceContext';
import { useArrivalTrust } from '../../hooks/useArrivalTrust';
import { useStopTrusting } from '../arrival-trust/useStopTrusting';
import { useConvertRequestToGraphql } from '../../hooks/useConvertRequestToGraphql';
import { useCopyRequestSnippet } from '../../hooks/useCopyRequestSnippet';
import type { RowOffers } from '../../offers/row-offers';
import { exportNodeFields } from './export-fields';
import {
  composeBadge,
  exampleTag,
  folderTag,
  graphqlTag,
  grpcTag,
  iconEl,
  methodTag,
  mqttTag,
  websocketTag,
} from './icons';
import { type RequestKindAddMenuOptions, requestKindAddMenuItems } from '../../request-kind-menu';
import { containerActionMenuItems, containerAddMenuItems } from './menus';
import { NO_ROWS } from './no-rows';
import { offeredRowWrites } from './offered-row';
import type { TreeNode } from './types';
import type { SidebarExportEntity } from '../workspace-export/build-export-scope';

/** What the tree's rows are built from — see `RulesTreeData`. */
export interface RequestTreeData {
  /** What the person may do to a row of this tree — a row carries only the controls offered. */
  offers: RowOffers['requests'];
  /** Whether the API Requests section is open: a folded section has no rows. */
  sectionOpen: boolean;
  requestCollectionTrees: readonly { uid: string; name: string; path: string; tree: CoreTreeNode[] }[];
  requestCollections: readonly { uid: string; path: string }[];
  allRequests: readonly Request[];
  allGrpcRequests: readonly GrpcRequest[];
  allWebSocketRequests: readonly WebSocketRequest[];
  allMqttRequests: readonly MqttRequest[];
  allGraphqlRequests: readonly GraphqlRequest[];
  resolver: ReturnType<typeof useVariableResolver>;
  dirtyRequestUids?: ReadonlySet<string>;
  /** Saved response examples grouped by parent request uid, capture order. */
  responseExamplesByRequest: ReadonlyMap<string, ResponseExample[]>;
  /** Saved gRPC examples grouped by parent gRPC request uid, capture order. */
  grpcResponseExamplesByRequest: ReadonlyMap<string, GrpcResponseExample[]>;
  /** Saved WebSocket examples grouped by parent WebSocket request uid, capture order. */
  wsResponseExamplesByRequest: ReadonlyMap<string, WsResponseExample[]>;
  /** Saved MQTT examples grouped by parent MQTT request uid, capture order. */
  mqttResponseExamplesByRequest: ReadonlyMap<string, MqttResponseExample[]>;
  /** Reveal-aware expansion predicate — see `useRulesTreeNodes`. */
  isExpandedKey: (id: string) => boolean;
  filterText: string;
}

/** What a row does when it is pressed — see `RulesTreeActions`. */
export interface RequestTreeActions {
  renameResponseExample: (uid: string, name: string) => Promise<unknown> | unknown;
  duplicateResponseExample: (uid: string) => Promise<unknown> | unknown;
  deleteResponseExample: (uid: string) => Promise<unknown> | unknown;
  renameGrpcResponseExample: (uid: string, name: string) => Promise<unknown> | unknown;
  duplicateGrpcResponseExample: (uid: string) => Promise<unknown> | unknown;
  deleteGrpcResponseExample: (uid: string) => Promise<unknown> | unknown;
  renameWsResponseExample: (uid: string, name: string) => Promise<unknown> | unknown;
  duplicateWsResponseExample: (uid: string) => Promise<unknown> | unknown;
  deleteWsResponseExample: (uid: string) => Promise<unknown> | unknown;
  renameMqttResponseExample: (uid: string, name: string) => Promise<unknown> | unknown;
  duplicateMqttResponseExample: (uid: string) => Promise<unknown> | unknown;
  deleteMqttResponseExample: (uid: string) => Promise<unknown> | unknown;
  setExpandedKeys: React.Dispatch<React.SetStateAction<Set<string>>>;
  toggleExpand: (key: string) => void;
  setRenamingId: (id: string | null) => void;
  confirmDelete: (name: string, onConfirm: () => void) => void;
  updateRequestData: (uid: string, patch: Partial<Request>) => Promise<unknown> | unknown;
  deleteRequest: (uid: string) => Promise<unknown> | unknown;
  updateGrpcRequestData: (uid: string, patch: Partial<GrpcRequest>) => Promise<unknown> | unknown;
  deleteGrpcRequest: (uid: string) => Promise<unknown> | unknown;
  updateWebSocketRequestData: (uid: string, patch: Partial<WebSocketRequest>) => Promise<unknown> | unknown;
  deleteWebSocketRequest: (uid: string) => Promise<unknown> | unknown;
  updateMqttRequestData: (uid: string, patch: Partial<MqttRequest>) => Promise<unknown> | unknown;
  deleteMqttRequest: (uid: string) => Promise<unknown> | unknown;
  updateGraphqlRequestData: (uid: string, patch: Partial<GraphqlRequest>) => Promise<unknown> | unknown;
  deleteGraphqlRequest: (uid: string) => Promise<unknown> | unknown;
  createRequestFolderRpc: (
    name: string,
    parentPath: string,
  ) => Promise<{ uid: string; path: string; name: string } | null>;
  renameRequestFolderRpc: (uid: string, name: string) => Promise<unknown> | unknown;
  deleteRequestFolderRpc: (uid: string) => Promise<unknown> | unknown;
  renameRequestCollectionRpc: (uid: string, name: string) => Promise<unknown> | unknown;
  deleteRequestCollectionRpc: (uid: string) => Promise<unknown> | unknown;
  onSelectRequest?: (uid: string, name: string, method?: string, autoRename?: boolean) => void;
  onCreateRequest?: (context?: { collectionId?: string; folderPath?: string }) => void;
  onSelectGrpcRequest?: (uid: string, name: string, autoRename?: boolean) => void;
  onCreateGrpcRequest?: (context: { collectionId?: string; folderPath?: string }) => void;
  onSelectWebSocketRequest?: (uid: string, name: string, flavor?: 'raw' | 'socketio', autoRename?: boolean) => void;
  /** Context-create with the pre-set flavor — the creation menu's two
   *  entries (WebSocket / Socket.IO) both land here. */
  onCreateWebSocketRequest?: (context: {
    collectionId?: string;
    folderPath?: string;
    flavor: 'raw' | 'socketio';
  }) => void;
  onSelectMqttRequest?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Context-create an MQTT request from a container's "+" menu. */
  onCreateMqttRequest?: (context: { collectionId?: string; folderPath?: string }) => void;
  onSelectGraphqlRequest?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Context-create a GraphQL request from a container's "+" menu. */
  onCreateGraphqlRequest?: (context: { collectionId?: string; folderPath?: string }) => void;
  /** Open a saved response example in its read-only viewer tab. */
  onSelectResponseExample?: (uid: string, name: string, requestUid: string) => void;
  /** Open a saved gRPC response example in its viewer tab. */
  onSelectGrpcResponseExample?: (uid: string, name: string, grpcRequestUid: string) => void;
  /** Open a saved WebSocket response example in its viewer tab. */
  onSelectWsResponseExample?: (uid: string, name: string, websocketRequestUid: string) => void;
  /** Open a saved MQTT response example in its viewer tab. */
  onSelectMqttResponseExample?: (uid: string, name: string, mqttRequestUid: string) => void;
  onExportEntity?: (entity: SidebarExportEntity) => void;
  /** Open the request-collection variables editor tab. */
  onOpenCollectionVariables?: (uid: string, name: string) => void;
  /** Open the request-collection overview tab (matches the rule-collection
   *  precedent: clicking the collection row opens its overview). */
  onOpenRequestCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Open the request-folder overview tab (matches the rule-folder + template-
   *  folder precedent: clicking a folder row both expands the tree node AND
   *  opens its overview tab). */
  onOpenRequestFolderOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  /** "Create Workflow…" on a container's `⋯` — opens the request picker
   *  that seeds a Live Workflow draft from the container's subtree. */
  onCreateWorkflowFromContainer?: (target: { name: string; tree: CoreTreeNode[] }) => void;
}

/** Filter-mode pruning — see `subtreeHasRuleMatch` (rules hook): no
 *  empty containers under a live filter. */
function subtreeHasRequestMatch(nodes: CoreTreeNode[], lowerFilter: string): boolean {
  for (const n of nodes) {
    if (
      (n.type === 'request' ||
        n.type === 'grpc-request' ||
        n.type === 'websocket-request' ||
        n.type === 'mqtt-request' ||
        n.type === 'graphql-request') &&
      n.name.toLowerCase().includes(lowerFilter)
    ) {
      return true;
    }
    if (n.type === 'folder') {
      if (n.name.toLowerCase().includes(lowerFilter)) return true;
      if (subtreeHasRequestMatch(n.children, lowerFilter)) return true;
    }
  }
  return false;
}

/** A container the person may add no request to. */
const NO_REQUEST_KIND: RequestKindAddMenuOptions = {};

/**
 * What an empty collection or folder says under its title: the
 * invitation and a button for each thing the person may add — the same
 * protocols the container's `+` offers, so the button picks nothing on
 * the user's behalf. Nothing where neither is offered: the title alone
 * says the container is empty.
 */
function emptyContainerInvitation(
  addRequestOfKind: RequestKindAddMenuOptions,
  onAddFolder: (() => void) | undefined,
  t: Translate,
): Pick<TreeNode, 'placeholderMessage' | 'placeholderActions'> {
  const kinds = requestKindAddMenuItems(addRequestOfKind, t);
  if (kinds.length === 0 && !onAddFolder) return {};
  return {
    placeholderMessage: t('workbench.sidebar.placeholder.addRequestOrFolder'),
    placeholderActions: [
      ...(kinds.length > 0
        ? [
            {
              label: t('workbench.sidebar.placeholder.addRequest'),
              icon: iconEl(PlusOutlined, 'var(--ant-color-text-tertiary, #999)'),
              menuItems: kinds,
            },
          ]
        : []),
      ...(onAddFolder
        ? [
            {
              label: t('workbench.sidebar.placeholder.addFolder'),
              icon: iconEl(FolderOutlined, 'var(--ant-color-text-tertiary, #999)'),
              onClick: onAddFolder,
            },
          ]
        : []),
    ],
  };
}

export function useRequestTreeNodes(data: RequestTreeData, actions: RequestTreeActions): TreeNode[] {
  const t = useT();
  const { dirtyTone } = useUiTheme();
  const copySnippet = useCopyRequestSnippet();
  const convertToGraphql = useConvertRequestToGraphql(data.offers.request.convertToGraphql);
  // What this device holds back of the workspace the sidebar shows.
  const shownWorkspaceId = useWorkbenchEditingScopeWorkspaceId();
  const arrivalTrust = useArrivalTrust(shownWorkspaceId);
  const stopTrusting = useStopTrusting();
  // The three this builder makes itself pass through the same door as the ones it is handed.
  const act = useSteadyActions({ ...actions, copySnippet, convertToGraphql, stopTrusting });
  const lowerFilter = data.filterText.toLowerCase();

  /**
   * The request kinds a container can add, each made at once inside it
   * and its row opened to show the new one. One list for the
   * container's `+` and for the button its empty state offers.
   */
  const requestKindAdds = useCallback(
    (rowId: string, place: { collectionId: string; folderPath?: string }): RequestKindAddMenuOptions => {
      const reveal = () =>
        act.setExpandedKeys((prev) => {
          const next = new Set(prev);
          next.add(rowId);
          return next;
        });
      const adding = (create: () => void) => () => {
        reveal();
        create();
      };
      return {
        onAddRequest: adding(() => act.onCreateRequest?.(place)),
        ...(act.onCreateGrpcRequest ? { onAddGrpcRequest: adding(() => act.onCreateGrpcRequest?.(place)) } : {}),
        ...(act.onCreateWebSocketRequest
          ? {
              onAddWebSocketRequest: adding(() => act.onCreateWebSocketRequest?.({ ...place, flavor: 'raw' })),
              onAddSocketIoRequest: adding(() => act.onCreateWebSocketRequest?.({ ...place, flavor: 'socketio' })),
            }
          : {}),
        ...(act.onCreateMqttRequest ? { onAddMqttRequest: adding(() => act.onCreateMqttRequest?.(place)) } : {}),
        ...(act.onCreateGraphqlRequest
          ? { onAddGraphqlRequest: adding(() => act.onCreateGraphqlRequest?.(place)) }
          : {}),
      };
    },
    [act],
  );

  const walkRequestTree = useCallback(
    (v5Nodes: CoreTreeNode[], depth: number, parentId: string, collectionId: string): TreeNode[] => {
      const items: TreeNode[] = [];
      // One saved-response leaf under its parent row — the same node
      // whether the parent is an HTTP or a GraphQL request (a GraphQL
      // send IS an HTTP exchange, so it holds the HTTP example kind).
      const responseExampleLeaf = (example: ResponseExample, exampleParentId: string, exampleDepth: number): TreeNode => ({
        id: `resp-example-${example.uid}`,
        kind: 'leaf',
        label: example.name,
        depth: exampleDepth,
        expandable: false,
        parentId: exampleParentId,
        icon: exampleTag(),
        canAddChild: false,
        onOpen: () => {
          act.onSelectResponseExample?.(example.uid, example.name, example.requestUid);
        },
        ...offeredRowWrites(data.offers.example, {
          onRename: async (name: string) => {
            void act.renameResponseExample(example.uid, name);
          },
          onDelete: () =>
            act.confirmDelete(example.name, () => {
              void act.deleteResponseExample(example.uid);
            }),
        }),
        ...(data.offers.example.duplicate
          ? {
              onDuplicate: () => {
                void act.duplicateResponseExample(example.uid);
              },
            }
          : {}),
        awareness: { entityType: RESPONSE_EXAMPLE_ENTITY_TYPE, entityId: example.uid },
      });
      for (const node of v5Nodes) {
        if (node.type === 'folder') {
          if (
            lowerFilter &&
            !node.name.toLowerCase().includes(lowerFilter) &&
            !subtreeHasRequestMatch(node.children, lowerFilter)
          ) {
            continue;
          }
          const fid = `req-folder-${node.uid}`;
          const isExpanded = data.isExpandedKey(fid);
          const offers = data.offers.folder;
          const onAddFolder = offers.addFolder
            ? () => {
                void act.createRequestFolderRpc(t('workbench.sidebar.defaults.newFolder'), node.path).then((f) => {
                  if (f) {
                    act.setExpandedKeys((prev) => {
                      const next = new Set(prev);
                      next.add(fid);
                      return next;
                    });
                    act.onOpenRequestFolderOverview?.(f.uid, f.name, true);
                  }
                });
              }
            : undefined;
          const addRequestOfKind = offers.addRequest
            ? requestKindAdds(fid, { collectionId, folderPath: node.path })
            : NO_REQUEST_KIND;
          items.push({
            id: fid,
            kind: 'folder',
            label: node.name,
            depth,
            expandable: true,
            parentId,
            icon: folderTag(FolderOutlined),
            canAddChild: true,
            onOpen: () => {
              act.toggleExpand(fid);
              act.onOpenRequestFolderOverview?.(node.uid, node.name);
            },
            ...offeredRowWrites(offers, {
              onRename: async (name: string) => {
                void act.renameRequestFolderRpc(node.uid, name);
              },
              onDelete: () =>
                act.confirmDelete(node.name, () => {
                  void act.deleteRequestFolderRpc(node.uid);
                }),
            }),
            addMenuItems: containerAddMenuItems({ ...addRequestOfKind, ...(onAddFolder ? { onAddFolder } : {}) }, t),
            actionMenuItems: containerActionMenuItems(
              {
                ...(offers.rename ? { onRename: () => act.setRenamingId(fid) } : {}),
                ...(offers.remove
                  ? {
                      onDelete: () =>
                        act.confirmDelete(node.name, () => {
                          void act.deleteRequestFolderRpc(node.uid);
                        }),
                    }
                  : {}),
                kind: 'folder',
                ...(act.onExportEntity
                  ? { onExport: () => act.onExportEntity?.({ kind: 'folder', uid: node.uid, name: node.name }) }
                  : {}),
                ...(offers.createWorkflow && act.onCreateWorkflowFromContainer
                  ? {
                      onCreateWorkflow: () =>
                        act.onCreateWorkflowFromContainer?.({ name: node.name, tree: node.children }),
                    }
                  : {}),
              },
              t,
            ),
            ...exportNodeFields({ kind: 'folder', uid: node.uid, name: node.name }, act.onExportEntity),
            awareness: { entityType: REQUEST_FOLDER_ENTITY_TYPE, entityId: node.uid },
          });
          if (isExpanded) {
            const children = walkRequestTree(node.children, depth + 1, fid, collectionId);
            if (children.length > 0) {
              items.push(...children);
            } else if (!lowerFilter || node.children.length === 0) {
              // Placeholder only when the folder is TRULY empty in the
              // data — a folder whose children merely don't match the
              // live filter shows nothing (the scaffold would lie).
              items.push({
                id: `${fid}-empty`,
                kind: 'placeholder',
                label: '',
                depth: depth + 1,
                parentId: fid,
                expandable: false,
                icon: null,
                canRename: false,
                canDelete: false,
                canAddChild: false,
                placeholderTitle: t('workbench.sidebar.placeholder.folderEmptyTitle'),
                ...emptyContainerInvitation(addRequestOfKind, onAddFolder, t),
              });
            }
          }
        } else if (node.type === 'grpc-request') {
          if (lowerFilter && !node.name.toLowerCase().includes(lowerFilter)) continue;
          const gid = `grpc-request-${node.uid}`;
          const fullGrpc = data.allGrpcRequests.find((r) => r.uid === node.uid);
          // A gRPC request is complete once it has a target and a
          // picked rpc — until then it renders as a draft, mirroring
          // the HTTP request's completeness treatment.
          const grpcComplete = !fullGrpc || (fullGrpc.url.trim().length > 0 && fullGrpc.method !== undefined);
          const grpcBadge = composeBadge(
            grpcComplete ? null : { label: t('workbench.sidebar.badge.draft'), color: 'var(--ant-color-text-tertiary, #999)' },
            data.dirtyRequestUids?.has(node.uid) ? dirtyTone : null,
            undefined,
            t,
          );
          const grpcExamples = data.grpcResponseExamplesByRequest.get(node.uid) ?? [];
          const hasGrpcExamples = grpcExamples.length > 0;
          items.push({
            id: gid,
            kind: 'leaf',
            label: node.name,
            depth,
            expandable: hasGrpcExamples,
            parentId,
            icon: grpcTag(!grpcComplete),
            badge: grpcBadge,
            canAddChild: false,
            // Same idiom as request rows: opening also toggles the
            // example children when the request has any.
            onOpen: () => {
              if (hasGrpcExamples) act.toggleExpand(gid);
              act.onSelectGrpcRequest?.(node.uid, node.name);
            },
            ...offeredRowWrites(data.offers.request, {
              onRename: async (name: string) => {
                void act.updateGrpcRequestData(node.uid, { name });
              },
              onDelete: () =>
                act.confirmDelete(node.name, () => {
                  void act.deleteGrpcRequest(node.uid);
                }),
            }),
            awareness: { entityType: GRPC_REQUEST_ENTITY_TYPE, entityId: node.uid },
          });
          if (hasGrpcExamples && data.isExpandedKey(gid)) {
            for (const example of grpcExamples) {
              items.push({
                id: `grpc-example-${example.uid}`,
                kind: 'leaf',
                label: example.name,
                depth: depth + 1,
                expandable: false,
                parentId: gid,
                icon: exampleTag(),
                canAddChild: false,
                onOpen: () => {
                  act.onSelectGrpcResponseExample?.(example.uid, example.name, example.grpcRequestUid);
                },
                ...offeredRowWrites(data.offers.example, {
                  onRename: async (name: string) => {
                    void act.renameGrpcResponseExample(example.uid, name);
                  },
                  onDelete: () =>
                    act.confirmDelete(example.name, () => {
                      void act.deleteGrpcResponseExample(example.uid);
                    }),
                }),
                ...(data.offers.example.duplicate
                  ? {
                      onDuplicate: () => {
                        void act.duplicateGrpcResponseExample(example.uid);
                      },
                    }
                  : {}),
                awareness: { entityType: GRPC_RESPONSE_EXAMPLE_ENTITY_TYPE, entityId: example.uid },
              });
            }
          }
        } else if (node.type === 'websocket-request') {
          if (lowerFilter && !node.name.toLowerCase().includes(lowerFilter)) continue;
          const wid = `websocket-request-${node.uid}`;
          const fullWs = data.allWebSocketRequests.find((r) => r.uid === node.uid);
          // A WebSocket request is complete once it has a target URL —
          // until then it renders as a draft, mirroring the sibling
          // request kinds' completeness treatment.
          const wsComplete = !fullWs || fullWs.url.trim().length > 0;
          const wsBadge = composeBadge(
            wsComplete ? null : { label: t('workbench.sidebar.badge.draft'), color: 'var(--ant-color-text-tertiary, #999)' },
            data.dirtyRequestUids?.has(node.uid) ? dirtyTone : null,
            undefined,
            t,
          );
          const wsExamples = data.wsResponseExamplesByRequest.get(node.uid) ?? [];
          const hasWsExamples = wsExamples.length > 0;
          items.push({
            id: wid,
            kind: 'leaf',
            label: node.name,
            depth,
            expandable: hasWsExamples,
            parentId,
            icon: websocketTag(node.flavor, !wsComplete),
            badge: wsBadge,
            canAddChild: false,
            // Same idiom as request rows: opening also toggles the
            // example children when the request has any.
            onOpen: () => {
              if (hasWsExamples) act.toggleExpand(wid);
              act.onSelectWebSocketRequest?.(node.uid, node.name, node.flavor);
            },
            ...offeredRowWrites(data.offers.request, {
              onRename: async (name: string) => {
                void act.updateWebSocketRequestData(node.uid, { name });
              },
              onDelete: () =>
                act.confirmDelete(node.name, () => {
                  void act.deleteWebSocketRequest(node.uid);
                }),
            }),
            awareness: { entityType: WEBSOCKET_REQUEST_ENTITY_TYPE, entityId: node.uid },
          });
          if (hasWsExamples && data.isExpandedKey(wid)) {
            for (const example of wsExamples) {
              items.push({
                id: `ws-example-${example.uid}`,
                kind: 'leaf',
                label: example.name,
                depth: depth + 1,
                expandable: false,
                parentId: wid,
                icon: exampleTag(),
                canAddChild: false,
                onOpen: () => {
                  act.onSelectWsResponseExample?.(example.uid, example.name, example.websocketRequestUid);
                },
                ...offeredRowWrites(data.offers.example, {
                  onRename: async (name: string) => {
                    void act.renameWsResponseExample(example.uid, name);
                  },
                  onDelete: () =>
                    act.confirmDelete(example.name, () => {
                      void act.deleteWsResponseExample(example.uid);
                    }),
                }),
                ...(data.offers.example.duplicate
                  ? {
                      onDuplicate: () => {
                        void act.duplicateWsResponseExample(example.uid);
                      },
                    }
                  : {}),
                awareness: { entityType: WS_RESPONSE_EXAMPLE_ENTITY_TYPE, entityId: example.uid },
              });
            }
          }
        } else if (node.type === 'mqtt-request') {
          if (lowerFilter && !node.name.toLowerCase().includes(lowerFilter)) continue;
          const mid = `mqtt-request-${node.uid}`;
          const fullMqtt = data.allMqttRequests.find((r) => r.uid === node.uid);
          // An MQTT request is complete once it has a target URL —
          // until then it renders as a draft, mirroring the sibling
          // request kinds' completeness treatment.
          const mqttComplete = !fullMqtt || fullMqtt.url.trim().length > 0;
          const mqttBadge = composeBadge(
            mqttComplete ? null : { label: t('workbench.sidebar.badge.draft'), color: 'var(--ant-color-text-tertiary, #999)' },
            data.dirtyRequestUids?.has(node.uid) ? dirtyTone : null,
            undefined,
            t,
          );
          const mqttExamples = data.mqttResponseExamplesByRequest.get(node.uid) ?? [];
          const hasMqttExamples = mqttExamples.length > 0;
          items.push({
            id: mid,
            kind: 'leaf',
            label: node.name,
            depth,
            expandable: hasMqttExamples,
            parentId,
            icon: mqttTag(!mqttComplete),
            badge: mqttBadge,
            canAddChild: false,
            // Same idiom as request rows: opening also toggles the
            // example children when the request has any.
            onOpen: () => {
              if (hasMqttExamples) act.toggleExpand(mid);
              act.onSelectMqttRequest?.(node.uid, node.name);
            },
            ...offeredRowWrites(data.offers.request, {
              onRename: async (name: string) => {
                void act.updateMqttRequestData(node.uid, { name });
              },
              onDelete: () =>
                act.confirmDelete(node.name, () => {
                  void act.deleteMqttRequest(node.uid);
                }),
            }),
            awareness: { entityType: MQTT_REQUEST_ENTITY_TYPE, entityId: node.uid },
          });
          if (hasMqttExamples && data.isExpandedKey(mid)) {
            for (const example of mqttExamples) {
              items.push({
                id: `mqtt-example-${example.uid}`,
                kind: 'leaf',
                label: example.name,
                depth: depth + 1,
                expandable: false,
                parentId: mid,
                icon: exampleTag(),
                canAddChild: false,
                onOpen: () => {
                  act.onSelectMqttResponseExample?.(example.uid, example.name, example.mqttRequestUid);
                },
                ...offeredRowWrites(data.offers.example, {
                  onRename: async (name: string) => {
                    void act.renameMqttResponseExample(example.uid, name);
                  },
                  onDelete: () =>
                    act.confirmDelete(example.name, () => {
                      void act.deleteMqttResponseExample(example.uid);
                    }),
                }),
                ...(data.offers.example.duplicate
                  ? {
                      onDuplicate: () => {
                        void act.duplicateMqttResponseExample(example.uid);
                      },
                    }
                  : {}),
                awareness: { entityType: MQTT_RESPONSE_EXAMPLE_ENTITY_TYPE, entityId: example.uid },
              });
            }
          }
        } else if (node.type === 'graphql-request') {
          if (lowerFilter && !node.name.toLowerCase().includes(lowerFilter)) continue;
          const gid = `graphql-request-${node.uid}`;
          const fullGraphql = data.allGraphqlRequests.find((r) => r.uid === node.uid);
          // A GraphQL request is complete once it has an endpoint URL —
          // until then it renders as a draft, mirroring the sibling
          // request kinds' completeness treatment.
          const graphqlComplete = !fullGraphql || fullGraphql.url.trim().length > 0;
          const graphqlBadge = composeBadge(
            graphqlComplete
              ? null
              : { label: t('workbench.sidebar.badge.draft'), color: 'var(--ant-color-text-tertiary, #999)' },
            data.dirtyRequestUids?.has(node.uid) ? dirtyTone : null,
            undefined,
            t,
          );
          // A GraphQL send is an HTTP exchange — its captures are HTTP
          // response examples keyed by this request's uid, nested here
          // exactly as under an HTTP request row.
          const graphqlExamples = data.responseExamplesByRequest.get(node.uid) ?? [];
          const hasGraphqlExamples = graphqlExamples.length > 0;
          items.push({
            id: gid,
            kind: 'leaf',
            label: node.name,
            depth,
            expandable: hasGraphqlExamples,
            parentId,
            icon: graphqlTag(!graphqlComplete),
            badge: graphqlBadge,
            canAddChild: false,
            onOpen: () => {
              if (hasGraphqlExamples) act.toggleExpand(gid);
              act.onSelectGraphqlRequest?.(node.uid, node.name);
            },
            ...offeredRowWrites(data.offers.request, {
              onRename: async (name: string) => {
                void act.updateGraphqlRequestData(node.uid, { name });
              },
              onDelete: () =>
                act.confirmDelete(node.name, () => {
                  void act.deleteGraphqlRequest(node.uid);
                }),
            }),
            // The snippet rides the compile — one POST of the envelope,
            // resolved host-side exactly as a Query would be.
            ...(fullGraphql
              ? {
                  onCopyAsCurl: () => void act.copySnippet({ draft: compileGraphqlRequest(fullGraphql) }, 'curl'),
                  onCopyAsFetch: () => void act.copySnippet({ draft: compileGraphqlRequest(fullGraphql) }, 'fetch'),
                }
              : {}),
            awareness: { entityType: GRAPHQL_REQUEST_ENTITY_TYPE, entityId: node.uid },
          });
          if (hasGraphqlExamples && data.isExpandedKey(gid)) {
            for (const example of graphqlExamples) items.push(responseExampleLeaf(example, gid, depth + 1));
          }
        } else if (node.type === 'request') {
          if (lowerFilter && !node.name.toLowerCase().includes(lowerFilter)) continue;
          const rid = `request-${node.uid}`;
          const fullRequest = data.allRequests.find((r) => r.uid === node.uid);
          const complete = fullRequest ? isRequestComplete(fullRequest) : true;
          let requestResolvable = true;
          if (fullRequest && complete) {
            const requestPath = typeof fullRequest.path === 'string' ? fullRequest.path : '';
            const ownerCollection = requestPath
              ? data.requestCollections.find((c) => requestPath.startsWith(`${c.path}/`))
              : undefined;
            const context = ownerCollection ? { collectionId: ownerCollection.uid } : undefined;
            requestResolvable = isRequestResolvable(
              fullRequest,
              (name) => data.resolver.resolve(name, context),
              (name, ns) => data.resolver.resolveScopedWithDiagnostics(name, ns, context),
            );
          }
          const textBadge: { label: string; color: string } | null = !complete
            ? { label: t('workbench.sidebar.badge.draft'), color: 'var(--ant-color-text-tertiary, #999)' }
            : !requestResolvable
              ? { label: t('workbench.sidebar.badge.unresolved'), color: 'var(--ant-color-error, #ff4d4f)' }
              : null;
          const badge = composeBadge(textBadge, data.dirtyRequestUids?.has(node.uid) ? dirtyTone : null, undefined, t);
          const examples = data.responseExamplesByRequest.get(node.uid) ?? [];
          const hasExamples = examples.length > 0;
          items.push({
            id: rid,
            kind: 'leaf',
            label: node.name,
            depth,
            expandable: hasExamples,
            parentId,
            icon: methodTag(node.method, !complete || !requestResolvable),
            badge,
            canAddChild: false,
            // Same idiom as folder rows: opening also toggles the
            // example children when the request has any.
            onOpen: () => {
              if (hasExamples) act.toggleExpand(rid);
              act.onSelectRequest?.(node.uid, node.name, node.method);
            },
            ...offeredRowWrites(data.offers.request, {
              onRename: async (name: string) => {
                void act.updateRequestData(node.uid, { name });
              },
              onDelete: () =>
                act.confirmDelete(node.name, () => {
                  void act.deleteRequest(node.uid);
                }),
            }),
            // The sidebar's own snapshot rides as a draft so the copy
            // reflects exactly the entity this row shows — no dependence
            // on the host's runtime-Active workspace store.
            ...(fullRequest
              ? {
                  onCopyAsCurl: () => void act.copySnippet({ draft: fullRequest }, 'curl'),
                  onCopyAsFetch: () => void act.copySnippet({ draft: fullRequest }, 'fetch'),
                }
              : {}),
            // The explicit bridge to the GraphQL kind — offered only
            // where the body already IS GraphQL.
            ...(data.offers.request.convertToGraphql && fullRequest && isConvertibleToGraphql(fullRequest)
              ? {
                  onConvertToGraphql: () =>
                    act.convertToGraphql(fullRequest, (uid, name) => act.onSelectGraphqlRequest?.(uid, name)),
                }
              : {}),
            ...exportNodeFields({ kind: 'request', uid: node.uid, name: node.name }, act.onExportEntity),
            awareness: { entityType: REQUEST_ENTITY_TYPE, entityId: node.uid },
          });
          if (hasExamples && data.isExpandedKey(rid)) {
            for (const example of examples) items.push(responseExampleLeaf(example, rid, depth + 1));
          }
        }
      }
      return items;
    },
    [
      data.offers,
      requestKindAdds,
      data.allRequests,
      data.allGrpcRequests,
      data.allWebSocketRequests,
      data.allMqttRequests,
      data.allGraphqlRequests,
      data.requestCollections,
      data.resolver,
      data.isExpandedKey,
      lowerFilter,
      data.dirtyRequestUids,
      dirtyTone,
      data.responseExamplesByRequest,
      data.grpcResponseExamplesByRequest,
      data.wsResponseExamplesByRequest,
      data.mqttResponseExamplesByRequest,
      act,
      t,
    ],
  );

  return useMemo((): TreeNode[] => {
    if (!data.sectionOpen) return NO_ROWS;
    const items: TreeNode[] = [];

    for (const collection of data.requestCollectionTrees) {
      if (lowerFilter && !collection.name.toLowerCase().includes(lowerFilter)) {
        if (!subtreeHasRequestMatch(collection.tree, lowerFilter)) continue;
      }

      const colId = `req-col-${collection.uid}`;
      const isExpanded = data.isExpandedKey(colId);
      const offers = data.offers.collection;
      const addRequestOfKind = offers.addRequest
        ? requestKindAdds(colId, { collectionId: collection.uid })
        : NO_REQUEST_KIND;
      const onAddFolder = offers.addFolder
        ? () => {
            void act.createRequestFolderRpc(t('workbench.sidebar.defaults.newFolder'), collection.path).then((f) => {
              if (f) {
                act.setExpandedKeys((prev) => {
                  const next = new Set(prev);
                  next.add(colId);
                  return next;
                });
                act.onOpenRequestFolderOverview?.(f.uid, f.name, true);
              }
            });
          }
        : undefined;
      const onDelete = () =>
        act.confirmDelete(collection.name, () => {
          void act.deleteRequestCollectionRpc(collection.uid);
        });

      // The collection is the unit a person trusts, so its row alone
      // says this device holds it back — every collection's while the
      // workspace is held as a whole. Nothing until the record is known.
      const held = arrivalTrust !== undefined && isLeafHeld(arrivalTrust, collection.uid);
      // A trust is taken back where one stands: on no row before the
      // record is known, and on none that is held already.
      const onStopTrusting =
        shownWorkspaceId !== null && arrivalTrust !== undefined && !held
          ? () => act.stopTrusting({ kind: 'collection', workspaceId: shownWorkspaceId, uid: collection.uid })
          : undefined;
      items.push({
        id: colId,
        kind: 'group',
        label: collection.name,
        depth: 0,
        expandable: true,
        icon: iconEl(FolderOpenOutlined, 'var(--ant-color-text-tertiary, #999)'),
        ...(held
          ? {
              badge: composeBadge(
                { label: t('workbench.sidebar.badge.notTrusted'), color: 'var(--ant-color-warning, #faad14)' },
                null,
                undefined,
                t,
              ),
            }
          : {}),
        canAddChild: true,
        ...exportNodeFields({ kind: 'collection', uid: collection.uid, name: collection.name }, act.onExportEntity),
        onOpen: () => {
          act.toggleExpand(colId);
          act.onOpenRequestCollectionOverview?.(collection.uid, collection.name);
        },
        ...offeredRowWrites(offers, {
          onRename: async (name) => {
            void act.renameRequestCollectionRpc(collection.uid, name);
          },
          onDelete,
        }),
        addMenuItems: containerAddMenuItems({ ...addRequestOfKind, ...(onAddFolder ? { onAddFolder } : {}) }, t),
        actionMenuItems: containerActionMenuItems(
          {
            ...(offers.rename ? { onRename: () => act.setRenamingId(colId) } : {}),
            ...(offers.remove ? { onDelete } : {}),
            kind: 'collection',
            ...(act.onExportEntity
              ? {
                  onExport: () =>
                    act.onExportEntity?.({ kind: 'collection', uid: collection.uid, name: collection.name }),
                }
              : {}),
            ...(act.onOpenCollectionVariables
              ? { onOpenVariables: () => act.onOpenCollectionVariables?.(collection.uid, collection.name) }
              : {}),
            ...(offers.createWorkflow && act.onCreateWorkflowFromContainer
              ? {
                  onCreateWorkflow: () =>
                    act.onCreateWorkflowFromContainer?.({ name: collection.name, tree: collection.tree }),
                }
              : {}),
            ...(onStopTrusting ? { onStopTrusting } : {}),
          },
          t,
        ),
        awareness: { entityType: REQUEST_COLLECTION_ENTITY_TYPE, entityId: collection.uid },
      });

      if (isExpanded) {
        const children = walkRequestTree(collection.tree, 1, colId, collection.uid);
        if (children.length > 0) {
          items.push(...children);
        } else if (!lowerFilter || collection.tree.length === 0) {
          items.push({
            id: `${colId}-empty`,
            kind: 'placeholder',
            label: '',
            depth: 1,
            parentId: colId,
            expandable: false,
            icon: null,
            canRename: false,
            canDelete: false,
            canAddChild: false,
            placeholderTitle: t('workbench.sidebar.placeholder.requestsEmptyTitle'),
            ...emptyContainerInvitation(addRequestOfKind, onAddFolder, t),
          });
        }
      }
    }

    return items;
  }, [
    data.sectionOpen,
    data.offers,
    requestKindAdds,
    data.requestCollectionTrees,
    shownWorkspaceId,
    arrivalTrust,
    lowerFilter,
    data.isExpandedKey,
    walkRequestTree,
    act,
    t,
  ]);
}
