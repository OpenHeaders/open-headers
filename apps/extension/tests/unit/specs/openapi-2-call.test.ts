/**
 * What a call carries, in an OpenAPI 2.0 text — on an operation's card
 * and a reusable part's, and for a page that writes it.
 *
 * Pins the contract: a 2.0 text is read by its own rules. A parameter
 * that is the whole body of a call, or a field of its form, is no line
 * of the parameters: it stands as the call's Body. What the text says
 * once the card says once — a body's schema and a response's stand as
 * one entry under the content types the text lists beside the
 * operation, its own list before the document's, and such a list is no
 * fact of the operation there. A parameter and a header say their type
 * of themselves, written at their own place. A response's examples
 * stand by content type. A scheme of OAuth 2.0 says its one flow as a
 * section, under the name the text writes it by: its addresses lines of
 * their own over the scopes it grants. A page writes a
 * parameter and a header with their type of themselves, a content type
 * into the operation's list, an example's data, and a schema as a
 * reference into `definitions`. A 3.x text is read and written as
 * before.
 */

import { openApiDataAt } from '@openheaders/ui/workbench/components/specs/openapi-examples';
import { openApiContentTypesAt } from '@openheaders/ui/workbench/components/specs/openapi-open-sets';
import { openApiHeldAt } from '@openheaders/ui/workbench/components/specs/openapi-places';
import { buildSpecCardOf, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import type {
  SpecCardField,
  SpecCardHeading,
  SpecCardSection,
} from '@openheaders/ui/workbench/components/specs/spec-card-shapes';
import type { SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import {
  planSpecData,
  planSpecEntry,
  planSpecItem,
  planSpecMember,
} from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { planSpecShared } from '@openheaders/ui/workbench/components/specs/spec-part-shared';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueNewItem, specValueOffers } from '@openheaders/ui/workbench/components/specs/spec-value-items';
import { specValueMembers } from '@openheaders/ui/workbench/components/specs/spec-value-members';
import { specValueShared } from '@openheaders/ui/workbench/components/specs/spec-value-shared';
import { describe, expect, it } from 'vitest';
import { NOTES_20 } from '../../__fixtures__/openapi-notes-20';

const LIST_NOTES = ['paths', '/notes', 'get'];
const WRITE_NOTE = ['paths', '/notes', 'post'];
const ATTACH = ['paths', '/notes/{id}/file', 'post'];
const LOGIN = ['paths', '/login', 'post'];

/** The fixture with other lines in place of some of its own. */
function fixtureWith(from: string, to: string): string {
  const text = NOTES_20.replace(from, to);
  if (text === NOTES_20) throw new Error('the fixture writes those lines otherwise');
  return text;
}

/** The same calls with no list of content types anywhere. */
const NO_TYPES = fixtureWith('consumes:\n  - application/json\nproduces:\n  - application/json\n', '')
  .replace('      produces:\n        - application/json\n        - application/xml\n', '')
  .replace('      consumes:\n        - application/json\n        - application/xml\n', '');
/** The same text with a list of content types on an operation that carries no body and returns none. */
const STRAY_LIST = fixtureWith(
  "      security:\n        - basic: []\n      responses:\n        '204':",
  "      security:\n        - basic: []\n      produces:\n        - text/plain\n      consumes:\n        - text/plain\n      responses:\n        '204':",
);
/** A 3.1 text whose one operation writes what a 2.0 text says a call carries by. */
const NEWER = `openapi: 3.1.0
info:
  title: Newer
  version: 1.0.0
paths:
  /notes:
    post:
      consumes:
        - application/json
      parameters:
        - name: note
          in: body
          schema:
            type: object
        - name: limit
          in: query
          type: integer
      responses:
        '200':
          description: OK
          schema:
            type: object
`;

function groupsOf(text: string): SpecOutlineNode[] {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the text has no outline');
  return groups;
}

const sourceOf = (text: string) => readSpecCardSource(text, 'openapi-3.1', groupsOf(text));

const cardOf = (text: string, outlineKey: string) => {
  const card = buildSpecCardOf(sourceOf(text), outlineKey);
  if (card === null) throw new Error(`the text has no part ${outlineKey}`);
  return card;
};

const labelOf = (heading: SpecCardHeading | null): string | null =>
  heading === null
    ? null
    : heading.kind === 'label'
      ? heading.label
      : heading.kind === 'names'
        ? heading.names.join(' ')
        : heading.text;

/** The sections a section holds. */
const inner = (section: SpecCardSection): SpecCardSection[] =>
  section.kind === 'parts' || section.kind === 'alternatives' || section.kind === 'readings' ? section.sections : [];

/** The first section under a heading, however deep it stands. */
function under(sections: readonly SpecCardSection[], label: string): SpecCardSection {
  const pending = [...sections];
  for (let section = pending.shift(); section !== undefined; section = pending.shift()) {
    if (labelOf(section.heading) === label) return section;
    pending.unshift(...inner(section));
  }
  throw new Error(`no section ${label}`);
}

const fieldsUnder = (section: SpecCardSection): SpecCardField[] => (section.kind === 'fields' ? section.fields : []);
const said = (fields: SpecCardField[]) =>
  fields.map((field) => [field.name, field.type.map((part) => part.text).join(''), field.type[0]?.at ?? null]);

/** The one entry a body or a response says its schema by: the first under the heading a schema has. */
const schemaOf = (holder: SpecCardSection): SpecCardSection => inner(under(inner(holder), 'schema'))[0];

/** A response of an operation's card, by its status. */
const responseOf = (text: string, outlineKey: string, status: string) =>
  under(inner(under(cardOf(text, outlineKey).sections, 'responses')), status);

describe('the body of a call of a 2.0 text', () => {
  it('is the parameter that is the whole of it: no line of the parameters, a section of its own', () => {
    const { sections } = cardOf(NOTES_20, 'operation:/notes:post');
    expect(fieldsUnder(under(sections, 'parameters'))).toEqual([]);
    const body = under(sections, 'body');
    expect(body).toMatchObject({
      kind: 'parts',
      chips: ['note'],
      description: 'The note to write',
      descriptionAt: [...WRITE_NOTE, 'parameters', '0', 'description'],
    });
    expect(said(inner(body).flatMap(fieldsUnder))).toEqual([
      ['required', 'true', [...WRITE_NOTE, 'parameters', '0', 'required']],
    ]);
  });

  it('says its schema once, under the content types the operation lists for it', () => {
    const schema = schemaOf(under(cardOf(NOTES_20, 'operation:/notes:post').sections, 'body'));
    expect(schema.heading).toEqual({
      kind: 'names',
      names: ['application/json', 'application/xml'],
      listAt: [...WRITE_NOTE, 'consumes'],
    });
    expect(schema).toMatchObject({ kind: 'lines', code: 'json', entry: true, typed: 'object' });
    expect(schema.ref).toEqual({
      text: 'NewNote',
      outlineKey: 'schema:NewNote',
      at: [...WRITE_NOTE, 'parameters', '0', 'schema', '$ref'],
    });
  });

  it('is the fields of a form, each a field under the content types listed, where a page writes one more', () => {
    const { sections } = cardOf(NOTES_20, 'operation:/notes/{id}/file:post');
    expect(said(fieldsUnder(under(sections, 'parameters')))).toEqual([
      ['id', 'string', [...ATTACH, 'parameters', '0', 'type']],
    ]);
    const form = schemaOf(under(sections, 'body'));
    expect(form).toMatchObject({
      kind: 'fields',
      entry: true,
      heading: { kind: 'names', names: ['multipart/form-data'], listAt: [...ATTACH, 'consumes'] },
      itemsAt: [...ATTACH, 'parameters'],
      carried: 'formData',
    });
    expect(said(fieldsUnder(form))).toEqual([
      ['title', 'string', [...ATTACH, 'parameters', '1', 'type']],
      ['file', 'file', [...ATTACH, 'parameters', '2', 'type']],
    ]);
    expect(fieldsUnder(form).map((field) => [field.required, field.place])).toEqual([
      [false, undefined],
      [true, undefined],
    ]);
  });

  it('stands under no content type where the text lists none, and says where a first is written', () => {
    const schema = schemaOf(under(cardOf(NO_TYPES, 'operation:/notes:post').sections, 'body'));
    expect(schema.heading).toEqual({ kind: 'names', names: [], listAt: [...WRITE_NOTE, 'consumes'] });
  });

  it('is none in a newer text, whatever its parameters say: they stay lines of the parameters', () => {
    const { sections } = cardOf(NEWER, 'operation:/notes:post');
    expect(fieldsUnder(under(sections, 'parameters')).map((field) => [field.name, field.place])).toEqual([
      ['limit', 'query'],
      ['note', 'body'],
    ]);
    expect(() => under(sections, 'body')).toThrow();
  });
});

describe('the content types a 2.0 text lists beside an operation', () => {
  const facts = (text: string, outlineKey: string) =>
    cardOf(text, outlineKey)
      .sections.filter((section) => section.heading === null)
      .flatMap(fieldsUnder)
      .map((field) => field.name);

  it('are no fact of the operation where what they are of stands on its card', () => {
    expect(facts(NOTES_20, 'operation:/notes:post')).toEqual(['tags']);
    expect(facts(NOTES_20, 'operation:/notes:get')).toEqual(['tags']);
    expect(facts(NOTES_20, 'operation:/notes/{id}/file:post')).toEqual(['schemes', 'tags']);
  });

  it('stay a fact of an operation that carries no body and returns none', () => {
    expect(facts(STRAY_LIST, 'operation:/notes/{id}:delete')).toEqual(['produces', 'consumes', 'tags']);
  });

  it('are the document’s where the operation writes no list: read, and no place of the operation’s', () => {
    const schema = schemaOf(responseOf(NOTES_20, 'operation:/notes/{id}:get', '200'));
    expect(schema.heading).toEqual({ kind: 'names', names: ['application/json'] });
  });

  it('stay a fact of a newer text’s operation', () => {
    expect(facts(NEWER, 'operation:/notes:post')).toEqual(['consumes', 'tags']);
  });
});

describe('a parameter and a header of a 2.0 text', () => {
  it('say their type of themselves, written at their own place', () => {
    const [label, limit] = fieldsUnder(under(cardOf(NOTES_20, 'operation:/notes:get').sections, 'parameters'));
    expect(label.type).toEqual([
      { text: 'string', at: [...LIST_NOTES, 'parameters', '0', 'items', 'type'] },
      { text: '[]' },
    ]);
    expect(limit.type).toEqual([{ text: 'integer', at: [...LIST_NOTES, 'parameters', '1', 'type'] }]);
    expect(limit.facts).toEqual([
      { text: 'int32', at: [...LIST_NOTES, 'parameters', '1', 'format'] },
      { keyword: 'default', text: '20', at: [...LIST_NOTES, 'parameters', '1', 'default'] },
      { keyword: 'maximum', text: '100', at: [...LIST_NOTES, 'parameters', '1', 'maximum'] },
    ]);
  });

  it('say so under a response too', () => {
    const headers = under(inner(responseOf(NOTES_20, 'operation:/notes:get', '200')), 'headerParameters');
    expect(said(fieldsUnder(headers))).toEqual([
      ['X-Total', 'integer', [...LIST_NOTES, 'responses', '200', 'headers', 'X-Total', 'type']],
    ]);
  });

  it('hold a schema where their items are said', () => {
    expect(openApiHeldAt([...LIST_NOTES, 'parameters', '0', 'items'])).toBe('schema');
    expect(openApiHeldAt([...LIST_NOTES, 'responses', '200', 'headers', 'X-Total', 'items'])).toBe('schema');
  });
});

describe('a response of a 2.0 text', () => {
  it('says its schema, its headers and its examples, one kind at a time', () => {
    const [kinds] = inner(responseOf(NOTES_20, 'operation:/notes:get', '200')).filter(
      (section) => section.kind === 'alternatives',
    );
    expect(inner(kinds).map((section) => [labelOf(section.heading), section.count])).toEqual([
      ['schema', undefined],
      ['headerParameters', 1],
      ['examples', 1],
    ]);
  });

  it('says its schema once, under the content types its operation’s responses come in', () => {
    const schema = schemaOf(responseOf(NOTES_20, 'operation:/notes:get', '200'));
    expect(schema.heading).toEqual({
      kind: 'names',
      names: ['application/json', 'application/xml'],
      listAt: [...LIST_NOTES, 'produces'],
    });
    expect(schema).toMatchObject({
      kind: 'readings',
      entry: true,
      typed: 'array',
      at: [...LIST_NOTES, 'responses', '200', 'schema'],
    });
    expect(openApiHeldAt([...LIST_NOTES, 'responses', '200', 'schema'])).toBe('schema');
  });

  it('gives an example under a content type, its data written where the text takes it anew', () => {
    const examples = under(inner(responseOf(NOTES_20, 'operation:/notes:get', '200')), 'examples');
    const [byType] = inner(examples);
    expect(byType).toMatchObject({ kind: 'parts', entry: true, heading: { kind: 'text', text: 'application/json' } });
    const [shown] = inner(inner(byType)[0]);
    expect(shown).toMatchObject({
      kind: 'lines',
      code: 'json',
      heading: { kind: 'label', label: 'example' },
      at: [...LIST_NOTES, 'responses', '200', 'examples', 'application/json'],
    });
    expect(shown.kind === 'lines' ? JSON.parse(shown.text) : null).toEqual([{ id: 'n1', text: 'milk' }]);
    expect(openApiDataAt([...LIST_NOTES, 'responses', '200', 'examples', 'application/json'])).toBe(true);
    expect(openApiDataAt(['components', 'examples', 'application/json'])).toBe(false);
  });

  it('says no schema where it returns no body', () => {
    const response = responseOf(NOTES_20, 'operation:/notes/{id}:delete', '204');
    expect(() => under(inner(response), 'schema')).toThrow();
  });

  it('reads the same as a reusable part, under the document’s content types', () => {
    const [schema] = inner(under(cardOf(NOTES_20, 'component:responses:Failure').sections, 'schema'));
    expect(schema.heading).toEqual({ kind: 'names', names: ['application/json'] });
    expect(schema.ref).toMatchObject({ text: 'Failure', outlineKey: 'schema:Failure' });
  });

  it('is read as before in a newer text: what it writes under `schema` is no body of it', () => {
    const response = responseOf(NEWER, 'operation:/notes:post', '200');
    expect(
      inner(response)
        .flatMap(fieldsUnder)
        .map((field) => field.name),
    ).toContain('schema');
    // The heading a schema has is the place of its content types alone, where a page writes a first.
    expect(inner(under(inner(response), 'schema'))).toEqual([]);
  });
});

describe('the one flow of a 2.0 scheme', () => {
  it('is a section under the name the text writes it by: its addresses lines of their own, written at the scheme’s own place, over its scopes', () => {
    const { sections } = cardOf(NOTES_20, 'securityScheme:oauth');
    expect(sections.map((section) => labelOf(section.heading))).toEqual(['accessCode']);
    const [addresses, scopes] = inner(sections[0]);
    expect(addresses).toMatchObject({ heading: null, keywords: true });
    expect(said(fieldsUnder(addresses))).toEqual([
      [
        'authorizationUrl',
        'https://auth.openheaders.io/authorize',
        ['securityDefinitions', 'oauth', 'authorizationUrl'],
      ],
      ['tokenUrl', 'https://auth.openheaders.io/token', ['securityDefinitions', 'oauth', 'tokenUrl']],
    ]);
    expect(scopes.heading).toBeNull();
    expect(fieldsUnder(scopes).map((field) => [field.name, field.description])).toEqual([
      ['read', 'Read notes'],
      ['write', 'Write notes'],
    ]);
    expect(inner(sections[0])).toHaveLength(2);
  });

  it('leaves a scheme of another type as the text writes it', () => {
    expect(cardOf(NOTES_20, 'securityScheme:basic')).toMatchObject({ chip: 'basic', sections: [] });
    expect(
      cardOf(NOTES_20, 'securityScheme:key')
        .sections.flatMap(fieldsUnder)
        .map((field) => field.name),
    ).toEqual(['name', 'in']);
  });
});

describe('what a page writes into a 2.0 text', () => {
  /** The text once a plan is written, as the tab writes it in one edit. */
  const written = (text: string, plan: { offset: number; text: string; end?: number } | null | undefined): string => {
    if (plan === null || plan === undefined) throw new Error('no plan');
    return text.slice(0, plan.offset) + plan.text + text.slice(plan.end ?? plan.offset);
  };

  it('is a parameter that says its type of itself', () => {
    const plan = planSpecItem(NOTES_20, 'openapi-3.1', 'yaml', { path: [...LIST_NOTES, 'parameters'], name: 'after' });
    expect(plan?.text).toBe('        - name: after\n          in: query\n          type: string\n');
  });

  it('is a field of a form, given among the fields', () => {
    const list = [...ATTACH, 'parameters'];
    const plan = planSpecItem(NOTES_20, 'openapi-3.1', 'yaml', { path: list, name: 'note', carried: 'formData' });
    expect(plan?.text).toBe('        - name: note\n          in: formData\n          type: string\n');
    expect(
      planSpecItem(NOTES_20, 'openapi-3.1', 'yaml', { path: list, name: 'title', carried: 'formData' }),
    ).toBeNull();
    expect(specValueNewItem(sourceOf(NOTES_20), list, 'formData')).toMatchObject({
      taken: ['title', 'file'],
      known: [],
    });
    expect(specValueOffers(sourceOf(NOTES_20), list, 'formData')).toEqual([]);
  });

  it('is a header that says its type of itself', () => {
    const path = [...LIST_NOTES, 'responses', '200', 'headers', 'X-Rate'];
    const plan = planSpecEntry(NOTES_20, 'openapi-3.1', 'yaml', { path, held: true });
    expect(plan?.plan.text).toBe('            X-Rate:\n              type: string\n');
  });

  it('is a content type more in the operation’s own list, and one fewer', () => {
    const list = [...WRITE_NOTE, 'consumes'];
    expect(openApiContentTypesAt(list)).toBe(true);
    expect(openApiContentTypesAt(['produces'])).toBe(true);
    expect(openApiContentTypesAt([...WRITE_NOTE, 'parameters', '0', 'consumes'])).toBe(false);
    const members = specValueMembers(sourceOf(NOTES_20), list);
    expect(members?.members).toEqual(['application/json', 'application/xml']);
    expect(members?.known).toContain('text/plain');
    expect(members?.known).toContain('multipart/form-data');
    expect(members?.known).not.toContain('application/json');
    const more = planSpecMember(NOTES_20, 'openapi-3.1', 'yaml', { path: list, text: 'text/plain', held: true });
    expect(written(NOTES_20, more?.plan)).toContain(
      '      consumes:\n        - application/json\n        - application/xml\n        - text/plain\n',
    );
    const fewer = planSpecMember(NOTES_20, 'openapi-3.1', 'yaml', { path: list, text: 'application/xml', held: false });
    expect(written(NOTES_20, fewer?.plan)).toContain('      consumes:\n        - application/json\n      parameters:');
  });

  it('is the data of an example a response gives under a content type', () => {
    const path = [...LIST_NOTES, 'responses', '200', 'examples', 'application/json'];
    const plan = planSpecData(NOTES_20, 'openapi-3.1', 'yaml', { path, json: '[{"id":"n2"}]' });
    const text = written(NOTES_20, plan?.plan);
    expect(text).toContain('            application/json:\n              - id: n2\n');
    expect(text).not.toContain('text: milk');
  });

  it('is a schema written as a reference into `definitions`', () => {
    const path = [...LIST_NOTES, 'responses', '200', 'schema'];
    expect(specValueShared(sourceOf(NOTES_20), path)?.offers).toEqual([
      { written: '#/definitions/Note', name: 'Note' },
      { written: '#/definitions/NewNote', name: 'NewNote' },
      { written: '#/definitions/Failure', name: 'Failure' },
    ]);
    const sharing = planSpecShared(NOTES_20, 'openapi-3.1', 'yaml', { path, name: 'NotePage', made: true });
    if (sharing === null) throw new Error('no plan');
    const text = [...sharing.stretches]
      .reverse()
      .reduce((left, { offset, end, text: lines }) => left.slice(0, offset) + lines + left.slice(end), NOTES_20);
    expect(text).toContain("          schema:\n            $ref: '#/definitions/NotePage'\n");
    expect(text).toContain("  NotePage:\n    type: array\n    items:\n      $ref: '#/definitions/Note'\n");
    expect(text).not.toContain('components');
  });

  it('writes a newer text as before: a parameter and a header under `schema`', () => {
    const item = planSpecItem(NEWER, 'openapi-3.1', 'yaml', {
      path: ['paths', '/notes', 'post', 'parameters'],
      name: 'after',
    });
    expect(item?.text).toBe(
      '        - name: after\n          in: query\n          schema:\n            type: string\n',
    );
    const header = ['paths', '/notes', 'post', 'responses', '200', 'headers', 'X-Rate'];
    expect(planSpecEntry(NEWER, 'openapi-3.1', 'yaml', { path: header, held: true })?.plan.text).toBe(
      '          headers:\n            X-Rate:\n              schema:\n                type: string\n',
    );
  });
});

describe('the form of a call that signs in, in a 2.0 text', () => {
  it('lists its fields with the password’s format beside its type', () => {
    const form = schemaOf(under(cardOf(NOTES_20, 'operation:/login:post').sections, 'body'));
    expect(form.heading).toEqual({
      kind: 'names',
      names: ['application/x-www-form-urlencoded'],
      listAt: [...LOGIN, 'consumes'],
    });
    expect(
      fieldsUnder(form).map((field) => [field.name, field.required, field.facts.map((fact) => fact.text)]),
    ).toEqual([
      ['user', true, []],
      ['password', true, ['password']],
    ]);
  });
});
