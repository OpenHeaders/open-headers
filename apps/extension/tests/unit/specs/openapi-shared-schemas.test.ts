/**
 * What OpenAPI says of a schema a part writes in place being written as
 * a reference to a reusable one.
 *
 * Pins the contract: a part's own schema is the one a parameter or a
 * header says, those a content type says its body by — the whole
 * body's, and each item's of a body that is a sequence — and the one a
 * response says of itself, wherever the format's way leads to that
 * part; a schema written inside a schema, a reusable schema itself and
 * the items a parameter says its type by are none. A reusable schema
 * goes by the letters the format allows a component, its reference is
 * a pointer to where a text keeps its reusable schemas, by the version
 * it declares, and one made of a schema says under its name what the
 * schema said, as the text wrote it.
 */

import { openApiPartsKeptOf } from '@openheaders/ui/workbench/components/specs/openapi-parts';
import {
  openApiReusableSchemas,
  openApiSchemaMadeSnippet,
  openApiSchemaNameFits,
  openApiSchemaReference,
  openApiSharedSchemaAt,
  openApiSharedSnippet,
} from '@openheaders/ui/workbench/components/specs/openapi-shared-schemas';
import { describe, expect, it } from 'vitest';

const OK = ['paths', '/notes', 'get', 'responses', '200'];

describe('a part’s own schema', () => {
  it.each([
    ['a body’s under a content type of a response', [...OK, 'content', 'text/csv', 'schema']],
    [
      'a body’s under a content type of a request',
      ['paths', '/notes', 'post', 'requestBody', 'content', 'a/b', 'schema'],
    ],
    ['a parameter’s of an operation', ['paths', '/notes', 'get', 'parameters', '1', 'schema']],
    ['a parameter’s of a path', ['paths', '/notes', 'parameters', '0', 'schema']],
    ['a header’s of a response', [...OK, 'headers', 'X-Total', 'schema']],
    ['a reusable parameter’s', ['components', 'parameters', 'limit', 'schema']],
    ['a reusable header’s', ['components', 'headers', 'RateLimitRemaining', 'schema']],
    ['a body’s of a reusable response', ['components', 'responses', 'NotFound', 'content', 'a/b', 'schema']],
    ['a body’s of a webhook', ['webhooks', 'noteChanged', 'post', 'requestBody', 'content', 'a/b', 'schema']],
    ['each item’s of a body that is a sequence', [...OK, 'content', 'application/jsonl', 'itemSchema']],
    ['a response’s own', [...OK, 'schema']],
    ['a reusable response’s own, kept at the text’s root', ['responses', 'NotFound', 'schema']],
  ])('is %s', (_what, at) => {
    expect(openApiSharedSchemaAt(at)).toBe(true);
  });

  it.each([
    ['a reusable schema itself', ['components', 'schemas', 'Note']],
    ['a property of a reusable schema', ['components', 'schemas', 'Note', 'properties', 'id']],
    ['a property a schema names "schema"', ['components', 'schemas', 'Note', 'properties', 'schema']],
    ['a property of a body’s schema', [...OK, 'content', 'text/csv', 'schema', 'properties', 'id']],
    ['an array’s items in a body’s schema', [...OK, 'content', 'text/csv', 'schema', 'items']],
    ['a property of each item’s schema', [...OK, 'content', 'a/b', 'itemSchema', 'properties', 'id']],
    ['a key "itemSchema" under a parameter', ['components', 'parameters', 'limit', 'itemSchema']],
    ['the items a parameter says its type by', ['paths', '/notes', 'get', 'parameters', '1', 'items']],
    ['the items a header says its type by', [...OK, 'headers', 'X-Total', 'items']],
    ['a content type', [...OK, 'content', 'text/csv']],
    ['a response', OK],
    ['a key "schema" on no way of the format', ['info', 'schema']],
    ['a key "schema" inside an example’s data', [...OK, 'content', 'a/b', 'examples', 'one', 'value', 'schema']],
    ['no place', []],
  ])('is not %s', (_what, at) => {
    expect(openApiSharedSchemaAt(at)).toBe(false);
  });
});

describe('the name a reusable schema goes by', () => {
  it('is of letters, digits, a dot, a hyphen and an underscore', () => {
    for (const name of ['Note', 'note_page', 'Note-2', 'v1.Note', '2024']) {
      expect(openApiSchemaNameFits(name)).toBe(true);
    }
    for (const name of ['', 'Note Page', 'Note/Page', 'Nöte', 'Note#', ' Note']) {
      expect(openApiSchemaNameFits(name)).toBe(false);
    }
  });

  it('is pointed to where the text keeps its reusable schemas, by the version it declares', () => {
    const newer = openApiReusableSchemas(openApiPartsKeptOf('openapi: 3.1.0\n'));
    expect(newer).toEqual(['components', 'schemas']);
    expect(openApiSchemaReference(newer, 'NotePage')).toBe('#/components/schemas/NotePage');
    const older = openApiReusableSchemas(openApiPartsKeptOf("swagger: '2.0'\n"));
    expect(older).toEqual(['definitions']);
    expect(openApiSchemaReference(older, 'NotePage')).toBe('#/definitions/NotePage');
    expect(openApiReusableSchemas(openApiPartsKeptOf('info: {}\n'))).toEqual(['components', 'schemas']);
  });
});

describe('what the text writes for a schema shared', () => {
  it('writes the reference under the keyword the schema is said under, in quotes, and selects it', () => {
    expect(openApiSharedSnippet('schema', 'Note', ['components', 'schemas'])).toEqual({
      lines: ['schema:', "  $ref: '#/components/schemas/Note'"],
      token: "'#/components/schemas/Note'",
    });
    expect(openApiSharedSnippet('itemSchema', 'Note', ['components', 'schemas']).lines).toEqual([
      'itemSchema:',
      "  $ref: '#/components/schemas/Note'",
    ]);
    expect(openApiSharedSnippet('schema', 'Note', ['definitions']).lines).toEqual([
      'schema:',
      "  $ref: '#/definitions/Note'",
    ]);
  });

  it('writes a schema made reusable under its name, saying what it said as the text wrote it', () => {
    expect(
      openApiSchemaMadeSnippet('NotesCsv', [':', '  type: string', '  # as exported', '', '  maxLength: 10']),
    ).toEqual({
      lines: ['NotesCsv:', '  type: string', '  # as exported', '', '  maxLength: 10'],
      token: 'NotesCsv',
    });
    // What followed the key on its own line follows the name.
    expect(openApiSchemaMadeSnippet('Csv', [': { type: string }']).lines).toEqual(['Csv: { type: string }']);
    // A name the syntax would read as no text is quoted.
    expect(openApiSchemaMadeSnippet('2024', [':', '  type: string'])).toEqual({
      lines: ["'2024':", '  type: string'],
      token: "'2024'",
    });
  });
});
