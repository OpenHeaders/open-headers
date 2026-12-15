/**
 * A 2.0 document given whole in the form a 3.1 text writes it in: each
 * part read by its own version's rule and written as a newer text has
 * it, with what a 3.1 text has no place for said beside it.
 */

import { describe, expect, it } from 'vitest';
import { openApiUpgraded, openApiUpgradeOffered } from '../../src/openapi-upgrade';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });
const V2 = v(2, 0);

/** A 2.0 document of one operation, `POST /notes`, with what a test says of it and of its root. */
function upgradedWith(operation: Record<string, unknown>, root: Record<string, unknown> = {}) {
  const upgrade = openApiUpgraded(
    { swagger: '2.0', info: { title: 'Notes', version: '1' }, ...root, paths: { '/notes': { post: operation } } },
    V2,
  );
  if (upgrade === null) throw new Error('no upgrade');
  const paths = upgrade.root.paths as Record<string, Record<string, Record<string, unknown>>>;
  return { root: upgrade.root, left: upgrade.left, operation: paths['/notes'].post };
}

describe('whether an upgrade is offered', () => {
  it('is for a text older than 3 alone', () => {
    expect(openApiUpgradeOffered(V2)).toBe(true);
    for (const version of [v(3, 0), v(3, 1), v(3, 2), null]) expect(openApiUpgradeOffered(version)).toBe(false);
  });

  it('gives nothing for a newer text, and for what is no document', () => {
    expect(openApiUpgraded({ openapi: '3.0.3', paths: {} }, v(3, 0))).toBeNull();
    expect(openApiUpgraded({ paths: {} }, null)).toBeNull();
    expect(openApiUpgraded('swagger: 2.0', V2)).toBeNull();
    expect(openApiUpgraded(['swagger'], V2)).toBeNull();
  });
});

describe('the root of an upgraded document', () => {
  it('declares 3.1 where the text declared 2.0, and keeps the order the text is written in', () => {
    const { root } = upgradedWith({}, { tags: [{ name: 'notes' }], 'x-team': 'platform' });
    expect(Object.keys(root)).toEqual(['openapi', 'info', 'tags', 'x-team', 'paths']);
    expect(root.openapi).toBe('3.1.0');
    expect(root['x-team']).toBe('platform');
  });

  it('lists a server for each scheme a request is sent over, where the address first stood', () => {
    const upgrade = openApiUpgraded(
      { swagger: '2.0', host: 'api.openheaders.io', info: {}, basePath: '/v1', schemes: ['https', 'http'], paths: {} },
      V2,
    );
    expect(Object.keys(upgrade?.root ?? {})).toEqual(['openapi', 'servers', 'info', 'paths']);
    expect(upgrade?.root.servers).toEqual([
      { url: 'https://api.openheaders.io/v1' },
      { url: 'http://api.openheaders.io/v1' },
    ]);
    expect(upgrade?.left).toEqual([]);
  });

  it('lists no servers for a text that says no address, and the base path alone with no host', () => {
    expect(upgradedWith({}).root.servers).toBeUndefined();
    expect(upgradedWith({}, { basePath: '/v1' }).root.servers).toEqual([{ url: '/v1' }]);
  });

  it('says the schemes no request is sent over', () => {
    const { root, left } = upgradedWith({}, { host: 'api.openheaders.io', schemes: ['wss', 'https'] });
    expect(root.servers).toEqual([{ url: 'https://api.openheaders.io' }]);
    expect(left).toEqual([{ kind: 'socket-schemes', at: ['schemes'], schemes: ['wss'] }]);
  });

  it('keeps the reusable parts under `components`, each kind by its newer name, where the first stood', () => {
    const { root } = upgradedWith(
      {},
      {
        definitions: { Note: { type: 'object' } },
        parameters: { traceId: { name: 'X-Trace-Id', in: 'header', type: 'string' } },
        responses: { Failure: { description: 'Wrong', schema: { $ref: '#/definitions/Note' } } },
        securityDefinitions: { basic: { type: 'basic' } },
      },
    );
    expect(Object.keys(root)).toEqual(['openapi', 'info', 'components', 'paths']);
    expect(root.components).toEqual({
      schemas: { Note: { type: 'object' } },
      parameters: { traceId: { name: 'X-Trace-Id', in: 'header', schema: { type: 'string' } } },
      responses: {
        Failure: { description: 'Wrong', content: { '*/*': { schema: { $ref: '#/components/schemas/Note' } } } },
      },
      securitySchemes: { basic: { type: 'http', scheme: 'basic' } },
    });
  });

  it('writes a scheme of OAuth 2.0 with its one flow under the flow’s newer name', () => {
    const { root } = upgradedWith(
      {},
      {
        securityDefinitions: {
          oauth: {
            type: 'oauth2',
            flow: 'accessCode',
            authorizationUrl: 'https://auth.openheaders.io/authorize',
            tokenUrl: 'https://auth.openheaders.io/token',
            scopes: { read: 'Read notes' },
          },
        },
      },
    );
    expect(root.components).toEqual({
      securitySchemes: {
        oauth: {
          type: 'oauth2',
          flows: {
            authorizationCode: {
              authorizationUrl: 'https://auth.openheaders.io/authorize',
              tokenUrl: 'https://auth.openheaders.io/token',
              scopes: { read: 'Read notes' },
            },
          },
        },
      },
    });
  });
});

describe('a parameter of an upgraded document', () => {
  it('says its type under `schema`, where its first word of a type stood', () => {
    const { operation } = upgradedWith({
      parameters: [
        { name: 'limit', in: 'query', type: 'integer', format: 'int32', description: 'How many', maximum: 100 },
      ],
    });
    expect(operation.parameters).toEqual([
      {
        name: 'limit',
        in: 'query',
        schema: { type: 'integer', format: 'int32', maximum: 100 },
        description: 'How many',
      },
    ]);
    expect(Object.keys((operation.parameters as Record<string, unknown>[])[0])).toEqual([
      'name',
      'in',
      'schema',
      'description',
    ]);
  });

  it('writes a query’s list out as the text has it', () => {
    const list = (more: Record<string, unknown>) => ({
      name: 'label',
      in: 'query',
      type: 'array',
      items: { type: 'string' },
      ...more,
    });
    const schema = { type: 'array', items: { type: 'string' } };
    const { operation, left } = upgradedWith({
      parameters: [
        list({}),
        list({ name: 'a', collectionFormat: 'csv' }),
        list({ name: 'b', collectionFormat: 'multi' }),
        list({ name: 'c', collectionFormat: 'ssv' }),
        list({ name: 'd', collectionFormat: 'pipes' }),
        list({ name: 'e', collectionFormat: 'tsv' }),
      ],
    });
    expect(operation.parameters).toEqual([
      { name: 'label', in: 'query', schema, explode: false },
      { name: 'a', in: 'query', schema, explode: false },
      { name: 'b', in: 'query', schema },
      { name: 'c', in: 'query', schema, style: 'spaceDelimited' },
      { name: 'd', in: 'query', schema, style: 'pipeDelimited' },
      { name: 'e', in: 'query', schema },
    ]);
    expect(left).toEqual([
      { kind: 'list-format', at: ['paths', '/notes', 'post', 'parameters', '5', 'collectionFormat'], format: 'tsv' },
    ]);
  });

  it('says nothing of a list a path or a header joins by commas, and says any other way of theirs', () => {
    const { operation, left } = upgradedWith({
      parameters: [
        { name: 'ids', in: 'path', required: true, type: 'array', items: { type: 'string' } },
        { name: 'X-Ids', in: 'header', type: 'array', items: { type: 'string' }, collectionFormat: 'pipes' },
      ],
    });
    expect(operation.parameters).toEqual([
      { name: 'ids', in: 'path', required: true, schema: { type: 'array', items: { type: 'string' } } },
      { name: 'X-Ids', in: 'header', schema: { type: 'array', items: { type: 'string' } } },
    ]);
    expect(left).toEqual([
      { kind: 'list-format', at: ['paths', '/notes', 'post', 'parameters', '1', 'collectionFormat'], format: 'pipes' },
    ]);
  });

  it('leaves out how a list inside a list is written out, and says it', () => {
    const { operation, left } = upgradedWith({
      parameters: [
        {
          name: 'grid',
          in: 'query',
          type: 'array',
          collectionFormat: 'multi',
          items: { type: 'array', collectionFormat: 'pipes', items: { type: 'string' } },
        },
      ],
    });
    expect(operation.parameters).toEqual([
      { name: 'grid', in: 'query', schema: { type: 'array', items: { type: 'array', items: { type: 'string' } } } },
    ]);
    expect(left).toEqual([
      {
        kind: 'list-format',
        at: ['paths', '/notes', 'post', 'parameters', '0', 'items', 'collectionFormat'],
        format: 'pipes',
      },
    ]);
  });

  it('keeps an empty value allowed on a query’s parameter', () => {
    const { operation, left } = upgradedWith({
      parameters: [{ name: 'flag', in: 'query', type: 'string', allowEmptyValue: true }],
    });
    expect(operation.parameters).toEqual([
      { name: 'flag', in: 'query', schema: { type: 'string' }, allowEmptyValue: true },
    ]);
    expect(left).toEqual([]);
  });

  it('leads a reference to a reusable parameter to where a newer text keeps it', () => {
    const { operation } = upgradedWith(
      { parameters: [{ $ref: '#/parameters/traceId' }] },
      { parameters: { traceId: { name: 'X-Trace-Id', in: 'header', type: 'string' } } },
    );
    expect(operation.parameters).toEqual([{ $ref: '#/components/parameters/traceId' }]);
  });

  it('upgrades the parameters a path item shares', () => {
    const upgrade = openApiUpgraded(
      {
        swagger: '2.0',
        paths: { '/notes/{id}': { parameters: [{ name: 'id', in: 'path', required: true, type: 'string' }] } },
      },
      V2,
    );
    expect(upgrade?.root.paths).toEqual({
      '/notes/{id}': { parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }] },
    });
  });
});

describe('the body of an upgraded operation', () => {
  it('is a whole body under each content type the operation lists, after its parameters', () => {
    const { operation, left } = upgradedWith({
      consumes: ['application/json', 'application/xml'],
      parameters: [
        { name: 'trace', in: 'query', type: 'string' },
        {
          name: 'note',
          in: 'body',
          required: true,
          description: 'The note',
          schema: { $ref: '#/definitions/NewNote' },
        },
      ],
      responses: { '201': { description: 'Written' } },
    });
    expect(Object.keys(operation)).toEqual(['parameters', 'requestBody', 'responses']);
    expect(operation.parameters).toEqual([{ name: 'trace', in: 'query', schema: { type: 'string' } }]);
    expect(operation.requestBody).toEqual({
      description: 'The note',
      required: true,
      content: {
        'application/json': { schema: { $ref: '#/components/schemas/NewNote' } },
        'application/xml': { schema: { $ref: '#/components/schemas/NewNote' } },
      },
    });
    expect(left).toEqual([
      { kind: 'body-name', at: ['paths', '/notes', 'post', 'parameters', '1', 'name'], name: 'note' },
    ]);
  });

  it('stands where the parameters stood for an operation that takes no other, under the document’s content types', () => {
    const { operation } = upgradedWith(
      { summary: 'Write', parameters: [{ name: 'note', in: 'body', schema: { type: 'object' } }], responses: {} },
      { consumes: ['text/plain'] },
    );
    expect(Object.keys(operation)).toEqual(['summary', 'requestBody', 'responses']);
    expect(operation.requestBody).toEqual({ content: { 'text/plain': { schema: { type: 'object' } } } });
  });

  it('is JSON where no content type is listed', () => {
    const { operation } = upgradedWith({ parameters: [{ name: 'note', in: 'body', schema: { type: 'object' } }] });
    expect(operation.requestBody).toEqual({ content: { 'application/json': { schema: { type: 'object' } } } });
  });

  it('is a form of the fields the operation lists, a file a text of bytes, a list written out as the text has it', () => {
    const { operation, left } = upgradedWith({
      consumes: ['multipart/form-data'],
      parameters: [
        { name: 'title', in: 'formData', type: 'string', allowEmptyValue: true },
        { name: 'file', in: 'formData', required: true, type: 'file' },
        { name: 'labels', in: 'formData', type: 'array', items: { type: 'string' } },
      ],
    });
    expect(operation.parameters).toBeUndefined();
    expect(operation.requestBody).toEqual({
      content: {
        'multipart/form-data': {
          schema: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              file: { type: 'string', format: 'binary' },
              labels: { type: 'array', items: { type: 'string' } },
            },
            required: ['file'],
          },
          encoding: { labels: { explode: false } },
        },
      },
    });
    expect(left).toEqual([
      { kind: 'empty-value', at: ['paths', '/notes', 'post', 'parameters', '0', 'allowEmptyValue'] },
    ]);
  });

  it('takes a body its path item shares, and one written as a reference to a reusable parameter', () => {
    const upgrade = openApiUpgraded(
      {
        swagger: '2.0',
        parameters: {
          note: { name: 'note', in: 'body', schema: { type: 'object' } },
          spare: { name: 'spare', in: 'body', schema: { type: 'string' } },
        },
        paths: {
          '/notes': { parameters: [{ $ref: '#/parameters/note' }], post: { responses: {} }, get: { responses: {} } },
        },
      },
      V2,
    );
    const body = { content: { 'application/json': { schema: { type: 'object' } } } };
    expect(upgrade?.root.paths).toEqual({
      '/notes': { post: { requestBody: body, responses: {} }, get: { requestBody: body, responses: {} } },
    });
    expect(upgrade?.root.components).toBeUndefined();
    expect(upgrade?.left).toEqual([
      { kind: 'body-name', at: ['parameters', 'note', 'name'], name: 'note' },
      { kind: 'unused-body', at: ['parameters', 'spare'] },
    ]);
  });

  it('says a list of content types an operation writes with no body to stand over', () => {
    const { operation, left } = upgradedWith({
      consumes: ['application/json'],
      produces: ['application/json'],
      responses: {},
    });
    expect(operation).toEqual({ responses: {} });
    expect(left).toEqual([
      { kind: 'content-types', at: ['paths', '/notes', 'post', 'consumes'], keyword: 'consumes' },
      { kind: 'content-types', at: ['paths', '/notes', 'post', 'produces'], keyword: 'produces' },
    ]);
  });
});

describe('a response of an upgraded operation', () => {
  it('says its schema under each content type it comes in, with the example it gives for each', () => {
    const { operation, left } = upgradedWith({
      produces: ['application/json', 'application/xml'],
      responses: {
        '200': {
          description: 'The notes',
          schema: { type: 'array', items: { $ref: '#/definitions/Note' } },
          headers: { 'X-Total': { type: 'integer', description: 'How many' } },
          examples: { 'application/json': [{ id: 'n1' }] },
        },
        default: { $ref: '#/responses/Failure' },
        '204': { description: 'Removed' },
      },
    });
    const schema = { type: 'array', items: { $ref: '#/components/schemas/Note' } };
    expect(operation.responses).toEqual({
      '200': {
        description: 'The notes',
        headers: { 'X-Total': { schema: { type: 'integer' }, description: 'How many' } },
        content: { 'application/json': { schema, example: [{ id: 'n1' }] }, 'application/xml': { schema } },
      },
      default: { $ref: '#/components/responses/Failure' },
      '204': { description: 'Removed' },
    });
    expect(left).toEqual([]);
  });

  it('is a text of bytes where it is a file', () => {
    const { operation } = upgradedWith({
      produces: ['application/pdf'],
      responses: { '200': { description: 'The file', schema: { type: 'file' } } },
    });
    expect(operation.responses).toEqual({
      '200': {
        description: 'The file',
        content: { 'application/pdf': { schema: { type: 'string', format: 'binary' } } },
      },
    });
  });
});

describe('where an upgraded operation is called', () => {
  const root = { host: 'api.openheaders.io', schemes: ['https', 'http'] };

  it('is a server of its own for schemes of its own that are not the document’s', () => {
    const { operation } = upgradedWith({ summary: 'Attach', schemes: ['https'], responses: {} }, root);
    expect(Object.keys(operation)).toEqual(['summary', 'servers', 'responses']);
    expect(operation.servers).toEqual([{ url: 'https://api.openheaders.io' }]);
  });

  it('is the document’s for schemes of its own that say the same', () => {
    const { operation, left } = upgradedWith({ schemes: ['https', 'http'], responses: {} }, root);
    expect(operation).toEqual({ responses: {} });
    expect(left).toEqual([]);
  });
});

describe('a schema of an upgraded document', () => {
  it('says its discriminator as an object, and a bound not itself allowed as the bound’s own number', () => {
    const { root } = upgradedWith(
      {},
      {
        definitions: {
          Note: {
            type: 'object',
            discriminator: 'kind',
            properties: {
              size: { type: 'integer', minimum: 0, exclusiveMinimum: true, maximum: 10, exclusiveMaximum: false },
              next: { $ref: '#/definitions/Note' },
            },
            allOf: [{ $ref: '#/definitions/Base' }],
            additionalProperties: { $ref: '#/definitions/Base' },
          },
        },
      },
    );
    expect(root.components).toEqual({
      schemas: {
        Note: {
          type: 'object',
          discriminator: { propertyName: 'kind' },
          properties: {
            size: { type: 'integer', exclusiveMinimum: 0, maximum: 10 },
            next: { $ref: '#/components/schemas/Note' },
          },
          allOf: [{ $ref: '#/components/schemas/Base' }],
          additionalProperties: { $ref: '#/components/schemas/Base' },
        },
      },
    });
  });

  it('is the same value where it changes nothing', () => {
    const plain = { type: 'object', properties: { text: { type: 'string', example: 'milk' } } };
    const info = { title: 'Notes' };
    const upgrade = openApiUpgraded({ swagger: '2.0', info, definitions: { Plain: plain }, paths: {} }, V2);
    const components = upgrade?.root.components as { schemas: Record<string, unknown> };
    expect(components.schemas.Plain).toBe(plain);
    expect(upgrade?.root.info).toBe(info);
  });
});
