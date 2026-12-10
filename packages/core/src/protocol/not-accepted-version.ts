/**
 * The person's version of a "Not accepted" entry's item: the item as it
 * would read with the entry's writes applied again, as the kind's own
 * item — what a snapshot of the kind hands a page. A kind is named here
 * where its item is one a page shows whole.
 */

import type {
  COLLECTION_ENTITY_TYPE,
  ENVIRONMENT_ENTITY_TYPE,
  FOLDER_ENTITY_TYPE,
  GRAPHQL_REQUEST_ENTITY_TYPE,
  GRPC_REQUEST_ENTITY_TYPE,
  LIVE_VARIABLE_ENTITY_TYPE,
  LIVE_WORKFLOW_ENTITY_TYPE,
  MOCK_ENTITY_TYPE,
  MQTT_REQUEST_ENTITY_TYPE,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  REQUEST_FOLDER_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  SPEC_ENTITY_TYPE,
  TEMPLATE_COLLECTION_ENTITY_TYPE,
  TEMPLATE_ENTITY_TYPE,
  TEMPLATE_FOLDER_ENTITY_TYPE,
  WEBSOCKET_REQUEST_ENTITY_TYPE,
  WORKSPACE_VARIABLES_ENTITY_TYPE,
} from '../sync';
import type {
  Collection,
  Environment,
  Folder,
  GraphqlRequest,
  GrpcRequest,
  LiveVariable,
  LiveWorkflow,
  Mock,
  MqttRequest,
  Request,
  Rule,
  Spec,
  Template,
  WebSocketRequest,
  WorkspaceVariables,
} from '../types';

export type NotAcceptedVersion =
  | { itemType: typeof RULE_ENTITY_TYPE; item: Rule }
  | { itemType: typeof COLLECTION_ENTITY_TYPE; item: Collection }
  | { itemType: typeof FOLDER_ENTITY_TYPE; item: Folder }
  | { itemType: typeof REQUEST_ENTITY_TYPE; item: Request }
  | { itemType: typeof GRPC_REQUEST_ENTITY_TYPE; item: GrpcRequest }
  | { itemType: typeof WEBSOCKET_REQUEST_ENTITY_TYPE; item: WebSocketRequest }
  | { itemType: typeof MQTT_REQUEST_ENTITY_TYPE; item: MqttRequest }
  | { itemType: typeof GRAPHQL_REQUEST_ENTITY_TYPE; item: GraphqlRequest }
  | { itemType: typeof REQUEST_COLLECTION_ENTITY_TYPE; item: Collection }
  | { itemType: typeof REQUEST_FOLDER_ENTITY_TYPE; item: Folder }
  | { itemType: typeof TEMPLATE_ENTITY_TYPE; item: Template }
  | { itemType: typeof TEMPLATE_COLLECTION_ENTITY_TYPE; item: Collection }
  | { itemType: typeof TEMPLATE_FOLDER_ENTITY_TYPE; item: Folder }
  | { itemType: typeof ENVIRONMENT_ENTITY_TYPE; item: Environment }
  | { itemType: typeof WORKSPACE_VARIABLES_ENTITY_TYPE; item: WorkspaceVariables }
  | { itemType: typeof LIVE_WORKFLOW_ENTITY_TYPE; item: LiveWorkflow }
  | { itemType: typeof LIVE_VARIABLE_ENTITY_TYPE; item: LiveVariable }
  | { itemType: typeof SPEC_ENTITY_TYPE; item: Spec }
  | { itemType: typeof MOCK_ENTITY_TYPE; item: Mock };

/** A kind whose entries have a version. */
export type NotAcceptedVersionKind = NotAcceptedVersion['itemType'];

/**
 * What a host answers a page that asks for an entry's version.
 * `deletedSince` says the item was deleted after the refusal: the
 * version is then the entry's writes over the item as it last showed.
 * `not-listed`: the record holds no entry of the item. `no-version`:
 * the entry's kind has none, or the item does not show with its writes
 * applied — the last of them deletes it.
 */
export type NotAcceptedVersionRead =
  | { found: true; version: NotAcceptedVersion; deletedSince: boolean }
  | { found: false; reason: 'not-listed' | 'no-version' };
