/**
 * Which kinds' "Not accepted" entries have a version: the one list a
 * host's readers and a page's Copy both go by.
 */

import { describe, expect, it } from 'vitest';
import { isNotAcceptedVersionKind } from '../../src/protocol';
import {
  COLLECTION_ENTITY_TYPE,
  ENVIRONMENT_ENTITY_TYPE,
  EXTENSION_WORKSPACE_ENTITY_TYPE,
  FOLDER_ENTITY_TYPE,
  GRAPHQL_REQUEST_ENTITY_TYPE,
  GRPC_REQUEST_ENTITY_TYPE,
  LIVE_VARIABLE_ENTITY_TYPE,
  LIVE_WORKFLOW_ENTITY_TYPE,
  MOCK_ENTITY_TYPE,
  MQTT_REQUEST_ENTITY_TYPE,
  NOT_ACCEPTED_ENTITY_TYPE,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  REQUEST_FOLDER_ENTITY_TYPE,
  RULE_ENTITY_TYPE,
  SPEC_ENTITY_TYPE,
  TEMPLATE_COLLECTION_ENTITY_TYPE,
  TEMPLATE_ENTITY_TYPE,
  TEMPLATE_FOLDER_ENTITY_TYPE,
  VAULT_ENTITY_TYPE,
  WEBSOCKET_REQUEST_ENTITY_TYPE,
  WORKSPACE_VARIABLES_ENTITY_TYPE,
} from '../../src/sync';

const KINDS_A_PAGE_SHOWS_WHOLE = [
  RULE_ENTITY_TYPE,
  COLLECTION_ENTITY_TYPE,
  FOLDER_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  GRPC_REQUEST_ENTITY_TYPE,
  WEBSOCKET_REQUEST_ENTITY_TYPE,
  MQTT_REQUEST_ENTITY_TYPE,
  GRAPHQL_REQUEST_ENTITY_TYPE,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_FOLDER_ENTITY_TYPE,
  TEMPLATE_ENTITY_TYPE,
  TEMPLATE_COLLECTION_ENTITY_TYPE,
  TEMPLATE_FOLDER_ENTITY_TYPE,
  ENVIRONMENT_ENTITY_TYPE,
  WORKSPACE_VARIABLES_ENTITY_TYPE,
  LIVE_WORKFLOW_ENTITY_TYPE,
  LIVE_VARIABLE_ENTITY_TYPE,
  SPEC_ENTITY_TYPE,
  MOCK_ENTITY_TYPE,
];

describe('the kinds whose entries have a version', () => {
  it('are the nineteen a page shows whole', () => {
    expect(new Set(KINDS_A_PAGE_SHOWS_WHOLE).size).toBe(19);
    expect(KINDS_A_PAGE_SHOWS_WHOLE.filter((kind) => !isNotAcceptedVersionKind(kind))).toEqual([]);
  });

  it('are not the vault, the workspace list or the record itself', () => {
    for (const kind of [VAULT_ENTITY_TYPE, EXTENSION_WORKSPACE_ENTITY_TYPE, NOT_ACCEPTED_ENTITY_TYPE]) {
      expect(isNotAcceptedVersionKind(kind)).toBe(false);
    }
  });

  it('are not a name every object answers to', () => {
    for (const name of ['constructor', 'toString', '__proto__', '']) {
      expect(isNotAcceptedVersionKind(name)).toBe(false);
    }
  });
});
