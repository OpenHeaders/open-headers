/**
 * A "Not accepted" entry's version as the text a Copy puts on the
 * clipboard: the item as JSON, in the shape the item's editor takes,
 * with its sign-in secrets left out as an export leaves them out.
 *
 * Every kind is named, so a new kind with a version is placed here
 * before it compiles.
 */

import type { NotAcceptedVersion } from '@openheaders/core/protocol';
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
import { stripAuthSecrets, stripPoolSecrets } from '@openheaders/core/workspace-export';

function withoutSignInSecrets(version: NotAcceptedVersion): NotAcceptedVersion['item'] {
  switch (version.itemType) {
    case REQUEST_ENTITY_TYPE:
    case GRPC_REQUEST_ENTITY_TYPE:
    case WEBSOCKET_REQUEST_ENTITY_TYPE:
    case MQTT_REQUEST_ENTITY_TYPE:
    case GRAPHQL_REQUEST_ENTITY_TYPE:
      return stripAuthSecrets(version.item);
    case COLLECTION_ENTITY_TYPE:
    case FOLDER_ENTITY_TYPE:
    case REQUEST_COLLECTION_ENTITY_TYPE:
    case REQUEST_FOLDER_ENTITY_TYPE:
    case TEMPLATE_COLLECTION_ENTITY_TYPE:
    case TEMPLATE_FOLDER_ENTITY_TYPE:
      return stripPoolSecrets(version.item);
    case RULE_ENTITY_TYPE:
    case TEMPLATE_ENTITY_TYPE:
    case ENVIRONMENT_ENTITY_TYPE:
    case WORKSPACE_VARIABLES_ENTITY_TYPE:
    case LIVE_WORKFLOW_ENTITY_TYPE:
    case LIVE_VARIABLE_ENTITY_TYPE:
    case SPEC_ENTITY_TYPE:
    case MOCK_ENTITY_TYPE:
      return version.item;
  }
}

export function notAcceptedVersionText(version: NotAcceptedVersion): string {
  return JSON.stringify(withoutSignInSecrets(version), null, 2);
}
