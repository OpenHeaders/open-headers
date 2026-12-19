/**
 * useActiveRequests — the requests of the active workspace, as a system
 * surface (the popup, the side panel, the panel) reads them: asked of
 * the host, and asked again at its `requestsUpdated` and
 * `workspaceChanged` broadcasts.
 *
 * One read is out at a time with one more behind it (`latest-load`), so
 * a run of broadcasts costs two reads and ends on what the host held
 * last, whatever order its answers come back in; and a list is replaced
 * only when what arrives differs from what is held, so a read that
 * finds nothing changed reaches no reader. A system surface has no
 * gesture on the session kinds or on a folder's own fields: those lists
 * stay empty here, and folders show through the tree alone.
 */

import { hostBridge } from '@openheaders/core/bridge';
import type { PersistedLocalFolder } from '@openheaders/core/storage';
import type {
  Collection,
  CollectionTree,
  GraphqlRequest,
  GrpcRequest,
  MqttRequest,
  Request,
  WebSocketRequest,
} from '@openheaders/core/types';
import { useEffect, useState } from 'react';
import { deepEqual } from '../../shared/forms/per-field-merge';
import { createLatestLoad } from '../../shared/latest-load';
import { heldWhileEqual } from '../../shared/steady-inputs';
import type { RequestsRead } from './requests-read';

const NO_GRPC_REQUESTS: GrpcRequest[] = [];
const NO_WEBSOCKET_REQUESTS: WebSocketRequest[] = [];
const NO_MQTT_REQUESTS: MqttRequest[] = [];
const NO_GRAPHQL_REQUESTS: GraphqlRequest[] = [];
const NO_FOLDERS: PersistedLocalFolder[] = [];

/** `reads`: whether this surface reads its requests this way at all. */
export function useActiveRequests(reads: boolean): RequestsRead {
  const [requests, setRequests] = useState<Request[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [collectionTrees, setCollectionTrees] = useState<CollectionTree[]>([]);
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    if (!reads) return;
    const everything = createLatestLoad(
      () =>
        Promise.all([
          hostBridge.call('getLocalRequests').catch(() => null),
          hostBridge.call('getLocalRequestCollections').catch(() => null),
          hostBridge.call('getLocalRequestCollectionTrees').catch(() => null),
        ]),
      ([list, collectionList, trees]) => {
        if (list) setRequests(heldWhileEqual(list.requests, deepEqual));
        if (collectionList) setCollections(heldWhileEqual(collectionList.collections, deepEqual));
        if (trees) setCollectionTrees(heldWhileEqual(trees.collectionTrees, deepEqual));
        setIsReady(true);
      },
    );
    everything.request();
    const unsubscribeRequests = hostBridge.subscribe('requestsUpdated', everything.request);
    const unsubscribeWorkspace = hostBridge.subscribe('workspaceChanged', everything.request);

    return () => {
      unsubscribeRequests();
      unsubscribeWorkspace();
      everything.dispose();
    };
  }, [reads]);

  return {
    requests,
    grpcRequests: NO_GRPC_REQUESTS,
    websocketRequests: NO_WEBSOCKET_REQUESTS,
    mqttRequests: NO_MQTT_REQUESTS,
    graphqlRequests: NO_GRAPHQL_REQUESTS,
    collections,
    folders: NO_FOLDERS,
    collectionTrees,
    isReady,
  };
}
