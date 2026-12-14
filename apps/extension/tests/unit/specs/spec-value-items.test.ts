/**
 * What a list of a spec's text can be given as an item more, asked by
 * where the list is written.
 *
 * Pins the contract: the parameters an operation and a path item of an
 * OpenAPI text write take a parameter written in place under a name —
 * the names taken, the names known, and among the headers whether a
 * text is a name at all — and a reference to a reusable parameter the
 * list does not name yet, each by its name with where a call carries it
 * beside it. A list the text writes none of yet answers the same, where
 * what holds it takes its key. None for a list a page writes no item
 * into by itself — one in braces, one under a holder in braces — for a
 * place that is no such list, in a text written in JSON, in a text of
 * another format and in a text no reader reads.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { convertSpecText } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueNewItem, specValueOffers } from '@openheaders/ui/workbench/components/specs/spec-value-items';
import { specNameRefuses } from '@openheaders/ui/workbench/components/specs/spec-value-names';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function sourceOf(text: string, format: SpecFormat = 'openapi-3.1') {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the text has no outline');
  return readSpecCardSource(text, format, groups);
}

/** The fixture with other lines in place of some of its own. */
function written(from: string, to: string): string {
  const text = NOTES_HTTP.replace(from, to);
  if (text === NOTES_HTTP) throw new Error('the fixture writes those lines otherwise');
  return text;
}

const LISTED = ['paths', '/notes', 'get', 'parameters'];
const DELETED = ['paths', '/notes/{noteId}', 'delete', 'parameters'];
const GONE = "        '204':\n          description: The note is deleted\n";

describe('what the name of a parameter more of a list can be written as', () => {
  it('is a name the list holds none under yet in the place it would be given', () => {
    const names = specValueNewItem(sourceOf(NOTES_HTTP), LISTED);
    if (names === null) throw new Error('the list takes no parameter');
    expect(names.taken).toEqual(['limit', 'tag']);
    expect(specNameRefuses(names, 'tag')).toBe(true);
    expect(specNameRefuses(names, 'limit')).toBe(true);
    expect(specNameRefuses(names, 'session')).toBe(false);
    expect(specNameRefuses(names, 'cursor')).toBe(false);
  });

  it('is among the headers a name HTTP writes as one, over the ones a call is likeliest to carry', () => {
    const names = specValueNewItem(sourceOf(NOTES_HTTP), LISTED, 'header');
    if (names === null) throw new Error('the list takes no header');
    expect(names.known).toEqual(expect.arrayContaining(['Idempotency-Key', 'If-Match']));
    expect(specNameRefuses(names, 'If-Match')).toBe(false);
    expect(specNameRefuses(names, 'Retry After')).toBe(true);
  });

  it('is one where the operation writes no list yet: the list’s key is then written with its first item', () => {
    expect(specValueNewItem(sourceOf(NOTES_HTTP), DELETED)).toEqual({ taken: [], known: [] });
    expect(specValueNewItem(sourceOf(NOTES_HTTP), ['webhooks', 'noteChanged', 'post', 'parameters'])).toEqual({
      taken: [],
      known: [],
    });
    expect(specValueNewItem(sourceOf(NOTES_HTTP), ['components', 'pathItems', 'me', 'parameters'])).not.toBeNull();
  });

  it('is none where a page writes no item by itself: a list in braces, an operation in braces, a path written as a reference', () => {
    const braces = written('      operationId: deleteNote\n', '      operationId: deleteNote\n      parameters: []\n');
    expect(specValueNewItem(sourceOf(braces), DELETED)).toBeNull();
    const inline = written(
      `      tags: [notes]\n      operationId: deleteNote\n      security: []\n      responses:\n${GONE}`,
      "      { responses: { '204': { description: The note is deleted } } }\n",
    );
    expect(specValueNewItem(sourceOf(inline), DELETED)).toBeNull();
    expect(specValueNewItem(sourceOf(NOTES_HTTP), ['paths', '/me', 'parameters'])).toBeNull();
    expect(specValueNewItem(sourceOf(NOTES_HTTP), ['paths', '/gone', 'get', 'parameters'])).toBeNull();
  });

  it('is none for a place that is no such list', () => {
    expect(specValueNewItem(sourceOf(NOTES_HTTP), ['components', 'parameters'])).toBeNull();
    expect(specValueNewItem(sourceOf(NOTES_HTTP), ['paths', '/notes', 'get', 'tags'])).toBeNull();
    expect(specValueNewItem(sourceOf(NOTES_HTTP), ['servers'])).toBeNull();
  });

  it('is none in a text written in JSON, in a text of another format, and in a text no reader reads', () => {
    const json = convertSpecText(NOTES_HTTP, 'json', { tabSize: 2, insertSpaces: true });
    if (!json.ok) throw new Error('the fixture does not convert');
    expect(specValueNewItem(sourceOf(json.text), LISTED)).toBeNull();
    expect(specValueNewItem(sourceOf(NOTE_TOPICS, 'asyncapi'), ['channels', 'notes', 'parameters'])).toBeNull();
    expect(specValueNewItem({ format: 'graphql', label: 'GraphQL', groups: [], document: null }, LISTED)).toBeNull();
  });
});

describe('the reusable parts a list can be given a reference to', () => {
  it('are the reusable parameters the list does not name, each with where a call carries it beside its name', () => {
    expect(specValueOffers(sourceOf(NOTES_HTTP), DELETED)).toEqual([
      { written: '#/components/parameters/limit', name: 'limit', detail: 'query' },
    ]);
    expect(
      specValueOffers(sourceOf(NOTES_HTTP), ['components', 'pathItems', 'me', 'parameters']).map(({ name }) => name),
    ).toEqual(['noteId', 'limit']);
    // The list names `limit` already, and its address has no `{noteId}`.
    expect(specValueOffers(sourceOf(NOTES_HTTP), LISTED)).toEqual([]);
    expect(specValueOffers(sourceOf(NOTES_HTTP), DELETED, 'header')).toEqual([]);
  });

  it('are none where a page writes no item into the list by itself, and in a text that takes no edit', () => {
    const braces = written('      operationId: deleteNote\n', '      operationId: deleteNote\n      parameters: []\n');
    expect(specValueOffers(sourceOf(braces), DELETED)).toEqual([]);
    expect(specValueOffers(sourceOf(NOTES_HTTP), ['components', 'parameters'])).toEqual([]);
    const json = convertSpecText(NOTES_HTTP, 'json', { tabSize: 2, insertSpaces: true });
    if (!json.ok) throw new Error('the fixture does not convert');
    expect(specValueOffers(sourceOf(json.text), DELETED)).toEqual([]);
  });
});
