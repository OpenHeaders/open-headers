/**
 * What a row of the API Requests tree is drawn with beside its own
 * facts — see `rules-context.ts`.
 */

import type {
  TreeNode as CoreTreeNode,
  GraphqlRequest,
  GrpcRequest,
  MqttRequest,
  Request,
  WebSocketRequest,
} from '@openheaders/core/types';
import type { Translate } from '@openheaders/ui/context/LocaleContext';
import type { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import type { useConvertRequestToGraphql } from '../../../../hooks/useConvertRequestToGraphql';
import type { useCopyRequestSnippet } from '../../../../hooks/useCopyRequestSnippet';
import type { RowOffers } from '../../../../offers/row-offers';
import type { useStopTrusting } from '../../../arrival-trust/useStopTrusting';
import type { SidebarExportEntity } from '../../../workspace-export/build-export-scope';
import type { ChildrenOf } from '../use-live-children';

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
  /** Context-create with the pre-set flavor — the creation menu's two entries (WebSocket / Socket.IO) both land here. */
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
  /** Open the request-collection overview tab: a press on the collection's row opens it. */
  onOpenRequestCollectionOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  /** Open the request-folder overview tab: a press on a folder's row opens its row and its overview. */
  onOpenRequestFolderOverview?: (uid: string, name: string, autoRename?: boolean) => void;
  /**
   * "Create Workflow…" on a container's `⋯` — opens the request picker
   * that seeds a Live Workflow draft from the container's subtree.
   */
  onCreateWorkflowFromContainer?: (target: { name: string; tree: CoreTreeNode[] }) => void;
}

/** The three the tree makes itself, behind the same door as the ones it is handed. */
export interface RequestTreeOwnActions {
  copySnippet: ReturnType<typeof useCopyRequestSnippet>;
  convertToGraphql: ReturnType<typeof useConvertRequestToGraphql>;
  stopTrusting: ReturnType<typeof useStopTrusting>;
}

export interface RequestsFaceContext {
  /** What the person may do to a row of this tree — a row carries only the controls offered. */
  readonly offers: RowOffers['requests'];
  readonly t: Translate;
  readonly dirtyTone: string;
  /** The actions behind the door: each calls the function handed last. */
  readonly act: RequestTreeActions & RequestTreeOwnActions;
  /** A container's children as the tree stands at the press. */
  readonly childrenOf: ChildrenOf;
  /** The collections, to find the one a request's variables are scoped to. */
  readonly requestCollections: readonly { uid: string; path: string }[];
  readonly resolver: ReturnType<typeof useVariableResolver>;
  /** The workspace the sidebar shows; null while it shows none. */
  readonly shownWorkspaceId: string | null;
}
