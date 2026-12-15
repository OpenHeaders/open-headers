/**
 * OpenAPI importer coverage.
 *
 * Sections mirror the parser's mapping scope: entry gate (versions,
 * JSON/YAML), document metadata, servers → {{baseUrl}}, paths ×
 * operations → requests, parameters (path/query/header/cookie),
 * tags → folders, $ref resolution, request bodies (examples +
 * schema scaffolds), security schemes → auth arms, documented
 * responses → Response Example payloads, the permanent drops, and the
 * generation choices.
 */

import { describe, expect, it } from 'vitest';
import {
  keptSpecGenerationChoices,
  OpenApiParseError,
  parseOpenApi,
  resolveSpecGenerationChoices,
  SPEC_GENERATION_BASELINE,
} from '../../src/import/openapi';
import { stripUids } from './_kv-utils';

// ── Helpers ─────────────────────────────────────────────────────────

function doc(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    openapi: '3.0.3',
    info: { title: 'Openheaders API', version: '1.2.0' },
    servers: [{ url: 'https://api.openheaders.io/v1' }],
    paths: {
      '/ping': {
        get: { operationId: 'ping', responses: {} },
      },
    },
    ...overrides,
  });
}

// ── Entry gate ─────────────────────────────────────────────────────

describe('parseOpenApi — entry gate', () => {
  it('throws OpenApiParseError on garbage input', () => {
    expect(() => parseOpenApi('{{{ not anything')).toThrow(OpenApiParseError);
  });

  it('throws on JSON that is not an OpenAPI document', () => {
    expect(() => parseOpenApi(JSON.stringify({ hello: 'world' }))).toThrow(OpenApiParseError);
  });

  it('says where reading stopped on a text that does not read, and nothing on one that reads', () => {
    const failure = (text: string): OpenApiParseError => {
      try {
        parseOpenApi(text);
      } catch (err) {
        if (err instanceof OpenApiParseError) return err;
      }
      throw new Error('expected an OpenApiParseError');
    };
    const unread = "openapi: '3.1.0'\ninfo: one: two\npaths: {}\n";
    const offset = failure(unread).offset;
    expect(offset).not.toBeNull();
    expect(unread.slice(0, offset ?? 0).split('\n')).toHaveLength(2);
    expect(failure(JSON.stringify({ hello: 'world' })).offset).toBeNull();
    expect(failure('- just\n- a list\n').offset).toBeNull();
  });

  it('refuses a document older than 2.0 by name, and reads a 2.0 one', () => {
    expect(() => parseOpenApi(JSON.stringify({ swagger: '1.2', info: { title: 'Old' } }))).toThrow(
      /Swagger 1\.2 documents aren't supported — the oldest version read is 2\.0/,
    );
    expect(parseOpenApi(JSON.stringify({ swagger: '2.0', info: { title: 'Old' } })).collectionName).toBe('Old');
  });

  it('says both declarations it takes where a text makes neither', () => {
    expect(() => parseOpenApi(JSON.stringify({ openapi: '4.0.0' }))).toThrow(/`openapi: 3\.x` or a `swagger: 2\.0`/);
  });

  it('accepts OpenAPI 3.1 documents', () => {
    const result = parseOpenApi(doc({ openapi: '3.1.0' }));
    expect(result.requests).toHaveLength(1);
  });

  it('derives the spec format from the version field', () => {
    expect(parseOpenApi(doc()).specFormat).toBe('openapi-3.0');
    expect(parseOpenApi(doc({ openapi: '3.1.0' })).specFormat).toBe('openapi-3.1');
    expect(parseOpenApi(doc({ openapi: '3.2.0' })).specFormat).toBe('openapi-3.1');
  });

  it('parses YAML documents', () => {
    const yaml = [
      'openapi: 3.0.3',
      'info:',
      '  title: Openheaders API',
      '  version: 1.0.0',
      'servers:',
      '  - url: https://api.openheaders.io/v1',
      'paths:',
      '  /ping:',
      '    get:',
      '      operationId: ping',
    ].join('\n');
    const result = parseOpenApi(yaml);
    expect(result.collectionName).toBe('Openheaders API');
    expect(result.requests).toHaveLength(1);
    expect(result.requests[0].request.url).toBe('{{baseUrl}}/ping');
  });
});

// ── Document metadata ──────────────────────────────────────────────

describe('document metadata', () => {
  it('maps info.title / description / version onto the collection', () => {
    const result = parseOpenApi(doc({ info: { title: 'Openheaders API', description: 'HTTP bits.', version: '2.0' } }));
    expect(result.collectionName).toBe('Openheaders API');
    expect(result.collectionDescription).toBe('HTTP bits.\n\nAPI version: 2.0');
    expect(result.report.source).toBe('openapi');
  });

  it('falls back to a default collection name', () => {
    const result = parseOpenApi(doc({ info: {} }));
    expect(result.collectionName).toBe('Imported API');
  });

  it('reports a document without paths instead of importing silently nothing', () => {
    const result = parseOpenApi(doc({ paths: {} }));
    expect(result.requests).toHaveLength(0);
    expect(result.report.drops.some((d) => d.path === 'paths')).toBe(true);
  });
});

// ── Servers ────────────────────────────────────────────────────────

describe('servers → {{baseUrl}}', () => {
  it('mints the baseUrl collection variable from the first server', () => {
    const result = parseOpenApi(doc());
    expect(result.collectionVariables).toContainEqual({
      name: 'baseUrl',
      value: 'https://api.openheaders.io/v1',
      type: 'default',
    });
    expect(result.requests[0].request.url).toBe('{{baseUrl}}/ping');
  });

  it('substitutes server variables from their defaults with a transform', () => {
    const result = parseOpenApi(
      doc({
        servers: [
          {
            url: 'https://{tenant}.openheaders.io/{version}',
            variables: { tenant: { default: 'api' }, version: { enum: ['v1', 'v2'] } },
          },
        ],
      }),
    );
    expect(result.collectionVariables[0].value).toBe('https://api.openheaders.io/v1');
    expect(result.report.transforms.some((t) => t.path === 'servers[0]' && t.from.includes('{tenant}'))).toBe(true);
  });

  it('names additional servers in a transform', () => {
    const result = parseOpenApi(
      doc({ servers: [{ url: 'https://api.openheaders.io' }, { url: 'https://staging.openheaders.io' }] }),
    );
    const extra = result.report.transforms.find((t) => t.path === 'servers');
    expect(extra?.reason).toContain('https://staging.openheaders.io');
  });

  const NAMED_SERVERS = [
    { url: 'https://api.openheaders.io', name: 'prod' },
    { url: 'https://staging.openheaders.io', name: 'staging' },
    { url: 'http://localhost:8088' },
  ];

  it('names an additional server of a 3.2 text by the name it goes by, by its URL where it goes by none', () => {
    const said = (version: string) =>
      parseOpenApi(doc({ openapi: version, servers: NAMED_SERVERS })).report.transforms.find(
        (t) => t.path === 'servers',
      )?.reason;
    expect(said('3.2.0')).toBe(
      'Only one base URL imports — the first server became {{baseUrl}}; also declared: staging, http://localhost:8088.',
    );
    expect(said('3.1.0')).toContain('also declared: https://staging.openheaders.io, http://localhost:8088.');
  });

  it('says a name two servers of a 3.2 text go by as the document’s fault, and nothing in a text before 3.2', () => {
    const servers = [...NAMED_SERVERS, { url: 'https://eu.openheaders.io', name: 'prod' }];
    const result = parseOpenApi(doc({ openapi: '3.2.0', servers }));
    expect(result.faults).toEqual([
      {
        path: 'servers[3].name',
        reason: 'Server name "prod" is also the name of servers[0] — both servers go by it.',
      },
    ]);
    // A fault is the document's: it is no spot a generated collection loses.
    expect(result.report.drops.some((drop) => drop.path.startsWith('servers'))).toBe(false);
    expect(parseOpenApi(doc({ openapi: '3.1.0', servers })).faults).toEqual([]);
    expect(parseOpenApi(doc({ openapi: '3.2.0', servers: NAMED_SERVERS })).faults).toEqual([]);
  });

  it('still mints an empty baseUrl when the document has no servers', () => {
    const result = parseOpenApi(doc({ servers: [] }));
    expect(result.collectionVariables[0]).toMatchObject({ name: 'baseUrl', value: '' });
    expect(result.report.transforms.some((t) => t.path === 'servers')).toBe(true);
  });

  it('pins operation-level servers literally with a transform', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/ping': { get: { servers: [{ url: 'https://other.openheaders.io' }] } },
        },
      }),
    );
    expect(result.requests[0].request.url).toBe('https://other.openheaders.io/ping');
    expect(result.report.transforms.some((t) => t.path === 'paths./ping.get.servers')).toBe(true);
  });
});

// ── Operations → requests ──────────────────────────────────────────

describe('operations → requests', () => {
  it('names requests from summary, then operationId, then METHOD /path', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/a': { get: { summary: 'List things', operationId: 'listThings' } },
          '/b': { post: { operationId: 'makeThing' } },
          '/c': { delete: {} },
        },
      }),
    );
    expect(result.requests.map((r) => r.request.name)).toEqual(['List things', 'makeThing', 'DELETE /c']);
    expect(result.requests.map((r) => r.request.method)).toEqual(['GET', 'POST', 'DELETE']);
  });

  it('carries operation descriptions and marks deprecated operations', () => {
    const result = parseOpenApi(
      doc({ paths: { '/old': { get: { description: 'Use /new instead.', deprecated: true } } } }),
    );
    expect(result.requests[0].request.description).toBe('Use /new instead.\n\nDeprecated.');
  });

  it('drops TRACE operations with a permanent reason', () => {
    const result = parseOpenApi(doc({ paths: { '/t': { trace: {}, get: {} } } }));
    expect(result.requests).toHaveLength(1);
    const drop = result.report.drops.find((d) => d.path === 'paths./t.trace');
    expect(drop?.tracking).toContain('PERMANENT');
  });

  it('imports a 3.2 text’s QUERY operation as a request that carries its body', () => {
    const result = parseOpenApi(
      doc({
        openapi: '3.2.0',
        paths: {
          '/notes': {
            query: {
              summary: 'Search notes',
              requestBody: { content: { 'application/json': { example: { text: 'milk' } } } },
            },
          },
        },
      }),
    );
    expect(result.requests).toHaveLength(1);
    const { request } = result.requests[0];
    expect(request.method).toBe('QUERY');
    expect(request.name).toBe('Search notes');
    expect(request.url).toBe('{{baseUrl}}/notes');
    expect(request.body).toEqual({ type: 'json', content: '{\n  "text": "milk"\n}' });
    expect(result.report.drops).toEqual([]);
  });

  it('imports a 3.2 text’s other methods under additionalOperations, each as its key is written', () => {
    const result = parseOpenApi(
      doc({
        openapi: '3.2.0',
        paths: { '/notes': { get: {}, additionalOperations: { COPY: { summary: 'Copy notes' }, PURGE: {} } } },
      }),
    );
    expect(result.requests.map((r) => r.request.method)).toEqual(['GET', 'COPY', 'PURGE']);
    expect(result.requests.map((r) => r.request.name)).toEqual(['GET /notes', 'Copy notes', 'PURGE /notes']);
  });

  it('says a method under additionalOperations that a request cannot carry, and leaves it out', () => {
    const result = parseOpenApi(
      doc({ openapi: '3.2.0', paths: { '/notes': { additionalOperations: { Copy: {}, CONNECT: {}, LINK: {} } } } }),
    );
    expect(result.requests.map((r) => r.request.method)).toEqual(['LINK']);
    const reasons = Object.fromEntries(result.report.drops.map((drop) => [drop.path, drop.reason]));
    expect(reasons['paths./notes.additionalOperations.Copy']).toContain('cannot carry the method "Copy"');
    expect(reasons['paths./notes.additionalOperations.CONNECT']).toContain('cannot carry the method "CONNECT"');
  });

  it('says an entry of additionalOperations under a method the path item has a verb for, and reads none there', () => {
    const result = parseOpenApi(
      doc({ openapi: '3.2.0', paths: { '/notes': { additionalOperations: { POST: { summary: 'Misplaced' } } } } }),
    );
    expect(result.requests).toEqual([]);
    const drop = result.report.drops.find((d) => d.path === 'paths./notes.additionalOperations.POST');
    expect(drop?.reason).toContain('under `post`');
  });

  it('reads neither `query` nor additionalOperations in a text that declares a version before 3.2', () => {
    const result = parseOpenApi(
      doc({ openapi: '3.1.0', paths: { '/notes': { get: {}, query: {}, additionalOperations: { COPY: {} } } } }),
    );
    expect(result.requests.map((r) => r.request.method)).toEqual(['GET']);
    expect(result.report.drops).toEqual([]);
  });

  it('rewrites path templating to :name path parameter segments with a transform', () => {
    const result = parseOpenApi(doc({ paths: { '/users/{userId}/posts/{postId}': { get: {} } } }));
    expect(result.requests[0].request.url).toBe('{{baseUrl}}/users/:userId/posts/:postId');
    const transform = result.report.transforms.find((t) => t.to === '/users/:userId/posts/:postId');
    expect(transform?.reason).toContain('became path parameters');
  });
});

// ── Parameters ─────────────────────────────────────────────────────

describe('parameters', () => {
  it('maps query and header parameters to rows; optional ones land disabled', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/search': {
            get: {
              parameters: [
                { name: 'q', in: 'query', required: true, example: 'headers' },
                { name: 'limit', in: 'query', schema: { default: 25 } },
                { name: 'X-Trace', in: 'header', description: 'Trace id' },
              ],
            },
          },
        },
      }),
    );
    const request = result.requests[0].request;
    expect(request.params).toMatchObject([
      { key: 'q', value: 'headers' },
      { key: 'limit', value: '25', enabled: false },
    ]);
    expect(request.params[0].enabled).toBeUndefined();
    expect(request.headers).toMatchObject([{ key: 'X-Trace', value: '', description: 'Trace id', enabled: false }]);
  });

  it('merges path-level parameters under operation-level overrides', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/things': {
            parameters: [
              { name: 'limit', in: 'query', schema: { default: 10 } },
              { name: 'offset', in: 'query', schema: { default: 0 } },
            ],
            get: { parameters: [{ name: 'limit', in: 'query', schema: { default: 50 } }] },
          },
        },
      }),
    );
    const params = result.requests[0].request.params;
    expect(params.find((p) => p.key === 'limit')?.value).toBe('50');
    expect(params.find((p) => p.key === 'offset')?.value).toBe('0');
  });

  it('a path parameter is a request field, never a collection variable — each operation keeps its own value', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/users/{userId}': {
            get: { parameters: [{ name: 'userId', in: 'path', required: true, example: 'u-123' }] },
            delete: { parameters: [{ name: 'userId', in: 'path', required: true, example: 'u-456' }] },
          },
        },
      }),
    );
    expect(result.collectionVariables.map((v) => v.name)).toEqual(['baseUrl']);
    expect(stripUids(result.requests[0].request.pathParams ?? [])).toEqual([{ key: 'userId', value: 'u-123' }]);
    expect(stripUids(result.requests[1].request.pathParams ?? [])).toEqual([{ key: 'userId', value: 'u-456' }]);
  });

  it('aggregates cookie parameters into one permanent drop', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/a': { get: { parameters: [{ name: 'session', in: 'cookie' }] } },
          '/b': { get: { parameters: [{ name: 'csrftoken', in: 'cookie' }] } },
        },
      }),
    );
    const drop = result.report.drops.find((d) => d.path === 'paths[parameters in=cookie]');
    expect(drop?.reason).toContain('2 cookie parameters');
    expect(drop?.tracking).toBe('PERMANENT: cookies out of scope');
  });

  it('drops parameters without a usable name/in', () => {
    const result = parseOpenApi(doc({ paths: { '/a': { get: { parameters: [{ description: 'nameless' }] } } } }));
    expect(result.report.drops.some((d) => d.reason.includes('no usable `name`/`in`'))).toBe(true);
  });
});

// ── Path parameters ────────────────────────────────────────────────

describe('path parameters', () => {
  const one = (paths: Record<string, unknown>) => parseOpenApi(doc({ paths })).requests[0].request;

  it('fills the row from example, then the schema default, then the first enum entry', () => {
    const request = one({
      '/a/{x}/{y}/{z}': {
        get: {
          parameters: [
            { name: 'x', in: 'path', required: true, example: 'ex', schema: { default: 'def' } },
            { name: 'y', in: 'path', required: true, schema: { default: 'def', enum: ['first'] } },
            { name: 'z', in: 'path', required: true, description: 'Pick one.', schema: { enum: ['first', 'second'] } },
          ],
        },
      },
    });
    expect(request.url).toBe('{{baseUrl}}/a/:x/:y/:z');
    expect(stripUids(request.pathParams ?? [])).toEqual([
      { key: 'x', value: 'ex' },
      { key: 'y', value: 'def' },
      { key: 'z', value: 'first', description: 'Pick one.' },
    ]);
  });

  it('a declaration without a value lands as an empty row with its description — never a silent drop', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/spacecrafts/{spacecraftId}': {
            get: {
              parameters: [
                {
                  name: 'spacecraftId',
                  in: 'path',
                  required: true,
                  description: 'The unique identifier of the spacecraft.',
                },
              ],
            },
          },
        },
      }),
    );
    const request = result.requests[0].request;
    expect(request.url).toBe('{{baseUrl}}/spacecrafts/:spacecraftId');
    expect(stripUids(request.pathParams ?? [])).toEqual([
      { key: 'spacecraftId', value: '', description: 'The unique identifier of the spacecraft.' },
    ]);
    expect(result.collectionVariables.map((v) => v.name)).toEqual(['baseUrl']);
    expect(result.report.drops).toHaveLength(0);
  });

  it('a template with no declaration gets an empty row and a note', () => {
    const result = parseOpenApi(doc({ paths: { '/users/{id}': { get: {} } } }));
    expect(stripUids(result.requests[0].request.pathParams ?? [])).toEqual([{ key: 'id', value: '' }]);
    const note = result.report.transforms.find((t) => t.from === 'path template {id} without a declaration');
    expect(note?.reason).toContain('no `in: path` parameter declares it');
  });

  it('a declaration the template does not name drops with a note naming it', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/users/{id}': {
            get: {
              parameters: [
                { name: 'id', in: 'path', required: true, example: '7' },
                { name: 'orphan', in: 'path', required: true, example: 'x' },
              ],
            },
          },
        },
      }),
    );
    expect(stripUids(result.requests[0].request.pathParams ?? [])).toEqual([{ key: 'id', value: '7' }]);
    const drop = result.report.drops.find((d) => d.names?.includes('orphan'));
    expect(drop?.reason).toContain('not named by the path template');
  });

  it('operation-level declarations win over path-level ones — one row', () => {
    const request = one({
      '/users/{id}': {
        parameters: [{ name: 'id', in: 'path', required: true, example: 'path-level', description: 'Path-level.' }],
        get: { parameters: [{ name: 'id', in: 'path', required: true, example: 'op-level' }] },
      },
    });
    expect(stripUids(request.pathParams ?? [])).toEqual([{ key: 'id', value: 'op-level' }]);
  });

  it('a name templated twice is one row', () => {
    const request = one({
      '/a/{id}/b/{id}': { get: { parameters: [{ name: 'id', in: 'path', required: true, example: '1' }] } },
    });
    expect(request.url).toBe('{{baseUrl}}/a/:id/b/:id');
    expect(stripUids(request.pathParams ?? [])).toEqual([{ key: 'id', value: '1' }]);
  });

  it('a query parameter and a path parameter of one name are two rows', () => {
    const request = one({
      '/users/{id}': {
        get: {
          parameters: [
            { name: 'id', in: 'path', required: true, example: 'p' },
            { name: 'id', in: 'query', required: true, example: 'q' },
          ],
        },
      },
    });
    expect(stripUids(request.pathParams ?? [])).toEqual([{ key: 'id', value: 'p' }]);
    expect(stripUids(request.params)).toEqual([{ key: 'id', value: 'q' }]);
  });

  it('notes an unsupported serialization — style, explode, an array schema — and keeps the value as text', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/a/{ids}/{m}': {
            get: {
              parameters: [
                { name: 'ids', in: 'path', required: true, explode: true, schema: { type: 'array', example: [1, 2] } },
                { name: 'm', in: 'path', required: true, style: 'matrix', example: 'v' },
              ],
            },
          },
        },
      }),
    );
    expect(stripUids(result.requests[0].request.pathParams ?? [])).toEqual([
      { key: 'ids', value: '[1,2]' },
      { key: 'm', value: 'v' },
    ]);
    const notes = result.report.transforms.filter((t) => t.to === 'one plain text value').map((t) => t.from);
    expect(notes).toEqual([
      'path parameter "ids" with explode: true, an array schema',
      'path parameter "m" with style: matrix',
    ]);
  });

  it('required: false imports as a row anyway, noted', () => {
    const result = parseOpenApi(
      doc({ paths: { '/users/{id}': { get: { parameters: [{ name: 'id', in: 'path', example: '9' }] } } } }),
    );
    expect(stripUids(result.requests[0].request.pathParams ?? [])).toEqual([{ key: 'id', value: '9' }]);
    const note = result.report.transforms.find((t) => t.to === 'always sent');
    expect(note?.from).toBe('path parameter "id" with required: undefined');
  });

  it('a path without templates carries no rows', () => {
    expect(one({ '/users': { get: {} } }).pathParams).toBeUndefined();
  });

  it('the minted examples snapshot the rows on the request shape', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/users/{id}': {
            get: {
              parameters: [{ name: 'id', in: 'path', required: true, example: '7' }],
              responses: { '200': { description: 'OK', content: { 'application/json': { example: { id: 7 } } } } },
            },
          },
        },
      }),
      { responseExamples: true },
    );
    const example = result.requests[0].examples?.[0];
    expect(example?.request.url).toBe('{{baseUrl}}/users/:id');
    expect(stripUids(example?.request.pathParams ?? [])).toEqual([{ key: 'id', value: '7' }]);
  });
});

// ── Tags → folders ─────────────────────────────────────────────────

describe('tags → folders', () => {
  it('files requests under their first tag and carries tag descriptions', () => {
    const result = parseOpenApi(
      doc({
        tags: [{ name: 'Users', description: 'User management' }],
        paths: {
          '/users': { get: { tags: ['Users'] } },
          '/ping': { get: {} },
        },
      }),
    );
    expect(result.folders).toEqual([{ path: ['Users'], description: 'User management' }]);
    expect(result.requests.find((r) => r.request.url.endsWith('/users'))?.folderPath).toEqual(['Users']);
    expect(result.requests.find((r) => r.request.url.endsWith('/ping'))?.folderPath).toEqual([]);
  });

  it('records a transform when additional tags cannot be represented', () => {
    const result = parseOpenApi(doc({ paths: { '/x': { get: { tags: ['Users', 'Admin'] } } } }));
    const transform = result.report.transforms.find((t) => t.path === 'paths./x.get.tags');
    expect(transform?.to).toBe('folder "Users"');
  });

  const SHOP_TAGS: Record<string, unknown>[] = [
    { name: 'store', description: 'Everything the shop sells', kind: 'nav' },
    { name: 'plants', parent: 'store', kind: 'nav' },
    { name: 'photos', parent: 'plants' },
    { name: 'care-guides', parent: 'store', kind: 'nav' },
    { name: 'beta', kind: 'badge' },
    { name: 'partner', kind: 'audience' },
  ];
  const shop = (version: string, tags = SHOP_TAGS) =>
    doc({
      openapi: version,
      tags,
      paths: {
        '/plants': { get: { tags: ['plants', 'beta'] }, post: { tags: ['beta', 'plants'] } },
        '/plants/{id}/photos': { get: { tags: ['photos'] } },
        '/guides': { get: { tags: ['care-guides'] } },
        '/flags': { get: { tags: ['beta', 'partner'] } },
        '/stock': { get: { tags: ['warehouse'] } },
      },
    });
  const filed = (result: ReturnType<typeof parseOpenApi>) =>
    result.requests.map(
      ({ folderPath, request }) => `${request.method} ${request.url.split('}}')[1]} ${folderPath.join('/')}`,
    );

  it('files a 3.2 request under its first tag that lists operations, under that tag’s parents', () => {
    const result = parseOpenApi(shop('3.2.0'));
    expect(filed(result)).toEqual([
      'GET /plants store/plants',
      'POST /plants store/plants',
      'GET /plants/:id/photos store/plants/photos',
      'GET /guides store/care-guides',
      'GET /flags ',
      'GET /stock warehouse',
    ]);
    expect(result.folders).toEqual([
      { path: ['store'], description: 'Everything the shop sells' },
      { path: ['store', 'plants'] },
      { path: ['store', 'plants', 'photos'] },
      { path: ['store', 'care-guides'] },
      { path: ['warehouse'] },
    ]);
    expect(result.faults).toEqual([]);
  });

  it('says in a transform which tag became the folder, and that none did', () => {
    const { transforms } = parseOpenApi(shop('3.2.0')).report;
    const said = (path: string) => transforms.find((t) => t.path === path);
    expect(said('paths./plants.get.tags')).toMatchObject({ from: 'tags plants, beta', to: 'folder "store / plants"' });
    expect(said('paths./plants.get.tags')?.reason).toContain('the first tag became the folder');
    expect(said('paths./plants.post.tags')).toMatchObject({ from: 'tags beta, plants', to: 'folder "store / plants"' });
    expect(said('paths./plants.post.tags')?.reason).toContain('the first tag that lists operations');
    expect(said('paths./flags.get.tags')).toMatchObject({ from: 'tags beta, partner', to: 'no folder' });
    expect(said('paths./guides.get.tags')).toBeUndefined();
  });

  it('files the same tags flat in a text before 3.2: a folder a first tag, whatever it says of itself', () => {
    const result = parseOpenApi(shop('3.1.0'));
    expect(filed(result)).toEqual([
      'GET /plants plants',
      'POST /plants beta',
      'GET /plants/:id/photos photos',
      'GET /guides care-guides',
      'GET /flags beta',
      'GET /stock warehouse',
    ]);
    expect(result.folders.every((folder) => folder.path.length === 1)).toBe(true);
    expect(result.faults).toEqual([]);
  });

  it('keeps a tag whose parent cannot be followed at the top level, and says the document’s fault', () => {
    const result = parseOpenApi(
      shop('3.2.0', [
        { name: 'plants', parent: 'nursery' },
        { name: 'photos', parent: 'care-guides' },
        { name: 'care-guides', parent: 'photos' },
      ]),
    );
    expect(filed(result).slice(0, 4)).toEqual([
      'GET /plants plants',
      'POST /plants beta',
      'GET /plants/:id/photos photos',
      'GET /guides care-guides',
    ]);
    expect(result.faults).toEqual([
      {
        path: 'tags[0].parent',
        reason:
          'Tag "plants" names the parent "nursery", which is no tag of this document — the tag stays at the top level.',
      },
      {
        path: 'tags[1].parent',
        reason: 'Tag "photos" names the parent "care-guides", which leads back to it — the tag stays at the top level.',
      },
      {
        path: 'tags[2].parent',
        reason: 'Tag "care-guides" names the parent "photos", which leads back to it — the tag stays at the top level.',
      },
    ]);
    // A fault is the document's: it is no spot a generated collection loses.
    expect(result.report.drops.some((drop) => drop.path.startsWith('tags'))).toBe(false);
  });

  it('nests no folder by tags where the folders are the paths’ or none', () => {
    expect(parseOpenApi(shop('3.2.0'), { choices: { folders: 'none' } }).folders).toEqual([]);
    const byPaths = parseOpenApi(shop('3.2.0'), { choices: { folders: 'paths' } });
    expect(byPaths.folders.some((folder) => folder.path[0] === 'store')).toBe(false);
  });
});

// ── $ref resolution ────────────────────────────────────────────────

describe('$ref resolution', () => {
  it('resolves internal parameter refs from components', () => {
    const result = parseOpenApi(
      doc({
        components: {
          parameters: { Page: { name: 'page', in: 'query', schema: { default: 1 } } },
        },
        paths: { '/list': { get: { parameters: [{ $ref: '#/components/parameters/Page' }] } } },
      }),
    );
    expect(result.requests[0].request.params).toMatchObject([{ key: 'page', value: '1' }]);
  });

  it('drops external refs with the offline reason', () => {
    const result = parseOpenApi(doc({ paths: { '/a': { get: { parameters: [{ $ref: 'common.yaml#/Page' }] } } } }));
    expect(result.report.drops.some((d) => d.reason.includes('never fetches remote documents'))).toBe(true);
  });

  it('drops missing refs with a reason', () => {
    const result = parseOpenApi(
      doc({ paths: { '/a': { get: { parameters: [{ $ref: '#/components/parameters/Nope' }] } } } }),
    );
    expect(result.report.drops.some((d) => d.reason.includes('points at nothing'))).toBe(true);
  });

  it('drops circular refs instead of looping', () => {
    const result = parseOpenApi(
      doc({
        components: { parameters: { Loop: { $ref: '#/components/parameters/Loop' } } },
        paths: { '/a': { get: { parameters: [{ $ref: '#/components/parameters/Loop' }] } } },
      }),
    );
    expect(result.report.drops.some((d) => d.reason.includes('circular'))).toBe(true);
  });

  it('resolves path-item refs', () => {
    const result = parseOpenApi(
      doc({
        components: { pathItems: { Ping: { get: { operationId: 'ping' } } } },
        paths: { '/ping': { $ref: '#/components/pathItems/Ping' } },
      }),
    );
    expect(result.requests).toHaveLength(1);
    expect(result.requests[0].request.name).toBe('ping');
  });
});

// ── Request bodies ─────────────────────────────────────────────────

describe('request bodies', () => {
  it('imports a concrete JSON example verbatim (structured values pretty-print)', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/users': {
            post: {
              requestBody: { content: { 'application/json': { example: { name: 'Ada', role: 'admin' } } } },
            },
          },
        },
      }),
    );
    expect(result.requests[0].request.body).toEqual({
      type: 'json',
      content: JSON.stringify({ name: 'Ada', role: 'admin' }, null, 2),
    });
  });

  it('synthesizes a scaffold for schema-only JSON bodies with a transform', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/users': {
            post: {
              requestBody: {
                content: {
                  'application/json': {
                    schema: {
                      type: 'object',
                      properties: {
                        name: { type: 'string' },
                        age: { type: 'integer' },
                        active: { type: 'boolean' },
                        email: { type: 'string', format: 'email' },
                        tags: { type: 'array', items: { type: 'string' } },
                        plan: { enum: ['free', 'pro'] },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    );
    const body = result.requests[0].request.body;
    expect(body.type).toBe('json');
    expect(JSON.parse(body.type === 'json' ? body.content : '{}')).toEqual({
      name: 'string',
      age: 0,
      active: true,
      email: 'user@openheaders.com',
      tags: ['string'],
      plan: 'free',
    });
    expect(result.report.transforms.some((t) => t.to === 'synthesized placeholder body')).toBe(true);
  });

  it('survives a self-referential schema without hanging', () => {
    const result = parseOpenApi(
      doc({
        components: {
          schemas: {
            Node: {
              type: 'object',
              properties: { name: { type: 'string' }, next: { $ref: '#/components/schemas/Node' } },
            },
          },
        },
        paths: {
          '/nodes': {
            post: {
              requestBody: { content: { 'application/json': { schema: { $ref: '#/components/schemas/Node' } } } },
            },
          },
        },
      }),
    );
    const body = result.requests[0].request.body;
    const parsed = JSON.parse(body.type === 'json' ? body.content : '{}');
    expect(parsed.name).toBe('string');
  });

  it('prefers JSON and names the other media types in a transform', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/things': {
            post: {
              requestBody: {
                content: { 'text/plain': { example: 'hi' }, 'application/json': { example: { ok: true } } },
              },
            },
          },
        },
      }),
    );
    expect(result.requests[0].request.body.type).toBe('json');
    const transform = result.report.transforms.find((t) => t.to === 'application/json');
    expect(transform?.reason).toContain('text/plain');
  });

  it('maps urlencoded bodies to form parts from the example', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/login': {
            post: {
              requestBody: {
                content: {
                  'application/x-www-form-urlencoded': { example: { user: 'ada', remember: true } },
                },
              },
            },
          },
        },
      }),
    );
    const body = result.requests[0].request.body;
    expect(body.type).toBe('form');
    expect(body.type === 'form' ? body.formParts : []).toMatchObject([
      { key: 'user', value: 'ada' },
      { key: 'remember', value: 'true' },
    ]);
  });

  it('maps multipart bodies — binary properties become placeholder file parts', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/upload': {
            post: {
              requestBody: {
                content: {
                  'multipart/form-data': {
                    schema: {
                      type: 'object',
                      properties: {
                        avatar: { type: 'string', format: 'binary' },
                        caption: { type: 'string' },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      }),
    );
    const body = result.requests[0].request.body;
    expect(body.type).toBe('multipart');
    const parts = body.type === 'multipart' ? body.multipartParts : [];
    expect(parts).toMatchObject([
      { kind: 'file', name: 'avatar' },
      { kind: 'text', name: 'caption', value: 'string' },
    ]);
    expect(result.report.transforms.some((t) => t.tracking === '#todo-file-blobs')).toBe(true);
  });

  it('keeps literal XML examples and empties structured ones with a transform', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/a': {
            post: { requestBody: { content: { 'application/xml': { example: '<user name="ada"/>' } } } },
          },
          '/b': {
            post: { requestBody: { content: { 'application/xml': { schema: { type: 'object' } } } } },
          },
        },
      }),
    );
    expect(result.requests[0].request.body).toEqual({ type: 'xml', content: '<user name="ada"/>' });
    expect(result.requests[1].request.body).toEqual({ type: 'xml', content: '' });
    expect(result.report.transforms.some((t) => t.to === 'empty XML body')).toBe(true);
  });

  it('drops unmappable media types with the type named', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/blob': { post: { requestBody: { content: { 'application/octet-stream': { schema: {} } } } } },
        },
      }),
    );
    expect(result.requests[0].request.body).toEqual({ type: 'none' });
    expect(result.report.drops.some((d) => d.reason.includes('application/octet-stream'))).toBe(true);
  });
});

// ── Security schemes → auth ────────────────────────────────────────

describe('security schemes → auth', () => {
  function securedDoc(scheme: Record<string, unknown>, overrides: Record<string, unknown> = {}): string {
    return doc({
      components: { securitySchemes: { main: scheme } },
      security: [{ main: [] }],
      ...overrides,
    });
  }

  it('maps http basic / bearer / digest schemes onto native arms', () => {
    expect(parseOpenApi(securedDoc({ type: 'http', scheme: 'basic' })).collectionAuth).toEqual({
      type: 'basic',
      username: '',
      password: '',
    });
    expect(parseOpenApi(securedDoc({ type: 'http', scheme: 'bearer' })).collectionAuth).toEqual({
      type: 'bearer',
      token: '',
    });
    expect(parseOpenApi(securedDoc({ type: 'http', scheme: 'digest' })).collectionAuth).toEqual({
      type: 'digest',
      username: '',
      password: '',
    });
  });

  it('maps apiKey header/query and drops cookie placement', () => {
    expect(parseOpenApi(securedDoc({ type: 'apiKey', name: 'X-Api-Key', in: 'header' })).collectionAuth).toEqual({
      type: 'api-key',
      key: 'X-Api-Key',
      value: '',
      in: 'header',
    });
    const cookie = parseOpenApi(securedDoc({ type: 'apiKey', name: 'session', in: 'cookie' }));
    expect(cookie.collectionAuth).toEqual({ type: 'none' });
    expect(cookie.report.drops.some((d) => d.tracking === 'PERMANENT: cookies out of scope')).toBe(true);
  });

  it('maps the oauth2 authorizationCode flow with credential placeholders', () => {
    const result = parseOpenApi(
      securedDoc({
        type: 'oauth2',
        flows: {
          authorizationCode: {
            authorizationUrl: 'https://auth.openheaders.io/authorize',
            tokenUrl: 'https://auth.openheaders.io/token',
            scopes: { 'read:users': 'Read users', 'write:users': 'Write users' },
          },
        },
      }),
    );
    expect(result.collectionAuth).toMatchObject({
      type: 'oauth2',
      flow: 'authorization-code-pkce',
      grantType: 'authorization-code',
      authorizationEndpoint: 'https://auth.openheaders.io/authorize',
      tokenEndpoint: 'https://auth.openheaders.io/token',
      clientId: '{{clientId}}',
      clientSecret: '{{clientSecret}}',
      scopes: ['read:users', 'write:users'],
    });
    expect(result.report.transforms.some((t) => t.to === '{{clientId}} / {{clientSecret}} placeholders')).toBe(true);
  });

  it('maps clientCredentials and password flows onto their arms', () => {
    const cc = parseOpenApi(
      securedDoc({
        type: 'oauth2',
        flows: { clientCredentials: { tokenUrl: 'https://auth.openheaders.io/token', scopes: {} } },
      }),
    );
    expect(cc.collectionAuth).toMatchObject({ type: 'oauth2', flow: 'client-credentials' });
    const pw = parseOpenApi(
      securedDoc({
        type: 'oauth2',
        flows: { password: { tokenUrl: 'https://auth.openheaders.io/token', scopes: {} } },
      }),
    );
    expect(pw.collectionAuth).toMatchObject({ type: 'oauth2', flow: 'password-credentials' });
  });

  it('prefers authorizationCode over other flows and names the skipped ones', () => {
    const result = parseOpenApi(
      securedDoc({
        type: 'oauth2',
        flows: {
          implicit: { authorizationUrl: 'https://auth.openheaders.io/authorize', scopes: {} },
          clientCredentials: { tokenUrl: 'https://auth.openheaders.io/token', scopes: {} },
          authorizationCode: {
            authorizationUrl: 'https://auth.openheaders.io/authorize',
            tokenUrl: 'https://auth.openheaders.io/token',
            scopes: {},
          },
        },
      }),
    );
    expect(result.collectionAuth).toMatchObject({ type: 'oauth2', flow: 'authorization-code-pkce' });
    const transform = result.report.transforms.find((t) => t.to === 'authorizationCode');
    expect(transform?.reason).toContain('implicit');
    expect(transform?.reason).toContain('clientCredentials');
  });

  it('drops implicit-only schemes permanently', () => {
    const result = parseOpenApi(
      securedDoc({
        type: 'oauth2',
        flows: { implicit: { authorizationUrl: 'https://auth.openheaders.io/authorize', scopes: {} } },
      }),
    );
    expect(result.collectionAuth).toEqual({ type: 'none' });
    expect(result.report.drops.some((d) => d.tracking === 'PERMANENT: OAuth 2.0 implicit grant')).toBe(true);
  });

  it('drops oauth2 flows missing the token URL, openIdConnect, and mutualTLS with reasons', () => {
    const noToken = parseOpenApi(securedDoc({ type: 'oauth2', flows: { clientCredentials: { scopes: {} } } }));
    expect(noToken.report.drops.some((d) => d.reason.includes('token URL is missing'))).toBe(true);
    const oidc = parseOpenApi(
      securedDoc({ type: 'openIdConnect', openIdConnectUrl: 'https://auth.openheaders.io/.well-known' }),
    );
    expect(oidc.report.drops.some((d) => d.tracking === '#todo-openapi-oidc-discovery')).toBe(true);
    const mtls = parseOpenApi(securedDoc({ type: 'mutualTLS' }));
    expect(mtls.report.drops.some((d) => d.tracking === 'PERMANENT: mTLS is a request setting')).toBe(true);
  });

  describe('what a 3.2 text has a scheme say more', () => {
    const DEVICE = {
      type: 'oauth2',
      flows: {
        deviceAuthorization: {
          deviceAuthorizationUrl: 'https://auth.openheaders.io/device',
          tokenUrl: 'https://auth.openheaders.io/token',
          scopes: { 'read:notes': 'Read notes' },
        },
      },
    };
    const BASIC = { type: 'http', scheme: 'basic' };
    const BEARER = { type: 'http', scheme: 'bearer' };

    it('maps the device flow onto the device-code arm with its own endpoint', () => {
      const result = parseOpenApi(securedDoc(DEVICE, { openapi: '3.2.0' }));
      expect(result.collectionAuth).toMatchObject({
        type: 'oauth2',
        flow: 'device-code',
        deviceAuthorizationEndpoint: 'https://auth.openheaders.io/device',
        tokenEndpoint: 'https://auth.openheaders.io/token',
        clientId: '{{clientId}}',
        scopes: ['read:notes'],
      });
      expect(result.report.drops).toEqual([]);
    });

    it('leaves the device flow unread in a text of an older version', () => {
      const result = parseOpenApi(securedDoc(DEVICE, { openapi: '3.1.0' }));
      expect(result.collectionAuth).toEqual({ type: 'none' });
      expect(result.report.drops.some((d) => d.reason.includes('no mappable flow'))).toBe(true);
    });

    it('drops a device flow that says no device authorization URL', () => {
      const result = parseOpenApi(
        securedDoc(
          { type: 'oauth2', flows: { deviceAuthorization: { tokenUrl: 'https://auth.openheaders.io/token' } } },
          { openapi: '3.2.0' },
        ),
      );
      expect(result.collectionAuth).toEqual({ type: 'none' });
      expect(result.report.drops.some((d) => d.reason.includes('device authorization URL is missing'))).toBe(true);
    });

    it('imports the device flow only where a scheme offers none of the others', () => {
      const result = parseOpenApi(
        securedDoc(
          {
            type: 'oauth2',
            flows: {
              ...DEVICE.flows,
              password: { tokenUrl: 'https://auth.openheaders.io/token', scopes: {} },
            },
          },
          { openapi: '3.2.0' },
        ),
      );
      expect(result.collectionAuth).toMatchObject({ type: 'oauth2', flow: 'password-credentials' });
      expect(result.report.transforms.find((t) => t.to === 'password')?.reason).toContain('deviceAuthorization');
    });

    it('lands the address of the authorization server metadata as the issuer', () => {
      const result = parseOpenApi(
        securedDoc(
          { ...DEVICE, oauth2MetadataUrl: 'https://auth.openheaders.io/.well-known/oauth-authorization-server/oh' },
          { openapi: '3.2.0' },
        ),
      );
      expect(result.collectionAuth).toMatchObject({ flow: 'device-code', issuer: 'https://auth.openheaders.io/oh' });
      expect(
        result.report.transforms.some(
          (t) =>
            t.path === 'components.securitySchemes.main.oauth2MetadataUrl' &&
            t.to === 'issuer https://auth.openheaders.io/oh',
        ),
      ).toBe(true);
    });

    it('says a metadata address no issuer can be told from, and imports the flow all the same', () => {
      const result = parseOpenApi(
        securedDoc({ ...DEVICE, oauth2MetadataUrl: 'https://auth.openheaders.io/metadata.json' }, { openapi: '3.2.0' }),
      );
      expect(result.collectionAuth).toMatchObject({ type: 'oauth2', flow: 'device-code' });
      expect(result.collectionAuth).not.toHaveProperty('issuer');
      expect(result.report.drops.map((d) => d.path)).toEqual(['components.securitySchemes.main.oauth2MetadataUrl']);
    });

    it('reads no metadata address in a text of an older version', () => {
      const result = parseOpenApi(
        securedDoc(
          {
            type: 'oauth2',
            oauth2MetadataUrl: 'https://auth.openheaders.io/.well-known/oauth-authorization-server',
            flows: { clientCredentials: { tokenUrl: 'https://auth.openheaders.io/token', scopes: {} } },
          },
          { openapi: '3.1.0' },
        ),
      );
      expect(result.collectionAuth).not.toHaveProperty('issuer');
      expect(result.report.transforms.some((t) => t.path.endsWith('oauth2MetadataUrl'))).toBe(false);
    });

    it('passes over a requirement that names a deprecated scheme where the list offers one that names none', () => {
      const result = parseOpenApi(
        doc({
          openapi: '3.2.0',
          components: { securitySchemes: { old: { ...BASIC, deprecated: true }, current: BEARER } },
          security: [{ old: [] }, { current: [] }],
        }),
      );
      expect(result.collectionAuth).toEqual({ type: 'bearer', token: '' });
      const said = result.report.transforms.find((t) => t.path === 'security');
      expect(said?.to).toBe('requirement current');
      expect(said?.reason).toContain('deprecated scheme (old)');
      expect(said?.reason).toContain('alternatives: old');
    });

    it('imports a deprecated scheme where the list offers no other way, and says so', () => {
      const result = parseOpenApi(
        doc({
          openapi: '3.2.0',
          components: { securitySchemes: { old: { ...BASIC, deprecated: true }, mtls: { type: 'mutualTLS' } } },
          security: [{ old: [] }, { mtls: [] }, {}],
        }),
      );
      expect(result.collectionAuth).toEqual({ type: 'basic', username: '', password: '' });
      expect(result.report.transforms.some((t) => t.from === 'deprecated scheme old')).toBe(true);
      expect(result.report.transforms.some((t) => t.to === 'first requirement')).toBe(true);
    });

    it('reads no scheme as deprecated in a text of an older version', () => {
      const result = parseOpenApi(
        doc({
          openapi: '3.1.0',
          components: { securitySchemes: { old: { ...BASIC, deprecated: true }, current: BEARER } },
          security: [{ old: [] }, { current: [] }],
        }),
      );
      expect(result.collectionAuth).toEqual({ type: 'basic', username: '', password: '' });
      expect(result.report.transforms.some((t) => t.from.startsWith('deprecated scheme'))).toBe(false);
    });
  });

  it('requests without their own security import as inherit; overrides map; [] opts out', () => {
    const result = parseOpenApi(
      securedDoc(
        { type: 'http', scheme: 'bearer' },
        {
          components: {
            securitySchemes: {
              main: { type: 'http', scheme: 'bearer' },
              alt: { type: 'apiKey', name: 'X-Key', in: 'query' },
            },
          },
          paths: {
            '/inherits': { get: {} },
            '/overrides': { get: { security: [{ alt: [] }] } },
            '/open': { get: { security: [] } },
          },
        },
      ),
    );
    const byUrl = (suffix: string) => result.requests.find((r) => r.request.url.endsWith(suffix))?.request.auth;
    expect(byUrl('/inherits')).toEqual({ type: 'inherit' });
    expect(byUrl('/overrides')).toEqual({ type: 'api-key', key: 'X-Key', value: '', in: 'query' });
    expect(byUrl('/open')).toEqual({ type: 'none' });
  });

  it('requirement scopes override the flow-declared scope list', () => {
    const result = parseOpenApi(
      doc({
        components: {
          securitySchemes: {
            oauth: {
              type: 'oauth2',
              flows: {
                clientCredentials: {
                  tokenUrl: 'https://auth.openheaders.io/token',
                  scopes: { 'read:all': '', 'write:all': '' },
                },
              },
            },
          },
        },
        security: [{ oauth: ['read:all'] }],
      }),
    );
    expect(result.collectionAuth).toMatchObject({ type: 'oauth2', scopes: ['read:all'] });
  });

  it('imports the first of combined schemes and of alternative requirements with transforms', () => {
    const result = parseOpenApi(
      doc({
        components: {
          securitySchemes: {
            key: { type: 'apiKey', name: 'X-Key', in: 'header' },
            bearer: { type: 'http', scheme: 'bearer' },
          },
        },
        security: [{ key: [], bearer: [] }, { bearer: [] }],
      }),
    );
    expect(result.collectionAuth).toMatchObject({ type: 'api-key', key: 'X-Key' });
    expect(result.report.transforms.some((t) => t.from.includes('2 alternative security requirements'))).toBe(true);
    expect(result.report.transforms.some((t) => t.from.includes('combined schemes key + bearer'))).toBe(true);
  });

  it('authored security naming only unmappable schemes lands none, never inherit', () => {
    const result = parseOpenApi(
      doc({
        components: { securitySchemes: { mtls: { type: 'mutualTLS' } } },
        paths: { '/secure': { get: { security: [{ mtls: [] }] } } },
      }),
    );
    expect(result.requests[0].request.auth).toEqual({ type: 'none' });
  });
});

// ── Responses → examples ───────────────────────────────────────────

describe('responses → examples', () => {
  const RESPONSES_DOC = {
    paths: {
      '/users': {
        get: {
          responses: {
            '200': {
              description: 'OK',
              headers: { 'X-Request-Id': { schema: { type: 'string', example: 'req-1' } } },
              content: {
                'application/json': {
                  examples: {
                    one: { value: { users: [] } },
                    two: { value: { users: [{ name: 'Ada' }] } },
                  },
                },
              },
            },
            default: {
              description: 'Error',
              content: { 'application/json': { example: { error: 'nope' } } },
            },
          },
        },
      },
    },
  };

  it('mints one example per named example plus singular examples, off the request shape', () => {
    const result = parseOpenApi(doc(RESPONSES_DOC), { responseExamples: true });
    const examples = result.requests[0].examples ?? [];
    expect(examples.map((e) => e.name)).toEqual(['200 — OK · one', '200 — OK · two', 'default — Error']);
    expect(examples[0].response.status).toBe(200);
    expect(examples[0].response.headers).toContainEqual({ key: 'Content-Type', value: 'application/json' });
    expect(examples[0].response.headers).toContainEqual({ key: 'X-Request-Id', value: 'req-1' });
    expect(JSON.parse(examples[1].response.body)).toEqual({ users: [{ name: 'Ada' }] });
    expect(examples[2].response.status).toBe(0);
    expect(examples[2].response.statusText).toBe('default');
    expect(examples[0].request.method).toBe('GET');
  });

  it('keeps an honest aggregate note when example emission is off', () => {
    const result = parseOpenApi(doc(RESPONSES_DOC));
    expect(result.requests[0].examples).toBeUndefined();
    const drop = result.report.drops.find((d) => d.tracking === '#todo-file-import-examples');
    expect(drop?.reason).toContain('1 operation');
  });

  it('notes schema-only responses instead of minting empty examples', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/things': {
            get: {
              responses: {
                '200': { description: 'OK', content: { 'application/json': { schema: { type: 'object' } } } },
              },
            },
          },
        },
      }),
      { responseExamples: true },
    );
    expect(result.requests[0].examples).toBeUndefined();
    expect(
      result.report.drops.some((d) => d.tracking === 'PERMANENT: response schemas without concrete examples'),
    ).toBe(true);
  });

  it('drops response links with a count', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/users': {
            post: {
              responses: {
                '201': {
                  description: 'Created',
                  content: { 'application/json': { example: { id: 1 } } },
                  links: { getUser: { operationId: 'getUser' } },
                },
              },
            },
          },
        },
      }),
      { responseExamples: true },
    );
    const drop = result.report.drops.find((d) => d.tracking === 'PERMANENT: response links');
    expect(drop?.reason).toContain('1 response link');
  });

  it('responses without content mint nothing and note nothing', () => {
    const result = parseOpenApi(
      doc({ paths: { '/a': { get: { responses: { '204': { description: 'No Content' } } } } } }),
      { responseExamples: true },
    );
    expect(result.requests[0].examples).toBeUndefined();
    expect(result.report.drops).toHaveLength(0);
  });
});

// ── Examples said as data and as sent ──────────────────────────────

describe('examples said as data and as sent', () => {
  const ORDER = { id: 'o-1', total: 12.5 };
  const SENT = '{"id":"o-2","total":40}';

  /** A document of the version that places an order, lists orders by a row, and answers with two examples. */
  const orders = (openapi: string) =>
    doc({
      openapi,
      paths: {
        '/orders': {
          post: {
            parameters: [
              {
                name: 'paid',
                in: 'query',
                schema: { type: 'boolean' },
                examples: { yes: { dataValue: true, serializedValue: 'paid=true' } },
              },
              { name: 'trace', in: 'header', examples: { one: { serializedValue: 'abc' } } },
            ],
            requestBody: {
              content: {
                'application/json': {
                  schema: { type: 'object', properties: { id: { type: 'string' } } },
                  examples: { small: { summary: 'A small order', dataValue: ORDER }, old: { value: { id: 'o-3' } } },
                },
              },
            },
            responses: {
              '201': {
                description: 'Created',
                content: {
                  'application/json': {
                    examples: {
                      made: { dataValue: ORDER },
                      wire: { serializedValue: SENT },
                      kept: { externalValue: 'o.json' },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

  it('gives a 3.2 body the data of its first example that says any', () => {
    const result = parseOpenApi(orders('3.2.0'));
    expect(result.requests[0].request.body).toEqual({ type: 'json', content: JSON.stringify(ORDER, null, 2) });
    expect(result.report.transforms.some((t) => t.to === 'synthesized placeholder body')).toBe(false);
  });

  it('gives a 3.2 body what its example says as sent, where it says no data', () => {
    const body = (mediaType: string) =>
      parseOpenApi(
        doc({
          openapi: '3.2.0',
          paths: {
            '/orders': {
              post: { requestBody: { content: { [mediaType]: { examples: { wire: { serializedValue: SENT } } } } } },
            },
          },
        }),
      ).requests[0].request.body;
    expect(body('application/json')).toEqual({ type: 'json', content: SENT });
    expect(body('text/plain')).toEqual({ type: 'text', content: SENT });
    expect(body('application/xml')).toEqual({ type: 'xml', content: SENT });
  });

  it('makes a 3.2 form’s rows of an example’s data, and of none it says as sent alone', () => {
    const form = (example: Record<string, unknown>) =>
      parseOpenApi(
        doc({
          openapi: '3.2.0',
          paths: {
            '/orders': {
              post: {
                requestBody: {
                  content: {
                    'application/x-www-form-urlencoded': {
                      schema: { type: 'object', properties: { status: { type: 'string' } } },
                      examples: { one: example },
                    },
                  },
                },
              },
            },
          },
        }),
      ).requests[0].request.body;
    const rows = (example: Record<string, unknown>) => {
      const body = form(example);
      return body.type === 'form' ? body.formParts : [];
    };
    expect(rows({ dataValue: { status: 'paid', since: '2026-12-14' } })).toMatchObject([
      { key: 'status', value: 'paid' },
      { key: 'since', value: '2026-12-14' },
    ]);
    // Sent alone is one text: the rows are the schema's, as with no example.
    expect(rows({ serializedValue: 'status=paid&since=2026-12-14' }).map((row) => row.key)).toEqual(['status']);
  });

  it('gives a 3.2 row its example’s data, and never the parameter as a call carries it', () => {
    const { params, headers } = parseOpenApi(orders('3.2.0')).requests[0].request;
    expect(params).toMatchObject([{ key: 'paid', value: 'true' }]);
    expect(headers).toMatchObject([{ key: 'trace', value: '' }]);
  });

  it('mints a 3.2 response example from data and from what is sent, and none from one that says neither', () => {
    const examples = parseOpenApi(orders('3.2.0'), { responseExamples: true }).requests[0].examples ?? [];
    expect(examples.map((e) => e.name)).toEqual(['201 — Created · made', '201 — Created · wire']);
    expect(JSON.parse(examples[0].response.body)).toEqual(ORDER);
    expect(examples[1].response.body).toBe(SENT);
  });

  it('reads `value` alone in the same text before 3.2', () => {
    const result = parseOpenApi(orders('3.1.0'), { responseExamples: true });
    const { request, examples } = result.requests[0];
    expect(request.body).toEqual({ type: 'json', content: JSON.stringify({ id: 'o-3' }, null, 2) });
    expect(request.params).toMatchObject([{ key: 'paid', value: '' }]);
    expect(examples).toBeUndefined();
  });

  describe('the pairs the format has an example say apart', () => {
    const BOTH = { value: ORDER, dataValue: ORDER };
    const SENT_TOO = { value: ORDER, serializedValue: SENT };
    const KEPT = { externalValue: 'https://openheaders.io/order.json', serializedValue: SENT };

    const wrong = (openapi: string) =>
      doc({
        openapi,
        paths: {
          '/orders': {
            parameters: [{ name: 'page', in: 'query', examples: { first: BOTH } }],
            post: {
              requestBody: {
                content: {
                  'application/json': { examples: { one: SENT_TOO, shared: { $ref: '#/components/examples/Big' } } },
                  'text/csv': { examples: { passedOver: KEPT } },
                },
              },
              responses: {
                '201': {
                  description: 'Created',
                  headers: { 'X-Order': { examples: { id: BOTH } } },
                  content: { 'application/json': { examples: { made: { dataValue: ORDER, serializedValue: SENT } } } },
                },
              },
              callbacks: {
                placed: {
                  '{$request.body#/hook}': { post: { requestBody: { $ref: '#/components/requestBodies/Hook' } } },
                },
              },
            },
            additionalOperations: { COPY: { parameters: [{ name: 'to', in: 'query', examples: { there: BOTH } }] } },
          },
        },
        webhooks: {
          placed: { post: { requestBody: { content: { 'application/json': { examples: { hook: BOTH } } } } } },
        },
        components: {
          examples: { Big: BOTH },
          requestBodies: { Hook: { content: { 'application/json': { examples: { sent: KEPT } } } } },
        },
      });

    it('are said wherever a 3.2 text writes one, once each, a content type the import passes over among them', () => {
      const result = parseOpenApi(wrong('3.2.0'));
      const data = 'Example says `value` beside `dataValue` — the format has an example say one of the two.';
      const sent = 'Example says `value` beside `serializedValue` — the format has an example say one of the two.';
      const kept =
        'Example says `externalValue` beside `serializedValue` — the format has an example say one of the two.';
      expect(result.faults).toEqual([
        { path: 'paths./orders.parameters[0].examples.first', reason: data },
        { path: "paths./orders.post.requestBody.content['application/json'].examples.one", reason: sent },
        { path: "paths./orders.post.requestBody.content['text/csv'].examples.passedOver", reason: kept },
        { path: "paths./orders.post.responses['201'].headers.X-Order.examples.id", reason: data },
        { path: 'paths./orders.additionalOperations.COPY.parameters[0].examples.there', reason: data },
        { path: "webhooks.placed.post.requestBody.content['application/json'].examples.hook", reason: data },
        { path: 'components.examples.Big', reason: data },
        { path: "components.requestBodies.Hook.content['application/json'].examples.sent", reason: kept },
      ]);
      // A fault is the document's: it is no spot a generated collection loses.
      expect(result.report.drops.some((drop) => drop.path.includes('examples'))).toBe(false);
    });

    it('are none in the same text before 3.2', () => {
      expect(parseOpenApi(wrong('3.1.0')).faults).toEqual([]);
    });
  });
});

describe('a body that is a sequence of JSON texts', () => {
  const ORDERS = [
    { id: 'o-1', total: 12.5 },
    { id: 'o-2', total: 40 },
  ];
  const LINES = '{"id":"o-1","total":12.5}\n{"id":"o-2","total":40}\n';
  const SENT = '{"id": "o-1"}\n{"id": "o-2"}\n';
  const ITEM = { type: 'object', properties: { id: { type: 'string' } } };

  /** A document of the version that imports orders under a content type, saying what the content type says. */
  const imports = (openapi: string, mediaType: string, said: Record<string, unknown>) =>
    doc({
      openapi,
      paths: { '/orders/import': { post: { requestBody: { content: { [mediaType]: said } } } } },
    });

  const imported = (mediaType: string, said: Record<string, unknown>) =>
    parseOpenApi(imports('3.2.0', mediaType, said));

  it('imports into a 3.2 request as a text body of what its example says as sent', () => {
    const result = imported('application/jsonl', {
      itemSchema: ITEM,
      examples: { two: { dataValue: ORDERS, serializedValue: SENT } },
    });
    expect(result.requests[0].request.body).toEqual({ type: 'text', content: SENT });
    expect(result.report.drops).toEqual([]);
  });

  it('writes an example’s data item by item where it says none as sent', () => {
    const body = (mediaType: string, said: Record<string, unknown>) =>
      imported(mediaType, said).requests[0].request.body;
    expect(body('application/jsonl', { examples: { two: { dataValue: ORDERS } } })).toEqual({
      type: 'text',
      content: LINES,
    });
    expect(body('application/x-ndjson', { example: ORDERS })).toEqual({ type: 'text', content: LINES });
    expect(body('application/json-seq', { examples: { one: { value: [{ id: 'o-1' }] } } })).toEqual({
      type: 'text',
      content: '\u001e{"id":"o-1"}\n',
    });
  });

  it('is an empty text body where no example gives a text', () => {
    const body = (said: Record<string, unknown>) => imported('application/jsonl', said).requests[0].request.body;
    expect(body({ itemSchema: ITEM })).toEqual({ type: 'text', content: '' });
    expect(body({ examples: { kept: { externalValue: 'orders.jsonl' }, one: { dataValue: { id: 'o-1' } } } })).toEqual({
      type: 'text',
      content: '',
    });
  });

  it('says the content type the document names in a header of the request, and says so', () => {
    const result = imported('application/jsonl', { examples: { two: { serializedValue: SENT } } });
    expect(stripUids(result.requests[0].request.headers)).toEqual([
      { key: 'Content-Type', value: 'application/jsonl' },
    ]);
    expect(result.report.transforms).toContainEqual({
      path: "paths./orders/import.post.requestBody.content['application/jsonl']",
      from: 'application/jsonl body',
      to: 'text body with a Content-Type header',
      reason:
        'A body of items, one after another, has no body type of its own — imported as a text body, with a Content-Type header that names application/jsonl.',
    });
  });

  it('keeps a Content-Type header the operation declares itself', () => {
    const result = parseOpenApi(
      doc({
        openapi: '3.2.0',
        paths: {
          '/orders/import': {
            post: {
              parameters: [{ name: 'content-type', in: 'header', example: 'application/x-ndjson' }],
              requestBody: { content: { 'application/jsonl': { example: SENT } } },
            },
          },
        },
      }),
    );
    expect(stripUids(result.requests[0].request.headers)).toMatchObject([
      { key: 'content-type', value: 'application/x-ndjson' },
    ]);
  });

  it('mints a 3.2 response example as the text of its items', () => {
    const result = parseOpenApi(
      doc({
        openapi: '3.2.0',
        paths: {
          '/orders/stream': {
            get: {
              responses: {
                '200': {
                  description: 'Each order',
                  content: {
                    'application/jsonl': {
                      itemSchema: ITEM,
                      examples: {
                        sent: { dataValue: ORDERS, serializedValue: SENT },
                        data: { dataValue: ORDERS },
                        kept: { externalValue: 'orders.jsonl' },
                      },
                    },
                  },
                },
                '206': { description: 'Some', content: { 'application/x-ndjson': { example: ORDERS } } },
              },
            },
          },
        },
      }),
      { responseExamples: true },
    );
    const examples = result.requests[0].examples ?? [];
    expect(examples.map((e) => [e.name, e.response.body])).toEqual([
      ['200 — Each order · sent', SENT],
      ['200 — Each order · data', LINES],
      ['206 — Some', LINES],
    ]);
  });

  it('is no body a request has a counterpart for in the same text before 3.2', () => {
    const result = parseOpenApi(
      imports('3.1.0', 'application/jsonl', { itemSchema: ITEM, examples: { two: { value: SENT } } }),
    );
    expect(result.requests[0].request.body).toEqual({ type: 'none' });
    expect(result.requests[0].request.headers).toEqual([]);
    expect(result.report.drops.map((drop) => drop.reason)).toEqual([
      'Request body media type "application/jsonl" has no counterpart — imported without a body; author it in the editor.',
    ]);
  });
});

describe('a parameter that is the whole query string', () => {
  const FIELDS = { type: 'object', properties: { status: { type: 'string' }, since: { type: 'string' } } };
  const PAID = { status: 'paid', since: '2026-12-14' };
  const FORM = 'application/x-www-form-urlencoded';

  /** A document of the version whose one operation is called with the parameters, its path item with `shared`. */
  const called = (openapi: string, parameters: unknown[], shared?: unknown[], more: Record<string, unknown> = {}) =>
    doc({
      openapi,
      paths: {
        '/orders': { ...(shared !== undefined ? { parameters: shared } : {}), get: { parameters, responses: {} } },
      },
      ...more,
    });

  const imported = (parameters: unknown[], shared?: unknown[]) => parseOpenApi(called('3.2.0', parameters, shared));
  const rows = (parameters: unknown[], shared?: unknown[]) =>
    stripUids(imported(parameters, shared).requests[0].request.params);

  const LIST = 'paths./orders.get.parameters';

  it('imports into a 3.2 request as a row for each field of a form, from the example its content type gives', () => {
    const result = imported([
      {
        name: 'filter',
        in: 'querystring',
        required: true,
        content: {
          [FORM]: {
            schema: FIELDS,
            examples: { paidToday: { dataValue: PAID, serializedValue: 'status=paid&since=2026-12-14' } },
          },
        },
      },
    ]);
    expect(stripUids(result.requests[0].request.params)).toEqual([
      { key: 'status', value: 'paid' },
      { key: 'since', value: '2026-12-14' },
    ]);
    expect(result.report.drops).toEqual([]);
    expect(result.report.transforms).toContainEqual({
      path: LIST,
      from: `whole query string (${FORM})`,
      to: '2 query parameter rows',
      reason: 'Whole query string "filter" is a form — each of its fields became a query parameter row.',
    });
  });

  it('takes the example the parameter gives itself where its content type gives none, then its schema’s properties', () => {
    expect(
      rows([
        {
          in: 'querystring',
          required: true,
          content: { [FORM]: { schema: FIELDS } },
          examples: { one: { dataValue: PAID } },
        },
      ]),
    ).toEqual([
      { key: 'status', value: 'paid' },
      { key: 'since', value: '2026-12-14' },
    ]);
    expect(rows([{ in: 'querystring', required: true, content: { [FORM]: { schema: FIELDS } } }])).toEqual([
      { key: 'status', value: 'string' },
      { key: 'since', value: 'string' },
    ]);
  });

  it('is read with no name: its name is no part of what a call carries', () => {
    const result = imported([{ in: 'querystring', required: true, content: { [FORM]: { example: { level: 3 } } } }]);
    expect(stripUids(result.requests[0].request.params)).toEqual([{ key: 'level', value: '3' }]);
    expect(result.report.drops).toEqual([]);
    expect(result.report.transforms.map((transform) => transform.reason)).toContain(
      'Whole query string is a form — each of its fields became a query parameter row.',
    );
  });

  it('lands its rows disabled where it is optional, as a named parameter’s row does', () => {
    const optional = [{ name: 'filter', in: 'querystring', content: { [FORM]: { example: PAID } } }];
    expect(rows(optional)).toEqual([
      { key: 'status', value: 'paid', enabled: false },
      { key: 'since', value: '2026-12-14', enabled: false },
    ]);
    const on = parseOpenApi(called('3.2.0', optional), { choices: { optionalParameters: 'on' } });
    expect(stripUids(on.requests[0].request.params)).toEqual([
      { key: 'status', value: 'paid' },
      { key: 'since', value: '2026-12-14' },
    ]);
  });

  it('says why one in any other content type is no rows, and one that says no content type or no field', () => {
    const reasons = (parameter: Record<string, unknown>) => {
      const result = imported([{ name: 'raw', in: 'querystring', ...parameter }]);
      expect(result.requests[0].request.params).toEqual([]);
      return result.report.drops.map((drop) => [drop.path, drop.reason]);
    };
    expect(reasons({ content: { 'application/json': { schema: { type: 'object' } } } })).toEqual([
      [
        LIST,
        'Whole query string "raw" is said as application/json — a request\'s query is rows of a name and a value, and only a form\'s fields (application/x-www-form-urlencoded) are such rows; not imported.',
      ],
    ]);
    expect(reasons({ schema: { type: 'object' } })).toEqual([
      [
        LIST,
        'Whole query string "raw" says no content type — the format has it say its value under `content`; not imported.',
      ],
    ]);
    expect(reasons({ content: { [FORM]: {} } })).toEqual([
      [
        LIST,
        'Whole query string "raw" says no field — it gives no example and its schema no property to make a row of; not imported.',
      ],
    ]);
  });

  it('is the last one said where a call is said more than one: the operation’s over its path item’s', () => {
    const ofPath = { name: 'filter', in: 'querystring', required: true, content: { [FORM]: { example: { a: 1 } } } };
    const ofOperation = { name: 'raw', in: 'querystring', required: true, content: { [FORM]: { example: { b: 2 } } } };
    expect(rows([ofOperation], [ofPath])).toEqual([{ key: 'b', value: '2' }]);
    expect(rows([{ name: 'q', in: 'query', required: true, example: 'x' }], [ofPath])).toEqual([
      { key: 'a', value: '1' },
      { key: 'q', value: 'x' },
    ]);
  });

  describe('what the format has it not say', () => {
    const WRONG = [
      { name: 'q', in: 'query' },
      { name: 'raw', in: 'querystring', schema: { type: 'object' }, explode: true },
      { $ref: '#/components/parameters/Filter' },
    ];
    const COMPONENTS = {
      components: { parameters: { Filter: { name: 'filter', in: 'querystring', content: { [FORM]: {} } } } },
    };

    it('is said of each list a 3.2 text writes one in, a reference read through', () => {
      const result = parseOpenApi(called('3.2.0', WRONG, [{ name: 'page', in: 'query' }], COMPONENTS));
      expect(result.faults).toEqual([
        {
          path: `${LIST}[1]`,
          reason:
            'Parameter "raw" is the whole query string and says `schema`, `explode` — the format has it say its value under `content` alone.',
        },
        {
          path: `${LIST}[1]`,
          reason:
            'Parameter "raw" is the whole query string beside the query parameters "page", "q" — the format has an operation say its query one way.',
        },
        {
          path: `${LIST}[2]`,
          reason:
            'Parameter "filter" is the whole query string, and so is one before it — the format has an operation say one.',
        },
        {
          path: `${LIST}[2]`,
          reason:
            'Parameter "filter" is the whole query string beside the query parameters "page", "q" — the format has an operation say its query one way.',
        },
      ]);
    });

    it('is said of an operation’s list for the one its path item shares, and of a list no request is made from', () => {
      const result = parseOpenApi(
        doc({
          openapi: '3.2.0',
          paths: {
            '/orders': {
              parameters: [{ in: 'querystring', content: { [FORM]: {} } }],
              get: { parameters: [{ name: 'q', in: 'query' }], responses: {} },
              post: { deprecated: true, parameters: [{ name: 'page', in: 'query' }], responses: {} },
            },
          },
        }),
        { choices: { deprecatedOperations: 'left-out' } },
      );
      expect(result.requests).toHaveLength(1);
      expect(result.faults).toEqual([
        {
          path: LIST,
          reason:
            'A parameter the path item shares is the whole query string beside the query parameter "q" — the format has an operation say its query one way.',
        },
        {
          path: 'paths./orders.post.parameters',
          reason:
            'A parameter the path item shares is the whole query string beside the query parameter "page" — the format has an operation say its query one way.',
        },
      ]);
    });

    it('is nothing in the same text before 3.2, which drops the parameter as one carried in no place it knows', () => {
      const result = parseOpenApi(called('3.1.0', WRONG, undefined, COMPONENTS));
      expect(result.faults).toEqual([]);
      expect(result.report.drops.map((drop) => drop.reason)).toEqual([
        'Parameter "raw" has unknown location "querystring" — skipped.',
        'Parameter "filter" has unknown location "querystring" — skipped.',
      ]);
      const nameless = parseOpenApi(called('3.1.0', [{ in: 'querystring', content: { [FORM]: {} } }]));
      expect(nameless.report.drops.map((drop) => drop.reason)).toEqual([
        'Parameter has no usable `name`/`in` — skipped.',
      ]);
    });
  });
});

describe('a content type kept as a reusable part', () => {
  const ORDER = { id: 'o-1', total: 12.5 };
  const FORM = 'application/x-www-form-urlencoded';
  const JSON_TYPE = 'application/json';
  const named = (name: string) => ({ $ref: `#/components/mediaTypes/${name}` });

  const MEDIA_TYPES: Record<string, unknown> = {
    OneOrder: { schema: { type: 'object' }, examples: { small: { dataValue: ORDER } } },
    OrderList: { examples: { two: { dataValue: [ORDER] } } },
    Filter: { example: { status: 'paid' } },
  };

  /** A document of the version whose body, response and whole query string each name a reusable content type. */
  const shop = (
    openapi: string,
    mediaTypes: Record<string, unknown> = MEDIA_TYPES,
    body: unknown = named('OneOrder'),
  ) =>
    doc({
      openapi,
      paths: {
        '/orders': {
          put: {
            requestBody: { content: { [JSON_TYPE]: body } },
            responses: { '200': { description: 'OK', content: { [JSON_TYPE]: named('OrderList') } } },
          },
          get: {
            parameters: [{ name: 'filter', in: 'querystring', required: true, content: { [FORM]: named('Filter') } }],
            responses: {},
          },
        },
      },
      components: { mediaTypes },
    });

  const BODY = `paths./orders.put.requestBody.content['${JSON_TYPE}']`;
  const RESPONSE = `paths./orders.put.responses['200'].content['${JSON_TYPE}']`;
  const QUERY = 'paths./orders.get.parameters';

  it('gives a 3.2 request, its response and its query what the content type each names says', () => {
    const result = parseOpenApi(shop('3.2.0'), { responseExamples: true });
    const [put, get] = result.requests;
    expect(put.request.body).toEqual({ type: 'json', content: JSON.stringify(ORDER, null, 2) });
    expect(put.examples?.map((example) => [example.name, JSON.parse(example.response.body)])).toEqual([
      ['200 — OK · two', [ORDER]],
    ]);
    expect(stripUids(get.request.params)).toEqual([{ key: 'status', value: 'paid' }]);
    expect(result.report.drops).toEqual([]);
  });

  it('follows a reusable content type that stands for another', () => {
    const result = parseOpenApi(shop('3.2.0', { ...MEDIA_TYPES, OneOrder: named('Kept'), Kept: { example: ORDER } }));
    expect(result.requests[0].request.body).toEqual({ type: 'json', content: JSON.stringify(ORDER, null, 2) });
    expect(result.report.drops.map((drop) => drop.path)).not.toContain(BODY);
  });

  it('picks among a holder’s content types by what each says once it is read', () => {
    const result = parseOpenApi(
      doc({
        openapi: '3.2.0',
        paths: {
          '/orders': {
            put: {
              requestBody: { content: { 'text/plain': { example: 'an order' }, [JSON_TYPE]: named('OneOrder') } },
              responses: {},
            },
          },
        },
        components: { mediaTypes: MEDIA_TYPES },
      }),
    );
    expect(result.requests[0].request.body).toEqual({ type: 'json', content: JSON.stringify(ORDER, null, 2) });
    expect(result.report.transforms.map((transform) => transform.reason)).toContain(
      `A request body has one shape — ${JSON_TYPE} was imported; also declared: text/plain.`,
    );
  });

  it('says a reference that leads to none with the reason any reference has, wherever a content type is picked', () => {
    const result = parseOpenApi(shop('3.2.0', {}), { responseExamples: true });
    const gone = (name: string) =>
      `Reference "#/components/mediaTypes/${name}" points at nothing in this document — skipped.`;
    expect(result.report.drops.map((drop) => [drop.path, drop.reason])).toEqual([
      [BODY, gone('OneOrder')],
      [RESPONSE, gone('OrderList')],
      [QUERY, gone('Filter')],
    ]);
    const [put, get] = result.requests;
    // The body declares a content type: only where it leads is said.
    expect(put.request.body).toEqual({ type: 'none' });
    expect(put.examples).toBeUndefined();
    expect(get.request.params).toEqual([]);
  });

  it('says a reference to another file, and one that leads back to itself, each with its own reason', () => {
    const reasons = (mediaTypes: Record<string, unknown>, body?: unknown) =>
      parseOpenApi(shop('3.2.0', { ...MEDIA_TYPES, ...mediaTypes }, body))
        .report.drops.filter((drop) => drop.path === BODY)
        .map((drop) => drop.reason);
    expect(reasons({}, { $ref: 'shared.yaml#/components/mediaTypes/Order' })).toEqual([
      'External reference "shared.yaml#/components/mediaTypes/Order" not followed — the importer never fetches remote documents; inline the definition and re-import.',
    ]);
    expect(reasons({ OneOrder: named('OneOrder') })).toEqual([
      'Reference "#/components/mediaTypes/OneOrder" is circular — skipped.',
    ]);
  });

  it('says of an example a reusable content type writes what the format has an example say apart', () => {
    const both = { value: ORDER, dataValue: ORDER };
    const result = parseOpenApi(shop('3.2.0', { ...MEDIA_TYPES, OneOrder: { examples: { both } } }));
    expect(result.faults).toEqual([
      {
        path: 'components.mediaTypes.OneOrder.examples.both',
        reason: 'Example says `value` beside `dataValue` — the format has an example say one of the two.',
      },
    ]);
  });

  it('reads what stands under a content type as it is written in the same text before 3.2', () => {
    const result = parseOpenApi(shop('3.1.0', {}), { responseExamples: true });
    // No reference is followed, so none is said to lead nowhere: the body is one with no example and no schema.
    expect(result.requests[0].request.body).toEqual({ type: 'json', content: '' });
    expect(result.requests[0].examples).toBeUndefined();
    expect(result.report.drops.map((drop) => drop.path)).not.toContain(BODY);
    expect(result.report.drops.map((drop) => drop.path)).not.toContain(RESPONSE);
    expect(parseOpenApi(shop('3.1.0')).requests[0].request.body).toEqual({ type: 'json', content: '' });
  });
});

// ── Document-level drops ───────────────────────────────────────────

describe('document-level drops', () => {
  it('drops callbacks and webhooks permanently', () => {
    const result = parseOpenApi(
      doc({
        webhooks: { newThing: { post: {} } },
        paths: { '/subscribe': { post: { callbacks: { onEvent: {} } } } },
      }),
    );
    expect(result.report.drops.find((d) => d.path === 'webhooks')?.tracking).toBe(
      'PERMANENT: server-initiated webhooks',
    );
    expect(result.report.drops.find((d) => d.path === 'paths[operations with callbacks]')?.tracking).toBe(
      'PERMANENT: server-initiated callbacks',
    );
  });
});

// ── Generation choices ─────────────────────────────────────────────

describe('generation choices', () => {
  const notes = doc({
    tags: [{ name: 'notes', description: 'Notes and their tags' }],
    paths: {
      '/': { get: { summary: 'Read the index' } },
      '/notes': {
        get: {
          tags: ['notes', 'reading'],
          summary: 'List notes',
          parameters: [
            { name: 'tag', in: 'query' },
            { name: 'limit', in: 'query', required: true },
            { name: 'X-Trace', in: 'header' },
          ],
        },
        post: { tags: ['notes'], operationId: 'createNote' },
      },
      '/notes/{noteId}': {
        get: { tags: ['notes'], summary: 'Read a note', deprecated: true },
        delete: { tags: ['notes'] },
      },
    },
  });
  const names = (result: ReturnType<typeof parseOpenApi>) => result.requests.map((r) => r.request.name);

  it('reads no choices, and the baseline said in full, the same way', () => {
    const bare = parseOpenApi(notes);
    const said = parseOpenApi(notes, { choices: SPEC_GENERATION_BASELINE });
    const shape = (result: ReturnType<typeof parseOpenApi>) =>
      result.requests.map(({ folderPath, request }) => ({
        folderPath,
        name: request.name,
        auth: request.auth,
        params: stripUids(request.params),
        headers: stripUids(request.headers),
      }));
    expect(shape(said)).toEqual(shape(bare));
    expect(said.folders).toEqual(bare.folders);
    expect(said.report.transforms).toEqual(bare.report.transforms);
    expect(names(bare)).toEqual([
      'Read the index',
      'List notes',
      'createNote',
      'Read a note',
      'DELETE /notes/{noteId}',
    ]);
  });

  it('names a request by its path alone', () => {
    const result = parseOpenApi(notes, { choices: { requestNames: 'path' } });
    expect(names(result)).toEqual(['/', '/notes', '/notes', '/notes/{noteId}', '/notes/{noteId}']);
    expect(result.requests.map((r) => r.request.method)).toEqual(['GET', 'GET', 'POST', 'GET', 'DELETE']);
  });

  it('files a request under a folder for each step of its path', () => {
    const result = parseOpenApi(notes, { choices: { folders: 'paths' } });
    expect(result.folders).toEqual([{ path: ['notes'] }, { path: ['notes', '{noteId}'] }]);
    expect(result.requests.map((r) => r.folderPath)).toEqual([
      [],
      ['notes'],
      ['notes'],
      ['notes', '{noteId}'],
      ['notes', '{noteId}'],
    ]);
    expect(result.report.transforms.some((t) => t.path.endsWith('.tags'))).toBe(false);
  });

  it('files every request in the collection itself with no folders', () => {
    const result = parseOpenApi(notes, { choices: { folders: 'none' } });
    expect(result.folders).toEqual([]);
    expect(result.requests.every((r) => r.folderPath.length === 0)).toBe(true);
    expect(result.report.transforms.some((t) => t.path.endsWith('.tags'))).toBe(false);
  });

  it('lands optional parameters switched on', () => {
    const rows = (result: ReturnType<typeof parseOpenApi>) => {
      const { params, headers } = result.requests[1].request;
      return [...params, ...headers].map((row) => [row.key, row.enabled !== false]);
    };
    expect(rows(parseOpenApi(notes))).toEqual([
      ['tag', false],
      ['limit', true],
      ['X-Trace', false],
    ]);
    expect(rows(parseOpenApi(notes, { choices: { optionalParameters: 'on' } }))).toEqual([
      ['tag', true],
      ['limit', true],
      ['X-Trace', true],
    ]);
  });

  it('leaves deprecated operations out, with nothing of them counted', () => {
    const result = parseOpenApi(notes, { choices: { deprecatedOperations: 'left-out' } });
    expect(names(result)).toEqual(['Read the index', 'List notes', 'createNote', 'DELETE /notes/{noteId}']);
    expect(result.report.summary.imported).toBe(4);
    expect(parseOpenApi(notes).requests[3].request.description).toBe('Deprecated.');
  });

  describe('authorization on every request', () => {
    const secured = (scheme: Record<string, unknown>) =>
      doc({
        components: { securitySchemes: { main: scheme, other: { type: 'http', scheme: 'basic' } } },
        security: [{ main: [] }, { other: [] }],
        paths: {
          '/a': { get: {} },
          '/b': { get: {} },
          '/own': { get: { security: [{ other: [] }] } },
          '/open': { get: { security: [] } },
        },
      });
    const auths = (result: ReturnType<typeof parseOpenApi>) => result.requests.map((r) => r.request.auth);

    it('copies the document-level requirement onto each request and leaves the collection without one', () => {
      const result = parseOpenApi(secured({ type: 'http', scheme: 'bearer' }), {
        choices: { authorization: 'each-request' },
      });
      expect(result.collectionAuth).toBeUndefined();
      expect(auths(result)).toEqual([
        { type: 'bearer', token: '' },
        { type: 'bearer', token: '' },
        { type: 'basic', username: '', password: '' },
        { type: 'none' },
      ]);
      // The alternatives note is the document's, said once.
      expect(result.report.transforms.filter((t) => t.path === 'security')).toHaveLength(1);
    });

    it('keeps the requirement on the collection when inherited', () => {
      const result = parseOpenApi(secured({ type: 'http', scheme: 'bearer' }));
      expect(result.collectionAuth).toEqual({ type: 'bearer', token: '' });
      expect(auths(result).slice(0, 2)).toEqual([{ type: 'inherit' }, { type: 'inherit' }]);
    });

    it('gives each request its own OAuth 2.0 credential', () => {
      const result = parseOpenApi(
        secured({
          type: 'oauth2',
          flows: { clientCredentials: { tokenUrl: 'https://auth.openheaders.io/token', scopes: {} } },
        }),
        { choices: { authorization: 'each-request' } },
      );
      const [first, second] = auths(result);
      if (first.type !== 'oauth2' || second.type !== 'oauth2') throw new Error('expected two OAuth 2.0 configs');
      expect(first.credentialRef).not.toBe(second.credentialRef);
      expect({ ...first, credentialRef: '' }).toEqual({ ...second, credentialRef: '' });
    });

    it('changes nothing where the document names no requirement', () => {
      const result = parseOpenApi(doc(), { choices: { authorization: 'each-request' } });
      expect(result.collectionAuth).toBeUndefined();
      expect(auths(result)).toEqual([{ type: 'inherit' }]);
    });
  });

  it('keeps only what differs from the baseline, and reads it back whole', () => {
    expect(keptSpecGenerationChoices(SPEC_GENERATION_BASELINE)).toBeUndefined();
    const chosen = { ...SPEC_GENERATION_BASELINE, folders: 'paths' as const, optionalParameters: 'on' as const };
    const kept = keptSpecGenerationChoices(chosen);
    expect(kept).toEqual({ folders: 'paths', optionalParameters: 'on' });
    expect(resolveSpecGenerationChoices(kept)).toEqual(chosen);
    expect(resolveSpecGenerationChoices(undefined)).toEqual(SPEC_GENERATION_BASELINE);
  });
});

// ── Report bookkeeping ─────────────────────────────────────────────

describe('report bookkeeping', () => {
  it('counts imported requests and skeleton defaults', () => {
    const result = parseOpenApi(doc({ paths: { '/a': { get: {}, post: {} }, '/b': { put: {} } } }));
    expect(result.report.summary.imported).toBe(3);
    for (const { request } of result.requests) {
      expect(request.auth).toEqual({ type: 'inherit' });
      expect(request.body).toEqual({ type: 'none' });
    }
  });
});
