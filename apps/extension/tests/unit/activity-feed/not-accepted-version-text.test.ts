/**
 * The text a Copy puts on the clipboard for a "Not accepted" entry's
 * version. Pins:
 *   - it is the item as JSON, two spaces deep, and reads back as the
 *     item;
 *   - a request of a kind that signs leaves its signing secret out, an
 *     export's way: HTTP, gRPC, WebSocket and GraphQL;
 *   - an MQTT request keeps its password, as an export keeps a Basic
 *     one;
 *   - a collection and a folder of each of the three trees leave their
 *     pool's secrets out;
 *   - a kind with no sign-in is the item whole.
 */

import type { NotAcceptedVersion } from '@openheaders/core/protocol';
import {
  COLLECTION_ENTITY_TYPE,
  ENVIRONMENT_ENTITY_TYPE,
  FOLDER_ENTITY_TYPE,
  GRAPHQL_REQUEST_ENTITY_TYPE,
  GRPC_REQUEST_ENTITY_TYPE,
  MQTT_REQUEST_ENTITY_TYPE,
  REQUEST_COLLECTION_ENTITY_TYPE,
  REQUEST_ENTITY_TYPE,
  REQUEST_FOLDER_ENTITY_TYPE,
  TEMPLATE_COLLECTION_ENTITY_TYPE,
  TEMPLATE_FOLDER_ENTITY_TYPE,
  WEBSOCKET_REQUEST_ENTITY_TYPE,
} from '@openheaders/core/sync';
import type { AuthPoolEntry, Collection, Environment, Folder, MqttRequest, OAuth2Auth } from '@openheaders/core/types';
import {
  buildEmptyGraphqlRequest,
  buildEmptyGrpcRequest,
  buildEmptyMqttRequest,
  buildEmptyRequest,
  buildEmptyWebSocketRequest,
} from '@openheaders/core/utils';
import { notAcceptedVersionText } from '@openheaders/ui/workbench/components/panels/not-accepted/version-text';
import { describe, expect, it } from 'vitest';

const SECRET = 'super-sensitive-DO-NOT-COPY';

const OAUTH: OAuth2Auth = {
  type: 'oauth2',
  credentialRef: 'cred-1',
  flow: 'client-credentials',
  tokenEndpoint: 'https://example.openheaders.io/token',
  clientId: 'client-id-public',
  clientSecret: SECRET,
  scopes: ['read'],
};

const POOL: AuthPoolEntry[] = [{ uid: 'au000001', name: 'Team sign-in', config: OAUTH }];

const NAMED = { uid: 'it000001', path: 'items/sign-in-it000001', name: 'Sign in' };

const COLLECTION: Collection = {
  schemaVersion: 5,
  uid: 'col00001',
  path: 'api-calls-col00001',
  name: 'API Calls',
  variables: [],
  pinnedEnvironmentIds: [],
  defaultEnvironmentId: null,
  auths: POOL,
};

const FOLDER: Folder = {
  schemaVersion: 5,
  uid: 'fld00001',
  path: 'api-calls-col00001/auth-fld00001',
  name: 'Auth',
  auths: POOL,
};

const STAGING: Environment = {
  schemaVersion: 5,
  uid: 'env00001',
  path: 'staging-env00001',
  name: 'Staging',
  variables: [],
};

/** The signing requests, each with an OAuth2 sign-in that holds a client secret. */
const SIGNING_REQUESTS: NotAcceptedVersion[] = [
  { itemType: REQUEST_ENTITY_TYPE, item: { ...buildEmptyRequest(NAMED), auth: OAUTH } },
  { itemType: GRPC_REQUEST_ENTITY_TYPE, item: { ...buildEmptyGrpcRequest(NAMED), auth: OAUTH } },
  {
    itemType: WEBSOCKET_REQUEST_ENTITY_TYPE,
    item: { ...buildEmptyWebSocketRequest({ ...NAMED, flavor: 'raw' }), auth: OAUTH },
  },
  { itemType: GRAPHQL_REQUEST_ENTITY_TYPE, item: { ...buildEmptyGraphqlRequest(NAMED), auth: OAUTH } },
];

const CONTAINERS: NotAcceptedVersion[] = [
  { itemType: COLLECTION_ENTITY_TYPE, item: COLLECTION },
  { itemType: REQUEST_COLLECTION_ENTITY_TYPE, item: COLLECTION },
  { itemType: TEMPLATE_COLLECTION_ENTITY_TYPE, item: COLLECTION },
  { itemType: FOLDER_ENTITY_TYPE, item: FOLDER },
  { itemType: REQUEST_FOLDER_ENTITY_TYPE, item: FOLDER },
  { itemType: TEMPLATE_FOLDER_ENTITY_TYPE, item: FOLDER },
];

const withoutTheSecret = (auth: OAuth2Auth): Omit<OAuth2Auth, 'clientSecret'> => {
  const { clientSecret: _left, ...rest } = auth;
  return rest;
};

describe("the text of an entry's version", () => {
  it('is the item as JSON, two spaces deep, and reads back as the item', () => {
    const text = notAcceptedVersionText({ itemType: ENVIRONMENT_ENTITY_TYPE, item: STAGING });

    expect(text).toBe(JSON.stringify(STAGING, null, 2));
    expect(text.split('\n')[1]).toBe('  "schemaVersion": 5,');
    expect(JSON.parse(text)).toEqual(STAGING);
  });

  it('leaves the signing secret of a request out, whatever its kind, and keeps the rest of it', () => {
    for (const version of SIGNING_REQUESTS) {
      const text = notAcceptedVersionText(version);

      expect(text, version.itemType).not.toContain(SECRET);
      expect(JSON.parse(text), version.itemType).toEqual({ ...version.item, auth: withoutTheSecret(OAUTH) });
    }
  });

  it("keeps an MQTT request's password, as an export keeps a Basic one", () => {
    const item: MqttRequest = {
      ...buildEmptyMqttRequest(NAMED),
      auth: { type: 'basic', username: 'john.doe', password: 'kept-password' },
    };

    const text = notAcceptedVersionText({ itemType: MQTT_REQUEST_ENTITY_TYPE, item });

    expect(JSON.parse(text)).toEqual(item);
  });

  it("leaves the secrets of a container's pool out, in each of the three trees", () => {
    for (const version of CONTAINERS) {
      const text = notAcceptedVersionText(version);

      expect(text, version.itemType).not.toContain(SECRET);
      expect(JSON.parse(text), version.itemType).toEqual({
        ...version.item,
        auths: [{ ...POOL[0], config: withoutTheSecret(OAUTH) }],
      });
    }
  });
});
