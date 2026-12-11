/**
 * OpenAPI's parameters — what an operation and a path item take one
 * more of.
 *
 * Pins the contract: the list is the one an operation or a path item
 * writes under `parameters`, wherever its holder stands, and no other
 * place of that keyword. A name given there is carried in a header
 * where it is given among the headers, in the path where the address of
 * a path's own list, or of its operation's, has it in braces, in the
 * query otherwise. Any text is a name; a header's is what HTTP writes
 * as one. A name is taken where the list holds a parameter under it in
 * the place it would be given, written in place or through a reference;
 * the names known are the headers a call is likeliest to carry, and the
 * names the address has in braces that neither the list nor the
 * operation's path says. A reusable parameter is offered where the list
 * names it by no reference and holds none of its name and place, nor
 * does the path item that shares its parameters with the operation: a
 * header among the headers, any other among the rest, and one carried
 * in the path only where the address has its name in braces, or the
 * text does not say the address — a reusable path item's.
 */

import { OPENAPI_KNOWN_REQUEST_HEADERS } from '@openheaders/ui/workbench/components/specs/openapi-headers';
import {
  openApiParameterFits,
  openApiParameterNames,
  openApiParameterPlace,
  openApiParametersAt,
  openApiParametersOffered,
} from '@openheaders/ui/workbench/components/specs/openapi-parameters';
import type { OpenApiReading } from '@openheaders/ui/workbench/components/specs/openapi-reading';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function readingOf(text: string): OpenApiReading {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  const document = groups === null ? null : readSpecCardSource(text, 'openapi-3.1', groups).document;
  if (document?.format !== 'openapi') throw new Error('the text is read as no OpenAPI document');
  return document.reading;
}

/** The fixture with other lines in place of some of its own. */
function written(from: string, to: string): string {
  const text = NOTES_HTTP.replace(from, to);
  if (text === NOTES_HTTP) throw new Error('the fixture writes those lines otherwise');
  return text;
}

const LISTED = ['paths', '/notes', 'get', 'parameters'];
const NOTE = ['paths', '/notes/{noteId}', 'parameters'];
const DELETED = ['paths', '/notes/{noteId}', 'delete', 'parameters'];
const CALLED = ['components', 'callbacks', 'noteCreated', '{$request.body#/callbackUrl}', 'post', 'parameters'];
const SHARED = "    parameters:\n      - $ref: '#/components/parameters/noteId'\n";
const HEADER =
  '  parameters:\n    requestId:\n      name: X-Request-Id\n      in: header\n      schema:\n        type: string\n';

describe('the list of parameters an operation or a path item writes', () => {
  it('is the one under their keyword, wherever its holder stands, written yet or not', () => {
    for (const at of [
      LISTED,
      NOTE,
      DELETED,
      CALLED,
      ['webhooks', 'noteChanged', 'parameters'],
      ['webhooks', 'noteChanged', 'post', 'parameters'],
      ['components', 'pathItems', 'me', 'parameters'],
      ['components', 'pathItems', 'me', 'get', 'parameters'],
    ]) {
      expect(openApiParametersAt(at), at.join(' ')).toBe(true);
    }
  });

  it('is no other place: the reusable parameters, what a link passes on, another keyword, a parameter itself', () => {
    for (const at of [
      [],
      ['parameters'],
      ['components', 'parameters'],
      ['components', 'parameters', 'limit'],
      ['components', 'links', 'readNote', 'parameters'],
      ['paths', '/notes', 'get', 'responses', '200', 'links', 'nextPage', 'parameters'],
      ['paths', '/notes', 'get', 'responses', '200', 'parameters'],
      ['paths', '/notes', 'get', 'tags'],
      [...LISTED, '0'],
      ['paths', 'parameters'],
    ]) {
      expect(openApiParametersAt(at), at.join(' ')).toBe(false);
    }
  });
});

describe('where a call carries a parameter given a name', () => {
  it('is the path for a name the address has in braces, at a path’s own list and at its operation’s', () => {
    expect(openApiParameterPlace(DELETED, 'noteId')).toBe('path');
    expect(openApiParameterPlace(NOTE, 'noteId')).toBe('path');
    expect(openApiParameterPlace(['paths', '/a/{one}/b/{two}', 'get', 'parameters'], 'two')).toBe('path');
  });

  it('is the query for any other name, and for every name where the holder is called at no such address', () => {
    expect(openApiParameterPlace(DELETED, 'force')).toBe('query');
    expect(openApiParameterPlace(DELETED, '{noteId}')).toBe('query');
    expect(openApiParameterPlace(LISTED, 'noteId')).toBe('query');
    expect(openApiParameterPlace(CALLED, '$request.body#/callbackUrl')).toBe('query');
    expect(openApiParameterPlace(['webhooks', '{noteId}', 'post', 'parameters'], 'noteId')).toBe('query');
    expect(openApiParameterPlace(['components', 'pathItems', '{noteId}', 'parameters'], 'noteId')).toBe('query');
  });

  it('is a header for one given among the headers, whatever the address says', () => {
    expect(openApiParameterPlace(DELETED, 'noteId', 'header')).toBe('header');
    expect(openApiParameterPlace(LISTED, 'If-Match', 'header')).toBe('header');
  });
});

describe('a text given for a parameter’s name', () => {
  it('is a name wherever it is some text, and among the headers where HTTP writes it as one', () => {
    for (const name of ['cursor', 'filter[tag]', 'a b', '1']) expect(openApiParameterFits('query', name)).toBe(true);
    for (const name of ['If-Match', 'X-Request-Id', 'x_y.z']) expect(openApiParameterFits('header', name)).toBe(true);
  });

  it('is none where it is no text, and among the headers where it is no token', () => {
    for (const name of ['', '   ']) expect(openApiParameterFits('query', name), JSON.stringify(name)).toBe(false);
    for (const name of ['', 'Retry After', 'X-Count:', 'a/b']) {
      expect(openApiParameterFits('header', name), JSON.stringify(name)).toBe(false);
    }
  });
});

describe('what the name of a parameter more can be written as', () => {
  it('takes none of the names the list holds in the query, in place or through a reference', () => {
    const names = openApiParameterNames(readingOf(NOTES_HTTP), LISTED);
    // `session` is a cookie's: the query takes the name.
    expect(names?.taken).toEqual(['limit', 'tag']);
    expect(names?.known).toEqual([]);
    expect(names?.fits).toBeUndefined();
  });

  it('knows among the headers the ones a call is likeliest to carry, less those the list carries', () => {
    const names = openApiParameterNames(readingOf(NOTES_HTTP), LISTED, 'header');
    expect(names?.taken).toEqual([]);
    expect(names?.known).toEqual(OPENAPI_KNOWN_REQUEST_HEADERS);
    expect(names?.fits?.('If-Match')).toBe(true);
    expect(names?.fits?.('Retry After')).toBe(false);
    const carried = written(
      '        - name: session\n          in: cookie\n',
      '        - name: If-Match\n          in: header\n        - name: session\n          in: cookie\n',
    );
    const next = openApiParameterNames(readingOf(carried), LISTED, 'header');
    expect(next?.taken).toEqual(['If-Match']);
    expect(next?.known).toEqual(OPENAPI_KNOWN_REQUEST_HEADERS.filter((name) => name !== 'If-Match'));
  });

  it('knows the names the address has in braces that neither the list nor the operation’s path says', () => {
    // The path says `noteId` itself.
    expect(openApiParameterNames(readingOf(NOTES_HTTP), DELETED)).toEqual({ taken: [], known: [] });
    expect(openApiParameterNames(readingOf(NOTES_HTTP), NOTE)).toEqual({ taken: ['noteId'], known: [] });
    const unsaid = readingOf(written(SHARED, ''));
    expect(openApiParameterNames(unsaid, DELETED)).toEqual({ taken: [], known: ['noteId'] });
    expect(openApiParameterNames(unsaid, NOTE)).toEqual({ taken: [], known: ['noteId'] });
    const own = readingOf(
      written(
        '      operationId: deleteNote\n',
        '      operationId: deleteNote\n      parameters:\n        - name: noteId\n          in: path\n          required: true\n',
      ).replace(SHARED, ''),
    );
    expect(openApiParameterNames(own, DELETED)).toEqual({ taken: ['noteId'], known: [] });
  });

  it('is none for a place that is no such list', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiParameterNames(reading, ['components', 'parameters'])).toBeNull();
    expect(openApiParameterNames(reading, ['components', 'links', 'readNote', 'parameters'])).toBeNull();
  });
});

describe('the reusable parameters a list can name', () => {
  const offered = (text: string, at: string[], carried?: string) =>
    openApiParametersOffered(readingOf(text), at, carried)?.map(({ name }) => name);
  const NOTE_ID = { written: '#/components/parameters/noteId', name: 'noteId', place: 'path' };
  const LIMIT = { written: '#/components/parameters/limit', name: 'limit', place: 'query' };
  const LIMIT_REF = "        - $ref: '#/components/parameters/limit'\n";

  it('are those it names by no reference yet, each by its name with where a call carries it', () => {
    const unsaid = readingOf(written(SHARED, ''));
    expect(openApiParametersOffered(unsaid, DELETED)).toEqual([NOTE_ID, LIMIT]);
    expect(openApiParametersOffered(unsaid, NOTE)).toEqual([NOTE_ID, LIMIT]);
    // The path's own list names `noteId` already.
    expect(openApiParametersOffered(readingOf(NOTES_HTTP), NOTE)).toEqual([LIMIT]);
  });

  it('are none of those the path item shares with the operation: the operation holds them already', () => {
    expect(openApiParametersOffered(readingOf(NOTES_HTTP), DELETED)).toEqual([LIMIT]);
  });

  it('are none of those the list holds a parameter of the same name and place for, written in place', () => {
    expect(offered(written(LIMIT_REF, ''), LISTED)).toEqual(['limit']);
    const own = written(
      LIMIT_REF,
      '        - name: limit\n          in: query\n          schema:\n            type: integer\n',
    );
    expect(offered(own, LISTED)).toEqual([]);
  });

  it('are none carried in the path where the address has no such name in braces, or the holder is called at none', () => {
    // `/notes` has no `{noteId}`: of the two, the list names `limit` already.
    expect(offered(NOTES_HTTP, LISTED)).toEqual([]);
    expect(offered(written(LIMIT_REF, ''), LISTED)).toEqual(['limit']);
    expect(offered(NOTES_HTTP, ['webhooks', 'noteChanged', 'post', 'parameters'])).toEqual(['limit']);
    expect(offered(NOTES_HTTP, CALLED)).toEqual(['limit']);
    // A reusable path item is called wherever a path names it: it can name any.
    expect(offered(NOTES_HTTP, ['components', 'pathItems', 'me', 'parameters'])).toEqual(['noteId', 'limit']);
    expect(offered(NOTES_HTTP, ['components', 'pathItems', 'me', 'get', 'parameters'])).toEqual(['noteId', 'limit']);
  });

  it('are a header’s among the headers, and any other’s among the rest', () => {
    const text = written('  parameters:\n    noteId:\n', `${HEADER}    noteId:\n`);
    expect(openApiParametersOffered(readingOf(text), LISTED, 'header')).toEqual([
      { written: '#/components/parameters/requestId', name: 'requestId', place: 'header' },
    ]);
    expect(offered(text, DELETED)).toEqual(['limit']);
    expect(offered(NOTES_HTTP, LISTED, 'header')).toEqual([]);
  });

  it('are none for a place that is no such list', () => {
    expect(openApiParametersOffered(readingOf(NOTES_HTTP), ['components', 'parameters'])).toBeNull();
  });
});
