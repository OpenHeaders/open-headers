/**
 * requestDocInputs — what a saved request holds, as the document the
 * request Overview's content search reads. Pins:
 *   - a section is named after the editor tab its text lives under, and
 *     each kind's editor has a name for every tab the builder writes;
 *   - a table's row is one line; a body and a script are sections of
 *     their own, the entity's very strings;
 *   - an authorization's section is named with its type, and its
 *     choices of mode are not text;
 *   - the documents follow the list's order, and one is versioned by
 *     what it says: re-made entities with the same text are the same
 *     version.
 */

import type { GraphqlRequest, GrpcRequest, MqttRequest, Request, WebSocketRequest } from '@openheaders/core/types';
import type { OverviewRequest } from '@openheaders/ui/workbench/components/overviews/request-overview-model';
import {
  type RequestEntities,
  requestDocInputs,
  requestSearchSection,
} from '@openheaders/ui/workbench/components/overviews/request-search-docs';
import {
  searchAuthLabelKey,
  searchTabLabelKey,
} from '@openheaders/ui/workbench/components/overviews/request-search-labels';
import { describe, expect, it } from 'vitest';

const BODY = '{\n  "tenantId": "{{tenantId}}"\n}';
const POST_SCRIPT = "oh.variables.set('sessionId', oh.response.json().id);";

function http(overrides: Partial<Request> = {}): Request {
  return {
    schemaVersion: 5,
    uid: 'req00001',
    path: 'requests/col/sign-in-req00001',
    name: 'Sign in',
    description: 'Opens a session for a tenant.',
    method: 'POST',
    url: 'https://api.openheaders.io/v1/sessions/:region',
    headers: [
      { uid: 'h1', key: 'Content-Type', value: 'application/json' },
      { uid: 'h2', key: 'X-Trace-Id', value: '{{traceId}}', description: 'ties the logs together', enabled: false },
    ],
    params: [{ uid: 'p1', key: 'expand', value: 'tenant' }],
    pathParams: [{ uid: 'pp1', key: 'region', value: '{{region}}' }],
    auth: { type: 'api-key', key: 'X-Api-Key', value: '{{exportKey}}', in: 'header' },
    body: { type: 'json', content: BODY },
    preRequestScript: "oh.variables.set('startedAt', Date.now());",
    postResponseScript: POST_SCRIPT,
    ...overrides,
  };
}

const GRAPHQL: GraphqlRequest = {
  schemaVersion: 5,
  uid: 'gql00001',
  path: 'requests/col/tenant-gql00001',
  name: 'Tenant',
  url: 'https://api.openheaders.io/graphql',
  query: 'query Tenant($id: ID!) { tenant(id: $id) { name } }',
  variables: '{ "id": "{{tenantId}}" }',
  headers: [],
  auth: { type: 'bearer', token: '{{adminToken}}' },
};

const GRPC: GrpcRequest = {
  schemaVersion: 5,
  uid: 'grp00001',
  path: 'requests/col/watch-grp00001',
  name: 'Watch ledger',
  url: 'grpc.openheaders.io:443',
  message: '{ "tenant_id": "{{tenantId}}" }',
  metadata: [{ uid: 'm1', key: 'x-trace-id', value: '{{traceId}}' }],
  scripts: { 'grpc-on-message': 'oh.log(message);' },
};

const WEBSOCKET: WebSocketRequest = {
  schemaVersion: 5,
  uid: 'wss00001',
  path: 'requests/col/stream-wss00001',
  name: 'Event stream',
  url: 'wss://events.openheaders.io/v1/stream',
  flavor: 'socketio',
  subprotocols: [],
  headers: [{ uid: 'h1', key: 'Origin', value: 'https://app.openheaders.io' }],
  params: [{ uid: 'p1', key: 'tenant', value: '{{tenantId}}' }],
  message: '{ "subscribe": ["charge.succeeded"] }',
  events: [{ uid: 'e1', name: 'refund.created', listen: true }],
  savedMessages: [{ uid: 's1', name: 'Subscribe to refunds', message: '{ "subscribe": ["refund.created"] }' }],
};

const MQTT: MqttRequest = {
  schemaVersion: 5,
  uid: 'mqt00001',
  path: 'requests/col/telemetry-mqt00001',
  name: 'Device telemetry',
  url: 'mqtts://broker.openheaders.io:8883',
  topic: 'tenants/{{tenantId}}/commands',
  payload: '{ "reboot": true }',
  topics: [{ uid: 't1', topicFilter: 'tenants/{{tenantId}}/devices/+/telemetry', description: 'every device' }],
  savedMessages: [],
  userProperties: [{ uid: 'u1', key: 'client', value: 'smoke-suite' }],
  lastWill: { topic: 'tenants/{{tenantId}}/offline', payload: 'gone' },
};

const LISTED: OverviewRequest[] = [
  {
    uid: 'req00001',
    name: 'Sign in',
    type: 'request',
    method: 'POST',
    mark: { key: 'http:POST', label: 'POST' },
    address: '',
    folders: [],
    haystack: 'sign in',
  },
  {
    uid: 'gql00001',
    name: 'Tenant',
    type: 'graphql-request',
    mark: { key: 'graphql', label: 'GQL' },
    address: '',
    folders: [],
    haystack: 'tenant',
  },
  {
    uid: 'grp00001',
    name: 'Watch ledger',
    type: 'grpc-request',
    mark: { key: 'grpc', label: 'gRPC' },
    address: '',
    folders: [],
    haystack: 'watch ledger',
  },
  {
    uid: 'wss00001',
    name: 'Event stream',
    type: 'websocket-request',
    mark: { key: 'socketio', label: 'S.IO' },
    address: '',
    folders: [],
    haystack: 'event stream',
  },
  {
    uid: 'mqt00001',
    name: 'Device telemetry',
    type: 'mqtt-request',
    mark: { key: 'mqtt', label: 'MQTT' },
    address: '',
    folders: [],
    haystack: 'device telemetry',
  },
];

const entities = (request: Request = http()): RequestEntities => ({
  requests: [request],
  graphqlRequests: [GRAPHQL],
  grpcRequests: [GRPC],
  websocketRequests: [WEBSOCKET],
  mqttRequests: [MQTT],
});

const sectionsOf = (uid: string, from: RequestEntities = entities()) =>
  requestDocInputs(LISTED, from)
    .find((each) => each.docId === uid)
    ?.build().sections ?? [];

describe('requestDocInputs', () => {
  it('writes an HTTP request under its editor tabs, a row a line, the body and the scripts each their own', () => {
    const sections = sectionsOf('req00001');
    expect(sections.map((section) => section.name)).toEqual([
      'docs',
      'params',
      'params',
      'authorization:api-key',
      'headers',
      'body',
      'scripts',
      'scripts',
    ]);
    expect(sections[1].text).toBe('expand=tenant');
    expect(sections[2].text).toBe('region={{region}}');
    expect(sections[4].text).toBe('Content-Type: application/json\nX-Trace-Id: {{traceId}}  ties the logs together');
    expect(sections[5].text).toBe(BODY);
    expect(sections[7].text).toBe(POST_SCRIPT);
  });

  it('holds neither the name nor the address: the list answers those itself', () => {
    const text = sectionsOf('req00001')
      .map((section) => section.text)
      .join('\n');
    expect(text).not.toContain('Sign in');
    expect(text).not.toContain('api.openheaders.io');
  });

  it('names an authorization with its type, and leaves its choices of mode out of the text', () => {
    const auth = sectionsOf('req00001').find((section) => section.name.startsWith('authorization'));
    expect(auth?.text).toBe('X-Api-Key\n{{exportKey}}');
    expect(requestSearchSection('authorization:api-key')).toEqual({ tab: 'authorization', authType: 'api-key' });
    expect(requestSearchSection('body')).toEqual({ tab: 'body', authType: null });

    const none = sectionsOf('req00001', entities(http({ auth: { type: 'none' } })));
    expect(none.some((section) => section.name.startsWith('authorization'))).toBe(false);
  });

  it('writes a form and a multipart body a field a line, a file by its name', () => {
    const form = sectionsOf(
      'req00001',
      entities(http({ body: { type: 'form', formParts: [{ uid: 'f1', key: 'grant_type', value: 'password' }] } })),
    );
    expect(form.find((section) => section.name === 'body')?.text).toBe('grant_type=password');

    const multipart = sectionsOf(
      'req00001',
      entities(
        http({
          body: {
            type: 'multipart',
            multipartParts: [
              { kind: 'text', uid: 'm1', name: 'title', value: 'Q3 export' },
              {
                kind: 'file',
                uid: 'm2',
                name: 'report',
                fileRefs: [{ fileId: 'file:1', hash: `sha256:${'a'.repeat(64)}`, filename: 'accounts.csv', size: 12 }],
              },
            ],
          },
        }),
      ),
    );
    expect(multipart.find((section) => section.name === 'body')?.text).toBe('title=Q3 export\nreport=accounts.csv');
  });

  it('writes each other kind under its own editor’s tabs', () => {
    const names = (uid: string): string[] => [...new Set(sectionsOf(uid).map((section) => section.name))];
    expect(names('gql00001')).toEqual(['query', 'authorization:bearer']);
    expect(names('grp00001')).toEqual(['message', 'metadata', 'scripts']);
    expect(names('wss00001')).toEqual(['message', 'events', 'headers', 'params']);
    expect(names('mqt00001')).toEqual(['message', 'topics', 'properties', 'lastWill']);
    expect(sectionsOf('mqt00001').find((section) => section.name === 'topics')?.text).toBe(
      'tenants/{{tenantId}}/devices/+/telemetry  every device',
    );
  });

  it('every tab the builder writes has a name in its kind’s editor, every authorization type one too', () => {
    for (const listed of LISTED) {
      for (const section of sectionsOf(listed.uid)) {
        const { tab, authType } = requestSearchSection(section.name);
        expect(searchTabLabelKey(listed.type, tab), `${listed.type} · ${tab}`).not.toBeNull();
        if (authType !== null) expect(searchAuthLabelKey(authType), authType).not.toBeNull();
      }
    }
    expect(searchTabLabelKey('grpc-request', 'body')).toBeNull();
  });

  it('follows the list’s order, and a request with no entity is a document of nothing', () => {
    const inputs = requestDocInputs([...LISTED].reverse(), { ...entities(), mqttRequests: [] });
    expect(inputs.map((each) => each.docId)).toEqual(['mqt00001', 'wss00001', 'grp00001', 'gql00001', 'req00001']);
    expect(inputs[0].build().sections).toEqual([]);
  });

  it('is versioned by what it says: a re-made entity with the same text is the same version', () => {
    const version = (request: Request): unknown =>
      requestDocInputs(LISTED, entities(request)).find((each) => each.docId === 'req00001')?.version;
    expect(version(structuredClone(http()))).toEqual(version(http()));
    expect(version(http({ description: 'Opens a session.' }))).not.toEqual(version(http()));
    expect(version(http({ auth: { type: 'bearer', token: '{{exportKey}}' } }))).not.toEqual(version(http()));
  });
});
