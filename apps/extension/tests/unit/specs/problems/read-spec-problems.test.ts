/**
 * A spec text's problems — parse-on-idle's pure core.
 *
 * Pins the contract: a text that does not read, or reads as something
 * else, is an error; the spots a generated collection would not keep
 * and an AsyncAPI census's issues are warnings; the blank scaffolds
 * read with no problem (0 errors / 0 warnings on creation). A problem
 * carries its place wherever its parser knows one, and says what found
 * it: the text's own reader, the format's, or the conversion.
 */

import { countSpecProblems, readSpecProblems } from '@openheaders/core/spec-problems';
import {
  ASYNCAPI_30_MQTT_SCAFFOLD,
  ASYNCAPI_30_WEBSOCKET_SCAFFOLD,
  GRAPHQL_SDL_SCAFFOLD,
  OPENAPI_31_SCAFFOLD,
  PROTO3_SCAFFOLD,
} from '@openheaders/ui/workbench/components/specs/spec-scaffold';
import { describe, expect, it } from 'vitest';

describe('readSpecProblems — OpenAPI', () => {
  it('reads the blank scaffold and a JSON document with no problem', () => {
    expect(readSpecProblems(OPENAPI_31_SCAFFOLD, 'openapi-3.1')).toEqual([]);
    const doc = JSON.stringify({
      openapi: '3.1.0',
      info: { title: 'Test API', version: '1.0.0' },
      servers: [{ url: 'https://api.openheaders.io' }],
      paths: { '/status': { get: { responses: { '200': { description: 'OK' } } } } },
    });
    expect(readSpecProblems(doc, 'openapi-3.1')).toEqual([]);
  });

  it('places a text that is neither JSON nor YAML where its reader stopped', () => {
    const text = "openapi: '3.1.0'\ninfo: one: two\npaths: {}\n";
    const problems = readSpecProblems(text, 'openapi-3.1');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ severity: 'error', source: 'text' });
    expect(problems[0].message).toContain('not valid JSON or YAML');
    expect(problems[0].place?.line).toBe(2);
    expect(text.slice(0, problems[0].place?.start).split('\n')).toHaveLength(2);
  });

  it('gives no place to a text that reads and is not an OpenAPI document of a version read', () => {
    const swagger = readSpecProblems('swagger: "1.2"\ninfo:\n  title: Old\n  version: "1.0"\n', 'openapi-3.1');
    expect(swagger).toHaveLength(1);
    expect(swagger[0]).toMatchObject({ severity: 'error', source: 'document', place: null });
    expect(swagger[0].message).toContain('Swagger 1.2');
    const list = readSpecProblems('- just\n- a\n- list\n', 'openapi-3.1');
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ severity: 'error', source: 'document', place: null });
  });

  it('reads a 2.0 text by its own rules: what it cannot mean and what a collection would not keep', () => {
    const problems = readSpecProblems(
      [
        'swagger: "2.0"',
        'info:',
        '  title: Notes',
        '  version: "1.0"',
        'host: api.openheaders.io',
        'paths:',
        '  /notes:',
        '    post:',
        '      parameters:',
        '        - name: title',
        '          in: formData',
        '          type: string',
        '        - name: note',
        '          in: body',
        '          schema:',
        '            type: object',
        '      security:',
        '        - browser: []',
        '      responses:',
        "        '204':",
        '          description: Written',
        'securityDefinitions:',
        '  browser:',
        '    type: oauth2',
        '    flow: implicit',
        '    authorizationUrl: https://auth.openheaders.io/authorize',
        '    scopes: {}',
        '',
      ].join('\n'),
      'openapi-3.1',
    );
    expect(problems.map(({ severity, source }) => [severity, source])).toEqual([
      ['warning', 'document'],
      ['warning', 'conversion'],
    ]);
    expect(problems[0].message).toBe(
      'paths./notes.post.parameters[1]: Parameter "note" is the whole body beside the form field "title" — the format has an operation say its body one way.',
    );
    expect(problems[1].message).toContain('securityDefinitions.browser: OAuth 2.0 "implicit" flow not imported');
  });

  it('lists what a generated collection would not keep as warnings with no place', () => {
    const problems = readSpecProblems(
      'openapi: "3.1.0"\ninfo:\n  title: Empty API\n  version: "1.0.0"\n',
      'openapi-3.1',
    );
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ severity: 'warning', source: 'conversion', place: null });
    expect(problems[0].message).toContain('paths');
    expect(countSpecProblems(problems, 'error')).toBe(0);
    expect(countSpecProblems(problems, 'warning')).toBe(1);
  });

  const tagged = (version: string) =>
    JSON.stringify({
      openapi: version,
      info: { title: 'Shop API', version: '1.0.0' },
      tags: [
        { name: 'plants', parent: 'nursery' },
        { name: 'orders', parent: 'store' },
        { name: 'store', parent: 'orders' },
      ],
      paths: { '/plants': { get: { tags: ['plants'], responses: { '200': { description: 'OK' } } } } },
    });

  it('lists a tag’s parent that is no tag, and one that leads back to it, as the document’s own warnings', () => {
    const problems = readSpecProblems(tagged('3.2.0'), 'openapi-3.1');
    expect(problems.map(({ severity, source, place }) => ({ severity, source, place }))).toEqual(
      Array.from({ length: 3 }, () => ({ severity: 'warning', source: 'document', place: null })),
    );
    expect(problems.map((problem) => problem.message)).toEqual([
      'tags[0].parent: Tag "plants" names the parent "nursery", which is no tag of this document — the tag stays at the top level.',
      'tags[1].parent: Tag "orders" names the parent "store", which leads back to it — the tag stays at the top level.',
      'tags[2].parent: Tag "store" names the parent "orders", which leads back to it — the tag stays at the top level.',
    ]);
  });

  it('says nothing of a tag’s parent in a text before 3.2, which reads none', () => {
    expect(readSpecProblems(tagged('3.1.0'), 'openapi-3.1')).toEqual([]);
  });

  const served = (version: string) =>
    JSON.stringify({
      openapi: version,
      info: { title: 'Shop API', version: '1.0.0' },
      servers: [
        { url: 'https://api.openheaders.io', name: 'prod' },
        { url: 'https://staging.openheaders.io', name: 'staging' },
        { url: 'https://eu.openheaders.io', name: 'prod' },
      ],
      paths: { '/plants': { get: { responses: { '200': { description: 'OK' } } } } },
    });

  it('lists a name two servers go by as the document’s own warning', () => {
    expect(readSpecProblems(served('3.2.0'), 'openapi-3.1')).toEqual([
      {
        severity: 'warning',
        source: 'document',
        message: 'servers[2].name: Server name "prod" is also the name of servers[0] — both servers go by it.',
        place: null,
      },
    ]);
  });

  it('says nothing of a server’s name in a text before 3.2, which reads none', () => {
    expect(readSpecProblems(served('3.1.0'), 'openapi-3.1')).toEqual([]);
  });

  const exampled = (version: string) =>
    JSON.stringify({
      openapi: version,
      info: { title: 'Shop API', version: '1.0.0' },
      paths: {
        '/orders': {
          post: {
            requestBody: {
              content: {
                'application/json': {
                  examples: {
                    both: { value: { id: 'o-1' }, dataValue: { id: 'o-1' } },
                    fine: { dataValue: { id: 'o-2' }, serializedValue: '{"id":"o-2"}' },
                  },
                },
              },
            },
            responses: { '201': { description: 'Created' } },
          },
        },
      },
      components: { examples: { Kept: { externalValue: 'https://openheaders.io/o.json', serializedValue: 'o' } } },
    });

  it('lists the pairs the format has an example say apart as the document’s own warnings', () => {
    expect(
      readSpecProblems(exampled('3.2.0'), 'openapi-3.1').map((problem) => [problem.source, problem.message]),
    ).toEqual([
      [
        'document',
        "paths./orders.post.requestBody.content['application/json'].examples.both: Example says `value` beside `dataValue` — the format has an example say one of the two.",
      ],
      [
        'document',
        'components.examples.Kept: Example says `externalValue` beside `serializedValue` — the format has an example say one of the two.',
      ],
    ]);
  });

  it('says nothing of an example’s keywords in a text before 3.2, which reads `value` alone', () => {
    expect(readSpecProblems(exampled('3.1.0'), 'openapi-3.1')).toEqual([]);
  });

  const queried = (version: string) =>
    JSON.stringify({
      openapi: version,
      info: { title: 'Shop API', version: '1.0.0' },
      paths: {
        '/orders/search': {
          get: {
            parameters: [
              { name: 'q', in: 'query', schema: { type: 'string' } },
              { name: 'raw', in: 'querystring', content: { 'application/json': { schema: { type: 'object' } } } },
            ],
            responses: { '200': { description: 'OK' } },
          },
        },
      },
    });

  it('lists a whole query string beside a named query parameter as the document’s own warning, then why it is no rows', () => {
    expect(
      readSpecProblems(queried('3.2.0'), 'openapi-3.1').map((problem) => [problem.source, problem.message]),
    ).toEqual([
      [
        'document',
        'paths./orders/search.get.parameters[1]: Parameter "raw" is the whole query string beside the query parameter "q" — the format has an operation say its query one way.',
      ],
      [
        'conversion',
        'paths./orders/search.get.parameters: Whole query string "raw" is said as application/json — a request\'s query is rows of a name and a value, and only a form\'s fields (application/x-www-form-urlencoded) are such rows; not imported.',
      ],
    ]);
  });

  it('says a whole query string is carried in no place it knows in a text before 3.2', () => {
    expect(
      readSpecProblems(queried('3.1.0'), 'openapi-3.1').map((problem) => [problem.source, problem.message]),
    ).toEqual([
      [
        'conversion',
        'paths./orders/search.get.parameters: Parameter "raw" has unknown location "querystring" — skipped.',
      ],
    ]);
  });

  const kept = (version: string) =>
    JSON.stringify({
      openapi: version,
      info: { title: 'Shop API', version: '1.0.0' },
      paths: {
        '/orders': {
          put: {
            requestBody: { content: { 'application/json': { $ref: '#/components/mediaTypes/Gone' } } },
            responses: {
              '200': { description: 'OK', content: { 'application/json': { $ref: '#/components/mediaTypes/One' } } },
            },
          },
        },
      },
      components: {
        mediaTypes: { One: { examples: { both: { value: { id: 'o-1' }, dataValue: { id: 'o-1' } } } } },
      },
    });

  it('lists a reusable content type’s example that says two ways, then a content type’s reference that leads to none', () => {
    expect(readSpecProblems(kept('3.2.0'), 'openapi-3.1').map((problem) => [problem.source, problem.message])).toEqual([
      [
        'document',
        'components.mediaTypes.One.examples.both: Example says `value` beside `dataValue` — the format has an example say one of the two.',
      ],
      [
        'conversion',
        'paths./orders.put.requestBody.content[\'application/json\']: Reference "#/components/mediaTypes/Gone" points at nothing in this document — skipped.',
      ],
    ]);
  });

  it('says nothing of what stands under a content type in a text before 3.2, which reads it as written', () => {
    expect(readSpecProblems(kept('3.1.0'), 'openapi-3.1')).toEqual([]);
  });
});

describe('readSpecProblems — GraphQL', () => {
  it('reads the scaffold with no problem', () => {
    expect(readSpecProblems(GRAPHQL_SDL_SCAFFOLD, 'graphql')).toEqual([]);
  });

  it('places a syntax error as the text reader’s and a build problem as the document’s', () => {
    const syntax = readSpecProblems('type Query {', 'graphql');
    expect(syntax).toHaveLength(1);
    expect(syntax[0]).toMatchObject({ severity: 'error', source: 'text' });
    expect(syntax[0].place?.line).toBe(1);
    const duplicate = readSpecProblems('type A { id: ID }\ntype A { id: ID }', 'graphql');
    expect(duplicate).toEqual([
      {
        severity: 'error',
        source: 'document',
        message: 'Type `A` is defined more than once.',
        place: { start: 23, end: 24, line: 2 },
      },
    ]);
  });

  it('gives no place to an introspection root’s problems', () => {
    const good = readSpecProblems(
      JSON.stringify({ data: { __schema: { queryType: { name: 'Query' }, types: [], directives: [] } } }),
      'graphql',
    );
    expect(good).toEqual([]);
    const bad = readSpecProblems('{ "data": ', 'graphql');
    expect(bad).toHaveLength(1);
    expect(bad[0]).toMatchObject({ severity: 'error', source: 'text', place: null });
    expect(bad[0].message).toContain('Not valid JSON');
    expect(readSpecProblems('{ "data": {} }', 'graphql')).toEqual([
      {
        severity: 'error',
        source: 'document',
        message: 'Introspection: no `__schema` object in the response.',
        place: null,
      },
    ]);
  });
});

describe('readSpecProblems — Protobuf', () => {
  it('reads the scaffold with no problem', () => {
    expect(readSpecProblems(PROTO3_SCAFFOLD, 'protobuf')).toEqual([]);
  });

  it('places a structural failure on its line', () => {
    const problems = readSpecProblems('message Broken {\n  string name = ;\n}\n', 'protobuf');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ severity: 'error', source: 'text' });
    expect(problems[0].place?.line).toBe(2);
  });
});

describe('readSpecProblems — AsyncAPI', () => {
  it.each([
    ['websocket', ASYNCAPI_30_WEBSOCKET_SCAFFOLD],
    ['mqtt', ASYNCAPI_30_MQTT_SCAFFOLD],
  ])('reads the %s scaffold with no problem', (_kind, scaffold) => {
    expect(readSpecProblems(scaffold, 'asyncapi')).toEqual([]);
  });

  it('places invalid YAML where its reader stopped', () => {
    const problems = readSpecProblems('asyncapi: 3.0.0\ninfo: one: two\nchannels: {}\n', 'asyncapi');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ severity: 'error', source: 'text' });
    expect(problems[0].place?.line).toBe(2);
  });

  it('gives no place to a text that reads and is not an AsyncAPI document', () => {
    const problems = readSpecProblems('openapi: 3.1.0\ninfo:\n  title: Not AsyncAPI\n', 'asyncapi');
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ severity: 'error', source: 'document', place: null });
    expect(problems[0].message).toContain('asyncapi');
  });

  it('lists the census issues as warnings with no place', () => {
    const problems = readSpecProblems(
      'asyncapi: 3.0.0\nchannels:\n  events:\n    messages:\n      lost:\n        $ref: "#/components/messages/Nope"\n',
      'asyncapi',
    );
    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatchObject({ severity: 'warning', source: 'document', place: null });
    expect(problems[0].message).toContain('channels.events.messages.lost');
  });
});
