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
 */

import type { SpecFormat } from '@openheaders/core/types';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { convertSpecText } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specNameRefuses, specValueName } from '@openheaders/ui/workbench/components/specs/spec-value-names';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function nameAt(text: string, at: string[], format: SpecFormat = 'openapi-3.1') {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the text has no outline');
  return specValueName(readSpecCardSource(text, format, groups), at);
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
      ['paths', '/notes', 'get', 'responses', '200'],
      LISTED,
      [...LISTED, 'application/json', 'schema'],
      [...LISTED, 'application/json', 'examples', 'firstPage'],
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
    // Reached through a list: a parameter's.
    const parameter = written(
      '        - name: tag\n          in: query\n          description: Only the notes carrying this tag\n          schema:\n            type: string\n',
      '        - name: tag\n          in: query\n          description: Only the notes carrying this tag\n          content:\n            application/json:\n              schema:\n                type: string\n',
    );
    expect(nameAt(parameter, ['paths', '/notes', 'get', 'parameters', '1', 'content', 'application/json'])).toBeNull();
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
    expect(specValueName({ format: 'openapi-3.1', groups, document: null }, WEBHOOK)).toBeNull();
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
});
