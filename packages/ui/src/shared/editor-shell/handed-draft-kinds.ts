/**
 * Which kinds' editors hold a draft a handed version can be laid in.
 *
 * A rule folder and a template folder have an overview and nothing to
 * save, so no draft. Every kind with a version answers here: a new one
 * does not compile until it does.
 */

import type { NotAcceptedVersionKind } from '@openheaders/core/protocol';
import {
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
} from '@openheaders/core/sync';

const EDITOR_HOLDS_DRAFT: Readonly<Record<NotAcceptedVersionKind, boolean>> = {
  [RULE_ENTITY_TYPE]: true,
  [COLLECTION_ENTITY_TYPE]: true,
  [FOLDER_ENTITY_TYPE]: false,
  [REQUEST_ENTITY_TYPE]: true,
  [GRPC_REQUEST_ENTITY_TYPE]: true,
  [WEBSOCKET_REQUEST_ENTITY_TYPE]: true,
  [MQTT_REQUEST_ENTITY_TYPE]: true,
  [GRAPHQL_REQUEST_ENTITY_TYPE]: true,
  [REQUEST_COLLECTION_ENTITY_TYPE]: true,
  [REQUEST_FOLDER_ENTITY_TYPE]: true,
  [TEMPLATE_ENTITY_TYPE]: true,
  [TEMPLATE_COLLECTION_ENTITY_TYPE]: true,
  [TEMPLATE_FOLDER_ENTITY_TYPE]: false,
  [ENVIRONMENT_ENTITY_TYPE]: true,
  [WORKSPACE_VARIABLES_ENTITY_TYPE]: true,
  [LIVE_WORKFLOW_ENTITY_TYPE]: true,
  [LIVE_VARIABLE_ENTITY_TYPE]: true,
  [SPEC_ENTITY_TYPE]: true,
  [MOCK_ENTITY_TYPE]: true,
};

/** Whether the editor of the kind `itemType` holds a draft a handed version is laid in. */
export function editorHoldsDraftOf(itemType: NotAcceptedVersionKind): boolean {
  return EDITOR_HOLDS_DRAFT[itemType];
}
