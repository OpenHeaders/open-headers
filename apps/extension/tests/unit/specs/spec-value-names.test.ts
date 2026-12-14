/**
 * What the name an entry of a spec's text goes by can be written as,
 * asked by where the entry is written.
 *
 * Pins the contract: the content type a body of an OpenAPI text is
 * written under is a name of an open set — a response's, a request
 * body's, a reusable part's, a header's. It says the names the entries
 * beside it go by, which it takes none of, and the content types known,
 * its own among them and none of those taken. No name at any other
 * place, for a content type the text does not write, for one written in
 * flow style or reached through a list, in a text written in JSON, in a
 * text of another format and in a text no reader reads. A text typed
 * for the name is refused where an entry beside it goes by it.
 *
 * The status a response of an operation is written under is a name of
 * an open set too: it says the statuses the operation's other responses
 * go by and the statuses known, less those, and a text typed for it is
 * refused where it is no status as well. A reusable response's name is
 * none. The name of an entry more is asked by where the map is written:
 * every name the map holds is taken, and a map a page writes no entry
 * under by itself has none.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { OPENAPI_KNOWN_STATUSES } from '@openheaders/ui/workbench/components/specs/openapi-statuses';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { convertSpecText } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import {
  specNameRefuses,
  specValueName,
  specValueNewName,
} from '@openheaders/ui/workbench/components/specs/spec-value-names';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function sourceOf(text: string, format: SpecFormat) {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the text has no outline');
  return readSpecCardSource(text, format, groups);
}

function nameAt(text: string, at: string[], format: SpecFormat = 'openapi-3.1') {
  return specValueName(sourceOf(text, format), at);
}

function newNameUnder(text: string, at: string[], format: SpecFormat = 'openapi-3.1') {
  return specValueNewName(sourceOf(text, format), at);
}

/** The fixture with other lines in place of some of its own. */
function written(from: string, to: string): string {
  const text = NOTES_HTTP.replace(from, to);
  if (text === NOTES_HTTP) throw new Error('the fixture writes those lines otherwise');
  return text;
}

/** The content types known in the fixture, in the order they stand in. */
const KNOWN = [
  'application/json',
  'application/octet-stream',
  'application/problem+json',
  'application/x-www-form-urlencoded',
  'application/xml',
  'multipart/form-data',
  'text/csv',
  'text/plain',
];
const less = (...taken: string[]) => KNOWN.filter((member) => !taken.includes(member));

const LISTED = ['paths', '/notes', 'get', 'responses', '200', 'content'];
const INPUT = ['components', 'requestBodies', 'NoteInput', 'content'];
const WEBHOOK = ['webhooks', 'noteChanged', 'post', 'requestBody', 'content', 'application/json'];

describe('what the content type a body is written under can be written as', () => {
  it('is a name of the known content types, less those the body is offered in already', () => {
    expect(nameAt(NOTES_HTTP, [...LISTED, 'application/json'])).toEqual({
      taken: ['text/csv'],
      known: less('text/csv'),
    });
    expect(nameAt(NOTES_HTTP, [...LISTED, 'text/csv'])).toEqual({
      taken: ['application/json'],
      known: less('application/json'),
    });
    expect(nameAt(NOTES_HTTP, [...INPUT, 'application/xml'])).toEqual({
      taken: ['application/json'],
      known: less('application/json'),
    });
  });

  it('takes any of them where the body is offered in one alone: a webhook’s, a reusable response’s', () => {
    expect(nameAt(NOTES_HTTP, WEBHOOK)).toEqual({ taken: [], known: KNOWN });
    const unauthorized = ['components', 'responses', 'Unauthorized', 'content', 'application/problem+json'];
    expect(nameAt(NOTES_HTTP, unauthorized)).toEqual({ taken: [], known: KNOWN });
  });

  it('is one for the content type a header is offered in, and in a 3.0 text', () => {
    const carried = written(
      "            Link:\n              description: The next page's address\n              schema:\n                type: string\n",
      "            Link:\n              description: The next page's address\n              content:\n                text/plain:\n                  schema:\n                    type: string\n",
    );
    const link = ['paths', '/notes', 'get', 'responses', '200', 'headers', 'Link', 'content', 'text/plain'];
    expect(nameAt(carried, link)).toEqual({ taken: [], known: KNOWN });
    expect(nameAt(NOTES_HTTP, WEBHOOK, 'openapi-3.0')).toEqual({ taken: [], known: KNOWN });
  });

  it('is none at any other place: a part, a keyword, the map of content types, what one holds', () => {
    const none: string[][] = [
      [],
      ['info', 'title'],
      ['paths', '/notes', 'get'],
      ['paths', '/notes', 'get', 'responses'],
      LISTED,
      [...LISTED, 'application/json', 'schema'],
      [...LISTED, 'application/json', 'examples'],
      ['components', 'schemas', 'Note'],
      ['components', 'requestBodies', 'NoteInput'],
    ];
    for (const at of none) expect(nameAt(NOTES_HTTP, at), at.join('/')).toBeNull();
  });

  it('is none for a content type the text does not write, and where a page names no entry by itself', () => {
    expect(nameAt(NOTES_HTTP, [...LISTED, 'text/html'])).toBeNull();
    // Written inside braces.
    const braces = written(
      "        content:\n          application/json:\n            schema:\n              $ref: '#/components/schemas/Note'\n",
      "        content: { application/json: { schema: { $ref: '#/components/schemas/Note' } } }\n",
    );
    expect(nameAt(braces, WEBHOOK)).toBeNull();
    // Reached through a list — a parameter's — it is named as any other.
    const parameter = written(
      '        - name: tag\n          in: query\n          description: Only the notes carrying this tag\n          schema:\n            type: string\n',
      '        - name: tag\n          in: query\n          description: Only the notes carrying this tag\n          content:\n            application/json:\n              schema:\n                type: string\n',
    );
    expect(
      nameAt(parameter, ['paths', '/notes', 'get', 'parameters', '1', 'content', 'application/json']),
    ).toMatchObject({ taken: [] });
    // A reference through it written as a block.
    const block = written(
      "    NotFound:\n      description: No note has the provided id\n      content:\n        application/problem+json:\n          schema:\n            $ref: '#/components/schemas/Problem'\n",
      '    NotFound:\n      description: No note has the provided id\n      content:\n        application/problem+json:\n          schema:\n            $ref: >-\n              #/components/responses/Unauthorized/content/application~1problem+json/schema\n',
    );
    const unauthorized = ['components', 'responses', 'Unauthorized', 'content', 'application/problem+json'];
    expect(nameAt(block, unauthorized)).toBeNull();
    expect(
      nameAt(block, ['components', 'responses', 'NotFound', 'content', 'application/problem+json']),
    ).not.toBeNull();
  });

  it('is none in a text written in JSON, in a text of another format, and in a text no reader reads', () => {
    const json = convertSpecText(NOTES_HTTP, 'json', { tabSize: 2, insertSpaces: true });
    if (!json.ok) throw new Error('the fixture is not written as JSON');
    expect(json.text).toContain('"application/json": {');
    expect(nameAt(json.text, WEBHOOK)).toBeNull();
    expect(nameAt(NOTE_TOPICS, ['channels', 'noteCommands'], 'asyncapi')).toBeNull();
    const groups = buildSpecOutlineGroups(NOTES_HTTP, 'openapi-3.1') ?? [];
    expect(specValueName({ format: 'openapi-3.1', label: 'OpenAPI 3.1', groups, document: null }, WEBHOOK)).toBeNull();
  });
});

describe('a text typed for the name of an entry', () => {
  it('is refused where an entry beside it goes by it, and taken otherwise: any text is a content type', () => {
    const name = nameAt(NOTES_HTTP, [...LISTED, 'application/json']);
    if (name === null) throw new Error('the place takes no name');
    expect(specNameRefuses(name, 'text/csv')).toBe(true);
    expect(specNameRefuses(name, 'application/json')).toBe(false);
    expect(specNameRefuses(name, 'application/vnd.api+json')).toBe(false);
    expect(specNameRefuses(name, '*/*')).toBe(false);
    // A content type's letters are the text's own: another case is another name.
    expect(specNameRefuses(name, 'TEXT/CSV')).toBe(false);
  });

  it('is refused for a status where it is no status, and where another response goes by it', () => {
    const name = nameAt(NOTES_HTTP, [...LISTED.slice(0, -2), '200']);
    if (name === null) throw new Error('the place takes no name');
    expect(specNameRefuses(name, '401')).toBe(true);
    expect(specNameRefuses(name, 'default')).toBe(true);
    expect(specNameRefuses(name, 'ok')).toBe(true);
    expect(specNameRefuses(name, '2xx')).toBe(true);
    expect(specNameRefuses(name, '700')).toBe(true);
    expect(specNameRefuses(name, '200')).toBe(false);
    expect(specNameRefuses(name, '418')).toBe(false);
    expect(specNameRefuses(name, '2XX')).toBe(false);
  });
});

/** The statuses known in the fixture, which writes none beside the likeliest, in the order they stand in. */
const STATUSES = [...OPENAPI_KNOWN_STATUSES].sort();
const statusesLess = (...taken: string[]) => STATUSES.filter((member) => !taken.includes(member));

const RESPONSES = ['paths', '/notes', 'get', 'responses'];

describe('what the status a response of an operation is written under can be written as', () => {
  it('is a name of the known statuses, less those the operation’s other responses go by', () => {
    expect(nameAt(NOTES_HTTP, [...RESPONSES, '200'])).toMatchObject({
      taken: ['401', 'default'],
      known: statusesLess('401', 'default'),
    });
    expect(nameAt(NOTES_HTTP, [...RESPONSES, 'default'])).toMatchObject({
      taken: ['200', '401'],
      known: statusesLess('200', '401'),
    });
    expect(nameAt(NOTES_HTTP, ['paths', '/notes/{noteId}', 'delete', 'responses', '204'])).toMatchObject({
      taken: [],
      known: STATUSES,
    });
  });

  it('is one for a webhook’s, a callback’s and a reusable path item’s operation, and in a 3.0 text', () => {
    const taken = { taken: [], known: STATUSES };
    expect(nameAt(NOTES_HTTP, ['webhooks', 'noteChanged', 'post', 'responses', '204'])).toMatchObject(taken);
    const callback = ['components', 'callbacks', 'noteCreated', '{$request.body#/callbackUrl}', 'post', 'responses'];
    expect(nameAt(NOTES_HTTP, [...callback, '204'])).toMatchObject(taken);
    expect(nameAt(NOTES_HTTP, ['components', 'pathItems', 'me', 'get', 'responses', '200'])).toMatchObject({
      taken: ['401'],
    });
    expect(nameAt(NOTES_HTTP, [...RESPONSES, '200'], 'openapi-3.0')).not.toBeNull();
  });

  it('is none for a reusable response’s name, a status the text does not write, and one written inside braces', () => {
    expect(nameAt(NOTES_HTTP, ['components', 'responses', 'NotFound'])).toBeNull();
    expect(nameAt(NOTES_HTTP, [...RESPONSES, '404'])).toBeNull();
    const braces = written(
      "      responses:\n        '204':\n          description: The note is deleted\n",
      "      responses: { '204': { description: The note is deleted } }\n",
    );
    expect(nameAt(braces, ['paths', '/notes/{noteId}', 'delete', 'responses', '204'])).toBeNull();
  });
});

describe('what the name an example of a content type goes by can be written as', () => {
  const EXAMPLES = [...LISTED, 'application/json', 'examples'];
  const ONE = "                firstPage:\n                  $ref: '#/components/examples/notePage'\n";

  it('is any name none beside it goes by, with none known: its author chose it', () => {
    const alone = nameAt(NOTES_HTTP, [...EXAMPLES, 'firstPage']);
    if (alone === null) throw new Error('the example takes no name');
    expect(alone).toMatchObject({ taken: [], known: [] });
    expect(specNameRefuses(alone, 'a first page')).toBe(false);
    const two = written(ONE, `${ONE}                empty:\n                  value:\n                    items: []\n`);
    const name = nameAt(two, [...EXAMPLES, 'empty']);
    if (name === null) throw new Error('the example takes no name');
    expect(name).toMatchObject({ taken: ['firstPage'], known: [] });
    expect(specNameRefuses(name, 'firstPage')).toBe(true);
    expect(specNameRefuses(name, 'FirstPage')).toBe(false);
    expect(specNameRefuses(name, 'two\nlines')).toBe(true);
    // One a reusable request body names is that body's own.
    expect(nameAt(NOTES_HTTP, [...INPUT, 'application/json', 'examples', 'text'])).toMatchObject({ taken: [] });
  });

  it('is none for the one with no name, a reusable example, one the text does not write, and one inside braces', () => {
    const schema = '            text/csv:\n              schema:\n                type: string\n';
    const single = written(schema, `${schema}              example: ok\n`);
    expect(nameAt(single, [...LISTED, 'text/csv', 'example'])).toBeNull();
    expect(nameAt(NOTES_HTTP, ['components', 'examples', 'notePage'])).toBeNull();
    expect(nameAt(NOTES_HTTP, [...EXAMPLES, 'gone'])).toBeNull();
    const braces = written(
      `              examples:\n${ONE}`,
      "              examples: { firstPage: { $ref: '#/components/examples/notePage' } }\n",
    );
    expect(nameAt(braces, [...EXAMPLES, 'firstPage'])).toBeNull();
  });
});

describe('what the name of an entry more of a map can be written as', () => {
  it('is a status no response of the operation goes by yet', () => {
    expect(newNameUnder(NOTES_HTTP, RESPONSES)).toMatchObject({
      taken: ['200', '401', 'default'],
      known: statusesLess('200', '401', 'default'),
    });
    expect(newNameUnder(NOTES_HTTP, ['paths', '/notes/{noteId}', 'delete', 'responses'])).toMatchObject({
      taken: ['204'],
      known: statusesLess('204'),
    });
  });

  it('refuses a status a response goes by, and a text that is no status', () => {
    const name = newNameUnder(NOTES_HTTP, RESPONSES);
    if (name === null) throw new Error('the map takes no entry');
    expect(specNameRefuses(name, '200')).toBe(true);
    expect(specNameRefuses(name, 'default')).toBe(true);
    expect(specNameRefuses(name, 'created')).toBe(true);
    expect(specNameRefuses(name, '201')).toBe(false);
    expect(specNameRefuses(name, '5XX')).toBe(false);
  });

  it('is none for a map whose names are of no set, and for one a page writes no entry under by itself', () => {
    expect(newNameUnder(NOTES_HTTP, ['components', 'responses'])).toBeNull();
    expect(newNameUnder(NOTES_HTTP, ['paths'])).toBeNull();
    expect(newNameUnder(NOTES_HTTP, ['paths', '/notes', 'get'])).toBeNull();
    expect(newNameUnder(NOTES_HTTP, [...RESPONSES, '200'])).toBeNull();
    // An operation that writes no responses has no map to write under.
    expect(newNameUnder(NOTES_HTTP, ['paths', '/notes', 'put', 'responses'])).toBeNull();
    const braces = written(
      "      responses:\n        '204':\n          description: The note is deleted\n",
      "      responses: { '204': { description: The note is deleted } }\n",
    );
    expect(newNameUnder(braces, ['paths', '/notes/{noteId}', 'delete', 'responses'])).toBeNull();
  });

  it('is a content type the body is not offered in yet: any text is one', () => {
    expect(newNameUnder(NOTES_HTTP, LISTED)).toEqual({
      taken: ['application/json', 'text/csv'],
      known: less('application/json', 'text/csv'),
    });
    expect(newNameUnder(NOTES_HTTP, INPUT)).toEqual({
      taken: ['application/json', 'application/xml'],
      known: less('application/json', 'application/xml'),
    });
  });

  it('is a header the response does not carry yet, and refuses one it carries and a text HTTP writes no header as', () => {
    const name = newNameUnder(NOTES_HTTP, [...RESPONSES, '200', 'headers']);
    if (name === null) throw new Error('the map takes no entry');
    expect(name.taken).toEqual(['X-RateLimit-Remaining', 'Link']);
    expect(name.known).toEqual(expect.arrayContaining(['ETag', 'Location', 'Retry-After', 'WWW-Authenticate']));
    expect(name.known).not.toContain('Link');
    expect(name.known).not.toContain('X-RateLimit-Remaining');
    expect(specNameRefuses(name, 'Link')).toBe(true);
    expect(specNameRefuses(name, 'Retry After')).toBe(true);
    expect(specNameRefuses(name, 'ETag')).toBe(false);
    expect(specNameRefuses(name, 'X-Trace')).toBe(false);
  });

  it('is any name no example of the content type goes by yet, with none known: their author chose the others', () => {
    const name = newNameUnder(NOTES_HTTP, [...LISTED, 'application/json', 'examples']);
    if (name === null) throw new Error('the map takes no entry');
    expect(name).toMatchObject({ taken: ['firstPage'], known: [] });
    expect(specNameRefuses(name, 'firstPage')).toBe(true);
    expect(specNameRefuses(name, 'empty')).toBe(false);
    expect(specNameRefuses(name, 'a first page')).toBe(false);
    expect(specNameRefuses(name, 'FirstPage')).toBe(false);
    // A content type that names none yet takes any: the map's key is then written with its first.
    expect(newNameUnder(NOTES_HTTP, [...LISTED, 'text/csv', 'examples'])).toMatchObject({ taken: [], known: [] });
    expect(newNameUnder(NOTES_HTTP, [...INPUT, 'application/xml', 'examples'])).toMatchObject({ taken: [] });
  });

  it('leaves out the name the one example with no name takes, where a content type gives that one', () => {
    const schema = '            text/csv:\n              schema:\n                type: string\n';
    const single = written(schema, `${schema}              example: ok\n`);
    const name = newNameUnder(single, [...LISTED, 'text/csv', 'examples']);
    if (name === null) throw new Error('the map takes no entry');
    expect(name.taken).toEqual(['example']);
    expect(specNameRefuses(name, 'example')).toBe(true);
    expect(specNameRefuses(name, 'second')).toBe(false);
  });

  it('is any name for an example of a parameter in a list and of a header, as a content type’s', () => {
    const tag = ['paths', '/notes', 'get', 'parameters', '1', 'examples'];
    expect(newNameUnder(NOTES_HTTP, tag)).toMatchObject({ taken: [], known: [] });
    expect(newNameUnder(NOTES_HTTP, [...RESPONSES, '200', 'headers', 'Link', 'examples'])).toMatchObject({ taken: [] });
    const TAG =
      '          description: Only the notes carrying this tag\n          schema:\n            type: string\n';
    // The one with no name takes the format's word for it once another stands beside it.
    const single = written(TAG, `${TAG}          example: release\n`);
    expect(newNameUnder(single, tag)?.taken).toEqual(['example']);
    const two = written(
      TAG,
      `${TAG}          examples:\n            oneWord:\n              value: a\n            phrase:\n              value: b\n`,
    );
    const name = nameAt(two, [...tag, 'oneWord']);
    if (name === null) throw new Error('the example takes no name');
    expect(name).toMatchObject({ taken: ['phrase'], known: [] });
    expect(specNameRefuses(name, 'phrase')).toBe(true);
    expect(specNameRefuses(name, 'single')).toBe(false);
  });

  it('is none for the reusable examples’ own map, a parameter written as a reference, and where a page writes no example by itself', () => {
    expect(newNameUnder(NOTES_HTTP, ['components', 'examples'])).toBeNull();
    expect(newNameUnder(NOTES_HTTP, ['paths', '/notes', 'get', 'parameters', '0', 'examples'])).toBeNull();
    // A response the operation writes as a reference: its content types are the reusable part's.
    const unauthorized = [...RESPONSES, '401', 'content', 'application/problem+json', 'examples'];
    expect(newNameUnder(NOTES_HTTP, unauthorized)).toBeNull();
    const braces = written(
      "              examples:\n                firstPage:\n                  $ref: '#/components/examples/notePage'\n",
      "              examples: { firstPage: { $ref: '#/components/examples/notePage' } }\n",
    );
    expect(newNameUnder(braces, [...LISTED, 'application/json', 'examples'])).toBeNull();
  });

  it('is one where what holds the map writes none yet: the map’s key is then written with its first entry', () => {
    const created = ['paths', '/notes', 'post', 'responses', '201'];
    const deleted = ['paths', '/notes/{noteId}', 'delete', 'responses', '204'];
    expect(newNameUnder(NOTES_HTTP, [...created, 'headers'])).toMatchObject({ taken: [] });
    expect(newNameUnder(NOTES_HTTP, [...deleted, 'headers'])).toMatchObject({ taken: [] });
    expect(newNameUnder(NOTES_HTTP, [...deleted, 'content'])).toEqual({ taken: [], known: KNOWN });
    expect(newNameUnder(NOTES_HTTP, ['components', 'responses', 'NotFound', 'headers'])).toMatchObject({ taken: [] });
  });

  it('is none where nothing holds the map, what holds it is a reference or stands in braces, and its key says no map', () => {
    const deleted = ['paths', '/notes/{noteId}', 'delete', 'responses', '204'];
    // A response the operation does not write, and one it writes as a reference.
    expect(newNameUnder(NOTES_HTTP, [...RESPONSES, '404', 'headers'])).toBeNull();
    expect(newNameUnder(NOTES_HTTP, [...RESPONSES, '401', 'headers'])).toBeNull();
    expect(newNameUnder(NOTES_HTTP, [...RESPONSES, '401', 'content'])).toBeNull();
    const braces = written(
      "      responses:\n        '204':\n          description: The note is deleted\n",
      "      responses:\n        '204': { description: The note is deleted }\n",
    );
    expect(newNameUnder(braces, [...deleted, 'headers'])).toBeNull();
    const empty = written(
      "        '204':\n          description: The note is deleted\n",
      "        '204':\n          description: The note is deleted\n          content: {}\n          headers:\n",
    );
    expect(newNameUnder(empty, [...deleted, 'content'])).toBeNull();
    expect(newNameUnder(empty, [...deleted, 'headers'])).toBeNull();
    // A reusable header goes by its author's name, of no set.
    expect(newNameUnder(NOTES_HTTP, ['components', 'headers'])).toBeNull();
  });

  it('is none in a text written in JSON, in a text of another format, and in a text no reader reads', () => {
    const json = convertSpecText(NOTES_HTTP, 'json', { tabSize: 2, insertSpaces: true });
    if (!json.ok) throw new Error('the fixture is not written as JSON');
    expect(newNameUnder(json.text, RESPONSES)).toBeNull();
    expect(newNameUnder(json.text, [...RESPONSES, '200', 'headers'])).toBeNull();
    expect(newNameUnder(json.text, ['paths', '/notes/{noteId}', 'delete', 'responses', '204', 'content'])).toBeNull();
    expect(newNameUnder(NOTE_TOPICS, ['channels'], 'asyncapi')).toBeNull();
    const groups = buildSpecOutlineGroups(NOTES_HTTP, 'openapi-3.1') ?? [];
    expect(
      specValueNewName({ format: 'openapi-3.1', label: 'OpenAPI 3.1', groups, document: null }, RESPONSES),
    ).toBeNull();
  });
});
