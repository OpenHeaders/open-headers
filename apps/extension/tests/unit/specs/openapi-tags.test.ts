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
 */

import type { OpenApiReading } from '@openheaders/ui/workbench/components/specs/openapi-reading';
import {
  openApiTagListed,
  openApiTagParts,
  openApiTagsAt,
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
