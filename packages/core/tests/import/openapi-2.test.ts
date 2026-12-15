/**
 * OpenAPI importer coverage for a 2.0 document, read by its own
 * version's rules.
 *
 * Sections mirror what a 2.0 text says another way than a 3.x one: the
 * entry gate, host / basePath / schemes → {{baseUrl}}, its seven verbs,
 * a parameter's own type, a body among the parameters and the content
 * types beside it, a form's fields, a response's own schema and
 * examples, its security definitions → auth arms, references into the
 * sections of its root, and what its parameters say of a body that the
 * format has them not.
 */

import { describe, expect, it } from 'vitest';
import { parseOpenApi } from '../../src/import/openapi';
import { stripUids } from './_kv-utils';

// ── Helpers ─────────────────────────────────────────────────────────

function doc(overrides: Record<string, unknown> = {}): string {
  return JSON.stringify({
    swagger: '2.0',
    info: { title: 'Openheaders API', version: '1.2.0' },
    host: 'api.openheaders.io',
    basePath: '/v1',
    schemes: ['https'],
    paths: {
      '/ping': {
        get: { operationId: 'ping', responses: {} },
      },
    },
    ...overrides,
  });
}

function operation(op: Record<string, unknown>, root: Record<string, unknown> = {}, method = 'post'): string {
  return doc({ paths: { '/notes': { [method]: { responses: {}, ...op } } }, ...root });
}

const NOTE = { type: 'object', properties: { text: { type: 'string' } } };

// ── Entry gate ─────────────────────────────────────────────────────

describe('a 2.0 document — entry gate', () => {
  it('reads as one collection, with the record format of the oldest 3.x', () => {
    const result = parseOpenApi(doc());
    expect(result.collectionName).toBe('Openheaders API');
    expect(result.specFormat).toBe('openapi-3.0');
    expect(result.requests).toHaveLength(1);
    expect(result.requests[0].request).toMatchObject({ method: 'GET', url: '{{baseUrl}}/ping', name: 'ping' });
  });

  it('reads a YAML text, its declaration written as a number too', () => {
    const quoted =
      "swagger: '2.0'\ninfo:\n  title: Notes\nhost: api.openheaders.io\npaths:\n  /ping:\n    get:\n      responses: {}\n";
    expect(parseOpenApi(quoted).requests).toHaveLength(1);
    expect(parseOpenApi(quoted.replace("'2.0'", '2.0')).requests).toHaveLength(1);
  });

  it('says a document with no paths as a 3.x one does', () => {
    const result = parseOpenApi(doc({ paths: {} }));
    expect(result.requests).toEqual([]);
    expect(result.report.drops.map((drop) => drop.path)).toContain('paths');
  });
});

// ── Host, base path, schemes → {{baseUrl}} ─────────────────────────

describe('host, basePath and schemes → {{baseUrl}}', () => {
  const baseUrl = (overrides: Record<string, unknown>) =>
    parseOpenApi(doc(overrides)).collectionVariables.find((variable) => variable.name === 'baseUrl')?.value;

  it('is the address of the first scheme a request is sent over', () => {
    expect(baseUrl({})).toBe('https://api.openheaders.io/v1');
    expect(baseUrl({ schemes: ['http', 'https'] })).toBe('http://api.openheaders.io/v1');
    expect(baseUrl({ basePath: undefined })).toBe('https://api.openheaders.io');
  });

  it('names the other schemes in a transform, a socket’s among them', () => {
    const result = parseOpenApi(doc({ schemes: ['wss', 'https', 'http'] }));
    expect(result.collectionVariables[0].value).toBe('https://api.openheaders.io/v1');
    const transform = result.report.transforms.find((entry) => entry.path === 'schemes');
    expect(transform?.reason).toContain('also listed: http, wss');
  });

  it('says nothing of one scheme alone', () => {
    expect(parseOpenApi(doc()).report.transforms.filter((entry) => entry.path === 'schemes')).toEqual([]);
  });

  it('is written with https where no scheme is listed, and says so', () => {
    const result = parseOpenApi(doc({ schemes: undefined }));
    expect(result.collectionVariables[0].value).toBe('https://api.openheaders.io/v1');
    expect(result.report.transforms.find((entry) => entry.path === 'schemes')?.reason).toContain(
      'was written with https',
    );
  });

  it('is the base path alone where the document says no host, and says so', () => {
    const result = parseOpenApi(doc({ host: undefined }));
    expect(result.collectionVariables[0].value).toBe('/v1');
    expect(result.report.transforms.find((entry) => entry.path === 'host')?.reason).toContain('says no host');
    const bare = parseOpenApi(doc({ host: undefined, basePath: undefined }));
    expect(bare.collectionVariables[0].value).toBe('');
    expect(bare.report.transforms.find((entry) => entry.path === 'host')?.to).toBe(
      'empty {{baseUrl}} collection variable',
    );
  });

  it('reads no `servers` a 2.0 text writes', () => {
    const result = parseOpenApi(doc({ servers: [{ url: 'https://other.openheaders.io' }] }));
    expect(result.collectionVariables[0].value).toBe('https://api.openheaders.io/v1');
    expect(result.report.transforms.filter((entry) => entry.path.startsWith('servers'))).toEqual([]);
  });

  it('pins the address of an operation that lists another scheme first', () => {
    const result = parseOpenApi(operation({ schemes: ['http'] }));
    expect(result.requests[0].request.url).toBe('http://api.openheaders.io/v1/notes');
    expect(result.report.transforms.find((entry) => entry.path === 'paths./notes.post.schemes')?.to).toBe(
      'http://api.openheaders.io/v1',
    );
  });

  it('keeps {{baseUrl}} for an operation whose own first scheme is the document’s', () => {
    const result = parseOpenApi(operation({ schemes: ['https', 'http'] }));
    expect(result.requests[0].request.url).toBe('{{baseUrl}}/notes');
    expect(result.report.transforms.filter((entry) => entry.path.endsWith('.schemes'))).toEqual([]);
  });

  it('keeps {{baseUrl}} for an operation whose schemes are a socket’s alone', () => {
    expect(parseOpenApi(operation({ schemes: ['wss'] })).requests[0].request.url).toBe('{{baseUrl}}/notes');
  });
});

// ── Operations ─────────────────────────────────────────────────────

describe('a path item’s operations', () => {
  it('is one under each of the seven verbs, and none under `trace`', () => {
    const verbs = ['get', 'put', 'post', 'delete', 'options', 'head', 'patch', 'trace'];
    const result = parseOpenApi(
      doc({ paths: { '/notes': Object.fromEntries(verbs.map((verb) => [verb, { responses: {} }])) } }),
    );
    expect(result.requests.map(({ request }) => request.method)).toEqual([
      'GET',
      'PUT',
      'POST',
      'DELETE',
      'OPTIONS',
      'HEAD',
      'PATCH',
    ]);
  });

  it('files a request under its first tag, with the tag’s description', () => {
    const result = parseOpenApi(
      operation({ tags: ['notes', 'beta'] }, { tags: [{ name: 'notes', description: 'All of notes' }] }),
    );
    expect(result.folders).toEqual([{ path: ['notes'], description: 'All of notes' }]);
    expect(result.requests[0].folderPath).toEqual(['notes']);
  });
});

// ── Parameters ─────────────────────────────────────────────────────

describe('a parameter that says its type of itself', () => {
  it('lands a query and a header row, its value the default or the first of its values', () => {
    const result = parseOpenApi(
      operation(
        {
          parameters: [
            { name: 'limit', in: 'query', type: 'integer', default: 20, description: 'How many' },
            { name: 'order', in: 'query', required: true, type: 'string', enum: ['asc', 'desc'] },
            { name: 'X-Trace-Id', in: 'header', type: 'string' },
          ],
        },
        {},
        'get',
      ),
    );
    const { request } = result.requests[0];
    expect(stripUids(request.params ?? [])).toEqual([
      { key: 'limit', value: '20', description: 'How many', enabled: false },
      { key: 'order', value: 'asc' },
    ]);
    expect(stripUids(request.headers)).toEqual([{ key: 'X-Trace-Id', value: '', enabled: false }]);
  });

  it('fills a path parameter from its own default, and notes an array', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/notes/{id}/{labels}': {
            parameters: [
              { name: 'id', in: 'path', required: true, type: 'string', default: 'n1' },
              { name: 'labels', in: 'path', required: true, type: 'array', items: { type: 'string' } },
            ],
            get: { responses: {} },
          },
        },
      }),
    );
    const { request } = result.requests[0];
    expect(request.url).toBe('{{baseUrl}}/notes/:id/:labels');
    expect(stripUids(request.pathParams ?? [])).toEqual([
      { key: 'id', value: 'n1' },
      { key: 'labels', value: '' },
    ]);
    expect(
      result.report.transforms.some((entry) => entry.from === 'path parameter "labels" with an array schema'),
    ).toBe(true);
  });

  it('follows a parameter kept in the document’s `parameters`', () => {
    const result = parseOpenApi(
      operation(
        { parameters: [{ $ref: '#/parameters/trace' }] },
        { parameters: { trace: { name: 'X-Trace-Id', in: 'header', required: true, type: 'string', default: 't1' } } },
        'get',
      ),
    );
    expect(stripUids(result.requests[0].request.headers)).toEqual([{ key: 'X-Trace-Id', value: 't1' }]);
  });

  it('makes no row of a parameter that is of the body', () => {
    const result = parseOpenApi(
      operation({
        consumes: ['application/json'],
        parameters: [
          { name: 'note', in: 'body', schema: NOTE },
          { name: 'limit', in: 'query', type: 'integer' },
        ],
      }),
    );
    const { request } = result.requests[0];
    expect((request.params ?? []).map((row) => row.key)).toEqual(['limit']);
    expect(request.headers).toEqual([]);
    expect(result.report.drops.filter((drop) => drop.reason.includes('unknown location'))).toEqual([]);
  });
});

// ── Bodies ─────────────────────────────────────────────────────────

describe('a body said among the parameters', () => {
  it('is a JSON body of the schema’s example, in the first content type listed that a body has a shape for', () => {
    const result = parseOpenApi(
      operation({
        consumes: ['application/xml', 'application/json'],
        parameters: [{ name: 'note', in: 'body', schema: { ...NOTE, example: { text: 'milk' } } }],
      }),
    );
    expect(result.requests[0].request.body).toEqual({ type: 'json', content: '{\n  "text": "milk"\n}' });
    const transform = result.report.transforms.find((entry) => entry.from === '2 media types');
    expect(transform).toMatchObject({ path: 'paths./notes.post.parameters', to: 'application/json' });
  });

  it('follows the schema into the document’s `definitions`, and scaffolds a body with no example', () => {
    const result = parseOpenApi(
      operation(
        {
          consumes: ['application/json'],
          parameters: [{ name: 'note', in: 'body', schema: { $ref: '#/definitions/Note' } }],
        },
        { definitions: { Note: NOTE } },
      ),
    );
    expect(result.requests[0].request.body).toEqual({ type: 'json', content: '{\n  "text": "string"\n}' });
    expect(result.report.transforms.find((entry) => entry.to === 'synthesized placeholder body')?.path).toBe(
      'paths./notes.post.parameters',
    );
  });

  it('takes the document’s content types where the operation lists none', () => {
    const result = parseOpenApi(
      operation({ parameters: [{ name: 'note', in: 'body', schema: NOTE }] }, { consumes: ['text/plain'] }),
    );
    expect(result.requests[0].request.body).toEqual({ type: 'text', content: '' });
  });

  it('is read as JSON where nothing lists a content type, and says so', () => {
    const result = parseOpenApi(operation({ parameters: [{ name: 'note', in: 'body', schema: NOTE }] }));
    expect(result.requests[0].request.body).toMatchObject({ type: 'json' });
    expect(result.report.transforms.find((entry) => entry.from === 'body with no content type listed')).toMatchObject({
      path: 'paths./notes.post.parameters',
      to: 'application/json',
    });
  });

  it('is read as JSON where the operation’s own list is empty, the document’s notwithstanding', () => {
    const result = parseOpenApi(
      operation(
        { consumes: [], parameters: [{ name: 'note', in: 'body', schema: NOTE }] },
        { consumes: ['text/plain'] },
      ),
    );
    expect(result.requests[0].request.body).toMatchObject({ type: 'json' });
  });

  it('takes a body the path item shares', () => {
    const result = parseOpenApi(
      doc({
        consumes: ['application/json'],
        paths: {
          '/notes': {
            parameters: [{ name: 'note', in: 'body', schema: { ...NOTE, example: { text: 'tea' } } }],
            put: { responses: {} },
          },
        },
      }),
    );
    expect(result.requests[0].request.body).toEqual({ type: 'json', content: '{\n  "text": "tea"\n}' });
  });

  it('reads no `requestBody` a 2.0 text writes', () => {
    const result = parseOpenApi(
      operation({ requestBody: { content: { 'application/json': { example: { text: 'no' } } } } }),
    );
    expect(result.requests[0].request.body).toEqual({ type: 'none' });
  });
});

describe('the fields of a form', () => {
  it('are the rows of a form body, each of its own default', () => {
    const result = parseOpenApi(
      operation({
        consumes: ['application/x-www-form-urlencoded'],
        parameters: [
          { name: 'user', in: 'formData', required: true, type: 'string', default: 'john.doe' },
          { name: 'remember', in: 'formData', type: 'boolean' },
        ],
      }),
    );
    const { body } = result.requests[0].request;
    expect(body.type).toBe('form');
    expect(body.type === 'form' ? stripUids(body.formParts) : []).toEqual([
      { key: 'user', value: 'john.doe' },
      { key: 'remember', value: 'true' },
    ]);
  });

  it('are the parts of a multipart body, a file a placeholder', () => {
    const result = parseOpenApi(
      operation({
        consumes: ['multipart/form-data'],
        parameters: [
          { name: 'title', in: 'formData', type: 'string' },
          { name: 'file', in: 'formData', required: true, type: 'file' },
        ],
      }),
    );
    const { body } = result.requests[0].request;
    expect(body.type).toBe('multipart');
    expect(body.type === 'multipart' ? body.multipartParts.map((part) => [part.kind, part.name]) : []).toEqual([
      ['text', 'title'],
      ['file', 'file'],
    ]);
    expect(result.report.transforms.find((entry) => entry.to === 'multipart with placeholder FileRefs')?.path).toBe(
      'paths./notes.post.parameters',
    );
  });

  it('are a form in parts where a field is a file and no form type is listed, and say so', () => {
    const result = parseOpenApi(
      operation({ parameters: [{ name: 'file', in: 'formData', type: 'file' }] }, { consumes: ['application/json'] }),
    );
    expect(result.requests[0].request.body.type).toBe('multipart');
    expect(result.report.transforms.find((entry) => entry.from === 'body with no content type listed')?.to).toBe(
      'multipart/form-data',
    );
  });
});

// ── Responses ──────────────────────────────────────────────────────

describe('a response that says its body of itself', () => {
  const responses = {
    '200': {
      description: 'The notes',
      schema: { type: 'array', items: NOTE },
      headers: { 'X-Total': { type: 'integer', default: 2 }, 'X-Next': { type: 'string' } },
      examples: { 'application/json': [{ text: 'milk' }] },
    },
  };

  it('mints an example from what it gives for a content type, with its headers’ own defaults', () => {
    const result = parseOpenApi(
      operation({ produces: ['application/json', 'application/xml'], responses }, {}, 'get'),
      {
        responseExamples: true,
      },
    );
    const [example] = result.requests[0].examples ?? [];
    expect(example.name).toBe('200 — The notes');
    expect(example.response).toMatchObject({
      status: 200,
      headers: [
        { key: 'Content-Type', value: 'application/json' },
        { key: 'X-Total', value: '2' },
        { key: 'X-Next', value: '' },
      ],
      body: '[\n  {\n    "text": "milk"\n  }\n]',
    });
    expect(result.report.transforms.find((entry) => entry.path === "paths./notes.get.responses['200']")?.reason).toBe(
      'Examples minted from application/json; other declared media types: application/xml.',
    );
  });

  it('takes the document’s `produces` where the operation lists none', () => {
    const result = parseOpenApi(
      operation(
        { responses: { '200': { description: 'A note', schema: NOTE, examples: { 'text/plain': 'milk' } } } },
        { produces: ['text/plain'] },
        'get',
      ),
      { responseExamples: true },
    );
    expect(result.requests[0].examples?.[0].response).toMatchObject({
      headers: [{ key: 'Content-Type', value: 'text/plain' }],
      body: 'milk',
    });
  });

  it('follows a response kept in the document’s `responses`', () => {
    const result = parseOpenApi(
      operation(
        { produces: ['application/json'], responses: { default: { $ref: '#/responses/Failure' } } },
        {
          responses: {
            Failure: { description: 'What went wrong', schema: NOTE, examples: { 'application/json': { text: 'no' } } },
          },
        },
        'get',
      ),
      { responseExamples: true },
    );
    expect(result.requests[0].examples?.[0]).toMatchObject({
      name: 'default — What went wrong',
      response: { status: 0, statusText: 'default' },
    });
  });

  it('counts a response with a schema and no example as schema-only, and one with neither as nothing', () => {
    const schemaOnly = parseOpenApi(
      operation({ responses: { '200': { description: 'A note', schema: NOTE } } }, {}, 'get'),
      { responseExamples: true },
    );
    expect(schemaOnly.requests[0].examples).toBeUndefined();
    expect(schemaOnly.report.drops.some((drop) => drop.path === 'paths[operations with schema-only responses]')).toBe(
      true,
    );
    const empty = parseOpenApi(operation({ responses: { '204': { description: 'Removed' } } }, {}, 'delete'), {
      responseExamples: true,
    });
    expect(empty.report.drops).toEqual([]);
  });

  it('says documented responses are left where the import writes none', () => {
    const result = parseOpenApi(operation({ produces: ['application/json'], responses }, {}, 'get'));
    expect(result.report.drops.some((drop) => drop.path === 'paths[operations with responses]')).toBe(true);
    const none = parseOpenApi(operation({ responses: { '204': { description: 'Removed' } } }, {}, 'delete'));
    expect(none.report.drops).toEqual([]);
  });
});

// ── Security ───────────────────────────────────────────────────────

describe('security definitions → auth', () => {
  const securityDefinitions = {
    basic: { type: 'basic' },
    key: { type: 'apiKey', name: 'X-Api-Key', in: 'header' },
    code: {
      type: 'oauth2',
      flow: 'accessCode',
      authorizationUrl: 'https://auth.openheaders.io/authorize',
      tokenUrl: 'https://auth.openheaders.io/token',
      scopes: { read: 'Read notes', write: 'Write notes' },
    },
    machine: { type: 'oauth2', flow: 'application', tokenUrl: 'https://auth.openheaders.io/token', scopes: {} },
    owner: { type: 'oauth2', flow: 'password', tokenUrl: 'https://auth.openheaders.io/token', scopes: {} },
    browser: {
      type: 'oauth2',
      flow: 'implicit',
      authorizationUrl: 'https://auth.openheaders.io/authorize',
      scopes: {},
    },
  };
  const authOf = (security: unknown[], definitions: Record<string, unknown> = securityDefinitions) =>
    parseOpenApi(operation({ security }, { securityDefinitions: definitions })).requests[0].request.auth;

  it('maps basic sign-in and an API key', () => {
    expect(authOf([{ basic: [] }])).toEqual({ type: 'basic', username: '', password: '' });
    expect(authOf([{ key: [] }])).toEqual({ type: 'api-key', key: 'X-Api-Key', value: '', in: 'header' });
  });

  it('maps the access code flow, with the scopes the requirement asks', () => {
    expect(authOf([{ code: ['read'] }])).toMatchObject({
      type: 'oauth2',
      flow: 'authorization-code-pkce',
      grantType: 'authorization-code',
      authorizationEndpoint: 'https://auth.openheaders.io/authorize',
      tokenEndpoint: 'https://auth.openheaders.io/token',
      scopes: ['read'],
    });
    expect(authOf([{ code: [] }])).toMatchObject({ scopes: ['read', 'write'] });
  });

  it('maps the application and the password flows', () => {
    expect(authOf([{ machine: [] }])).toMatchObject({ type: 'oauth2', flow: 'client-credentials' });
    expect(authOf([{ owner: [] }])).toMatchObject({ type: 'oauth2', flow: 'password-credentials' });
  });

  it('drops the implicit flow where the scheme is kept, and lands no auth', () => {
    const result = parseOpenApi(operation({ security: [{ browser: [] }] }, { securityDefinitions }));
    expect(result.requests[0].request.auth).toEqual({ type: 'none' });
    expect(result.report.drops.find((drop) => drop.path === 'securityDefinitions.browser')?.reason).toContain(
      '"implicit" flow not imported',
    );
  });

  it('names a flow in the text’s own word where it cannot run', () => {
    const result = parseOpenApi(
      operation(
        { security: [{ code: [] }] },
        { securityDefinitions: { code: { type: 'oauth2', flow: 'accessCode', scopes: {} } } },
      ),
    );
    expect(result.report.drops.find((drop) => drop.path === 'securityDefinitions.code')?.reason).toContain(
      'OAuth 2.0 accessCode flow not imported — the token URL is missing',
    );
  });

  it('makes the document’s requirement the collection’s, and a request inherit it', () => {
    const result = parseOpenApi(operation({}, { securityDefinitions, security: [{ key: [] }] }));
    expect(result.collectionAuth).toEqual({ type: 'api-key', key: 'X-Api-Key', value: '', in: 'header' });
    expect(result.requests[0].request.auth).toEqual({ type: 'inherit' });
  });

  it('reads no scheme a 2.0 text writes under `components`', () => {
    const result = parseOpenApi(
      operation(
        { security: [{ key: [] }] },
        { components: { securitySchemes: { key: { type: 'apiKey', name: 'X-Api-Key', in: 'header' } } } },
      ),
    );
    expect(result.requests[0].request.auth).toEqual({ type: 'none' });
  });
});

// ── What the parameters say of a body that they cannot mean ────────

describe('a body said more than one way', () => {
  it('lists a second whole body and a whole body beside a form, and reads the first whole body', () => {
    const result = parseOpenApi(
      operation({
        consumes: ['application/json'],
        parameters: [
          { name: 'title', in: 'formData', type: 'string' },
          { name: 'first', in: 'body', schema: { ...NOTE, example: { text: 'one' } } },
          { name: 'second', in: 'body', schema: NOTE },
        ],
      }),
    );
    expect(result.requests[0].request.body).toEqual({ type: 'json', content: '{\n  "text": "one"\n}' });
    expect(result.faults).toEqual([
      {
        path: 'paths./notes.post.parameters[1]',
        reason:
          'Parameter "first" is the whole body beside the form field "title" — the format has an operation say its body one way.',
      },
      {
        path: 'paths./notes.post.parameters[2]',
        reason: 'Parameter "second" is the whole body, and so is one before it — the format has an operation say one.',
      },
      {
        path: 'paths./notes.post.parameters[2]',
        reason:
          'Parameter "second" is the whole body beside the form field "title" — the format has an operation say its body one way.',
      },
    ]);
  });

  it('says a whole body the path item shares where the operation writes the fields beside it', () => {
    const result = parseOpenApi(
      doc({
        paths: {
          '/notes': {
            parameters: [{ name: 'note', in: 'body', schema: NOTE }],
            post: { parameters: [{ name: 'title', in: 'formData', type: 'string' }], responses: {} },
          },
        },
      }),
    );
    expect(result.faults).toEqual([
      {
        path: 'paths./notes.post.parameters',
        reason:
          'Parameter "note" the path item shares is the whole body beside the form field "title" — the format has an operation say its body one way.',
      },
    ]);
  });

  it('lists nothing in a document whose operations each say one body', () => {
    expect(parseOpenApi(operation({ parameters: [{ name: 'note', in: 'body', schema: NOTE }] })).faults).toEqual([]);
  });
});

// ── A 3.x text stays as it is ──────────────────────────────────────

describe('a 3.x document beside it', () => {
  const doc3 = (overrides: Record<string, unknown>) =>
    JSON.stringify({
      openapi: '3.0.3',
      info: { title: 'Openheaders API', version: '1.2.0' },
      servers: [{ url: 'https://api.openheaders.io/v1' }],
      paths: { '/notes': { post: { responses: {} } } },
      ...overrides,
    });

  it('reads none of a 2.0 text’s words', () => {
    const result = parseOpenApi(
      doc3({
        host: 'other.openheaders.io',
        schemes: ['http'],
        consumes: ['application/json'],
        securityDefinitions: { key: { type: 'apiKey', name: 'X-Api-Key', in: 'header' } },
        security: [{ key: [] }],
        paths: {
          '/notes': {
            post: {
              schemes: ['http'],
              parameters: [
                { name: 'note', in: 'body', schema: NOTE },
                { name: 'limit', in: 'query', type: 'integer', default: 20 },
              ],
              responses: {},
            },
          },
        },
      }),
    );
    const { request } = result.requests[0];
    expect(result.collectionVariables[0].value).toBe('https://api.openheaders.io/v1');
    expect(request.url).toBe('{{baseUrl}}/notes');
    expect(request.body).toEqual({ type: 'none' });
    expect(stripUids(request.params ?? [])).toEqual([{ key: 'limit', value: '', enabled: false }]);
    expect(result.collectionAuth).toEqual({ type: 'none' });
    expect(result.report.drops.some((drop) => drop.reason.includes('unknown location "body"'))).toBe(true);
    expect(result.faults).toEqual([]);
  });
});
