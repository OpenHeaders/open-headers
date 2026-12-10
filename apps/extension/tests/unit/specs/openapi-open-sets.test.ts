/**
 * The open sets of an OpenAPI text — the places whose value is one of a
 * set the format leaves open, and the members of each that are known.
 *
 * Pins the contract: a schema's format is one of the formats, wherever
 * a schema is written — a reusable one, a parameter's, a header's, a
 * body's under a content type, and any written inside one; no other
 * place is of a set, a keyword `format` under anything else least of
 * all. The known members go by the type the schema says: the ones named
 * for an integer, for a number and for a string, those of each type of
 * a list, and those of every type where the schema says none — the same
 * in every version's text — with what the text's schemas say for the
 * same type, each once, in an order that puts a text before every
 * longer one that starts with it. What More fields writes is among them
 * whatever the text says. A name is of a set too where it is the content
 * type a body is written under — a response's, a request body's, a
 * header's — and of none anywhere else: the members known are the ones
 * a body is likeliest to come in and every content type the text writes
 * a body under, each once, in the same order.
 */

import { openApiKnownAt, openApiKnownNamesAt } from '@openheaders/ui/workbench/components/specs/openapi-open-sets';
import { openApiSchemaKeywords } from '@openheaders/ui/workbench/components/specs/openapi-schemas';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function readingOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the text has no outline');
  const { document } = readSpecCardSource(text, 'openapi-3.1', groups);
  if (document?.format !== 'openapi') throw new Error('the text has no reader');
  return document.reading;
}

const knownAt = (text: string, ...at: string[]): readonly string[] | null => openApiKnownAt(readingOf(text), at);

const namesAt = (text: string, ...at: string[]): readonly string[] | null => openApiKnownNamesAt(readingOf(text), at);

/** The content types a body is likeliest to come in, in the order the members stand in. */
const CONTENT_TYPES = [
  'application/json',
  'application/octet-stream',
  'application/x-www-form-urlencoded',
  'application/xml',
  'multipart/form-data',
  'text/plain',
];

/** The formats named for a string, in the order the members stand in. */
const STRING = [
  'binary',
  'byte',
  'date',
  'date-time',
  'duration',
  'email',
  'hostname',
  'idn-email',
  'idn-hostname',
  'ipv4',
  'ipv6',
  'iri',
  'iri-reference',
  'json-pointer',
  'password',
  'regex',
  'relative-json-pointer',
  'time',
  'uri',
  'uri-reference',
  'uri-template',
  'uuid',
];
const INTEGER = ['int32', 'int64'];
const NUMBER = ['double', 'float'];

/** A text whose one reusable schema is written with these lines. */
const one = (lines: string[], version = '3.1.0'): string =>
  [
    `openapi: ${version}`,
    'info:',
    '  title: One',
    '  version: 1.0.0',
    'paths: {}',
    'components:',
    '  schemas:',
    '    One:',
    ...lines.map((line) => `      ${line}`),
    '',
  ].join('\n');
const ONE = ['components', 'schemas', 'One'];

/** A text that says a format at every place a schema is written, and under what is no schema. */
const PLACES = [
  'openapi: 3.1.0',
  'info:',
  '  title: Places',
  '  version: 1.0.0',
  '  format: x-info',
  'paths:',
  '  /notes:',
  '    get:',
  '      format: x-operation',
  '      parameters:',
  '        - name: since',
  '          in: query',
  '          format: x-parameter',
  '          schema:',
  '            type: string',
  '            format: date-time',
  '      responses:',
  "        '200':",
  '          description: OK',
  '          headers:',
  '            X-Count:',
  '              format: x-header',
  '              schema:',
  '                type: integer',
  '                format: x-count',
  '          content:',
  '            application/json:',
  '              format: x-content',
  '              schema:',
  '                type: object',
  '                format: x-object',
  '                properties:',
  '                  format:',
  '                    type: string',
  '                    format: x-slug',
  '                  total:',
  '                    type: number',
  '                    format: x-money',
  '                  either:',
  "                    type: [string, 'null']",
  '                    format: x-either',
  '                  loose:',
  '                    format: x-loose',
  '                  tags:',
  '                    type: array',
  '                    items:',
  '                      type: string',
  '                      format: x-tag',
  '              example:',
  '                format: x-example',
  'components:',
  '  schemas:',
  '    Note:',
  '      type: object',
  '      properties:',
  '        id:',
  '          type: string',
  '          format: x-ulid',
  '          default:',
  '            format: x-default',
  '        size:',
  '          type: integer',
  '          format: x-count',
  '',
].join('\n');
const GET = ['paths', '/notes', 'get'];
const BODY = [...GET, 'responses', '200', 'content', 'application/json', 'schema'];
/** What the text's schemas say for a string, in the order the members stand in. */
const SAID_FOR_A_STRING = ['x-either', 'x-slug', 'x-tag', 'x-ulid'];

describe('the known members of an open set, by where a value is written', () => {
  it('are the formats for a schema’s format, wherever a schema is written', () => {
    const string = [...STRING, ...SAID_FOR_A_STRING];
    expect(knownAt(PLACES, 'components', 'schemas', 'Note', 'properties', 'id', 'format')).toEqual(string);
    expect(knownAt(PLACES, ...GET, 'parameters', '0', 'schema', 'format')).toEqual(string);
    // A property that goes by the keyword's own name is a schema like any other.
    expect(knownAt(PLACES, ...BODY, 'properties', 'format', 'format')).toEqual(string);
    expect(knownAt(PLACES, ...BODY, 'properties', 'tags', 'items', 'format')).toEqual(string);
    const integer = [...INTEGER, 'x-count'];
    expect(knownAt(PLACES, ...GET, 'responses', '200', 'headers', 'X-Count', 'schema', 'format')).toEqual(integer);
    expect(knownAt(PLACES, 'components', 'schemas', 'Note', 'properties', 'size', 'format')).toEqual(integer);
    expect(knownAt(PLACES, ...BODY, 'properties', 'total', 'format')).toEqual([...NUMBER, 'x-money']);
  });

  it('are none for any other place', () => {
    const none: string[][] = [
      ['format'],
      ['info', 'format'],
      // The keyword under a part that is no schema.
      [...GET, 'format'],
      [...GET, 'parameters', '0', 'format'],
      [...GET, 'responses', '200', 'headers', 'X-Count', 'format'],
      [...GET, 'responses', '200', 'content', 'application/json', 'format'],
      // What an example and a default say is data, whatever its keys say.
      [...GET, 'responses', '200', 'content', 'application/json', 'example', 'format'],
      ['components', 'schemas', 'Note', 'properties', 'id', 'default', 'format'],
      // A property named as the keyword is a schema, not its format; another keyword of a schema is of no set.
      [...BODY, 'properties', 'format'],
      [...BODY, 'properties', 'format', 'type'],
      [...BODY, 'type'],
      // The sections of reusable parts are under `components` alone.
      ['schemas', 'Note', 'format'],
      ['components', 'schemas', 'format'],
    ];
    for (const at of none) expect(knownAt(PLACES, ...at), at.join('/')).toBeNull();
  });
});

describe('the formats that are known for a schema', () => {
  it('are the ones named for the type it says, where the text says no other', () => {
    expect(knownAt(one(['type: string', 'format: uuid']), ...ONE, 'format')).toEqual(STRING);
    expect(knownAt(one(['type: integer', 'format: int64']), ...ONE, 'format')).toEqual(INTEGER);
    expect(knownAt(one(['type: number', 'format: float']), ...ONE, 'format')).toEqual(NUMBER);
    // A type no format is named for knows what the text says alone.
    expect(knownAt(one(['type: boolean', 'format: x-flag']), ...ONE, 'format')).toEqual(['x-flag']);
  });

  it('are the same in every version’s text', () => {
    expect(knownAt(one(['type: string', 'format: byte'], '3.0.3'), ...ONE, 'format')).toEqual(STRING);
    expect(knownAt(one(['type: integer', 'format: int32'], '3.0.3'), ...ONE, 'format')).toEqual(INTEGER);
  });

  it('are those of each type of a list, and of every type where the schema says none', () => {
    const listed = knownAt(one(['type: [integer, string]', 'format: int64']), ...ONE, 'format');
    expect(listed).toEqual([...STRING, ...INTEGER].sort());
    expect(knownAt(one(["type: [number, 'null']", 'format: float']), ...ONE, 'format')).toEqual(NUMBER);
    const loose = knownAt(PLACES, ...BODY, 'properties', 'loose', 'format') ?? [];
    for (const member of [...STRING, ...INTEGER, ...NUMBER]) expect(loose, member).toContain(member);
    // What the text says for any type, its own among it.
    for (const member of ['x-loose', 'x-object', 'x-count', 'x-money', ...SAID_FOR_A_STRING]) {
      expect(loose, member).toContain(member);
    }
  });

  it('hold what the text’s schemas say for the same type, each once, and nothing said for another', () => {
    const string = knownAt(PLACES, ...BODY, 'properties', 'format', 'format') ?? [];
    // One the format names and the text says is listed once; what a list of types says is known for each.
    expect(string.filter((member) => member === 'date-time')).toHaveLength(1);
    expect(string).toContain('x-either');
    // An integer's, a number's, an object's and one that says no type are not a string's.
    for (const member of ['x-count', 'x-money', 'x-object', 'x-loose']) expect(string, member).not.toContain(member);
    // Said by two schemas, listed once.
    const integer = knownAt(PLACES, 'components', 'schemas', 'Note', 'properties', 'size', 'format') ?? [];
    expect(integer.filter((member) => member === 'x-count')).toHaveLength(1);
    // The same members whichever place of the type asks.
    expect(knownAt(PLACES, ...GET, 'parameters', '0', 'schema', 'format')).toEqual(string);
  });

  it('hold nothing said where no schema is written: under a part of another kind, in an example, in a default', () => {
    const every = [
      ...(knownAt(PLACES, ...BODY, 'properties', 'loose', 'format') ?? []),
      ...(knownAt(PLACES, ...BODY, 'properties', 'format', 'format') ?? []),
    ];
    for (const member of ['x-info', 'x-operation', 'x-parameter', 'x-header', 'x-content', 'x-example', 'x-default']) {
      expect(every, member).not.toContain(member);
    }
  });

  it('stand a text before every longer one that starts with it', () => {
    const text = one(['type: object', 'properties:', '  a:', '    type: string', '    format: date-t']);
    const known = knownAt(text, ...ONE, 'properties', 'a', 'format');
    if (known === null) throw new Error('the place is of no set');
    // What a typed text spells out is the first member that starts with it.
    for (const member of known) expect(known.find((other) => other.startsWith(member))).toBe(member);
    // A house format that begins a named one stands before it.
    expect(known.slice(known.indexOf('date'), known.indexOf('date') + 3)).toEqual(['date', 'date-t', 'date-time']);
  });

  it('hold what More fields writes for a schema of each type, whatever the text says', () => {
    for (const type of ['string', 'integer', 'number']) {
      const written = openApiSchemaKeywords('3.1.0', { type, says: () => false }).find(
        ({ keyword }) => keyword === 'format',
      );
      if (written === undefined) throw new Error(`a schema of type ${type} is offered no format`);
      const known = knownAt(one([`type: ${type}`, 'format: x-house']), ...ONE, 'format');
      expect(known, type).toContain(written.snippet.token);
    }
  });
});

describe('the known members of the open set a name is one of, by where the entry is written', () => {
  const OK = [...GET, 'responses', '200'];
  /** A text that writes a content type under a header and a body, and what looks like one where no body is. */
  const CARRIED = [
    'openapi: 3.1.0',
    'info:',
    '  title: Carried',
    '  version: 1.0.0',
    'paths:',
    '  /notes:',
    '    get:',
    '      responses:',
    "        '200':",
    '          description: OK',
    '          headers:',
    '            X-Filter:',
    '              content:',
    '                application/vnd.filter+json:',
    '                  schema:',
    '                    type: object',
    '          content:',
    '            text/csv:',
    '              schema:',
    '                type: string',
    '              example:',
    '                content:',
    '                  x/hidden: 1',
    'x-content:',
    '  content:',
    '    x/outside: {}',
    '',
  ].join('\n');

  it('are the content types for the name a body is written under, written yet or not', () => {
    expect(namesAt(PLACES, ...OK, 'content', 'application/json')).toEqual(CONTENT_TYPES);
    expect(namesAt(PLACES, ...OK, 'content', 'text/html')).toEqual(CONTENT_TYPES);
    expect(namesAt(PLACES, ...GET, 'requestBody', 'content', 'application/json')).toEqual(CONTENT_TYPES);
    expect(namesAt(PLACES, 'components', 'requestBodies', 'New', 'content', 'application/json')).toEqual(CONTENT_TYPES);
    expect(namesAt(PLACES, ...OK, 'headers', 'X-Count', 'content', 'text/plain')).toEqual(CONTENT_TYPES);
  });

  it('are none for any other place', () => {
    const none: string[][] = [
      [],
      ['info', 'title'],
      [...GET],
      [...OK],
      // The map of content types is no name itself, nor is what a content type holds.
      [...OK, 'content'],
      [...BODY],
      [...OK, 'content', 'application/json', 'example'],
      [...OK, 'headers', 'X-Count'],
      ['components', 'schemas', 'Note'],
      // A `content` under what is no body.
      ['content', 'application/json'],
      ['info', 'content', 'application/json'],
      [...GET, 'content', 'application/json'],
    ];
    for (const at of none) expect(namesAt(PLACES, ...at), at.join('/')).toBeNull();
  });

  it('hold every content type the text writes a body under, each once', () => {
    expect(namesAt(NOTES_HTTP, 'paths', '/notes', 'get', 'responses', '200', 'content', 'application/json')).toEqual([
      'application/json',
      'application/octet-stream',
      'application/problem+json',
      'application/x-www-form-urlencoded',
      'application/xml',
      'multipart/form-data',
      'text/csv',
      'text/plain',
    ]);
  });

  it('hold a header’s, and nothing written where no body is: in an example, under a part of another kind', () => {
    const carried = namesAt(CARRIED, ...OK, 'content', 'text/csv') ?? [];
    expect(carried).toEqual([...CONTENT_TYPES, 'application/vnd.filter+json', 'text/csv'].sort());
    // The same members whichever place asks.
    expect(namesAt(CARRIED, ...OK, 'headers', 'X-Filter', 'content', 'application/vnd.filter+json')).toEqual(carried);
  });

  it('stand a text before every longer one that starts with it', () => {
    const known = namesAt(CARRIED.replace('text/csv', 'text/pl'), ...OK, 'content', 'text/pl');
    if (known === null) throw new Error('the place is of no set');
    for (const member of known) expect(known.find((other) => other.startsWith(member))).toBe(member);
    expect(known.slice(known.indexOf('text/pl'))).toEqual(['text/pl', 'text/plain']);
  });
});
