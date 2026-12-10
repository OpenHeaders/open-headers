/**
 * The person's version of a "Not accepted" entry's item: the item as it
 * would read with the entry's writes applied again, as the kind's own
 * item — what a snapshot of the kind hands a page. A kind is named here
 * where its item is one a page shows whole.
 */

import { COLLECTION_ENTITY_TYPE } from '../sync/mutators/collection/types';
import { ENVIRONMENT_ENTITY_TYPE } from '../sync/mutators/environment/types';
import { FOLDER_ENTITY_TYPE } from '../sync/mutators/folder/types';
import { GRAPHQL_REQUEST_ENTITY_TYPE } from '../sync/mutators/graphql-request/types';
import { GRPC_REQUEST_ENTITY_TYPE } from '../sync/mutators/grpc-request/types';
import { LIVE_VARIABLE_ENTITY_TYPE } from '../sync/mutators/live-variable/types';
import { LIVE_WORKFLOW_ENTITY_TYPE } from '../sync/mutators/live-workflow/types';
import { MOCK_ENTITY_TYPE } from '../sync/mutators/mock/types';
import { MQTT_REQUEST_ENTITY_TYPE } from '../sync/mutators/mqtt-request/types';
import { REQUEST_ENTITY_TYPE } from '../sync/mutators/request/types';
import { REQUEST_COLLECTION_ENTITY_TYPE } from '../sync/mutators/request-collection/types';
import { REQUEST_FOLDER_ENTITY_TYPE } from '../sync/mutators/request-folder/types';
import { RULE_ENTITY_TYPE } from '../sync/mutators/rule/types';
import { SPEC_ENTITY_TYPE } from '../sync/mutators/spec/types';
import { TEMPLATE_ENTITY_TYPE } from '../sync/mutators/template/types';
import { TEMPLATE_COLLECTION_ENTITY_TYPE } from '../sync/mutators/template-collection/types';
import { TEMPLATE_FOLDER_ENTITY_TYPE } from '../sync/mutators/template-folder/types';
import { WEBSOCKET_REQUEST_ENTITY_TYPE } from '../sync/mutators/websocket-request/types';
import { WORKSPACE_VARIABLES_ENTITY_TYPE } from '../sync/mutators/workspace-variables/types';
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

const VERSION_KINDS: Readonly<Record<NotAcceptedVersionKind, true>> = {
  [RULE_ENTITY_TYPE]: true,
  [COLLECTION_ENTITY_TYPE]: true,
  [FOLDER_ENTITY_TYPE]: true,
  [REQUEST_ENTITY_TYPE]: true,
  [GRPC_REQUEST_ENTITY_TYPE]: true,
  [WEBSOCKET_REQUEST_ENTITY_TYPE]: true,
  [MQTT_REQUEST_ENTITY_TYPE]: true,
  [GRAPHQL_REQUEST_ENTITY_TYPE]: true,
  [REQUEST_COLLECTION_ENTITY_TYPE]: true,
  [REQUEST_FOLDER_ENTITY_TYPE]: true,
  [TEMPLATE_ENTITY_TYPE]: true,
  [TEMPLATE_COLLECTION_ENTITY_TYPE]: true,
  [TEMPLATE_FOLDER_ENTITY_TYPE]: true,
  [ENVIRONMENT_ENTITY_TYPE]: true,
  [WORKSPACE_VARIABLES_ENTITY_TYPE]: true,
  [LIVE_WORKFLOW_ENTITY_TYPE]: true,
  [LIVE_VARIABLE_ENTITY_TYPE]: true,
  [SPEC_ENTITY_TYPE]: true,
  [MOCK_ENTITY_TYPE]: true,
};

/** Whether entries of the kind `itemType` have a version. */
export function isNotAcceptedVersionKind(itemType: string): itemType is NotAcceptedVersionKind {
  return Object.hasOwn(VERSION_KINDS, itemType);
}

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
