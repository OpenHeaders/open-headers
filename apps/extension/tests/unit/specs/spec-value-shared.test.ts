/**
 * What a schema a part of a spec's text writes in place can be written
 * as a reference to, asked by where the schema is written.
 *
 * Pins the contract: a part's own schema of an OpenAPI text is offered
 * the reusable schemas the text holds, in the text's order, each by its
 * name and the pointer the text writes for it, and a name for one made
 * of it — any a component can go by that none of those goes by. A text
 * that holds none offers none and takes any such name. The reusable
 * schemas are those the text keeps where its declared version has it.
 * None for a schema that is a reference already, one written inside a
 * schema, a text written in JSON, a text of another format and a place
 * that holds no schema.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import { convertSpecText } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specNameRefuses } from '@openheaders/ui/workbench/components/specs/spec-value-names';
import { specValueShared } from '@openheaders/ui/workbench/components/specs/spec-value-shared';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function sourceOf(text: string, format: SpecFormat = 'openapi-3.1') {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the text has no outline');
  return readSpecCardSource(text, format, groups);
}

const CONTENT = ['paths', '/notes', 'get', 'responses', '200', 'content'];
const CSV = [...CONTENT, 'text/csv', 'schema'];
const HELD = ['NoteId', 'Note', 'NoteInput', 'NotePage', 'Problem', 'Unused'];

/** A text with one operation, whose one body writes its schema in place; `head` is its first line. */
const alone = (head: string) =>
  `${head}\ninfo:\n  title: Notes\n  version: 1.0.0\npaths:\n  /notes:\n    get:\n      responses:\n        '200':\n          description: One page of notes\n          content:\n            text/csv:\n              schema:\n                type: string\n`;

describe('what a schema written in place can be written as a reference to', () => {
  it('is any reusable schema the text holds, in its order, by name and by the pointer the text writes', () => {
    const shared = specValueShared(sourceOf(NOTES_HTTP), CSV);
    if (shared === null) throw new Error('the schema takes no reference');
    expect(shared.offers).toEqual(HELD.map((name) => ({ written: `#/components/schemas/${name}`, name })));
  });

  it('is one made of it, under a name a component can go by that no reusable schema goes by', () => {
    const shared = specValueShared(sourceOf(NOTES_HTTP), CSV);
    if (shared === null) throw new Error('the schema takes no reference');
    expect(shared.name.taken).toEqual(HELD);
    expect(shared.name.known).toEqual([]);
    expect(specNameRefuses(shared.name, 'NotesCsv')).toBe(false);
    expect(specNameRefuses(shared.name, 'Note')).toBe(true);
    expect(specNameRefuses(shared.name, 'Notes as CSV')).toBe(true);
  });

  it('answers for a reusable parameter’s and a reusable header’s own schema', () => {
    const source = sourceOf(NOTES_HTTP);
    expect(specValueShared(source, ['components', 'parameters', 'limit', 'schema'])?.offers).toHaveLength(6);
    expect(specValueShared(source, ['components', 'headers', 'RateLimitRemaining', 'schema'])).not.toBeNull();
  });

  it('offers none, and takes any name, where the text holds no reusable schema', () => {
    const shared = specValueShared(sourceOf(alone('openapi: 3.1.0')), CSV);
    expect(shared?.offers).toEqual([]);
    expect(shared?.name.taken).toEqual([]);
  });
});

describe('what a schema of a text that keeps its reusable schemas at its root can be written as a reference to', () => {
  it('is each schema kept there, by the pointer that text writes', () => {
    const text = `${alone("swagger: '2.0'")}definitions:\n  Note:\n    type: object\n`;
    expect(specValueShared(sourceOf(text, 'openapi-3.0'), CSV)).toMatchObject({
      name: { taken: ['Note'] },
      offers: [{ written: '#/definitions/Note', name: 'Note' }],
    });
    expect(specValueShared(sourceOf(alone("swagger: '2.0'"), 'openapi-3.0'), CSV)).toMatchObject({ offers: [] });
  });
});

describe('a schema a page writes no reference for', () => {
  it('is one that is a reference already, and one a schema holds', () => {
    const source = sourceOf(NOTES_HTTP);
    expect(specValueShared(source, [...CONTENT, 'application/json', 'schema'])).toBeNull();
    expect(specValueShared(source, ['components', 'schemas', 'Note'])).toBeNull();
    expect(specValueShared(source, ['components', 'schemas', 'Note', 'properties', 'id'])).toBeNull();
  });

  it('is one in braces, and any of a text written in JSON', () => {
    const braces = NOTES_HTTP.replace(
      '              schema:\n                type: string\n',
      '              schema: { type: string }\n',
    );
    expect(braces).not.toBe(NOTES_HTTP);
    // The entry's key starts its line: a page writes it anew whatever style its value is in.
    expect(specValueShared(sourceOf(braces), CSV)).not.toBeNull();
    const held = NOTES_HTTP.replace(
      '            text/csv:\n              schema:\n                type: string\n',
      '            text/csv: { schema: { type: string } }\n',
    );
    expect(held).not.toBe(NOTES_HTTP);
    expect(specValueShared(sourceOf(held), CSV)).toBeNull();
    const json = convertSpecText(NOTES_HTTP, 'json', { tabSize: 2, insertSpaces: true });
    if (!json.ok) throw new Error('the fixture does not convert');
    expect(specValueShared(sourceOf(json.text), CSV)).toBeNull();
  });

  it('is a place that holds no schema, and any place of a text of another format', () => {
    expect(specValueShared(sourceOf(NOTES_HTTP), [...CONTENT, 'text/csv'])).toBeNull();
    expect(specValueShared(sourceOf(NOTES_HTTP), [...CONTENT, 'application/xml', 'schema'])).toBeNull();
    expect(
      specValueShared(sourceOf(NOTE_TOPICS, 'asyncapi'), ['components', 'messages', 'noteCreated', 'payload']),
    ).toBeNull();
  });
});
