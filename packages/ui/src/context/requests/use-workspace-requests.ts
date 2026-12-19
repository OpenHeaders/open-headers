/**
 * useWorkspaceRequests — the requests of the workspace a workbench
 * surface shows, read where they are stored.
 *
 * A workbench tab reads its own workspace's materialized lists under
 * `wsKeys(workspaceId).*` — the five request kinds, the collections, the
 * folders — and composes the one tree all kinds share: the lists say
 * what is in a container, the container mirrors' slots say in what
 * order, folders and every kind interleaved. The tree is made at the
 * render that reads it, from the lists and the slot reader it lists; an
 * event only moves one of those.
 */

import { type PersistedLocalFolder, wsKeys } from '@openheaders/core/storage';
import { REQUEST_FOLDER_CHILDREN_PATH, REQUEST_FOLDER_ITEMS_PATH } from '@openheaders/core/sync';
import type {
  Collection,
  GraphqlRequest,
  GrpcRequest,
  MqttRequest,
  Request,
  WebSocketRequest,
} from '@openheaders/core/types';
import { useMemo } from 'react';
import { buildRequestCollectionTrees } from '../../shared/local-tree-builder';
import { getRequestCollectionSyncMirrorForWorkspace } from '../mirrors/request-collection-sync-mirror';
import { getRequestFolderSyncMirrorForWorkspace } from '../mirrors/request-folder-sync-mirror';
import { type ListKeys, useContainerSlots, useWorkspaceRecords } from '../workspace-records';
import type { RequestsRead } from './requests-read';

interface RequestLists {
  requests: Request[];
  grpcRequests: GrpcRequest[];
  websocketRequests: WebSocketRequest[];
  mqttRequests: MqttRequest[];
  graphqlRequests: GraphqlRequest[];
  requestCollections: Collection[];
  requestFolders: PersistedLocalFolder[];
}

const NO_LISTS: RequestLists = {
  requests: [],
  grpcRequests: [],
  websocketRequests: [],
  mqttRequests: [],
  graphqlRequests: [],
  requestCollections: [],
  requestFolders: [],
};

function listKeys(workspaceId: string): ListKeys<RequestLists> {
  const keys = wsKeys(workspaceId);
  return {
    requests: keys.requests,
    grpcRequests: keys.grpcRequests,
    websocketRequests: keys.websocketRequests,
    mqttRequests: keys.mqttRequests,
    graphqlRequests: keys.graphqlRequests,
    requestCollections: keys.requestCollections,
    requestFolders: keys.requestFolders,
  };
}

/**
 * `workspaceId`: the workspace shown, `null` when the surface shows
 * none, `undefined` on a surface that reads its requests from the host.
 */
export function useWorkspaceRequests(workspaceId: string | null | undefined): RequestsRead {
  const { ready, lists } = useWorkspaceRecords(workspaceId, NO_LISTS, listKeys);

  const collectionMirror = useMemo(
    () => (workspaceId ? getRequestCollectionSyncMirrorForWorkspace(workspaceId) : null),
    [workspaceId],
  );
  const folderMirror = useMemo(
    () => (workspaceId ? getRequestFolderSyncMirrorForWorkspace(workspaceId) : null),
    [workspaceId],
  );
  const slotsOf = useContainerSlots(
    collectionMirror,
    folderMirror,
    REQUEST_FOLDER_CHILDREN_PATH,
    REQUEST_FOLDER_ITEMS_PATH,
  );

  const {
    requests,
    grpcRequests,
    websocketRequests,
    mqttRequests,
    graphqlRequests,
    requestCollections: collections,
    requestFolders: folders,
  } = lists;
  const collectionTrees = useMemo(
    () =>
      buildRequestCollectionTrees(
        collections,
        folders,
        requests,
        grpcRequests,
        websocketRequests,
        mqttRequests,
        graphqlRequests,
        slotsOf,
      ),
    [collections, folders, requests, grpcRequests, websocketRequests, mqttRequests, graphqlRequests, slotsOf],
  );

  return {
    requests,
    grpcRequests,
    websocketRequests,
    mqttRequests,
    graphqlRequests,
    collections,
    folders,
    collectionTrees,
    isReady: ready,
  };
}
