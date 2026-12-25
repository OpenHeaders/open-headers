/**
 * The sign-in strip an export and a copy of one item share. The
 * builder's suite holds each signing type's rule through an export; this
 * one holds what an export never passes through it: an item with no
 * sign-in, the item handed in left whole, a container's pool, a request
 * kind an export leaves out, and the types the strip leaves as they are.
 */

import { describe, expect, it } from 'vitest';
import type { AuthPoolEntry, Collection, GrpcRequest, MqttRequest, OAuth2Auth, Request } from '../../src/types/index';
import { buildEmptyGrpcRequest } from '../../src/utils/grpc-request-defaults';
import { buildEmptyMqttRequest } from '../../src/utils/mqtt-request-defaults';
import { buildEmptyRequest } from '../../src/utils/request-defaults';
import { stripAuthSecrets, stripPoolSecrets } from '../../src/workspace-export/index';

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

const API_KEY: AuthPoolEntry['config'] = { type: 'api-key', key: 'X-Api-Key', value: 'kept-key', in: 'header' };

function aRequest(auth: Request['auth']): Request {
  return { ...buildEmptyRequest({ uid: 'rq000001', path: 'requests/login-rq000001', name: 'Login' }), auth };
}

function aCollection(overrides: Partial<Collection>): Collection {
  return {
    schemaVersion: 5,
    uid: 'col00001',
    path: 'api-calls-col00001',
    name: 'API Calls',
    variables: [],
    pinnedEnvironmentIds: [],
    defaultEnvironmentId: null,
    ...overrides,
  };
}

describe("a request's sign-in, stripped", () => {
  it('leaves the secret out of what it hands back and the request it was handed whole', () => {
    const request = aRequest(OAUTH);

    const stripped = stripAuthSecrets(request);

    expect(JSON.stringify(stripped)).not.toContain(SECRET);
    expect(stripped.auth).toEqual({ ...OAUTH, clientSecret: undefined });
    expect(request.auth).toEqual(OAUTH);
  });

  it('hands back an item with no sign-in as it is', () => {
    const item: { name: string; auth?: Request['auth'] } = { name: 'No sign-in' };

    expect(stripAuthSecrets(item)).toBe(item);
  });

  it('strips a request of a kind an export leaves out the same way', () => {
    const call: GrpcRequest = {
      ...buildEmptyGrpcRequest({ uid: 'gr000001', path: 'grpc/greet-gr000001', name: 'Greet' }),
      auth: OAUTH,
    };

    const stripped = stripAuthSecrets(call);

    expect(JSON.stringify(stripped)).not.toContain(SECRET);
    expect(stripped.name).toBe('Greet');
  });

  it('leaves a Basic password, a Bearer token and an API key as they are, as an export does', () => {
    const basic = aRequest({ type: 'basic', username: 'john.doe', password: 'kept-password' });
    const bearer = aRequest({ type: 'bearer', token: 'kept-token' });
    const apiKey = aRequest(API_KEY);
    const broker: MqttRequest = {
      ...buildEmptyMqttRequest({ uid: 'mq000001', path: 'mqtt/feed-mq000001', name: 'Feed' }),
      auth: { type: 'basic', username: 'john.doe', password: 'kept-password' },
    };

    for (const item of [basic, bearer, apiKey, broker]) expect(stripAuthSecrets(item)).toEqual(item);
  });
});

describe("a container's sign-in, stripped", () => {
  it('strips every entry of its pool and its own sign-in, and keeps what names them', () => {
    const pool: AuthPoolEntry[] = [
      { uid: 'au000001', name: 'Team sign-in', config: OAUTH },
      { uid: 'au000002', name: 'Read key', config: API_KEY },
    ];
    const handedIn = structuredClone(pool);
    const collection = aCollection({ auths: pool, auth: OAUTH });

    const stripped = stripPoolSecrets(collection);

    expect(JSON.stringify(stripped)).not.toContain(SECRET);
    expect(stripped.auths?.map(({ uid, name }) => ({ uid, name }))).toEqual([
      { uid: 'au000001', name: 'Team sign-in' },
      { uid: 'au000002', name: 'Read key' },
    ]);
    expect(stripped.auths?.[1].config).toEqual(API_KEY);
    expect(collection.auths).toEqual(handedIn);
  });

  it('hands back a container with no pool and no sign-in as it is', () => {
    const collection = aCollection({});

    expect(stripPoolSecrets(collection)).toBe(collection);
  });
});
