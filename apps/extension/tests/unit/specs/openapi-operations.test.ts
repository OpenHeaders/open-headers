/**
 * The operations a 3.2 text writes under `query` and under the methods
 * of `additionalOperations`, on every surface that lists an operation:
 * the sidebar's outline, the page's rows, a card, what names a schema's
 * users, a path's own card, the editor's hover, what an operation takes
 * and an Add on its path. A text that declares a version before 3.2
 * lists none of them.
 */

import {
  annotatedFormatOf,
  lookupSpecAnnotation,
} from '@openheaders/ui/workbench/components/specs/openapi-annotations';
import { openApiLackedFields } from '@openheaders/ui/workbench/components/specs/openapi-fields';
import { openApiParameterPlace } from '@openheaders/ui/workbench/components/specs/openapi-parameters';
import {
  buildSpecCardOf,
  readSpecCardSource,
  type SpecCardSection,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import type { SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { planSpecInsertion } from '@openheaders/ui/workbench/components/specs/spec-outline-insert';
import { buildSpecPage } from '@openheaders/ui/workbench/components/specs/spec-page';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';

const NOTES_32 = `openapi: 3.2.0
info:
  title: Notes API
  version: 1.0.0
paths:
  /notes/{noteId}:
    parameters:
      - name: noteId
        in: path
        required: true
        schema:
          type: string
    get:
      summary: Read a note
      responses:
        '200':
          description: OK
    query:
      summary: Search a note
      tags: [search]
      requestBody:
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/Search'
      responses:
        '200':
          description: OK
    additionalOperations:
      COPY:
        summary: Copy a note
        responses:
          '204':
            description: Copied
      POST:
        summary: Written under the wrong key
components:
  schemas:
    Search:
      type: object
`;

const NOTES_31 = NOTES_32.replace('openapi: 3.2.0', 'openapi: 3.1.0');

const PATH = '/notes/{noteId}';
const QUERY_KEY = `operation:${PATH}:query`;
const COPY_KEY = `operation:${PATH}:COPY`;
const COPY_AT = ['paths', PATH, 'additionalOperations', 'COPY'];

function outlineOf(text: string): SpecOutlineNode[] {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the fixture does not parse');
  return groups;
}

function sourceOf(text: string) {
  return readSpecCardSource(text, 'openapi-3.1', outlineOf(text));
}

function readingOf(text: string) {
  const { document } = sourceOf(text);
  if (document === null || document.format !== 'openapi') throw new Error('the fixture has no reading');
  return document.reading;
}

function operationRows(text: string): SpecOutlineNode[] {
  const paths = outlineOf(text).find((group) => group.key === 'paths');
  return paths?.children.find((path) => path.key === `path:${PATH}`)?.children ?? [];
}

function cardOf(text: string, outlineKey: string) {
  const card = buildSpecCardOf(sourceOf(text), outlineKey);
  if (card === null) throw new Error(`the text has no card ${outlineKey}`);
  return card;
}

function linksUnder(sections: readonly SpecCardSection[], label: string) {
  const section = sections.find(
    (held) => held.kind === 'links' && held.heading?.kind === 'label' && held.heading.label === label,
  );
  return section?.kind === 'links' ? section.links : [];
}

describe('the sidebar’s outline of a 3.2 text', () => {
  it('lists an operation under `query` and under each other method, in the path’s order', () => {
    const rows = operationRows(NOTES_32);
    expect(rows.map((row) => row.key)).toEqual([`operation:${PATH}:get`, QUERY_KEY, COPY_KEY]);
    expect(rows.map((row) => row.method)).toEqual(['GET', 'QUERY', 'COPY']);
    expect(rows.map((row) => row.label)).toEqual(['Read a note', 'Search a note', 'Copy a note']);
  });

  it('places each row at its own lines of the text', () => {
    const [, query, copy] = operationRows(NOTES_32);
    expect(NOTES_32.slice(query.offset ?? 0).startsWith('query:')).toBe(true);
    expect(NOTES_32.slice(copy.offset ?? 0).startsWith('COPY:')).toBe(true);
  });

  it('lists the verbs’ operations alone for a text that declares 3.1', () => {
    expect(operationRows(NOTES_31).map((row) => row.method)).toEqual(['GET']);
  });
});

describe('the page of a 3.2 text', () => {
  it('has a row for each operation, by its method, and lists one under the tag it names', () => {
    const page = buildSpecPage(sourceOf(NOTES_32));
    const paths = page?.sections.find((section) => section.outlineKey === 'paths');
    const rows = paths?.groups[0]?.rows ?? [];
    expect(rows.map((row) => [row.method, row.name])).toEqual([
      ['GET', 'Read a note'],
      ['QUERY', 'Search a note'],
      ['COPY', 'Copy a note'],
    ]);
    expect(paths?.tagged?.groups.map((group) => [group.text, group.rows.map((row) => row.method)])).toEqual([
      ['search', ['QUERY']],
    ]);
  });
});

describe('the card of an operation of another method', () => {
  it('says its method, the address it is called at and the parameters its path shares with it', () => {
    const card = cardOf(NOTES_32, COPY_KEY);
    expect(card.method).toBe('COPY');
    expect(card.title).toBe('Copy a note');
    expect(card.url).toEqual({ path: PATH });
    // Its own list stands first, with none; what its path shares follows under a note.
    const shared = card.sections.find((section) => section.kind === 'fields' && section.note === 'sharedParameters');
    expect(shared?.kind === 'fields' ? shared.fields.map((field) => field.name) : []).toEqual(['noteId']);
  });

  it('is named as a user of the schema it refers to, by its method and its path', () => {
    const users = linksUnder(cardOf(NOTES_32, 'schema:Search').sections, 'usedBy');
    expect(users.map((user) => [user.method, user.label, user.outlineKey])).toEqual([['QUERY', PATH, QUERY_KEY]]);
  });
});

describe('the card of a path of a 3.2 text', () => {
  it('names each of its operations, and draws their keys no other way', () => {
    const { sections } = cardOf(NOTES_32, `path:${PATH}`);
    expect(linksUnder(sections, 'operations').map((link) => link.method)).toEqual(['GET', 'QUERY', 'COPY']);
    expect(sections.some((section) => section.kind === 'lines')).toBe(false);
  });

  it('draws `query` and the other methods as the text wrote them where the text declares 3.1', () => {
    const { sections } = cardOf(NOTES_31, `path:${PATH}`);
    expect(linksUnder(sections, 'operations').map((link) => link.method)).toEqual(['GET']);
    expect(sections.some((section) => section.kind === 'lines')).toBe(true);
  });
});

describe('what an operation of another method takes', () => {
  it('is what any operation does: the fields it does not say yet', () => {
    const lacked = openApiLackedFields(readingOf(NOTES_32), COPY_AT).map((field) => field.keyword);
    expect(lacked).toEqual(['description', 'operationId', 'requestBody', 'externalDocs']);
  });

  it('carries a parameter named in its path’s address in the path', () => {
    expect(openApiParameterPlace([...COPY_AT, 'parameters'], 'noteId')).toBe('path');
    expect(openApiParameterPlace([...COPY_AT, 'parameters'], 'limit')).toBe('query');
  });
});

describe('the editor’s hover over a path’s operations', () => {
  const format32 = annotatedFormatOf({ major: 3, minor: 2, edition: false }, 'openapi-3.1');

  it('describes `query` and the other methods in a 3.2 text', () => {
    expect(format32).toBe('openapi-3.2');
    expect(lookupSpecAnnotation(['paths', PATH, 'query'], format32)).toBe(
      'A definition of a QUERY operation on this path.',
    );
    expect(lookupSpecAnnotation(['paths', PATH, 'additionalOperations'], format32)).toContain(
      'same capitalization that is to be sent',
    );
    expect(lookupSpecAnnotation(COPY_AT, format32)).toBe('A definition of an operation of this method on this path.');
    expect(lookupSpecAnnotation([...COPY_AT, 'summary'], format32)).toBe('A short summary of what the operation does.');
    expect(lookupSpecAnnotation(['paths', PATH, 'query', 'operationId'], format32)).toContain('unique string');
  });

  it('keeps what 3.1 brought, in a 3.2 text', () => {
    expect(lookupSpecAnnotation(['info', 'summary'], format32)).toBe('A short summary of the API.');
    expect(lookupSpecAnnotation(['webhooks'], format32)).toContain('webhooks');
  });

  it('describes neither in a 3.1 text', () => {
    expect(lookupSpecAnnotation(['paths', PATH, 'query'], 'openapi-3.1')).toBeNull();
    expect(lookupSpecAnnotation(['paths', PATH, 'additionalOperations'], 'openapi-3.1')).toBeNull();
    expect(lookupSpecAnnotation(['paths', PATH, 'get'], 'openapi-3.1')).toBe(
      'A definition of a GET operation on this path.',
    );
  });
});

describe('an Add on a path', () => {
  const SEVEN = ['get', 'post', 'put', 'patch', 'delete', 'head', 'options'];
  const full = (version: string) =>
    `openapi: ${version}\ninfo:\n  title: Notes API\n  version: 1.0.0\npaths:\n  /full:\n${SEVEN.map(
      (verb) => `    ${verb}:\n      responses:\n        '200':\n          description: OK\n`,
    ).join('')}`;

  it('writes `query` once the seven verbs are taken, in a 3.2 text', () => {
    const plan = planSpecInsertion(full('3.2.0'), { kind: 'operation', pathKey: '/full' });
    expect(plan?.text).toContain('query:');
  });

  it('has nothing to write there in a 3.1 text', () => {
    expect(planSpecInsertion(full('3.1.0'), { kind: 'operation', pathKey: '/full' })).toBeNull();
  });
});
