/**
 * Which parts a reference of an OpenAPI text can name, where its cards
 * say a reference is written, and what else in the text names a part —
 * asked before the part is taken out.
 *
 * Pins the contract: a reference names a reusable part of the kind that
 * would stand in its place — a schema, a response, a parameter, a
 * header, a request body, an example, a link, a callback, a path item —
 * and none where the format writes its object in place; the parts it
 * can name are listed in the order the text writes them, the one named
 * marked, none for a reference to another file, and a part written as a
 * reference is left out of its own list. A card says where a reference
 * is written for the part an entry stands for, the schema a body is of
 * and a schema a type names, each only where the card's part writes the
 * reference itself, as a plain value; every place a card says is one
 * the page's door names parts for.
 *
 * A reference to the part, or to anything written
 * under it, is said by the part it is written in, an operation by its
 * method and the path or webhook it is listed under; a tag is named by
 * the operations that list it and a security scheme by the requirements
 * that ask for it, the document's own said as its `security` section;
 * each is said once; a part nothing names says none, and so does a key
 * the text does not hold.
 */

import {
  openApiNamedAt,
  openApiNamesAt,
  openApiPartUsers,
} from '@openheaders/ui/workbench/components/specs/openapi-relations';
import {
  buildSpecCardOf,
  readSpecCardSource,
  type SpecCardSection,
  type SpecCardTypePart,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import { specPartUsers } from '@openheaders/ui/workbench/components/specs/spec-part-users';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueKind } from '@openheaders/ui/workbench/components/specs/spec-value-kinds';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function sourceOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the fixture does not parse');
  return readSpecCardSource(text, 'openapi-3.1', groups);
}

function usersOf(outlineKey: string, text = NOTES_HTTP): string[] {
  const { document } = sourceOf(text);
  if (document?.format !== 'openapi') throw new Error('the fixture is no OpenAPI document');
  return openApiPartUsers(document.reading, outlineKey);
}

describe('what names a part of an OpenAPI text', () => {
  it('says what refers to a reusable part by the part the reference is written in, an operation by its method and path', () => {
    expect(usersOf('component:parameters:limit')).toEqual(['GET /notes']);
    expect(usersOf('component:requestBodies:NoteInput')).toEqual(['POST /notes']);
    // A path's own parameters are the path's; a webhook's operation is said under its webhook.
    expect(usersOf('component:parameters:noteId')).toEqual(['/notes/{noteId}']);
    expect(usersOf('schema:Note')).toEqual(['POST /notes', 'GET /notes/{noteId}', 'POST noteChanged', 'NotePage']);
  });

  it('says each part once, however often it refers, and what refers to anything written under the part', () => {
    expect(usersOf('component:responses:Unauthorized')).toEqual(['GET /notes', 'GET /me']);
    const text = NOTES_HTTP.replace(
      "$ref: '#/components/schemas/Note'\n          links:",
      "$ref: '#/components/schemas/Note/properties/title'\n          links:",
    );
    expect(usersOf('schema:Note', text)).toContain('POST /notes');
  });

  it('names a tag by the operations that list it', () => {
    expect(usersOf('tag:notes')).toEqual([
      'GET /notes',
      'POST /notes',
      'GET /notes/{noteId}',
      'DELETE /notes/{noteId}',
      'POST noteChanged',
    ]);
    expect(usersOf('tag:account')).toEqual(['GET /me']);
  });

  it('names a security scheme by the requirements that ask for it: the document’s own, and an operation’s', () => {
    expect(usersOf('securityScheme:bearerAuth')).toEqual(['security']);
    expect(usersOf('securityScheme:oauth2')).toEqual(['security', 'POST /notes']);
  });

  it('says none for a part nothing names, and for a key the text does not hold', () => {
    expect(usersOf('schema:Unused')).toEqual([]);
    expect(usersOf('server:0')).toEqual([]);
    expect(usersOf('operation:/notes:get')).toEqual([]);
    expect(usersOf('schema:Gone')).toEqual([]);
  });

  it('is what the page’s door asks for an OpenAPI text', () => {
    expect(specPartUsers(sourceOf(NOTES_HTTP), 'tag:account')).toEqual(['GET /me']);
  });
});

const at = (pointer: string) => pointer.split(' ');

describe('which parts a reference of an OpenAPI text can name', () => {
  function namedAt(pointer: string, text = NOTES_HTTP) {
    const { document } = sourceOf(text);
    if (document?.format !== 'openapi') throw new Error('the fixture is no OpenAPI document');
    return openApiNamedAt(document.reading, at(pointer));
  }
  const said = (pointer: string, text?: string) => namedAt(pointer, text)?.map((part) => [part.name, part.said]);

  it('names a reusable part of the kind that would stand in its place', () => {
    const LIST = 'paths /notes get';
    expect(openApiNamesAt(at(`${LIST} responses 401 $ref`))).toBe('responses');
    expect(openApiNamesAt(at(`${LIST} parameters 0 $ref`))).toBe('parameters');
    expect(openApiNamesAt(at(`${LIST} responses 200 headers X-RateLimit-Remaining $ref`))).toBe('headers');
    expect(openApiNamesAt(at(`${LIST} responses 200 content application/json schema $ref`))).toBe('schemas');
    expect(openApiNamesAt(at(`${LIST} responses 200 content application/jsonl itemSchema $ref`))).toBe('schemas');
    expect(openApiNamesAt(at(`${LIST} responses 200 content application/json examples firstPage $ref`))).toBe(
      'examples',
    );
    expect(openApiNamesAt(at('paths /notes post requestBody $ref'))).toBe('requestBodies');
    expect(openApiNamesAt(at('paths /notes post responses 201 links readCreatedNote $ref'))).toBe('links');
    expect(openApiNamesAt(at('paths /notes post callbacks created $ref'))).toBe('callbacks');
    expect(openApiNamesAt(at('paths /me $ref'))).toBe('pathItems');
    expect(openApiNamesAt(at('components schemas Note properties id $ref'))).toBe('schemas');
    expect(openApiNamesAt(at('components schemas NotePage properties items items $ref'))).toBe('schemas');
    // A content type names a reusable one, which only a text that keeps them holds (`openapi-reusable-content`).
    expect(openApiNamesAt(at(`${LIST} responses 200 content application/json $ref`))).toBe('mediaTypes');
  });

  it('names none where the format writes its object in place, and at a place that is no reference', () => {
    // An operation is written where it stands.
    expect(openApiNamesAt(at('paths /notes get $ref'))).toBeNull();
    expect(openApiNamesAt(at('components securitySchemes bearerAuth $ref'))).toBeNull();
    expect(openApiNamesAt(at('info $ref'))).toBeNull();
    // The place of what a reference stands in for is no reference, and a property may go by any name.
    expect(openApiNamesAt(at('components schemas Note properties id'))).toBeNull();
    expect(openApiNamesAt(at('components schemas Note properties $ref'))).toBeNull();
    expect(namedAt('paths /notes get $ref')).toBeNull();
  });

  it('lists the parts of that kind in the order the text writes them, by a pointer to each, the one named marked', () => {
    expect(namedAt('paths /notes get responses 401 $ref')).toEqual([
      { written: '#/components/responses/Unauthorized', name: 'Unauthorized', said: true },
      { written: '#/components/responses/NotFound', name: 'NotFound', said: false },
    ]);
    expect(said('components schemas Note properties id $ref')).toEqual([
      ['NoteId', true],
      ['Note', false],
      ['NoteInput', false],
      ['NotePage', false],
      ['Problem', false],
      ['Unused', false],
    ]);
    expect(said('paths /me $ref')).toEqual([['me', true]]);
  });

  it('marks none for a reference to another file, and leaves a part written as a reference out of its own list', () => {
    expect(said('components schemas Note properties author $ref')?.filter(([, named]) => named)).toEqual([]);
    expect(said('paths /notes get responses default $ref')).toEqual([
      ['Unauthorized', false],
      ['NotFound', false],
    ]);
    const alias = NOTES_HTTP.replace(
      '    Unused:\n      type: object\n',
      "    Unused:\n      $ref: '#/components/schemas/Note'\n",
    );
    expect(said('components schemas Unused $ref', alias)).toEqual([
      ['NoteId', false],
      ['Note', true],
      ['NoteInput', false],
      ['NotePage', false],
      ['Problem', false],
    ]);
  });
});

/** Every name of a section that says where its reference is written, the sections it holds read too. */
function namesOf(section: SpecCardSection): SpecCardTypePart[] {
  const own = section.ref !== undefined ? [section.ref] : [];
  if (section.kind === 'parts' || section.kind === 'alternatives' || section.kind === 'readings')
    return [...own, ...section.sections.flatMap(namesOf)];
  if (section.kind !== 'fields') return own;
  return [
    ...own,
    ...section.of,
    ...section.fields.flatMap((field) => [...(field.ref !== undefined ? [field.ref] : []), ...field.type]),
  ].filter((run) => run.at?.[run.at.length - 1] === '$ref');
}

describe('where a card of an OpenAPI text says a reference is written', () => {
  const LIST = ['paths', '/notes', 'get'];
  const CREATE = ['paths', '/notes', 'post'];
  const written = (outlineKey: string, text = NOTES_HTTP) =>
    (buildSpecCardOf(sourceOf(text), outlineKey)?.sections ?? [])
      .flatMap(namesOf)
      .filter((run) => run.at !== undefined)
      .map((run) => [run.text, run.at]);

  it('says it of every reference an operation writes itself, and of none a part it names writes', () => {
    expect(written('operation:/notes:get')).toEqual([
      ['limit', [...LIST, 'parameters', '0', '$ref']],
      ['NotePage', [...LIST, 'responses', '200', 'content', 'application/json', 'schema', '$ref']],
      ['RateLimitRemaining', [...LIST, 'responses', '200', 'headers', 'X-RateLimit-Remaining', '$ref']],
      ['notePage', [...LIST, 'responses', '200', 'content', 'application/json', 'examples', 'firstPage', '$ref']],
      // The schema of the body it reads under this response is the response's own card's to say.
      ['Unauthorized', [...LIST, 'responses', '401', '$ref']],
      ['./errors.yaml#/Problem', [...LIST, 'responses', 'default', '$ref']],
    ]);
    expect(written('component:responses:Unauthorized')).toEqual([
      ['Problem', ['components', 'responses', 'Unauthorized', 'content', 'application/problem+json', 'schema', '$ref']],
    ]);
  });

  it('says it of a request body, a link and a callback an operation names', () => {
    expect(written('operation:/notes:post')).toEqual([
      ['NoteInput', [...CREATE, 'requestBody', '$ref']],
      ['Note', [...CREATE, 'responses', '201', 'content', 'application/json', 'schema', '$ref']],
      ['readNote', [...CREATE, 'responses', '201', 'links', 'readCreatedNote', '$ref']],
      ['noteCreated', [...CREATE, 'callbacks', 'created', '$ref']],
    ]);
  });

  it('says it of a schema a property names, an array’s items too, and of the schema a reusable schema stands for', () => {
    const NOTE = ['components', 'schemas', 'Note', 'properties'];
    expect(written('schema:Note')).toEqual([
      ['NoteId', [...NOTE, 'id', '$ref']],
      ['./people.yaml#/Person', [...NOTE, 'author', '$ref']],
    ]);
    expect(written('schema:NotePage')).toEqual([
      ['Note', ['components', 'schemas', 'NotePage', 'properties', 'items', 'items', '$ref']],
    ]);
    const alias = NOTES_HTTP.replace(
      '    Unused:\n      type: object\n',
      "    Unused:\n      $ref: '#/components/schemas/Note'\n",
    );
    // Its fields are the named schema's to change; the reference is its own.
    expect(written('schema:Unused', alias)).toEqual([['Note', ['components', 'schemas', 'Unused', '$ref']]]);
  });

  it('says none of a parameter an operation takes from its path, which the path’s own card says', () => {
    expect(written('operation:/notes/{noteId}:get')).toEqual([
      [
        'Note',
        ['paths', '/notes/{noteId}', 'get', 'responses', '200', 'content', 'application/json', 'schema', '$ref'],
      ],
      ['NotFound', ['paths', '/notes/{noteId}', 'get', 'responses', '404', '$ref']],
    ]);
    expect(written('path:/notes/{noteId}')).toEqual([
      ['noteId', ['paths', '/notes/{noteId}', 'parameters', '0', '$ref']],
    ]);
  });

  it('says none where the text writes the reference in flow style', () => {
    const flow = NOTES_HTTP.replace(
      "              schema:\n                $ref: '#/components/schemas/NotePage'\n",
      "              schema: { $ref: '#/components/schemas/NotePage' }\n",
    );
    expect(flow).not.toBe(NOTES_HTTP);
    expect(written('operation:/notes:get', flow).map(([name]) => name)).not.toContain('NotePage');
  });

  it('says only places the page’s door names parts for', () => {
    const source = sourceOf(NOTES_HTTP);
    const keys = [
      'operation:/notes:get',
      'operation:/notes:post',
      'path:/notes/{noteId}',
      'schema:Note',
      'schema:NotePage',
      'component:responses:Unauthorized',
      'component:requestBodies:NoteInput',
      'component:parameters:noteId',
    ];
    const places = keys.flatMap((key) => written(key).map(([, place]) => place as readonly string[]));
    expect(places).toHaveLength(18);
    for (const place of places) expect(specValueKind(source, place).kind, place.join(' ')).toBe('part');
  });
});
