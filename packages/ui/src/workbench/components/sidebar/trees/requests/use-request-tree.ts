/**
 * useRequestTree — the API Requests tree of the shown workspace: its
 * rows, and the face of any one of them. See `useRulesTree` for when
 * each is made again.
 */

import { isLeafHeld } from '@openheaders/core/arrival-trust';
import type {
  TreeNode as CoreTreeNode,
  GraphqlRequest,
  GrpcRequest,
  GrpcResponseExample,
  MqttRequest,
  MqttResponseExample,
  Request,
  ResponseExample,
  WebSocketRequest,
  WsResponseExample,
} from '@openheaders/core/types';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import type { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { useSteadyActions } from '@openheaders/ui/shared/steady-inputs';
import { useMemo } from 'react';
import { useWorkbenchEditingScopeWorkspaceId } from '../../../../hooks/EditingScopeWorkspaceContext';
import { useArrivalTrust } from '../../../../hooks/useArrivalTrust';
import { useConvertRequestToGraphql } from '../../../../hooks/useConvertRequestToGraphql';
import { useCopyRequestSnippet } from '../../../../hooks/useCopyRequestSnippet';
import type { RowOffers } from '../../../../offers/row-offers';
import { useStopTrusting } from '../../../arrival-trust/useStopTrusting';
import { NO_ROWS } from '../../no-rows';
import { useKeptRows } from '../../rows/keep-rows';
import type { FaceOf, SidebarTree } from '../../rows/tree-row';
import { emptyBlockPlaces } from '../empty-block';
import { recordsByUid } from '../records-by-uid';
import { useLiveChildren } from '../use-live-children';
import { requestsFace } from './request-face';
import { isRequestsRow, type RequestsRow, requestRows } from './request-rows';
import type { RequestTreeActions } from './requests-context';

export type { RequestTreeActions };

/** What the tree is read from — see `RulesTreeData`. */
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
  /** Reveal-aware expansion predicate — see `RulesTreeData`. */
  isExpandedKey: (id: string) => boolean;
  filterText: string;
}

const NO_REQUEST_ROWS: readonly RequestsRow[] = NO_ROWS;

export function useRequestTree(data: RequestTreeData, actions: RequestTreeActions): SidebarTree {
  const t = useT();
  const { dirtyTone } = useUiTheme();
  const copySnippet = useCopyRequestSnippet();
  const convertToGraphql = useConvertRequestToGraphql(data.offers.request.convertToGraphql);
  // What this device holds back of the workspace the sidebar shows.
  const shownWorkspaceId = useWorkbenchEditingScopeWorkspaceId();
  const arrivalTrust = useArrivalTrust(shownWorkspaceId);
  const stopTrusting = useStopTrusting();
  // The three this tree makes itself pass through the same door as the ones it is handed.
  const act = useSteadyActions({ ...actions, copySnippet, convertToGraphql, stopTrusting });
  const childrenOf = useLiveChildren(data.requestCollectionTrees);
  const lowerFilter = data.filterText.toLowerCase();

  const requestsByUid = useMemo(() => recordsByUid(data.allRequests), [data.allRequests]);
  const grpcRequestsByUid = useMemo(() => recordsByUid(data.allGrpcRequests), [data.allGrpcRequests]);
  const webSocketRequestsByUid = useMemo(() => recordsByUid(data.allWebSocketRequests), [data.allWebSocketRequests]);
  const mqttRequestsByUid = useMemo(() => recordsByUid(data.allMqttRequests), [data.allMqttRequests]);
  const graphqlRequestsByUid = useMemo(() => recordsByUid(data.allGraphqlRequests), [data.allGraphqlRequests]);
  const examples = useMemo(
    () => ({
      http: data.responseExamplesByRequest,
      grpc: data.grpcResponseExamplesByRequest,
      websocket: data.wsResponseExamplesByRequest,
      mqtt: data.mqttResponseExamplesByRequest,
    }),
    [
      data.responseExamplesByRequest,
      data.grpcResponseExamplesByRequest,
      data.wsResponseExamplesByRequest,
      data.mqttResponseExamplesByRequest,
    ],
  );

  // An empty container's block is as tall as what it offers: its buttons, or its title alone.
  const { collection, folder } = data.offers;
  const collectionBlock = emptyBlockPlaces({
    buttons: collection.addRequest || collection.addFolder,
    sentence: false,
  });
  const folderBlock = emptyBlockPlaces({ buttons: folder.addRequest || folder.addFolder, sentence: false });

  const walked = useMemo(
    () =>
      data.sectionOpen
        ? requestRows({
            trees: data.requestCollectionTrees,
            requestsByUid,
            grpcRequestsByUid,
            webSocketRequestsByUid,
            mqttRequestsByUid,
            graphqlRequestsByUid,
            examples,
            dirtyRequestUids: data.dirtyRequestUids,
            // Nothing is said of a collection until the record is known; a trust is
            // taken back where one stands, and on no row that is held already.
            isHeld: (uid) => arrivalTrust !== undefined && isLeafHeld(arrivalTrust, uid),
            isTrusted: (uid) =>
              shownWorkspaceId !== null && arrivalTrust !== undefined && !isLeafHeld(arrivalTrust, uid),
            isExpandedKey: data.isExpandedKey,
            lowerFilter,
            emptyPlaces: { collection: collectionBlock, folder: folderBlock },
          })
        : NO_REQUEST_ROWS,
    [
      data.sectionOpen,
      data.requestCollectionTrees,
      requestsByUid,
      grpcRequestsByUid,
      webSocketRequestsByUid,
      mqttRequestsByUid,
      graphqlRequestsByUid,
      examples,
      data.dirtyRequestUids,
      arrivalTrust,
      shownWorkspaceId,
      data.isExpandedKey,
      lowerFilter,
      collectionBlock,
      folderBlock,
    ],
  );
  const rows = useKeptRows(walked);

  const faceOf = useMemo((): FaceOf => {
    const ctx = {
      offers: data.offers,
      t,
      dirtyTone,
      act,
      childrenOf,
      requestCollections: data.requestCollections,
      resolver: data.resolver,
      shownWorkspaceId,
    };
    return (row) => (isRequestsRow(row) ? requestsFace(row, ctx) : null);
  }, [data.offers, t, dirtyTone, act, childrenOf, data.requestCollections, data.resolver, shownWorkspaceId]);

  return useMemo(() => ({ rows, faceOf }), [rows, faceOf]);
}
