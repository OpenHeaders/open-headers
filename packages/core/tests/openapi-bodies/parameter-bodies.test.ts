/**
 * What a call carries, as a 2.0 text says it: a body among its
 * operation's parameters, the content types listed beside it, a
 * parameter's type said of itself, a response's schema and examples
 * said of itself. Each is given in the form every newer text writes it
 * in. What the parameters say of a body that the format has them not
 * is said as a fault.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_BODY_RULE,
  openApiBodyParameter,
  openApiBodyRule,
  openApiContentTypesListed,
  openApiParameterBody,
  openApiParameterBodyFaults,
  openApiResponseContent,
  openApiTypeSaid,
  openApiValueSchema,
} from '../../src/openapi-bodies';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

const rule20 = openApiBodyRule(v(2, 0));
const rule31 = openApiBodyRule(v(3, 1));

const NOTE = { $ref: '#/definitions/Note' };

describe('how an operation says its body, by version', () => {
  it('is among its parameters before 3.0 alone', () => {
    expect(rule20.byParameters).toBe(true);
    for (const version of [v(3, 0), v(3, 1), v(3, null), v(3, 2), v(4, 0)]) {
      expect(openApiBodyRule(version).byParameters).toBe(false);
    }
    expect(OPENAPI_NEWEST_BODY_RULE.byParameters).toBe(false);
  });

  it('has a 2.0 text say none of what a 3.2 text says more', () => {
    expect(rule20).toMatchObject({ exampleWays: false, sequences: false, wholeQuery: false, reusableContent: false });
  });
});

describe('a parameter that is of its call’s body', () => {
  it('is the whole of it, or a field of its form, in a text whose bodies are said so', () => {
    expect(openApiBodyParameter(rule20, { name: 'note', in: 'body' })).toBe('whole');
    expect(openApiBodyParameter(rule20, { name: 'title', in: 'formData' })).toBe('field');
    expect(openApiBodyParameter(rule20, { name: 'limit', in: 'query' })).toBeNull();
    expect(openApiBodyParameter(rule20, null)).toBeNull();
  });

  it('is none in a newer text, whatever place it says', () => {
    expect(openApiBodyParameter(rule31, { name: 'note', in: 'body' })).toBeNull();
    expect(openApiBodyParameter(rule31, { name: 'title', in: 'formData' })).toBeNull();
  });
});

describe('the content types listed beside a body', () => {
  it('is the operation’s own list wherever it writes one, an empty one too', () => {
    expect(openApiContentTypesListed(['application/xml'], ['application/json'])).toEqual(['application/xml']);
    expect(openApiContentTypesListed([], ['application/json'])).toEqual([]);
  });

  it('is the document’s where the operation writes none', () => {
    expect(openApiContentTypesListed(undefined, ['application/json', 'text/plain'])).toEqual([
      'application/json',
      'text/plain',
    ]);
    expect(openApiContentTypesListed('application/xml', ['application/json'])).toEqual(['application/json']);
    expect(openApiContentTypesListed(undefined, undefined)).toEqual([]);
  });

  it('lists a type once, and nothing that is no type', () => {
    expect(openApiContentTypesListed(['application/json', 7, '', 'application/json'], undefined)).toEqual([
      'application/json',
    ]);
  });
});

describe('the schema a parameter or a header says its value by', () => {
  it('is what it says of itself in a text whose parameters say their type so', () => {
    expect(
      openApiValueSchema(rule20, {
        name: 'limit',
        in: 'query',
        description: 'How many',
        required: false,
        type: 'integer',
        format: 'int32',
        default: 20,
        maximum: 100,
      }),
    ).toEqual({ type: 'integer', format: 'int32', default: 20, maximum: 100 });
    expect(
      openApiValueSchema(rule20, { name: 'label', in: 'query', type: 'array', items: { type: 'string' } }),
    ).toEqual({ type: 'array', items: { type: 'string' } });
  });

  it('has a file be a text of bytes', () => {
    expect(openApiValueSchema(rule20, { name: 'file', in: 'formData', type: 'file' })).toEqual({
      type: 'string',
      format: 'binary',
    });
  });

  it('is none for one that says no type of itself, whatever it writes under `schema`', () => {
    expect(openApiValueSchema(rule20, { name: 'note', in: 'body', schema: NOTE })).toBeUndefined();
    expect(openApiValueSchema(rule20, 'limit')).toBeUndefined();
  });

  it('is what it writes under `schema` in a newer text, whatever it says of itself', () => {
    expect(
      openApiValueSchema(rule31, { name: 'limit', in: 'query', type: 'integer', schema: { type: 'string' } }),
    ).toEqual({ type: 'string' });
    expect(openApiValueSchema(rule31, { name: 'limit', in: 'query', type: 'integer' })).toBeUndefined();
  });
});

describe('what a parameter or a header says its type by, as written', () => {
  it('is each keyword of a type it writes, and nothing else it says', () => {
    expect(
      openApiTypeSaid(rule20, {
        name: 'label',
        in: 'query',
        description: 'Labels',
        required: true,
        type: 'array',
        items: { type: 'string' },
        collectionFormat: 'multi',
      }),
    ).toEqual({ type: 'array', items: { type: 'string' } });
  });

  it('keeps a file the word the text has for one', () => {
    expect(openApiTypeSaid(rule20, { name: 'file', in: 'formData', type: 'file' })).toEqual({ type: 'file' });
  });

  it('is none for one that says no type of itself, and in a newer text', () => {
    expect(openApiTypeSaid(rule20, { name: 'note', in: 'body', schema: NOTE })).toBeUndefined();
    expect(openApiTypeSaid(rule20, 'limit')).toBeUndefined();
    expect(openApiTypeSaid(rule31, { name: 'limit', in: 'query', type: 'integer' })).toBeUndefined();
  });
});

describe('the body an operation says among its parameters', () => {
  it('is the parameter that is the whole of it, under each content type listed', () => {
    const body = openApiParameterBody(
      [
        { name: 'id', in: 'path', required: true, type: 'string' },
        { name: 'note', in: 'body', required: true, description: 'The note', schema: NOTE },
      ],
      ['application/json', 'application/xml'],
    );
    expect(body).toEqual({
      said: {
        description: 'The note',
        required: true,
        content: { 'application/json': { schema: NOTE }, 'application/xml': { schema: NOTE } },
      },
      name: 'note',
      typesListed: true,
    });
  });

  it('is read as JSON where no content type is listed, and says so', () => {
    const body = openApiParameterBody([{ name: 'note', in: 'body', schema: NOTE }], []);
    expect(body?.said).toEqual({ content: { 'application/json': { schema: NOTE } } });
    expect(body?.typesListed).toBe(false);
  });

  it('is the fields of a form, each a property of one object, under the form types listed', () => {
    const body = openApiParameterBody(
      [
        { name: 'user', in: 'formData', required: true, type: 'string' },
        { name: 'remember', in: 'formData', type: 'boolean', default: true },
        { name: 'limit', in: 'query', type: 'integer' },
      ],
      ['application/x-www-form-urlencoded', 'application/json'],
    );
    expect(body).toEqual({
      said: {
        content: {
          'application/x-www-form-urlencoded': {
            schema: {
              type: 'object',
              properties: { user: { type: 'string' }, remember: { type: 'boolean', default: true } },
              required: ['user'],
            },
          },
        },
      },
      typesListed: true,
    });
  });

  it('is a form in parts where a field is a file and no form type is listed', () => {
    const body = openApiParameterBody(
      [
        { name: 'title', in: 'formData', type: 'string' },
        { name: 'file', in: 'formData', type: 'file' },
      ],
      ['application/json'],
    );
    expect(body?.typesListed).toBe(false);
    expect(body?.said).toEqual({
      content: {
        'multipart/form-data': {
          schema: {
            type: 'object',
            properties: { title: { type: 'string' }, file: { type: 'string', format: 'binary' } },
          },
        },
      },
    });
  });

  it('is a plain form where no field is a file and no form type is listed', () => {
    const body = openApiParameterBody([{ name: 'user', in: 'formData', type: 'string' }], []);
    expect(Object.keys(body?.said.content ?? {})).toEqual(['application/x-www-form-urlencoded']);
  });

  it('is the first whole body where the list says more than one way', () => {
    const body = openApiParameterBody(
      [
        { name: 'title', in: 'formData', type: 'string' },
        { name: 'first', in: 'body', schema: NOTE },
        { name: 'second', in: 'body', schema: { type: 'string' } },
      ],
      ['application/json'],
    );
    expect(body?.name).toBe('first');
    expect(body?.said).toEqual({ content: { 'application/json': { schema: NOTE } } });
  });

  it('is none where no parameter is of a body', () => {
    expect(
      openApiParameterBody([{ name: 'limit', in: 'query', type: 'integer' }, null, 'x'], ['application/json']),
    ).toBe(undefined);
    expect(openApiParameterBody([], [])).toBeUndefined();
  });
});

describe('what a response carries under each content type', () => {
  it('is its schema under every type its operation’s responses come in, with the example it gives for each', () => {
    expect(
      openApiResponseContent(
        rule20,
        { description: 'The notes', schema: NOTE, examples: { 'application/json': { id: 'n1' } } },
        ['application/json', 'application/xml'],
      ),
    ).toEqual({
      'application/json': { schema: NOTE, example: { id: 'n1' } },
      'application/xml': { schema: NOTE },
    });
  });

  it('comes in the type of an example too, where that is not listed', () => {
    expect(
      openApiResponseContent(rule20, { schema: NOTE, examples: { 'text/plain': 'n1' } }, ['application/json']),
    ).toEqual({ 'application/json': { schema: NOTE }, 'text/plain': { schema: NOTE, example: 'n1' } });
  });

  it('comes in any type where nothing lists one', () => {
    expect(openApiResponseContent(rule20, { schema: NOTE }, [])).toEqual({ '*/*': { schema: NOTE } });
  });

  it('carries nothing where it says no schema, but what its examples show', () => {
    expect(openApiResponseContent(rule20, { description: 'Removed' }, ['application/json'])).toEqual({});
    expect(
      openApiResponseContent(rule20, { description: 'Text', examples: { 'text/plain': 'ok' } }, ['application/json']),
    ).toEqual({ 'text/plain': { example: 'ok' } });
  });

  it('is what it writes under `content` in a newer text, whatever it says of itself', () => {
    const content = { 'application/json': { schema: { type: 'string' } } };
    expect(openApiResponseContent(rule31, { content, schema: NOTE }, ['application/xml'])).toEqual(content);
    expect(openApiResponseContent(rule31, { schema: NOTE }, ['application/xml'])).toEqual({});
    expect(openApiResponseContent(rule31, null, [])).toEqual({});
  });
});

describe('what a list of parameters says of a body that the format has it not', () => {
  it('says a second whole body, where it stands', () => {
    expect(
      openApiParameterBodyFaults(rule20, [
        { name: 'first', in: 'body', schema: NOTE },
        { name: 'limit', in: 'query', type: 'integer' },
        { name: 'second', in: 'body', schema: NOTE },
      ]),
    ).toEqual([{ kind: 'more-than-one', at: 2, name: 'second' }]);
  });

  it('says a whole body beside the fields of a form', () => {
    expect(
      openApiParameterBodyFaults(rule20, [
        { name: 'title', in: 'formData', type: 'string' },
        { name: 'note', in: 'body', schema: NOTE },
        { name: 'file', in: 'formData', type: 'file' },
      ]),
    ).toEqual([{ kind: 'beside-form', at: 1, name: 'note', fields: ['title', 'file'] }]);
  });

  it('counts what the path item shares, less what the list says again by name and place', () => {
    const shared = [
      { name: 'note', in: 'body', schema: NOTE },
      { name: 'title', in: 'formData', type: 'string' },
    ];
    expect(openApiParameterBodyFaults(rule20, [{ name: 'other', in: 'body', schema: NOTE }], shared)).toEqual([
      { kind: 'more-than-one', at: 0, name: 'other' },
      { kind: 'beside-form', at: 0, name: 'other', fields: ['title'] },
    ]);
    expect(
      openApiParameterBodyFaults(rule20, [{ name: 'note', in: 'body', schema: { type: 'string' } }], [shared[0]]),
    ).toEqual([]);
  });

  it('says a whole body the path item shares where the list writes the fields beside it', () => {
    expect(
      openApiParameterBodyFaults(
        rule20,
        [{ name: 'title', in: 'formData', type: 'string' }],
        [{ name: 'note', in: 'body', schema: NOTE }],
      ),
    ).toEqual([{ kind: 'beside-form', name: 'note', fields: ['title'] }]);
  });

  it('says nothing of one whole body, of a form alone, or of an item that leads nowhere', () => {
    expect(openApiParameterBodyFaults(rule20, [{ name: 'note', in: 'body', schema: NOTE }, undefined])).toEqual([]);
    expect(
      openApiParameterBodyFaults(rule20, [
        { name: 'user', in: 'formData', type: 'string' },
        { name: 'password', in: 'formData', type: 'string' },
      ]),
    ).toEqual([]);
  });

  it('says nothing in a newer text', () => {
    expect(
      openApiParameterBodyFaults(rule31, [
        { name: 'first', in: 'body' },
        { name: 'second', in: 'body' },
      ]),
    ).toEqual([]);
  });
});
