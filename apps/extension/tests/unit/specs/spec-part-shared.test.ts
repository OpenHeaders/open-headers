/**
 * What a spec's page changes of a schema a part writes in place, to
 * have it written as a reference to a reusable one.
 *
 * Pins the contract: named after a reusable schema the text holds, the
 * schema's own lines are written over by the reference, as one stretch.
 * Named after one the text holds none by yet, what the schema said is
 * written under that name as the last of the text's reusable schemas —
 * their section's key with it where the text writes none — and the
 * reference stands in its place: two stretches, in the text's order,
 * that share no place. The caret is left on the key of what holds the
 * schema, a place of the text as it was and, moved by what was written
 * above it, of the text written. The reusable schemas are where the
 * text keeps them, by the version it declares. No plan wherever the
 * door says none.
 */

import { planSpecShared, type SpecSharing } from '@openheaders/ui/workbench/components/specs/spec-part-shared';
import { convertSpecText } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { describe, expect, it } from 'vitest';
import { NOTE_TOPICS } from '../../__fixtures__/asyncapi-note-topics';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

const CONTENT = ['paths', '/notes', 'get', 'responses', '200', 'content'];
const CSV = [...CONTENT, 'text/csv', 'schema'];
const LIMIT = ['components', 'parameters', 'limit', 'schema'];
const IN_PLACE = '            text/csv:\n              schema:\n                type: string\n';
const NAMED = "            text/csv:\n              schema:\n                $ref: '#/components/schemas/";
const UNUSED = '    Unused:\n      type: object\n';

const plan = (text: string, path: readonly string[], name: string, made: boolean) =>
  planSpecShared(text, 'openapi-3.1', 'yaml', { path, name, made });

/** A text with a plan's stretches written, the last first: each stands where the text before it left it. */
function written(text: string, sharing: SpecSharing | null): string {
  if (sharing === null) throw new Error('no plan');
  return [...sharing.stretches]
    .reverse()
    .reduce((left, { offset, end, text: lines }) => left.slice(0, offset) + lines + left.slice(end), text);
}

/** The fixture with other lines in place of some of its own. */
function fixtureWith(from: string, to: string): string {
  const text = NOTES_HTTP.replace(from, to);
  if (text === NOTES_HTTP) throw new Error('the fixture writes those lines otherwise');
  return text;
}

/** A text with one operation, whose one body writes its schema in place as `schema`; `head` is its first line. */
const alone = (schema: string, head = 'openapi: 3.1.0') =>
  `${head}\ninfo:\n  title: Notes\n  version: 1.0.0\npaths:\n  /notes:\n    get:\n      responses:\n        '200':\n          description: One page of notes\n          content:\n            text/csv:\n${schema}`;

describe('a schema written as a reference to a reusable schema the text holds', () => {
  it('writes the reference over the schema’s own lines, as one stretch, and changes no other line', () => {
    const sharing = plan(NOTES_HTTP, CSV, 'Note', false);
    expect(sharing?.stretches).toHaveLength(1);
    expect(written(NOTES_HTTP, sharing)).toBe(fixtureWith(IN_PLACE, `${NAMED}Note'\n`));
  });

  it('leaves the caret on the key of the content type, a place both texts share', () => {
    const sharing = plan(NOTES_HTTP, CSV, 'Note', false);
    const at = NOTES_HTTP.indexOf('text/csv:');
    expect(sharing?.caret).toEqual({ from: at, to: at });
    expect(written(NOTES_HTTP, sharing).slice(at, at + 9)).toBe('text/csv:');
  });
});

describe('a schema written as a reference to a reusable schema made of it', () => {
  it('writes what it said as the last of the reusable schemas, and the reference in its place, in the text’s order', () => {
    const sharing = plan(NOTES_HTTP, CSV, 'NotesCsv', true);
    expect(sharing?.stretches).toHaveLength(2);
    const [above, below] = sharing?.stretches ?? [];
    expect(above.offset).toBeLessThan(below.offset);
    expect(above.end).toBeLessThanOrEqual(below.offset);
    expect(written(NOTES_HTTP, sharing)).toBe(
      fixtureWith(IN_PLACE, `${NAMED}NotesCsv'\n`).replace(UNUSED, `${UNUSED}    NotesCsv:\n      type: string\n`),
    );
  });

  it('moves the caret by what was written above it, where the reusable schemas stand over the schema', () => {
    const sharing = plan(NOTES_HTTP, LIMIT, 'PageSize', true);
    const made = '    PageSize:\n      type: integer\n      default: 20\n';
    const next = written(NOTES_HTTP, sharing);
    expect(next).toContain(`${UNUSED}${made}`);
    expect(next).toContain(
      "    limit:\n      name: limit\n      in: query\n      description: How many notes a page holds\n      schema:\n        $ref: '#/components/schemas/PageSize'\n",
    );
    const from = NOTES_HTTP.indexOf('    limit:\n      name: limit') + 4;
    expect(sharing?.caret).toEqual({ from, to: from + made.length });
    expect(next.slice(from + made.length, from + made.length + 6)).toBe('limit:');
  });

  it('writes the section of the reusable schemas with it where the text writes none, the two stretches meeting at the text’s end', () => {
    const text = alone('              schema:\n                type: string\n');
    const sharing = plan(text, CSV, 'NotesCsv', true);
    const [above, below] = sharing?.stretches ?? [];
    expect(above.end).toBe(text.length);
    expect(below.offset).toBe(text.length);
    expect(written(text, sharing)).toBe(
      `${alone("              schema:\n                $ref: '#/components/schemas/NotesCsv'\n")}components:\n  schemas:\n    NotesCsv:\n      type: string\n`,
    );
  });

  it('says what the schema said as the text wrote it: a comment, a line that says nothing, lines set deeper', () => {
    const said =
      '                type: object # a row\n\n                properties:\n                  id:\n                    type: string\n';
    const text = fixtureWith(IN_PLACE, `            text/csv:\n              schema:\n${said}`);
    expect(written(text, plan(text, CSV, 'NotesCsv', true))).toContain(
      `${UNUSED}    NotesCsv:\n      type: object # a row\n\n      properties:\n        id:\n          type: string\n`,
    );
  });

  it('says a schema written in braces on its key’s line the same way', () => {
    const text = fixtureWith(IN_PLACE, '            text/csv:\n              schema: { type: string }\n');
    const next = written(text, plan(text, CSV, 'NotesCsv', true));
    expect(next).toContain(`${UNUSED}    NotesCsv: { type: string }\n`);
    expect(next).toContain(`${NAMED}NotesCsv'\n`);
  });

  it('quotes a name the syntax would read as no text', () => {
    expect(written(NOTES_HTTP, plan(NOTES_HTTP, CSV, '2024', true))).toContain(
      `${UNUSED}    '2024':\n      type: string\n`,
    );
  });
});

describe('a schema of a text that keeps its reusable schemas in a section of its root', () => {
  it('is made reusable there, and named by a pointer to it', () => {
    const text = alone('              schema:\n                type: string\n', "swagger: '2.0'");
    const sharing = planSpecShared(text, 'openapi-3.0', 'yaml', { path: CSV, name: 'NotesCsv', made: true });
    expect(written(text, sharing)).toBe(
      `${alone("              schema:\n                $ref: '#/definitions/NotesCsv'\n", "swagger: '2.0'")}definitions:\n  NotesCsv:\n    type: string\n`,
    );
  });
});

describe('no plan', () => {
  it('for a name the text holds no reusable schema by, and for one to make that is taken or is no name', () => {
    expect(plan(NOTES_HTTP, CSV, 'NotesCsv', false)).toBeNull();
    expect(plan(NOTES_HTTP, CSV, 'Note', true)).toBeNull();
    expect(plan(NOTES_HTTP, CSV, 'Notes as CSV', true)).toBeNull();
    expect(plan(NOTES_HTTP, CSV, '', true)).toBeNull();
  });

  it('for a schema that is a reference already, one a schema holds, and a place that holds none', () => {
    expect(plan(NOTES_HTTP, [...CONTENT, 'application/json', 'schema'], 'Note', false)).toBeNull();
    expect(plan(NOTES_HTTP, ['components', 'schemas', 'Note', 'properties', 'id'], 'NoteId', false)).toBeNull();
    expect(plan(NOTES_HTTP, ['components', 'schemas', 'Unused'], 'Note', false)).toBeNull();
    expect(plan(NOTES_HTTP, [...CONTENT, 'application/xml', 'schema'], 'Note', false)).toBeNull();
    expect(plan(NOTES_HTTP, [...CONTENT, 'text/csv'], 'Note', false)).toBeNull();
  });

  it('for a schema that says no mapping', () => {
    const text = fixtureWith(IN_PLACE, '            text/csv:\n              schema: true\n');
    expect(plan(text, CSV, 'Note', false)).toBeNull();
  });

  it('for an entry a page cannot write by itself: one of a mapping in braces', () => {
    const text = fixtureWith(IN_PLACE, '            text/csv: { schema: { type: string } }\n');
    expect(plan(text, CSV, 'Note', false)).toBeNull();
  });

  it('for a text written in JSON, a text that does not parse, and a text of another format', () => {
    const json = convertSpecText(NOTES_HTTP, 'json', { tabSize: 2, insertSpaces: true });
    if (!json.ok) throw new Error('the fixture does not convert');
    expect(planSpecShared(json.text, 'openapi-3.1', 'json', { path: CSV, name: 'Note', made: false })).toBeNull();
    expect(plan(`${NOTES_HTTP}\n  : :\n - x`, CSV, 'Note', false)).toBeNull();
    expect(
      planSpecShared(NOTE_TOPICS, 'asyncapi', 'yaml', {
        path: ['components', 'messages', 'noteCreated', 'payload'],
        name: 'Note',
        made: false,
      }),
    ).toBeNull();
    expect(planSpecShared(NOTES_HTTP, 'graphql', 'yaml', { path: CSV, name: 'Note', made: false })).toBeNull();
  });
});
