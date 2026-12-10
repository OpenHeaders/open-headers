/**
 * The tags of an OpenAPI text — what a tag is by its name, and where a
 * part names its tags.
 *
 * Pins the contract: a name the document lists a tag by is that tag,
 * with its own row and the description the document gives it; a name it
 * lists none by is none of the document's, however alike the names
 * read. The list by which an operation names its tags is `tags` under
 * an operation, wherever one is written — under a path, a webhook, a
 * reusable path item, an address a callback calls — and no other place:
 * not the document's own list of its tags, nor the keyword under
 * anything that is no operation. Words name the document's tags each by
 * itself, a word the document lists no tag by naming none.
 *
 * The tags known for a new one of a list are every tag the text says —
 * the names the document lists a tag by and the words its operations
 * name, wherever an operation is written — each once, less the words
 * the list holds, a word before every longer one that starts with it.
 * What is no tag is not among them: a list under the keyword at a place
 * that is no operation's, a name or a word that is no text.
 */

import type { OpenApiReading } from '@openheaders/ui/workbench/components/specs/openapi-reading';
import {
  openApiTagListed,
  openApiTagParts,
  openApiTagsAt,
  openApiTagsKnown,
} from '@openheaders/ui/workbench/components/specs/openapi-tags';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function readingOf(text: string): OpenApiReading {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the text has no outline');
  const { document } = readSpecCardSource(text, 'openapi-3.1', groups);
  if (document?.format !== 'openapi') throw new Error('the text has no reader');
  return document.reading;
}

describe('a tag of an OpenAPI text, by its name', () => {
  it('is the tag the document lists by that name, with its row and its description', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiTagListed(reading, 'notes')).toEqual({
      outlineKey: 'tag:notes',
      description: 'Notes and their content',
    });
    expect(openApiTagListed(reading, 'account')).toEqual({
      outlineKey: 'tag:account',
      description: 'The signed-in person',
    });
  });

  it('says no description where the document gives the tag none', () => {
    const bare = NOTES_HTTP.replace('    description: The signed-in person\n', '');
    expect(bare).not.toBe(NOTES_HTTP);
    expect(openApiTagListed(readingOf(bare), 'account')).toEqual({ outlineKey: 'tag:account' });
  });

  it('is none for a name the document lists no tag by', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiTagListed(reading, 'Notes')).toBeUndefined();
    expect(openApiTagListed(reading, 'drafts')).toBeUndefined();
    expect(openApiTagListed(reading, '')).toBeUndefined();
  });
});

describe('the list by which an operation of an OpenAPI text names its tags', () => {
  const ADDRESS = '{$request.body#/callbackUrl}';

  it('is `tags` under an operation, wherever one is written', () => {
    expect(openApiTagsAt(['paths', '/notes', 'get', 'tags'])).toBe(true);
    expect(openApiTagsAt(['webhooks', 'noteChanged', 'post', 'tags'])).toBe(true);
    expect(openApiTagsAt(['components', 'pathItems', 'me', 'get', 'tags'])).toBe(true);
    expect(openApiTagsAt(['components', 'callbacks', 'noteCreated', ADDRESS, 'post', 'tags'])).toBe(true);
    expect(openApiTagsAt(['paths', '/notes', 'post', 'callbacks', 'created', ADDRESS, 'post', 'tags'])).toBe(true);
  });

  it('is not the document’s own list of its tags, nor an item of either list', () => {
    expect(openApiTagsAt(['tags'])).toBe(false);
    expect(openApiTagsAt(['tags', '0'])).toBe(false);
    expect(openApiTagsAt(['paths', '/notes', 'get', 'tags', '0'])).toBe(false);
    expect(openApiTagsAt(['paths', '/notes', 'get'])).toBe(false);
    expect(openApiTagsAt([])).toBe(false);
  });

  it('is not the keyword under anything that is no operation', () => {
    expect(openApiTagsAt(['paths', '/notes', 'tags'])).toBe(false);
    expect(openApiTagsAt(['paths', '/notes', 'get', 'parameters', '0', 'tags'])).toBe(false);
    expect(openApiTagsAt(['paths', '/notes', 'get', 'responses', '200', 'tags'])).toBe(false);
    expect(openApiTagsAt(['components', 'schemas', 'Note', 'properties', 'tags'])).toBe(false);
    expect(openApiTagsAt(['components', 'schemas', 'get', 'tags'])).toBe(false);
    expect(openApiTagsAt(['x-paths', '/notes', 'get', 'tags'])).toBe(false);
  });
});

describe('the tags of an OpenAPI document that words name', () => {
  it('are each named by its word, with what the document says of it, in the order the words stand in', () => {
    const parts = openApiTagParts(readingOf(NOTES_HTTP), ['account', 'drafts', 'notes']);
    expect([...parts]).toEqual([
      ['account', { outlineKey: 'tag:account', detail: 'The signed-in person' }],
      ['notes', { outlineKey: 'tag:notes', detail: 'Notes and their content' }],
    ]);
  });

  it('are none where the document lists no tag by any of the words, and for no word', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiTagParts(reading, ['drafts', 'Notes']).size).toBe(0);
    expect(openApiTagParts(reading, []).size).toBe(0);
  });
});

describe('the tags known for a new one of a list an operation names its tags in', () => {
  /** The fixture with one of its lines written another way. */
  function saying(line: string, written: string, text = NOTES_HTTP): string {
    const said = text.replace(line, written);
    if (said === text) throw new Error(`the text has no line ${line}`);
    return said;
  }

  it('are the tags the document lists, less the ones the list holds', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiTagsKnown(reading, [])).toEqual(['account', 'notes']);
    expect(openApiTagsKnown(reading, ['notes'])).toEqual(['account']);
    expect(openApiTagsKnown(reading, ['account', 'notes'])).toEqual([]);
    // A word the text says no tag by takes none out.
    expect(openApiTagsKnown(reading, ['Notes', 'drafts'])).toEqual(['account', 'notes']);
  });

  it('are the words the operations name too, wherever an operation is written, each once', () => {
    let text = saying(
      '    post:\n      tags: [notes]\n      summary: Create a note',
      '    post:\n      tags: [notes, drafts]\n      summary: Create a note',
    );
    text = saying(
      '      tags: [notes]\n      summary: A note changed',
      '      tags: [notes, events]\n      summary: A note changed',
      text,
    );
    text = saying('        tags: [account]\n', '        tags:\n          - account\n          - people\n', text);
    text = saying(
      '        post:\n          summary: The note was created',
      '        post:\n          tags: [hooks, drafts]\n          summary: The note was created',
      text,
    );
    const reading = readingOf(text);
    expect(openApiTagsKnown(reading, [])).toEqual(['account', 'drafts', 'events', 'hooks', 'notes', 'people']);
    expect(openApiTagsKnown(reading, ['notes', 'drafts'])).toEqual(['account', 'events', 'hooks', 'people']);
  });

  it('are the words of the operations alone in a text whose document lists no tag', () => {
    const listed =
      'tags:\n  - name: notes\n    description: Notes and their content\n    externalDocs:\n      url: https://openheaders.io/docs/notes\n  - name: account\n    description: The signed-in person\n\n';
    const reading = readingOf(saying(listed, ''));
    expect(reading.tags).toEqual([]);
    expect(openApiTagsKnown(reading, [])).toEqual(['account', 'notes']);
  });

  it('hold no list under the keyword at a place that is no operation’s', () => {
    let text = saying('    summary: The notes collection\n', '    summary: The notes collection\n    tags: [x-path]\n');
    text = saying(
      '        items: []\n        nextCursor: null\n',
      '        items: []\n        tags: [x-example]\n',
      text,
    );
    text = saying(
      '        tags:\n          type: array\n',
      '        tags:\n          type: array\n          tags: [x-schema]\n',
      text,
    );
    text = saying(
      "        '204':\n          description: The note is deleted\n",
      "        '204':\n          description: The note is deleted\n          tags: [x-response]\n",
      text,
    );
    expect(openApiTagsKnown(readingOf(text), [])).toEqual(['account', 'notes']);
  });

  it('hold a name the document writes as a number as its text, and no name or word that is no text', () => {
    let text = saying('  - name: account\n', '  - name: 2024\n');
    text = saying(
      '    delete:\n      tags: [notes]\n',
      "    delete:\n      tags: [notes, 7, '', null, [nested], drafts]\n",
      text,
    );
    text = saying(
      '    description: Notes and their content\n',
      '    description: Notes and their content\n  - description: A tag that says no name\n',
      text,
    );
    expect(openApiTagsKnown(readingOf(text), [])).toEqual(['2024', 'account', 'drafts', 'notes']);
  });

  it('stand a word before every longer one that starts with it', () => {
    const text = saying(
      '    delete:\n      tags: [notes]\n',
      '    delete:\n      tags: [notes-archive, note, Notes]\n',
    );
    const known = openApiTagsKnown(readingOf(text), []);
    expect(known).toEqual(['Notes', 'account', 'note', 'notes', 'notes-archive']);
    // What a typed word spells out is the first tag that starts with it.
    for (const word of known) expect(known.find((other) => other.startsWith(word))).toBe(word);
  });

  it('are the same for every list of one reading, whichever asks first', () => {
    const reading = readingOf(NOTES_HTTP);
    expect(openApiTagsKnown(reading, ['account'])).toEqual(['notes']);
    expect(openApiTagsKnown(reading, [])).toEqual(['account', 'notes']);
    expect(openApiTagsKnown(reading, ['notes'])).toEqual(['account']);
  });
});
