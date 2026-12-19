/**
 * What `RequestsProvider` reads, whichever way its surface reads it:
 * the request lists of one workspace and the one tree over them.
 */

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

export interface RequestsRead {
  requests: Request[];
  grpcRequests: GrpcRequest[];
  websocketRequests: WebSocketRequest[];
  mqttRequests: MqttRequest[];
  graphqlRequests: GraphqlRequest[];
  collections: Collection[];
  folders: PersistedLocalFolder[];
  collectionTrees: CollectionTree[];
  /** The first read of the workspace shown is in — or none is shown, and there is nothing to read. */
  isReady: boolean;
}
