/**
 * OpenAPI's examples — where a content type, a parameter and a header
 * give them, and what a page writes of them.
 *
 * Pins the contract: the map of the examples a holder names is one
 * wherever the format's way leads to a content type — a response's, a
 * request body's, a reusable part's — to a parameter or to a header,
 * written in place or as a reusable part, the text writing the map yet
 * or not, and no other map of examples is; a place is a named example
 * of such a map, the one a holder gives with no name, or neither. Any
 * text that is its own on one line is a name. An example is first
 * written with a value alone: an empty object for a content type that
 * is no text, an empty text for one that is and for a parameter and a
 * header. The one given with no name is written by name under the
 * format's word for it, saying what it said, with the new one beside
 * it. Data stands under an example's `value` and where a content type,
 * a parameter or a header gives its one with no name.
 */

import {
  openApiDataAt,
  openApiExampleAt,
  openApiExampleNameFits,
  openApiExampleSnippet,
  openApiExamplesAt,
  openApiExamplesNamed,
} from '@openheaders/ui/workbench/components/specs/openapi-examples';
import { describe, expect, it } from 'vitest';

const JSON_OK = ['paths', '/notes', 'get', 'responses', '200', 'content', 'application/json'];
const BODY = ['paths', '/notes', 'post', 'requestBody', 'content', 'application/json'];
const REUSABLE = ['components', 'requestBodies', 'NoteInput', 'content', 'application/xml'];
const WEBHOOK = ['webhooks', 'noteChanged', 'post', 'responses', '204', 'content', 'text/plain'];
const PARAMETER = ['paths', '/notes', 'get', 'parameters', '0'];
const SHARED = ['paths', '/notes/{noteId}', 'parameters', '0'];
const HEADER = ['paths', '/notes', 'get', 'responses', '200', 'headers', 'Link'];
const REUSABLE_PARAMETER = ['components', 'parameters', 'limit'];
const REUSABLE_HEADER = ['components', 'headers', 'RetryAfter'];

describe('the map of the examples a holder names', () => {
  it('is one wherever the format leads to a content type, the text writing it yet or not', () => {
    for (const media of [JSON_OK, BODY, REUSABLE, WEBHOOK]) {
      expect(openApiExamplesAt([...media, 'examples']), media.join('/')).toBe(true);
    }
  });

  it('is one of a parameter and of a header too, written in place or as a reusable part', () => {
    for (const holder of [PARAMETER, SHARED, HEADER, REUSABLE_PARAMETER, REUSABLE_HEADER]) {
      expect(openApiExamplesAt([...holder, 'examples']), holder.join('/')).toBe(true);
    }
  });

  it('is no other map of examples, no other keyword of a holder, and no place on no way', () => {
    const none: string[][] = [
      [],
      ['components', 'examples'],
      ['components', 'schemas', 'Note', 'examples'],
      ['paths', '/notes', 'get', 'responses', '200', 'examples'],
      [...PARAMETER, 'schema'],
      [...JSON_OK, 'example'],
      [...JSON_OK, 'schema'],
      [...JSON_OK, 'examples', 'firstPage'],
      ['info', 'examples'],
      ['paths', '/notes', 'get', 'examples'],
    ];
    for (const at of none) expect(openApiExamplesAt(at), at.join('/')).toBe(false);
  });
});

describe('what a place is of a holder’s examples', () => {
  it('is one it names, or its one with no name', () => {
    expect(openApiExampleAt([...JSON_OK, 'examples', 'firstPage'])).toBe('named');
    expect(openApiExampleAt([...REUSABLE, 'examples', 'a name of words'])).toBe('named');
    expect(openApiExampleAt([...JSON_OK, 'example'])).toBe('unnamed');
    // A named one may go by the format's own word.
    expect(openApiExampleAt([...JSON_OK, 'examples', 'example'])).toBe('named');
  });

  it('is the same of a parameter’s and a header’s', () => {
    expect(openApiExampleAt([...PARAMETER, 'examples', 'oneWord'])).toBe('named');
    expect(openApiExampleAt([...PARAMETER, 'example'])).toBe('unnamed');
    expect(openApiExampleAt([...HEADER, 'examples', 'next'])).toBe('named');
    expect(openApiExampleAt([...REUSABLE_HEADER, 'example'])).toBe('unnamed');
    expect(openApiExampleAt([...REUSABLE_PARAMETER, 'examples', 'few'])).toBe('named');
  });

  it('is neither for a schema’s own, a reusable example, the map itself, and what an example holds', () => {
    const none: string[][] = [
      [],
      ['components', 'schemas', 'Note', 'example'],
      [...PARAMETER, 'schema', 'example'],
      [...PARAMETER, 'examples'],
      [...PARAMETER, 'examples', 'oneWord', 'value'],
      ['components', 'examples', 'notePage'],
      [...JSON_OK, 'examples'],
      [...JSON_OK, 'examples', 'firstPage', 'value'],
      [...JSON_OK, 'schema'],
    ];
    for (const at of none) expect(openApiExampleAt(at), at.join('/')).toBeNull();
  });
});

describe('a name an example can go by', () => {
  it('is any text that is its own, on one line', () => {
    for (const name of ['firstPage', 'a first page', 'été', '200', 'a/b', 'x: y']) {
      expect(openApiExampleNameFits(name), name).toBe(true);
    }
  });

  it('is no text at all, one with space around it, and one of two lines', () => {
    for (const name of ['', ' ', ' first', 'first ', 'a\nb']) {
      expect(openApiExampleNameFits(name), JSON.stringify(name)).toBe(false);
    }
  });
});

describe('what an example is first written with', () => {
  it('is a value alone, selected: an empty object, an empty text for a content type that is text', () => {
    expect(openApiExampleSnippet('empty', JSON_OK)).toEqual({
      lines: ['empty:', '  value: {}'],
      token: '{}',
    });
    expect(openApiExampleSnippet('empty', WEBHOOK)).toEqual({ lines: ['empty:', "  value: ''"], token: "''" });
    expect(openApiExampleSnippet('empty', REUSABLE).token).toBe('{}');
  });

  it('is an empty text for a parameter and a header, whatever name the header goes by', () => {
    expect(openApiExampleSnippet('oneWord', PARAMETER)).toEqual({ lines: ['oneWord:', "  value: ''"], token: "''" });
    expect(openApiExampleSnippet('next', HEADER).token).toBe("''");
    expect(openApiExampleSnippet('few', REUSABLE_PARAMETER).token).toBe("''");
    // A header whose name reads as a content type is a header all the same.
    const named = ['components', 'headers', 'application/json'];
    expect(openApiExampleSnippet('one', named).token).toBe("''");
  });

  it('quotes a name only where the text needs it', () => {
    expect(openApiExampleSnippet('a first page', JSON_OK).lines[0]).toBe('a first page:');
    expect(openApiExampleSnippet('x: y', JSON_OK).lines[0]).toBe("'x: y':");
    expect(openApiExampleSnippet('200', JSON_OK).lines[0]).toBe("'200':");
  });
});

describe('the one example a holder gave with no name, written by name', () => {
  const added = openApiExampleSnippet('second', WEBHOOK);

  it('stands under the format’s word for it, saying what it said, with the new one beside it', () => {
    expect(openApiExamplesNamed([': ok'], added)).toEqual({
      lines: ['examples:', '  example:', '    value: ok', '  second:', "    value: ''"],
      token: "''",
    });
  });

  it('keeps every line it said as far in from its new key as it was from its own, an empty line empty', () => {
    expect(openApiExamplesNamed([': |', '  id,title', '', '  note_1,Release'], added).lines).toEqual([
      'examples:',
      '  example:',
      '    value: |',
      '      id,title',
      '',
      '      note_1,Release',
      '  second:',
      "    value: ''",
    ]);
    expect(
      openApiExamplesNamed([': # one', '  with: [a]', '  nested:', '    deep: 1'], added).lines.slice(2, 6),
    ).toEqual(['    value: # one', '      with: [a]', '      nested:', '        deep: 1']);
  });
});

describe('where an OpenAPI text holds data a page writes anew whole', () => {
  it('is under the value of an example a content type names, and of a reusable one', () => {
    expect(openApiDataAt([...JSON_OK, 'examples', 'firstPage', 'value'])).toBe(true);
    expect(openApiDataAt(['components', 'examples', 'notePage', 'value'])).toBe(true);
    expect(openApiDataAt([...PARAMETER, 'examples', 'oneWord', 'value'])).toBe(true);
  });

  it('is under the other keyword an example says its data by, and never under what it says as sent', () => {
    expect(openApiDataAt([...JSON_OK, 'examples', 'firstPage', 'dataValue'])).toBe(true);
    expect(openApiDataAt(['components', 'examples', 'notePage', 'dataValue'])).toBe(true);
    // What a call carries is a text, and written as one.
    expect(openApiDataAt([...JSON_OK, 'examples', 'firstPage', 'serializedValue'])).toBe(false);
    expect(openApiDataAt([...JSON_OK, 'dataValue'])).toBe(false);
  });

  it('is where a content type, a parameter or a header gives its one with no name', () => {
    expect(openApiDataAt([...JSON_OK, 'example'])).toBe(true);
    expect(openApiDataAt([...PARAMETER, 'example'])).toBe(true);
    expect(openApiDataAt(['components', 'headers', 'RetryAfter', 'example'])).toBe(true);
  });

  it('is at no other place: an example itself, its summary, a schema’s own example, a value of no example', () => {
    const none: string[][] = [
      [],
      [...JSON_OK, 'examples', 'firstPage'],
      [...JSON_OK, 'examples', 'firstPage', 'summary'],
      [...JSON_OK, 'examples'],
      [...JSON_OK, 'schema', 'example'],
      ['components', 'schemas', 'Note', 'example'],
      ['paths', '/notes', 'get', 'example'],
      ['info', 'value'],
      [...JSON_OK, 'value'],
    ];
    for (const at of none) expect(openApiDataAt(at), at.join('/')).toBe(false);
  });
});
