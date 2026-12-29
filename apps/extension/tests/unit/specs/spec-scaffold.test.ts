/**
 * Blank "New Specification" scaffolds — the sidebar create seeds.
 *
 * Pins the Phase B contract: the seed validates against `SpecSchema`
 * once identity is minted, the single file IS the root (`rootFileUid`
 * matches, `index.yaml`, OpenAPI 3.1), and the template fully parses
 * through `parseOpenApi` out of the box (the vendor scaffold shows
 * 0 errors / 0 warnings on creation — ours must too). The protobuf
 * seed (gRPC epic Phase A) carries `index.proto` and parses through
 * the census parser with all four call shapes present. The asyncapi
 * seed (WebSocket epic Phase A) carries `index.yaml` and censuses
 * issue-free with every outline group populated. The graphql seed
 * (GraphQL epic Phase D) carries `index.graphql` and builds a clean
 * schema with all three roots; an imported schema file keeps its own
 * name when its extension names the syntax, else the sniffed
 * canonical root name.
 *
 * The create menu's other versions (`SPEC_STARTERS`): each OpenAPI
 * starter's record is kept under the format an imported text of its
 * version is; the 3.x ones are one text bar the line that declares the
 * version, and so are a transport's AsyncAPI 3.x ones; the 2.0 one and
 * the AsyncAPI 2.6 ones, written their version's own way, generate what
 * their newer twins do; the Protobuf ones are one text bar the line
 * that declares the version and the labels its fields take, and each
 * plans the requests the proto3 one does.
 */

import { parseAsyncApi } from '@openheaders/core/asyncapi';
import { schemaFromSdl } from '@openheaders/core/graphql';
import { parseOpenApi } from '@openheaders/core/import';
import { parseProto } from '@openheaders/core/proto';
import { SpecSchema } from '@openheaders/core/schemas';
import { buildProtoCollectionPlan } from '@openheaders/ui/workbench/components/specs/proto-collection-plan';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
  ASYNCAPI_31_MQTT_SCAFFOLD,
  ASYNCAPI_31_WEBSOCKET_SCAFFOLD,
  createBlankSpecSeed,
  createImportedGraphqlSpecSeed,
  createStarterSpecSeed,
  GRAPHQL_SDL_SCAFFOLD,
  KIND_STARTERS,
  OPENAPI_30_SCAFFOLD,
  OPENAPI_31_SCAFFOLD,
  OPENAPI_32_SCAFFOLD,
  PROTO_EDITION_2023_SCAFFOLD,
  PROTO_SPEC_ROOT_FILE_NAME,
  PROTO2_SCAFFOLD,
  PROTO3_SCAFFOLD,
  SPEC_ROOT_FILE_NAME,
  SPEC_STARTERS,
  type SpecStarter,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import {
  ASYNCAPI_26_MQTT_SCAFFOLD,
  ASYNCAPI_26_WEBSOCKET_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold-asyncapi-26';
import { OPENAPI_20_SCAFFOLD } from '@openheaders/ui/workbench/components/specs/spec-scaffold-openapi-20';
import { buildWsCollectionPlan } from '@openheaders/ui/workbench/components/specs/ws-collection-plan';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';

describe('createBlankSpecSeed', () => {
  it('seeds a single root index.yaml carrying the OpenAPI 3.1 template', () => {
    const seed = createBlankSpecSeed('My Spec');
    expect(seed.name).toBe('My Spec');
    expect(seed.format).toBe('openapi-3.1');
    expect(seed.files).toHaveLength(1);
    expect(seed.files[0].uid).toBe(seed.rootFileUid);
    expect(seed.files[0].fileName).toBe(SPEC_ROOT_FILE_NAME);
    expect(seed.files[0].content).toBe(OPENAPI_31_SCAFFOLD);
  });

  it('mints a fresh root-file uid per seed', () => {
    expect(createBlankSpecSeed('A').rootFileUid).not.toBe(createBlankSpecSeed('B').rootFileUid);
  });

  it('validates against SpecSchema once identity is minted', () => {
    const seed = createBlankSpecSeed('My Spec');
    const spec = { ...seed, schemaVersion: 5, uid: 'spec0001', path: 'specs/my-spec-spec0001' };
    expect(() => v.parse(SpecSchema, spec)).not.toThrow();
  });

  it('template fully parses through parseOpenApi', () => {
    const result = parseOpenApi(OPENAPI_31_SCAFFOLD);
    expect(result.collectionName).toBe('Notes API');
    expect(result.requests.map((r) => `${r.request.method} ${r.request.url}`)).toEqual([
      'GET {{baseUrl}}/notes',
      'POST {{baseUrl}}/notes',
      'GET {{baseUrl}}/notes/:noteId',
      'DELETE {{baseUrl}}/notes/:noteId',
    ]);
    expect(result.requests[2].request.pathParams?.map((p) => [p.key, p.value])).toEqual([['noteId', 'note_1']]);
  });

  it('template generates a collection that arrives filled: base URL, folder, auth, a body and response examples', () => {
    const result = parseOpenApi(OPENAPI_31_SCAFFOLD, { responseExamples: true });
    expect(result.report.drops).toEqual([]);
    expect(result.collectionVariables).toEqual([
      { name: 'baseUrl', value: 'https://api.openheaders.com/v1', type: 'default' },
    ]);
    expect(result.collectionAuth).toEqual({ type: 'bearer', token: '' });
    expect(result.folders.map((f) => f.path)).toEqual([['notes']]);
    expect(result.requests[1].request.body).toMatchObject({ type: 'json' });
    expect(result.requests.map((r) => (r.examples ?? []).map((e) => e.response.status))).toEqual([
      [200],
      [201],
      [200, 404],
      [],
    ]);
  });

  it('seeds a single root index.proto carrying the proto3 template', () => {
    const seed = createBlankSpecSeed('My Proto Spec', 'grpc');
    expect(seed.format).toBe('protobuf');
    expect(seed.files).toHaveLength(1);
    expect(seed.files[0].uid).toBe(seed.rootFileUid);
    expect(seed.files[0].fileName).toBe(PROTO_SPEC_ROOT_FILE_NAME);
    expect(seed.files[0].content).toBe(PROTO3_SCAFFOLD);
    const spec = { ...seed, schemaVersion: 5, uid: 'spec0002', path: 'specs/my-proto-spec-spec0002' };
    expect(() => v.parse(SpecSchema, spec)).not.toThrow();
  });

  it.each([
    ['websocket', ASYNCAPI_30_WEBSOCKET_SCAFFOLD],
    ['mqtt', ASYNCAPI_30_MQTT_SCAFFOLD],
  ] as const)('seeds a single root index.yaml carrying the AsyncAPI 3.0 %s template', (kind, scaffold) => {
    const seed = createBlankSpecSeed('My Events Spec', kind);
    expect(seed.format).toBe('asyncapi');
    expect(seed.files).toHaveLength(1);
    expect(seed.files[0].uid).toBe(seed.rootFileUid);
    expect(seed.files[0].fileName).toBe(SPEC_ROOT_FILE_NAME);
    expect(seed.files[0].content).toBe(scaffold);
    const spec = { ...seed, schemaVersion: 5, uid: 'spec0003', path: 'specs/my-events-spec-spec0003' };
    expect(() => v.parse(SpecSchema, spec)).not.toThrow();
  });

  it('each asyncapi template censuses issue-free, names servers of its own transport only, and fills every outline group', () => {
    const websocket = parseAsyncApi(ASYNCAPI_30_WEBSOCKET_SCAFFOLD);
    expect(websocket.issues).toEqual([]);
    expect(websocket.title).toBe('Note Events API');
    expect(websocket.servers.map((s) => s.protocol)).toEqual(['wss', 'ws']);
    expect(websocket.channels).toHaveLength(2);
    expect(websocket.operations.map((o) => o.action)).toEqual(['send', 'receive', 'send']);
    expect(websocket.componentMessages.length).toBeGreaterThan(0);
    expect(websocket.componentSchemas.length).toBeGreaterThan(0);

    const mqtt = parseAsyncApi(ASYNCAPI_30_MQTT_SCAFFOLD);
    expect(mqtt.issues).toEqual([]);
    expect(mqtt.title).toBe('Note Topics API');
    expect(mqtt.servers.map((s) => s.protocol)).toEqual(['mqtts', 'mqtt']);
    expect(mqtt.channels).toHaveLength(3);
    expect(mqtt.operations.map((o) => o.action)).toEqual(['receive', 'send', 'send']);
    expect(mqtt.componentMessages.length).toBeGreaterThan(0);
    expect(mqtt.componentSchemas.length).toBeGreaterThan(0);
  });

  it('the websocket template plans WebSocket requests only — URL paths, a message ready to send', () => {
    const seed = createBlankSpecSeed('My Events Spec', 'websocket');
    const plan = buildWsCollectionPlan({
      ...seed,
      schemaVersion: 5,
      uid: 'spec0003',
      path: 'specs/my-events-spec-spec0003',
    });
    expect(plan.parseError).toBeNull();
    expect(plan.skipped).toEqual([]);
    expect(plan.mqttServer).toBeNull();
    expect(plan.mqttRequests).toEqual([]);
    expect(plan.requests.map((r) => [r.name, r.seed.url])).toEqual([
      ['sendSubscribe', 'wss://ws.openheaders.com/notes/events'],
      ['onNoteEvent', 'wss://ws.openheaders.com/notes/events'],
      ['sendPing', 'wss://ws.openheaders.com/notes/presence'],
    ]);
    expect(JSON.parse(plan.requests[0].seed.message ?? '')).toEqual({ tags: ['release'], format: 'full' });
    expect(JSON.parse(plan.requests[2].seed.message ?? '')).toEqual({ op: 'ping' });
  });

  it('the mqtt template plans MQTT requests only — topics, a subscription on receive, a payload on send', () => {
    const seed = createBlankSpecSeed('My Topics Spec', 'mqtt');
    const plan = buildWsCollectionPlan({
      ...seed,
      schemaVersion: 5,
      uid: 'spec0005',
      path: 'specs/my-topics-spec-spec0005',
    });
    expect(plan.parseError).toBeNull();
    expect(plan.skipped).toEqual([]);
    expect(plan.server).toBeNull();
    expect(plan.requests).toEqual([]);
    expect(plan.mqttRequests.map((r) => [r.name, r.seed.url, r.seed.topic])).toEqual([
      ['onNoteEvent', 'mqtts://mqtt.openheaders.com', 'notes/events'],
      ['sendCreateNote', 'mqtts://mqtt.openheaders.com', 'notes/commands'],
      ['sendStatus', 'mqtts://mqtt.openheaders.com', 'notes/presence'],
    ]);
    expect(plan.mqttRequests[0].seed.topics?.map((t) => t.topicFilter)).toEqual(['notes/events']);
    expect(JSON.parse(plan.mqttRequests[1].seed.payload ?? '')).toEqual({
      title: 'Release checklist',
      body: 'Tag the build, then publish.',
      tags: ['release'],
    });
    expect(JSON.parse(plan.mqttRequests[2].seed.payload ?? '')).toEqual({ online: true });
  });

  it('proto template plans one request per rpc, each with an example message', () => {
    const seed = createBlankSpecSeed('My Proto Spec', 'grpc');
    const plan = buildProtoCollectionPlan({
      ...seed,
      schemaVersion: 5,
      uid: 'spec0002',
      path: 'specs/my-proto-spec-spec0002',
    });
    expect(plan.parseFailures).toEqual([]);
    expect(plan.issues).toEqual([]);
    expect(plan.services.map((s) => s.service)).toEqual(['sample.notes.v1.NotesService']);
    expect(plan.services[0].requests.map((r) => r.name)).toEqual(['GetNote', 'ListNotes', 'ImportNotes', 'SyncNotes']);
    expect(plan.services[0].requests.every((r) => typeof r.seed.message === 'string')).toBe(true);
  });

  it('seeds a single root index.graphql carrying the SDL template, which builds clean with three roots', () => {
    const seed = createBlankSpecSeed('My Schema', 'graphql');
    expect(seed.format).toBe('graphql');
    expect(seed.files).toHaveLength(1);
    expect(seed.files[0].uid).toBe(seed.rootFileUid);
    expect(seed.files[0].fileName).toBe('index.graphql');
    expect(seed.files[0].content).toBe(GRAPHQL_SDL_SCAFFOLD);
    const spec = { ...seed, schemaVersion: 5, uid: 'spec0004', path: 'specs/my-schema-spec0004' };
    expect(() => v.parse(SpecSchema, spec)).not.toThrow();
    const built = schemaFromSdl(GRAPHQL_SDL_SCAFFOLD);
    expect(built.errors).toEqual([]);
    expect(built.schema?.queryType).toBe('Query');
    expect(built.schema?.mutationType).toBe('Mutation');
    expect(built.schema?.subscriptionType).toBe('Subscription');
  });

  it('an imported schema file keeps a syntax-named file name, else takes the sniffed canonical root', () => {
    const sdl = createImportedGraphqlSpecSeed('Notes', 'notes.graphqls', 'type Query { id: ID }');
    expect(sdl.format).toBe('graphql');
    expect(sdl.files[0].fileName).toBe('notes.graphqls');
    const renamed = createImportedGraphqlSpecSeed('Notes', 'schema.txt', 'type Query { id: ID }');
    expect(renamed.files[0].fileName).toBe('index.graphql');
    const json = createImportedGraphqlSpecSeed('Notes', 'export.dump', '{ "data": { "__schema": {} } }');
    expect(json.files[0].fileName).toBe('index.json');
    expect(createImportedGraphqlSpecSeed('Notes', 'schema.json', '{}').files[0].fileName).toBe('schema.json');
  });

  it('proto template parses through the census parser with all four call shapes', () => {
    const census = parseProto(PROTO3_SCAFFOLD);
    expect(census.packageName).toBe('sample.notes.v1');
    expect(census.services).toHaveLength(1);
    expect(census.services[0].rpcs.map((r) => r.streaming)).toEqual([
      'unary',
      'server-streaming',
      'client-streaming',
      'bidi-streaming',
    ]);
  });
});

describe('the starters of the create menu', () => {
  const starterOf = (content: string): SpecStarter => {
    const starter = SPEC_STARTERS.find((one) => one.content === content);
    if (starter === undefined) throw new Error('no starter holds this text');
    return starter;
  };
  const planOf = (content: string) =>
    buildWsCollectionPlan({
      ...createStarterSpecSeed('My Events Spec', starterOf(content)),
      schemaVersion: 5,
      uid: 'spec0006',
      path: 'specs/my-events-spec-spec0006',
    });
  /** A plan's requests without what is minted anew at each build. */
  const planned = (content: string) => {
    const plan = planOf(content);
    return {
      requests: plan.requests,
      mqttRequests: plan.mqttRequests.map(({ name, seed: { topics, ...seed } }) => ({
        name,
        seed,
        filters: topics?.map((topic) => topic.topicFilter),
      })),
      server: plan.server?.host,
      mqttServer: plan.mqttServer?.host,
    };
  };

  it('lists every text once, each kind’s own among them, and seeds a spec from the one picked', () => {
    expect(new Set(SPEC_STARTERS.map((starter) => starter.content)).size).toBe(SPEC_STARTERS.length);
    for (const starter of Object.values(KIND_STARTERS)) expect(SPEC_STARTERS).toContain(starter);
    const seed = createStarterSpecSeed('My Older Spec', starterOf(OPENAPI_20_SCAFFOLD));
    expect(seed.name).toBe('My Older Spec');
    expect(seed.files).toEqual([
      { uid: seed.rootFileUid, fileName: SPEC_ROOT_FILE_NAME, content: OPENAPI_20_SCAFFOLD },
    ]);
    const spec = { ...seed, schemaVersion: 5, uid: 'spec0007', path: 'specs/my-older-spec-spec0007' };
    expect(() => v.parse(SpecSchema, spec)).not.toThrow();
  });

  it.each([
    ['3.2', OPENAPI_32_SCAFFOLD],
    ['3.1', OPENAPI_31_SCAFFOLD],
    ['3.0', OPENAPI_30_SCAFFOLD],
    ['2.0', OPENAPI_20_SCAFFOLD],
  ])(
    'the OpenAPI %s starter’s record is kept under the format an imported text of its version is',
    (_version, text) => {
      expect(starterOf(text).kind).toBe('http');
      expect(starterOf(text).format).toBe(parseOpenApi(text).specFormat);
    },
  );

  it.each([
    ['3.2', OPENAPI_32_SCAFFOLD],
    ['3.0', OPENAPI_30_SCAFFOLD],
  ])('the OpenAPI %s starter is the 3.1 one bar the line that declares its version', (version, text) => {
    const [declared, ...rest] = text.split('\n');
    expect(declared).toBe(`openapi: '${version}.0'`);
    expect(rest).toEqual(OPENAPI_31_SCAFFOLD.split('\n').slice(1));
  });

  it.each([
    ['Edition 2023', PROTO_EDITION_2023_SCAFFOLD, 'edition = "2023";', ''],
    ['2', PROTO2_SCAFFOLD, 'syntax = "proto2";', 'optional '],
  ])(
    'the Protobuf %s starter is the proto3 one bar its declaration and the label a field takes there',
    (_version, text, declaration, label) => {
      expect(starterOf(text)).toEqual({ ...KIND_STARTERS.grpc, content: text });
      const [declared, ...rest] = text.split('\n');
      expect(declared).toBe(declaration);
      // A message's own singular field: two spaces in, a type, a name, a number.
      const field = /^ {2}(optional )?(?!repeated )(?=\S+ \w+ = \d+;$)/;
      expect(rest).toEqual(
        PROTO3_SCAFFOLD.split('\n')
          .slice(1)
          .map((line) => line.replace(field, `  ${label}`)),
      );
    },
  );

  it.each([
    ['Edition 2023', PROTO_EDITION_2023_SCAFFOLD],
    ['2', PROTO2_SCAFFOLD],
  ])('the Protobuf %s starter plans the proto3 one’s requests, each with its example message', (_version, text) => {
    const planOfProto = (content: string) =>
      buildProtoCollectionPlan({
        ...createStarterSpecSeed('My Proto Spec', starterOf(content)),
        schemaVersion: 5,
        uid: 'spec0008',
        path: 'specs/my-proto-spec-spec0008',
      });
    const plan = planOfProto(text);
    expect(plan.parseFailures).toEqual([]);
    expect(plan.issues).toEqual([]);
    const requests = (one: ReturnType<typeof planOfProto>) =>
      one.services.flatMap((service) => service.requests.map((request) => [request.name, request.seed.message]));
    expect(requests(plan)).toEqual(requests(planOfProto(PROTO3_SCAFFOLD)));
    expect(requests(plan)).toHaveLength(4);
  });

  it('the OpenAPI 2.0 starter generates the 3.x one’s collection: base URL, folder, a body and response examples', () => {
    const result = parseOpenApi(OPENAPI_20_SCAFFOLD, { responseExamples: true });
    const newer = parseOpenApi(OPENAPI_31_SCAFFOLD, { responseExamples: true });
    expect(result.report.drops).toEqual([]);
    expect(result.collectionName).toBe(newer.collectionName);
    expect(result.collectionVariables).toEqual(newer.collectionVariables);
    expect(result.folders.map((f) => f.path)).toEqual(newer.folders.map((f) => f.path));
    expect(result.requests.map((r) => `${r.request.method} ${r.request.url}`)).toEqual(
      newer.requests.map((r) => `${r.request.method} ${r.request.url}`),
    );
    expect(result.requests.map((r) => r.request.body)).toEqual(newer.requests.map((r) => r.request.body));
    expect(result.requests.map((r) => (r.examples ?? []).map((e) => [e.response.status, e.response.body]))).toEqual(
      newer.requests.map((r) => (r.examples ?? []).map((e) => [e.response.status, e.response.body])),
    );
    // A 2.0 text has no bearer scheme and no example on a path's parameter.
    expect(result.collectionAuth).toEqual({ type: 'api-key', key: 'X-API-Key', value: '', in: 'header' });
    expect(result.requests[2].request.pathParams?.map((p) => [p.key, p.value])).toEqual([['noteId', '']]);
  });

  it.each([
    ['WebSocket', ASYNCAPI_31_WEBSOCKET_SCAFFOLD, ASYNCAPI_30_WEBSOCKET_SCAFFOLD, 'websocket'],
    ['MQTT', ASYNCAPI_31_MQTT_SCAFFOLD, ASYNCAPI_30_MQTT_SCAFFOLD, 'mqtt'],
  ] as const)(
    'the AsyncAPI 3.1 %s starter is the 3.0 one bar the line that declares its version, and reads as it does',
    (_kind, text, earlier, kind) => {
      expect(starterOf(text)).toMatchObject({ kind, format: 'asyncapi', fileName: SPEC_ROOT_FILE_NAME });
      const [declared, ...rest] = text.split('\n');
      expect(declared).toBe('asyncapi: 3.1.0');
      expect(rest).toEqual(earlier.split('\n').slice(1));
      expect(parseAsyncApi(text)).toEqual({ ...parseAsyncApi(earlier), version: '3.1.0' });
    },
  );

  it.each([
    ['WebSocket', ASYNCAPI_26_WEBSOCKET_SCAFFOLD, ASYNCAPI_30_WEBSOCKET_SCAFFOLD, 'websocket'],
    ['MQTT', ASYNCAPI_26_MQTT_SCAFFOLD, ASYNCAPI_30_MQTT_SCAFFOLD, 'mqtt'],
  ] as const)(
    'the AsyncAPI 2.6 %s starter censuses issue-free and plans what the 3.0 one does',
    (_kind, text, newer, kind) => {
      expect(starterOf(text)).toMatchObject({ kind, format: 'asyncapi', fileName: SPEC_ROOT_FILE_NAME });
      const census = parseAsyncApi(text);
      const twin = parseAsyncApi(newer);
      expect(census.issues).toEqual([]);
      expect(census.title).toBe(twin.title);
      expect(census.servers.map((s) => [s.name, s.host, s.protocol])).toEqual(
        twin.servers.map((s) => [s.name, s.host, s.protocol]),
      );
      expect(census.channels.map((c) => c.address)).toEqual(twin.channels.map((c) => c.address));
      expect(census.operations.map((o) => [o.name, o.action, o.summary])).toEqual(
        twin.operations.map((o) => [o.name, o.action, o.summary]),
      );
      expect(census.componentMessages.map((m) => m.name)).toEqual(twin.componentMessages.map((m) => m.name));
      expect(census.componentSchemas.map((s) => s.name)).toEqual(twin.componentSchemas.map((s) => s.name));
      expect(planOf(text)).toMatchObject({ parseError: null, issues: [], skipped: [] });
      expect(planned(text)).toEqual(planned(newer));
    },
  );
});
