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
 * a body under, each once, in the same order. So is the status a
 * response of an operation is written under — a path's operation, a
 * webhook's, a callback's — and not the name a reusable response goes
 * by: the members known are the statuses likeliest and every status the
 * text writes a response under. And so is the name a header of a
 * response is written under — an operation's response, a reusable one —
 * and not the name a reusable header goes by: the members known are the
 * headers a response is likeliest to carry and every one the text
 * writes under a response. Any text is a content type; a status is what
 * the format reads as one, a header's name what HTTP writes as one.
 */

import { OPENAPI_KNOWN_RESPONSE_HEADERS } from '@openheaders/ui/workbench/components/specs/openapi-headers';
import {
  openApiKnownAt,
  openApiKnownNamesUnder,
  openApiNameFits,
  openApiNameSetAt,
  openApiNameSetTakesAny,
  openApiNameSetUnder,
} from '@openheaders/ui/workbench/components/specs/openapi-open-sets';
import { openApiSchemaKeywords } from '@openheaders/ui/workbench/components/specs/openapi-schemas';
import { OPENAPI_KNOWN_STATUSES } from '@openheaders/ui/workbench/components/specs/openapi-statuses';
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

const namesUnder = (text: string, ...at: string[]): readonly string[] | null =>
  openApiKnownNamesUnder(readingOf(text), at);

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
      const written = openApiSchemaKeywords({ major: 3, minor: 1, edition: false }, { type, says: () => false }).find(
        ({ keyword }) => keyword === 'format',
      );
      if (written === undefined) throw new Error(`a schema of type ${type} is offered no format`);
      const known = knownAt(one([`type: ${type}`, 'format: x-house']), ...ONE, 'format');
      expect(known, type).toContain(written.snippet.token);
    }
  });
});

describe('the open set a name is one of', () => {
  const OK = [...GET, 'responses', '200'];

  it('is the content types under whatever carries a body, and the statuses under an operation’s responses', () => {
    expect(openApiNameSetUnder([...OK, 'content'])).toBe('contentType');
    expect(openApiNameSetUnder([...GET, 'requestBody', 'content'])).toBe('contentType');
    expect(openApiNameSetUnder(['components', 'responses', 'NotFound', 'content'])).toBe('contentType');
    expect(openApiNameSetUnder([...GET, 'responses'])).toBe('status');
    expect(openApiNameSetUnder(['webhooks', 'noteChanged', 'post', 'responses'])).toBe('status');
    expect(openApiNameSetUnder(['components', 'pathItems', 'me', 'get', 'responses'])).toBe('status');
    expect(openApiNameSetUnder(['components', 'callbacks', 'noteCreated', '{$url}', 'post', 'responses'])).toBe(
      'status',
    );
  });

  it('is the headers under a response’s headers: an operation’s response, a reusable one', () => {
    expect(openApiNameSetUnder([...OK, 'headers'])).toBe('header');
    expect(openApiNameSetUnder(['components', 'responses', 'NotFound', 'headers'])).toBe('header');
    expect(openApiNameSetUnder(['webhooks', 'noteChanged', 'post', 'responses', '204', 'headers'])).toBe('header');
  });

  it('is asked by where an entry is written too, written yet or not', () => {
    expect(openApiNameSetAt([...OK, 'content', 'application/json'])).toBe('contentType');
    expect(openApiNameSetAt([...OK, 'content', 'text/html'])).toBe('contentType');
    expect(openApiNameSetAt(OK)).toBe('status');
    expect(openApiNameSetAt([...GET, 'responses', '404'])).toBe('status');
    expect(openApiNameSetAt([...OK, 'headers', 'ETag'])).toBe('header');
  });

  it('is none for a reusable response’s name and a reusable header’s, and for any other place', () => {
    const none: string[][] = [
      [],
      ['info'],
      ['paths'],
      ['components', 'responses'],
      ['components', 'headers'],
      ['components', 'schemas'],
      [...GET],
      [...OK],
      [...OK, 'content', 'application/json'],
      [...OK, 'headers', 'ETag'],
      // A `responses`, a `content` and a `headers` under what holds none.
      ['responses'],
      ['info', 'responses'],
      ['paths', '/notes', 'responses'],
      ['content'],
      ['info', 'content'],
      [...GET, 'content'],
      ['headers'],
      [...GET, 'headers'],
      [...GET, 'requestBody', 'headers'],
      [...OK, 'content', 'application/json', 'headers'],
    ];
    for (const at of none) expect(openApiNameSetUnder(at), at.join('/')).toBeNull();
    expect(openApiNameSetAt([])).toBeNull();
    expect(openApiNameSetAt(['components', 'responses', 'NotFound'])).toBeNull();
    expect(openApiNameSetAt(['components', 'headers', 'RateLimitRemaining'])).toBeNull();
    expect(openApiNameSetAt([...GET, 'responses'])).toBeNull();
    expect(openApiNameSetAt([...OK, 'content'])).toBeNull();
    expect(openApiNameSetAt([...OK, 'headers'])).toBeNull();
  });

  it('takes any text as a content type, as a status what the format reads as one, as a header what HTTP does', () => {
    for (const name of ['application/json', '*/*', 'x', '200']) expect(openApiNameFits('contentType', name)).toBe(true);
    for (const name of ['200', '404', '5XX', 'default']) expect(openApiNameFits('status', name), name).toBe(true);
    for (const name of ['', 'ok', '2xx', '700', 'application/json']) {
      expect(openApiNameFits('status', name), name).toBe(false);
    }
    for (const name of ['ETag', 'X-Request-Id', 'link', '200'])
      expect(openApiNameFits('header', name), name).toBe(true);
    for (const name of ['', 'Retry After', 'X-Count:', 'application/json']) {
      expect(openApiNameFits('header', name), name).toBe(false);
    }
  });

  it('says of a content type’s alone that every text is a member', () => {
    expect(openApiNameSetTakesAny('contentType')).toBe(true);
    expect(openApiNameSetTakesAny('status')).toBe(false);
    expect(openApiNameSetTakesAny('header')).toBe(false);
  });
});

describe('the known members of the open set the names of a map are of, by where the map is written', () => {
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

  it('are the content types for a map of bodies, written yet or not', () => {
    expect(namesUnder(PLACES, ...OK, 'content')).toEqual(CONTENT_TYPES);
    expect(namesUnder(PLACES, ...GET, 'requestBody', 'content')).toEqual(CONTENT_TYPES);
    expect(namesUnder(PLACES, 'components', 'requestBodies', 'New', 'content')).toEqual(CONTENT_TYPES);
    expect(namesUnder(PLACES, ...OK, 'headers', 'X-Count', 'content')).toEqual(CONTENT_TYPES);
  });

  it('are the statuses for an operation’s responses, written yet or not', () => {
    const statuses = [...OPENAPI_KNOWN_STATUSES].sort();
    expect(namesUnder(PLACES, ...GET, 'responses')).toEqual(statuses);
    expect(namesUnder(PLACES, 'paths', '/notes', 'post', 'responses')).toEqual(statuses);
    expect(statuses.slice(0, 4)).toEqual(['200', '201', '202', '204']);
    expect(statuses[statuses.length - 1]).toBe('default');
  });

  it('are none for any other place', () => {
    const none: string[][] = [
      [],
      ['info', 'title'],
      [...GET],
      [...OK],
      // An entry of such a map is no map of names itself, nor is what it holds.
      [...OK, 'content', 'application/json'],
      [...BODY],
      [...OK, 'headers', 'X-Count'],
      ['components', 'schemas'],
      ['components', 'responses'],
      ['components', 'headers'],
      // A `content` under what is no body.
      ['content'],
      ['info', 'content'],
      [...GET, 'content'],
    ];
    for (const at of none) expect(namesUnder(PLACES, ...at), at.join('/')).toBeNull();
  });

  it('hold every status the text writes a response under, each once, and no name that is no status', () => {
    const house = PLACES.replace(
      "        '200':\n          description: OK\n",
      "        '200':\n          description: OK\n        '418':\n          description: Teapot\n        x-note:\n          description: None\n        4XX:\n          description: Any\n",
    );
    expect(house).not.toBe(PLACES);
    expect(namesUnder(house, ...GET, 'responses')).toEqual([...OPENAPI_KNOWN_STATUSES, '418', '4XX'].sort());
    // What a reusable response goes by is no status.
    const reusable = `${PLACES}  responses:\n    '599':\n      description: Named as a status\n`;
    expect(namesUnder(reusable, ...GET, 'responses')).toEqual([...OPENAPI_KNOWN_STATUSES].sort());
  });

  it('hold every content type the text writes a body under, each once', () => {
    expect(namesUnder(NOTES_HTTP, 'paths', '/notes', 'get', 'responses', '200', 'content')).toEqual([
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

  it('are the headers for a response’s headers, written yet or not, with every one the text writes under a response', () => {
    const headers = [...OPENAPI_KNOWN_RESPONSE_HEADERS, 'X-Count'].sort();
    expect(namesUnder(PLACES, ...OK, 'headers')).toEqual(headers);
    expect(namesUnder(PLACES, 'paths', '/notes', 'post', 'responses', '201', 'headers')).toEqual(headers);
    // What a reusable header goes by is its author's name, and no header's.
    expect(namesUnder(NOTES_HTTP, 'paths', '/notes', 'get', 'responses', '200', 'headers')).toEqual(
      [...new Set([...OPENAPI_KNOWN_RESPONSE_HEADERS, 'X-RateLimit-Remaining', 'Link', 'WWW-Authenticate'])].sort(),
    );
  });

  it('hold a header’s, and nothing written where no body is: in an example, under a part of another kind', () => {
    const carried = namesUnder(CARRIED, ...OK, 'content') ?? [];
    expect(carried).toEqual([...CONTENT_TYPES, 'application/vnd.filter+json', 'text/csv'].sort());
    // The same members whichever place asks.
    expect(namesUnder(CARRIED, ...OK, 'headers', 'X-Filter', 'content')).toEqual(carried);
  });

  it('stand a text before every longer one that starts with it', () => {
    const known = namesUnder(CARRIED.replace('text/csv', 'text/pl'), ...OK, 'content');
    if (known === null) throw new Error('the place is of no set');
    for (const member of known) expect(known.find((other) => other.startsWith(member))).toBe(member);
    expect(known.slice(known.indexOf('text/pl'))).toEqual(['text/pl', 'text/plain']);
  });
});
