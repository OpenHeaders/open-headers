/**
 * The places of an OpenAPI document that hold a schema, and what a
 * reusable schema's card says of where its values are written.
 *
 * Pins the contract: a schema is a reusable one, the schema of a
 * parameter or a header, and that of a body under a content type —
 * reached by what each object of the document holds, through a
 * response, a request body, a callback and a reusable part of each —
 * and any schema written inside one; a place reached another way holds
 * none, an example's data among them. A schema's type is one of JSON
 * Schema's seven, and the lists it names its required properties and
 * its allowed values in are found the same way. A reusable schema's
 * card says where its own values, its fields' and their descriptions
 * are written, where each field's schema lists what it requires and
 * where a field's allowed values are; one read through a reference says
 * none; a reusable parameter says the same of the schema it writes. An
 * operation's card says the same of every schema the operation writes
 * in place — under its body, a response's body and header, a parameter
 * of its own, a callback's operation — and no place of what it reads
 * through a reference or takes from its path, which that part's own
 * card says.
 */

import {
  openApiSchemaAllowsAt,
  openApiSchemaAt,
  openApiSchemaRequiresAt,
  openApiSchemaTypesAt,
} from '@openheaders/ui/workbench/components/specs/openapi-schemas';
import {
  buildSpecCardOf,
  readSpecCardSource,
  type SpecCardSection,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import { buildSpecRowCard } from '@openheaders/ui/workbench/components/specs/spec-page';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueKind } from '@openheaders/ui/workbench/components/specs/spec-value-kinds';
import { specValueMembers } from '@openheaders/ui/workbench/components/specs/spec-value-members';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

const at = (pointer: string) => pointer.split(' ');

function sourceOf(text = NOTES_HTTP) {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the fixture does not parse');
  return readSpecCardSource(text, 'openapi-3.1', groups);
}

/** What a card reads of a schema it says two ways — the sections its fields stand in; any other section alone. */
const readOf = (section: SpecCardSection): SpecCardSection[] =>
  section.kind === 'readings' ? section.sections : [section];
/** The fields a section lists: those the card reads of a schema it says two ways, where it is one. */
const fieldsOf = (section: SpecCardSection | undefined) =>
  section === undefined ? [] : readOf(section).flatMap((read) => (read.kind === 'fields' ? read.fields : []));

describe('a place of an OpenAPI document that holds a schema', () => {
  it('is a reusable schema, and any schema written inside it', () => {
    expect(openApiSchemaAt(at('components schemas Note'))).toBe(true);
    expect(openApiSchemaAt(at('components schemas Note properties title'))).toBe(true);
    expect(openApiSchemaAt(at('components schemas Note properties tags items'))).toBe(true);
    expect(openApiSchemaAt(at('components schemas Note allOf 0 properties id'))).toBe(true);
    // A keyword that holds no schema, and a property's name with no schema under it.
    expect(openApiSchemaAt(at('components schemas Note required'))).toBe(false);
    expect(openApiSchemaAt(at('components schemas Note properties'))).toBe(false);
    expect(openApiSchemaAt(at('components schemas'))).toBe(false);
  });

  it('is the schema of a parameter and of a header, of a path, an operation or a reusable one', () => {
    expect(openApiSchemaAt(at('components parameters limit schema'))).toBe(true);
    expect(openApiSchemaAt(at('components headers RateLimitRemaining schema'))).toBe(true);
    expect(openApiSchemaAt(at('paths /notes get parameters 1 schema'))).toBe(true);
    expect(openApiSchemaAt(at('paths /notes/{noteId} parameters 0 schema'))).toBe(true);
    expect(openApiSchemaAt(at('paths /notes get responses 200 headers Link schema'))).toBe(true);
    expect(openApiSchemaAt(at('components parameters limit'))).toBe(false);
  });

  it('is the schema of a body under a content type: a response’s, a request body’s, a parameter’s', () => {
    expect(openApiSchemaAt(at('paths /notes get responses 200 content application/json schema'))).toBe(true);
    expect(openApiSchemaAt(at('paths /notes post requestBody content application/json schema properties title'))).toBe(
      true,
    );
    expect(openApiSchemaAt(at('components responses NotFound content application/problem+json schema'))).toBe(true);
    expect(openApiSchemaAt(at('components requestBodies NoteInput content application/json schema'))).toBe(true);
    expect(openApiSchemaAt(at('components parameters filter content application/json schema'))).toBe(true);
    expect(openApiSchemaAt(at('webhooks noteChanged post requestBody content application/json schema'))).toBe(true);
  });

  it('is reached through a callback and a reusable path item, each a path item of its own', () => {
    expect(
      openApiSchemaAt(at('paths /notes post callbacks created {$url} post requestBody content text/plain schema')),
    ).toBe(true);
    expect(openApiSchemaAt(at('components callbacks noteCreated {$url} post parameters 0 schema'))).toBe(true);
    expect(openApiSchemaAt(at('components pathItems me get responses 200 content application/json schema'))).toBe(true);
  });

  it('is none where the way is no object’s: an example’s data, a keyword of no part, another section', () => {
    expect(
      openApiSchemaAt(at('paths /notes get responses 200 content application/json example parameters 0 schema')),
    ).toBe(false);
    expect(openApiSchemaAt(at('components examples notePage value schema'))).toBe(false);
    expect(openApiSchemaAt(at('paths /notes get x-meta schema'))).toBe(false);
    expect(openApiSchemaAt(at('paths /notes schema'))).toBe(false);
    expect(openApiSchemaAt(at('info schema'))).toBe(false);
    expect(openApiSchemaAt(at('components securitySchemes bearerAuth schema'))).toBe(false);
    expect(openApiSchemaAt([])).toBe(false);
  });
});

describe('what a schema of an OpenAPI document says in lists and sets', () => {
  it('takes one of JSON Schema’s seven as its type, wherever the schema is written, and no set anywhere else', () => {
    const types = ['array', 'boolean', 'integer', 'null', 'number', 'object', 'string'];
    expect(openApiSchemaTypesAt(at('components schemas Note type'))).toEqual(types);
    expect(openApiSchemaTypesAt(at('components schemas Note properties title type'))).toEqual(types);
    expect(openApiSchemaTypesAt(at('components parameters limit schema type'))).toEqual(types);
    expect(openApiSchemaTypesAt(at('components securitySchemes bearerAuth type'))).toBeNull();
    expect(openApiSchemaTypesAt(at('components schemas Note properties type'))).toBeNull();
  });

  it('names what it requires and what it allows in lists of its own, and a parameter’s own word is no such list', () => {
    expect(openApiSchemaRequiresAt(at('components schemas Note required'))).toBe(true);
    expect(openApiSchemaAllowsAt(at('components schemas Note properties state enum'))).toBe(true);
    expect(openApiSchemaRequiresAt(at('components parameters noteId required'))).toBe(false);
    expect(openApiSchemaAllowsAt(at('servers 0 variables region enum'))).toBe(false);
  });

  it('is what the page’s doors say of a place of an OpenAPI text', () => {
    const source = sourceOf();
    expect(specValueKind(source, at('components schemas Note type'))).toEqual({
      kind: 'oneOf',
      values: ['array', 'boolean', 'integer', 'null', 'number', 'object', 'string'],
    });
    const text = NOTES_HTTP.replace(
      '        title:\n          type: string\n          maxLength: 120\n',
      '        title:\n          type: string\n          enum: [draft, done]\n',
    );
    expect(specValueMembers(sourceOf(text), at('components schemas Note properties title enum'))).toEqual({
      kind: 'string',
      members: ['draft', 'done'],
    });
    // A server variable's values are no schema's.
    expect(specValueMembers(source, at('servers 0 variables region enum'))).toBeNull();
  });
});

describe('where a reusable schema of an OpenAPI text says its values are written', () => {
  const NOTE = ['components', 'schemas', 'Note'];

  it('says its own type first in its row, by where the text writes it', () => {
    // The row reads its schema two ways: among its fields, what its line says of it leads.
    const [schema] = buildSpecRowCard(sourceOf(), 'schema:Note')?.sections ?? [];
    expect(schema?.kind).toBe('readings');
    const [own] = schema === undefined ? [] : readOf(schema);
    expect(fieldsOf(own).map((field) => [field.name, field.type.map((run) => run.at)])).toEqual([
      ['type', [[...NOTE, 'type']]],
    ]);
  });

  it('says where a field’s type and what it says beside it are written, and where its schema lists what it requires', () => {
    const card = buildSpecCardOf(sourceOf(), 'schema:Note');
    const fields = fieldsOf(
      (card?.sections ?? []).flatMap(readOf).find((section) => section.kind === 'fields' && section.fields.length > 1),
    );
    const title = fields.find((field) => field.name === 'title');
    expect(title?.type).toEqual([{ text: 'string', at: [...NOTE, 'properties', 'title', 'type'] }]);
    // What it says beside its type is any keyword a JSON Schema says there: a bound, as a format is.
    expect(title?.facts).toEqual([
      { keyword: 'maxLength', text: '120', at: [...NOTE, 'properties', 'title', 'maxLength'] },
    ]);
    expect(title?.requiredAt).toEqual([...NOTE, 'required']);
    expect(title?.required).toBe(true);
    // It says where it is written itself, for what it can also say; one written as a reference says none.
    expect(title?.at).toEqual([...NOTE, 'properties', 'title']);
    // A property written as a reference is the named schema's: its name leads there and says where the
    // reference is written, and the property says no place of its own.
    const id = fields.find((field) => field.name === 'id');
    expect(id?.type).toEqual([
      { text: 'NoteId', outlineKey: 'schema:NoteId', at: [...NOTE, 'properties', 'id', '$ref'] },
    ]);
    expect(id?.at).toBeUndefined();
    expect(fields.map((field) => field.requiredAt)).toEqual(fields.map(() => [...NOTE, 'required']));
  });

  it('says where the schema’s description is written, and none for a schema read through a reference', () => {
    expect(buildSpecCardOf(sourceOf(), 'schema:Note')?.descriptionAt).toEqual([...NOTE, 'description']);
    const text = NOTES_HTTP.replace(
      '    Unused:\n      type: object\n',
      "    Unused:\n      $ref: '#/components/schemas/Note'\n",
    );
    const through = buildSpecRowCard(sourceOf(text), 'schema:Unused');
    const places = (through?.sections ?? []).flatMap((section) =>
      fieldsOf(section).flatMap((field) => [field.requiredAt, field.at, ...field.type.map((run) => run.at)]),
    );
    expect(places.filter((place) => place !== undefined)).toEqual([]);
    expect(through?.descriptionAt).toBeUndefined();
  });

  it('says the same of the schema a reusable parameter writes', () => {
    const parameter = buildSpecCardOf(sourceOf(), 'component:parameters:limit');
    const schema = parameter?.sections.find(
      (section) => section.heading?.kind === 'text' && section.heading.text === 'schema',
    );
    expect(fieldsOf(schema).map((field) => [field.name, field.type.map((run) => run.at)])).toEqual([
      ['type', [['components', 'parameters', 'limit', 'schema', 'type']]],
      ['default', [['components', 'parameters', 'limit', 'schema', 'default']]],
    ]);
  });
});

const NOTES_IN_PLACE = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
paths:
  /notes:
    parameters:
      - name: trace
        in: header
        schema:
          type: string
    post:
      summary: Create a note
      parameters:
        - name: dryRun
          in: query
          schema:
            type: boolean
            default: false
        - name: filter
          in: query
          content:
            application/json:
              schema:
                type: object
      requestBody:
        content:
          application/json:
            schema:
              type: object
              required: [title]
              properties:
                title:
                  type: string
                  description: What the note is called
                state:
                  type: string
                  enum: [draft, done]
      responses:
        '201':
          description: The created note
          headers:
            Location:
              schema:
                type: string
          content:
            text/plain:
              schema:
                type: string
        '401':
          $ref: '#/components/responses/Unauthorized'
      callbacks:
        created:
          '{$request.body#/callbackUrl}':
            post:
              requestBody:
                content:
                  application/json:
                    schema:
                      type: object
                      properties:
                        id:
                          type: string
              responses:
                '204':
                  description: Taken
components:
  responses:
    Unauthorized:
      description: No sign-in, or one that has ended
      headers:
        WWW-Authenticate:
          schema:
            type: string
      content:
        application/problem+json:
          schema:
            type: object
            properties:
              title:
                type: string
          examples:
            expired:
              summary: The sign-in ended
              externalValue: https://openheaders.io/examples/expired.json
`;

/** Every place a section says something of its is written at, the sections it holds read too. */
function placesOf(section: SpecCardSection): (readonly string[])[] {
  if (section.kind === 'parts' || section.kind === 'alternatives' || section.kind === 'readings') {
    return section.sections.flatMap(placesOf);
  }
  if (section.kind === 'links') return section.listAt !== undefined ? [section.listAt] : [];
  if (section.kind !== 'fields') return [];
  return section.fields.flatMap((field) =>
    [
      field.at,
      field.descriptionAt,
      field.listAt,
      field.requiredAt,
      ...field.type.map((run) => run.at),
      ...field.facts.flatMap((fact) => [fact.at, fact.listAt]),
    ].filter((place) => place !== undefined),
  );
}

describe('where a schema an operation of an OpenAPI text writes itself says its values are written', () => {
  const CREATE = ['paths', '/notes', 'post'];
  const card = buildSpecCardOf(sourceOf(NOTES_IN_PLACE), 'operation:/notes:post');
  const labelled = (label: string) =>
    card?.sections.find((section) => section.heading?.kind === 'label' && section.heading.label === label);
  const partsOf = (section: SpecCardSection | undefined) => (section?.kind === 'parts' ? section.sections : []);
  const named = (section: SpecCardSection | undefined, name: string) =>
    fieldsOf(section).find((field) => field.name === name);
  /** The sections that stand in for one another, among those an entry holds. */
  const turnsOf = (section: SpecCardSection | undefined) =>
    partsOf(section).flatMap((held) => (held.kind === 'alternatives' ? held.sections : []));
  /** A kind of thing an entry says, by its fixed heading. */
  const aspectOf = (entry: SpecCardSection | undefined, label: string) =>
    turnsOf(entry).find((aspect) => aspect.heading?.kind === 'label' && aspect.heading.label === label);

  it('says a body’s fields as a reusable schema says its own: a type, a description, the lists of what it requires and allows', () => {
    const SCHEMA = [...CREATE, 'requestBody', 'content', 'application/json', 'schema'];
    // The content types stand one under another, under the schema.
    const [json] = partsOf(aspectOf(labelled('body'), 'schema'));
    expect(named(json, 'title')).toMatchObject({
      type: [{ text: 'string', at: [...SCHEMA, 'properties', 'title', 'type'] }],
      required: true,
      requiredAt: [...SCHEMA, 'required'],
      descriptionAt: [...SCHEMA, 'properties', 'title', 'description'],
    });
    expect(named(json, 'state')?.facts).toEqual([
      { keyword: 'enum', text: 'draft, done', listAt: [...SCHEMA, 'properties', 'state', 'enum'] },
    ]);
    // The doors answer for the places it says.
    const source = sourceOf(NOTES_IN_PLACE);
    expect(specValueKind(source, [...SCHEMA, 'properties', 'title', 'type'])).toMatchObject({ kind: 'oneOf' });
    expect(specValueMembers(source, [...SCHEMA, 'properties', 'state', 'enum'])).toEqual({
      kind: 'string',
      members: ['draft', 'done'],
    });
  });

  it('says a parameter of its own by its schema’s type and what it says beside it, under a content type too', () => {
    const query = labelled('parameters');
    expect(named(query, 'dryRun')).toMatchObject({
      type: [{ text: 'boolean', at: [...CREATE, 'parameters', '0', 'schema', 'type'] }],
      facts: [{ keyword: 'default', text: 'false', at: [...CREATE, 'parameters', '0', 'schema', 'default'] }],
    });
    expect(named(query, 'filter')?.type).toEqual([
      { text: 'object', at: [...CREATE, 'parameters', '1', 'content', 'application/json', 'schema', 'type'] },
    ]);
  });

  it('says a response’s header and a body that is one plain type, each where the response writes it', () => {
    const CREATED = [...CREATE, 'responses', '201'];
    const [created] = turnsOf(labelled('responses'));
    const headers = aspectOf(created, 'headerParameters');
    const [plain] = partsOf(aspectOf(created, 'schema'));
    expect(named(headers, 'Location')?.type).toEqual([
      { text: 'string', at: [...CREATED, 'headers', 'Location', 'schema', 'type'] },
    ]);
    expect(named(plain, 'type')?.type).toEqual([
      { text: 'string', at: [...CREATED, 'content', 'text/plain', 'schema', 'type'] },
    ]);
  });

  it('says the same down through a callback it writes in place', () => {
    const callbacks = card?.sections.find(
      (section) => section.heading?.kind === 'group' && section.heading.text === 'callbacks',
    );
    expect(callbacks === undefined ? [] : placesOf(callbacks)).toContainEqual([
      ...CREATE,
      'callbacks',
      'created',
      '{$request.body#/callbackUrl}',
      'post',
      'requestBody',
      'content',
      'application/json',
      'schema',
      'properties',
      'id',
      'type',
    ]);
  });

  it('says no place under a response it names by a reference, which the response’s own card says', () => {
    const [, unauthorized] = turnsOf(labelled('responses'));
    expect(turnsOf(unauthorized).length).toBeGreaterThan(0);
    expect(unauthorized === undefined ? null : placesOf(unauthorized)).toEqual([]);
    const UNAUTHORIZED = ['components', 'responses', 'Unauthorized'];
    const own = buildSpecCardOf(sourceOf(NOTES_IN_PLACE), 'component:responses:Unauthorized');
    expect((own?.sections ?? []).flatMap(placesOf)).toEqual([
      // A property says where it is written itself, for what it can also say.
      [...UNAUTHORIZED, 'content', 'application/problem+json', 'schema', 'properties', 'title'],
      [...UNAUTHORIZED, 'content', 'application/problem+json', 'schema', 'required'],
      [...UNAUTHORIZED, 'content', 'application/problem+json', 'schema', 'properties', 'title', 'type'],
      // A header says where it is written itself too, for its first example.
      [...UNAUTHORIZED, 'headers', 'WWW-Authenticate'],
      [...UNAUTHORIZED, 'headers', 'WWW-Authenticate', 'schema', 'type'],
      // An example that says no value says what it does write, a plain value as any other.
      [...UNAUTHORIZED, 'content', 'application/problem+json', 'examples', 'expired', 'externalValue'],
    ]);
  });

  it('says no place of a parameter it takes from its path, which the path’s own card says', () => {
    // The operation's own headers stand first, as the place of their list alone: the path's are the ones noted.
    const shared = card?.sections.find((section) => section.note === 'sharedParameters');
    expect(shared?.heading).toEqual({ kind: 'label', label: 'headerParameters' });
    expect(shared === undefined ? null : placesOf(shared)).toEqual([]);
    const path = buildSpecCardOf(sourceOf(NOTES_IN_PLACE), 'path:/notes');
    expect((path?.sections ?? []).flatMap(placesOf)).toContainEqual([
      'paths',
      '/notes',
      'parameters',
      '0',
      'schema',
      'type',
    ]);
  });
});
