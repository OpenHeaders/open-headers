/**
 * buildSpecCard — the card of the part a caret is in, derived from the
 * text: an OpenAPI part reads its document's reader — an entry written
 * in place said under a heading of its own, one written as a reference
 * read through it — a part of the other formats reads the outline
 * alone, and a name leads only to a part the text holds.
 */

import type { SpecFormat } from '@openheaders/core/types';
import {
  buildSpecCard,
  readSpecCardSource,
  type SpecCard,
  type SpecCardSection,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import { findSpecOutlineSpan, type SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { convertSpecText } from '@openheaders/ui/workbench/components/specs/spec-syntax-convert';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

const NOTES_API = `openapi: 3.1.0
info:
  title: Notes API
  version: 1.0.0
  description: Write, tag and find **notes**
servers:
  - url: https://api.openheaders.io/v1/
    description: Production
  - url: https://{region}.openheaders.io
    variables:
      region:
        default: eu
        enum: [eu, us]
        description: Where the notes are kept
tags:
  - name: notes
    description: Notes and their tags
paths:
  /notes:
    get:
      summary: List notes
      operationId: listNotes
      tags: [notes]
      parameters:
        - name: tag
          in: query
          description: Only the notes carrying this tag
          schema:
            type: string
        - name: limit
          in: query
          schema:
            type: integer
            format: int32
            default: 20
        - $ref: '#/components/parameters/Trace'
      responses:
        '200':
          description: The notes, newest first
          content:
            application/json:
              schema:
                type: array
                items:
                  $ref: '#/components/schemas/Note'
        default:
          $ref: './errors.yaml#/Problem'
    post:
      tags: [notes]
      security: []
      requestBody:
        content:
          application/json:
            schema:
              $ref: '#/components/schemas/NewNote'
      responses:
        '201':
          description: The note that was created
  /notes/{noteId}:
    parameters:
      - name: noteId
        in: path
        required: true
        description: The note's id
        schema:
          type: string
    get:
      summary: Read a note
      deprecated: true
      parameters:
        - name: noteId
          in: path
          required: true
          description: The id of the note to read
          schema:
            type: string
            format: uuid
      responses:
        '200':
          description: The note
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Note'
        '404':
          description: No such note
          content:
            application/json:
              schema:
                $ref: '#/components/schemas/Missing'
components:
  parameters:
    Trace:
      name: X-Trace
      in: header
      schema:
        type: string
  schemas:
    Note:
      type: object
      description: One note
      required: [id, text]
      properties:
        id:
          type: string
        text:
          type: string
        tags:
          type: array
          items:
            type: string
        author:
          $ref: './people.yaml#/Person'
    NewNote:
      allOf:
        - $ref: '#/components/schemas/Draft'
        - type: object
          required: [text]
          properties:
            text:
              type: string
    Draft:
      type: object
      properties:
        pinned:
          type: boolean
          default: false
    NoteList:
      type: array
      items:
        $ref: '#/components/schemas/Note'
    Error:
      type: object
      properties:
        message:
          type: string
  securitySchemes:
    ApiKey:
      type: apiKey
      name: X-Api-Key
      in: header
    Login:
      type: oauth2
      flows:
        implicit:
          authorizationUrl: https://auth.openheaders.io/authorize
          scopes:
            notes:read: Read notes
security:
  - ApiKey: []
  - Login: [notes:read]
`;

const NOTES_SDL = `type Query {
  note(id: ID!): Note
  notes: [Note!]! @deprecated
}

type Note {
  id: ID!
  text: String!
}
`;

const NOTES_PROTO = `syntax = "proto3";
package notes.v1;

service Notes {
  rpc List (ListRequest) returns (ListReply);
}

message ListRequest {}
message ListReply {}
`;

function groupsOf(text: string, format: SpecFormat): SpecOutlineNode[] {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the fixture does not parse');
  return groups;
}

function cardAt(text: string, format: SpecFormat, chain: string[]): SpecCard {
  return buildSpecCard(readSpecCardSource(text, format, groupsOf(text, format)), chain);
}

const notesCard = (...chain: string[]) => cardAt(NOTES_API, 'openapi-3.1', chain);

/** The chain of keys down to the node with `key`. */
function chainTo(groups: readonly SpecOutlineNode[], key: string, above: string[] = []): string[] | null {
  for (const node of groups) {
    const chain = [...above, node.key];
    if (node.key === key) return chain;
    const below = chainTo(node.children, key, chain);
    if (below !== null) return below;
  }
  return null;
}

function everyChain(groups: readonly SpecOutlineNode[], above: string[] = []): string[][] {
  return groups.flatMap((node) => {
    const chain = [...above, node.key];
    return [chain, ...everyChain(node.children, chain)];
  });
}

function labelled(card: SpecCard, label: string): SpecCardSection {
  const section = card.sections.find((s) => s.heading?.kind === 'label' && s.heading.label === label);
  if (section === undefined) throw new Error(`the card has no ${label} section`);
  return section;
}

/** What the card reads of a schema it says two ways: the sections its fields stand in. */
function partsOfReading(section: SpecCardSection): SpecCardSection[] {
  if (section.kind !== 'readings') throw new Error('not a schema read two ways');
  return section.sections;
}

function fieldsOf(section: SpecCardSection) {
  if (section.kind !== 'fields') throw new Error('not a section of fields');
  return section.fields;
}

function linksOf(section: SpecCardSection) {
  if (section.kind !== 'links') throw new Error('not a section of links');
  return section.links;
}

function partsOf(section: SpecCardSection): SpecCardSection[] {
  if (section.kind !== 'parts') throw new Error('not a section of sections');
  return section.sections;
}

/** The sections that stand in for one another. */
function alternativesOf(section: SpecCardSection | undefined): SpecCardSection[] {
  if (section?.kind !== 'alternatives') throw new Error('not sections that stand in for one another');
  return section.sections;
}

/** What a section holds where that is alternatives alone: an operation's responses, a content type's examples. */
function turnsOf(section: SpecCardSection | undefined): SpecCardSection[] {
  if (section === undefined) throw new Error('no such section');
  const [only, ...more] = partsOf(section);
  if (more.length > 0) throw new Error('more than alternatives alone');
  return alternativesOf(only);
}

/** An operation's responses, each under its status. */
const statusesOf = (card: SpecCard) => turnsOf(labelled(card, 'responses'));

/** The kinds of thing an entry says, among its sections: its schema, its headers, its examples, its links. */
const aspectsIn = (sections: readonly SpecCardSection[]) =>
  alternativesOf(sections.find((section) => section.kind === 'alternatives'));

/**
 * What the card reads of a schema a section says two ways — its fields
 * — under the section's own heading and with what the section says of
 * itself as an entry; any other section as it is.
 */
function readOf(section: SpecCardSection): SpecCardSection {
  if (section.kind !== 'readings') return section;
  const [read] = section.sections;
  const { kind: _kind, text: _text, sections: _sections, ...said } = section;
  return { ...read, ...said };
}

/** One of the kinds of thing an entry says, by its heading. */
function aspectIn(sections: readonly SpecCardSection[], said: (section: SpecCardSection) => boolean): SpecCardSection {
  const aspect = aspectsIn(sections).find(said);
  if (aspect === undefined) throw new Error('the entry says no such kind of thing');
  return aspect;
}

/** An entry's schema under each content type it is offered in, one under another: what the card reads of each. */
const schemasIn = (sections: readonly SpecCardSection[]) =>
  partsOf(aspectIn(sections, (s) => s.heading?.kind === 'label' && s.heading.label === 'schema')).map(readOf);

/** An entry's examples under each content type that gives one, one under another. */
const examplesIn = (sections: readonly SpecCardSection[]) =>
  partsOf(aspectIn(sections, (s) => s.heading?.kind === 'group' && s.heading.text === 'examples'));

const SCHEMA_HEADING = { kind: 'label', label: 'schema' };
const HEADERS_HEADING = { kind: 'label', label: 'headerParameters' };
const EXAMPLES_HEADING = { kind: 'group', outlineKey: 'components:examples', text: 'examples' };

/** Every outline key the cards of an OpenAPI text lead to, from the head's and from each row's. */
function everyLead(text: string, groups: readonly SpecOutlineNode[]): string[] {
  const source = readSpecCardSource(text, 'openapi-3.1', groups);
  const keys: string[] = [];
  const read = (section: SpecCardSection): void => {
    if (section.headingKey !== undefined) keys.push(section.headingKey);
    if (section.ref?.outlineKey !== undefined) keys.push(section.ref.outlineKey);
    if (section.kind === 'links') {
      keys.push(...section.links.flatMap((link) => link.outlineKey ?? []));
    } else if (section.kind === 'ways') {
      if (section.documentKey !== undefined) keys.push(section.documentKey);
      keys.push(...section.ways.flatMap((way) => way.schemes.flatMap((scheme) => scheme.outlineKey ?? [])));
    } else if (section.kind === 'parts' || section.kind === 'alternatives' || section.kind === 'readings') {
      section.sections.forEach(read);
    } else if (section.kind === 'fields') {
      const runs = section.fields.flatMap((field) => [...field.type, ...(field.ref !== undefined ? [field.ref] : [])]);
      keys.push(...[...section.of, ...runs].flatMap((part) => part.outlineKey ?? []));
    }
  };
  for (const chain of [[], ...everyChain(groups)]) {
    const card = buildSpecCard(source, chain);
    if (card.ref?.outlineKey !== undefined) keys.push(card.ref.outlineKey);
    card.sections.forEach(read);
  }
  return keys;
}

describe('an operation’s card', () => {
  const card = notesCard('paths', 'path:/notes', 'operation:/notes:get');

  it('says where it is, its method, its id and the address a call goes to: what its server gives, then its path', () => {
    expect(card.where).toEqual([{ text: 'paths', group: 'paths' }, { text: '/notes' }, { text: 'List notes' }]);
    expect(card).toMatchObject({
      title: 'List notes',
      method: 'GET',
      subtitle: 'listNotes',
      url: { server: 'https://api.openheaders.io/v1', path: '/notes' },
      deprecated: false,
    });
  });

  it('says how a call signs in: the document’s ways, each a row of its schemes, that they are the document’s, and where its own list would be written', () => {
    expect(labelled(card, 'authorization')).toEqual({
      kind: 'ways',
      heading: { kind: 'label', label: 'authorization' },
      chips: [],
      ways: [
        { schemes: [{ name: 'ApiKey', outlineKey: 'securityScheme:ApiKey', scopes: [] }] },
        { schemes: [{ name: 'Login', outlineKey: 'securityScheme:Login', scopes: ['notes:read'] }] },
      ],
      whose: 'document',
      documentKey: 'security',
      at: ['paths', '/notes', 'get', 'security'],
    });
  });

  it('names its tags as marks, one the document lists leading to it with its description, and says where their list is written', () => {
    const [facts] = card.sections;
    expect(fieldsOf(facts)).toEqual([
      {
        name: 'tags',
        type: [{ text: 'notes', outlineKey: 'tag:notes', detail: 'Notes and their tags' }],
        facts: [],
        required: false,
        deprecated: false,
        marks: true,
        listAt: ['paths', '/notes', 'get', 'tags'],
      },
    ]);
  });

  it('says the place of that list alone where it names no tag yet, for a page that writes a first', () => {
    const [facts] = notesCard('paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:get').sections;
    expect(fieldsOf(facts)).toEqual([
      {
        name: 'tags',
        type: [],
        facts: [],
        required: false,
        deprecated: false,
        marks: true,
        listAt: ['paths', '/notes/{noteId}', 'get', 'tags'],
      },
    ]);
  });

  it('lists its parameters in one list, each saying its place, those of a header apart; a named parameter is read where it is defined and says the part it stands for', () => {
    // One it writes in place says where its schema's values are written.
    const written = (index: number, keyword: string) => [
      'paths',
      '/notes',
      'get',
      'parameters',
      String(index),
      'schema',
      keyword,
    ];
    expect(fieldsOf(labelled(card, 'parameters'))).toEqual([
      {
        name: 'tag',
        type: [{ text: 'string', at: written(0, 'type') }],
        facts: [],
        required: false,
        deprecated: false,
        description: 'Only the notes carrying this tag',
        // Its description says where it is written, and so do the words that a call must carry it and that
        // it is no longer to be used.
        descriptionAt: ['paths', '/notes', 'get', 'parameters', '0', 'description'],
        requiredSaidAt: ['paths', '/notes', 'get', 'parameters', '0', 'required'],
        deprecatedSaidAt: ['paths', '/notes', 'get', 'parameters', '0', 'deprecated'],
        place: 'query',
        // And where it is written itself, where the text takes what it does not say yet.
        at: ['paths', '/notes', 'get', 'parameters', '0'],
      },
      {
        name: 'limit',
        type: [{ text: 'integer', at: written(1, 'type') }],
        facts: [
          { text: 'int32', at: written(1, 'format') },
          { keyword: 'default', text: '20', at: written(1, 'default') },
        ],
        required: false,
        deprecated: false,
        requiredSaidAt: ['paths', '/notes', 'get', 'parameters', '1', 'required'],
        deprecatedSaidAt: ['paths', '/notes', 'get', 'parameters', '1', 'deprecated'],
        place: 'query',
        at: ['paths', '/notes', 'get', 'parameters', '1'],
      },
    ]);
    // One a header carries stands in a list of its own, whose heading says the place.
    expect(fieldsOf(labelled(card, 'headerParameters'))).toEqual([
      {
        name: 'X-Trace',
        type: [{ text: 'string' }],
        facts: [],
        required: false,
        deprecated: false,
        // The reference is the operation's own, and says where it is written.
        ref: {
          text: 'Trace',
          outlineKey: 'component:parameters:Trace',
          at: ['paths', '/notes', 'get', 'parameters', '2', '$ref'],
        },
      },
    ]);
  });

  it('says each response under its status, its schema a name that leads to it', () => {
    // They are what comes back from a call, one status standing in for another.
    expect(labelled(card, 'responses')).toMatchObject({
      back: true,
      sections: [{ kind: 'alternatives', entries: true }],
    });
    const [ok, fallback] = statusesOf(card);
    // Its status is the key it is written under, which it says again on a line of its own.
    expect(ok).toMatchObject({
      heading: { kind: 'text', text: '200' },
      description: 'The notes, newest first',
      keyed: 'statusCode',
    });
    // Its schema, and — it says no header and no example yet — the places a first of each is written at.
    expect(aspectsIn(partsOf(ok)).map((aspect) => aspect.heading)).toEqual([
      SCHEMA_HEADING,
      HEADERS_HEADING,
      EXAMPLES_HEADING,
    ]);
    expect(schemasIn(partsOf(ok))).toMatchObject([
      {
        heading: { kind: 'text', text: 'application/json' },
        of: [{ text: 'Note', outlineKey: 'schema:Note' }, { text: '[]' }],
      },
    ]);
    expect(fallback).toMatchObject({
      heading: { kind: 'text', text: 'default' },
      ref: { text: './errors.yaml#/Problem', external: true },
      sections: [],
    });
    expect(card.external).toBe(true);
  });

  it('reads as its path where it has no summary, and says no sign-in is asked where it writes an empty list', () => {
    const post = notesCard('paths', 'path:/notes', 'operation:/notes:post');
    expect(post.title).toBe('/notes');
    expect(post.method).toBe('POST');
    expect(post.where[2]).toEqual({ text: 'POST' });
    expect(labelled(post, 'authorization')).toEqual({
      kind: 'ways',
      heading: { kind: 'label', label: 'authorization' },
      chips: [],
      ways: [],
      whose: 'none',
      at: ['paths', '/notes', 'post', 'security'],
    });
    expect(post.external).toBe(false);
  });

  it('says its own ways where it writes a list: schemes of one way together, a name of no scheme marked, a way with none', () => {
    const own = NOTES_API.replace(
      '      security: []\n',
      '      security:\n        - Login: [notes:read]\n          ApiKey: []\n        - Legacy: []\n        - {}\n',
    );
    expect(own).not.toBe(NOTES_API);
    const post = cardAt(own, 'openapi-3.1', ['paths', 'path:/notes', 'operation:/notes:post']);
    expect(labelled(post, 'authorization')).toEqual({
      kind: 'ways',
      heading: { kind: 'label', label: 'authorization' },
      chips: [],
      // Each way of its own says where it is written: its index in the list.
      ways: [
        {
          schemes: [
            { name: 'Login', outlineKey: 'securityScheme:Login', scopes: ['notes:read'] },
            { name: 'ApiKey', outlineKey: 'securityScheme:ApiKey', scopes: [] },
          ],
          at: ['paths', '/notes', 'post', 'security', '0'],
        },
        { schemes: [{ name: 'Legacy', unknown: true, scopes: [] }], at: ['paths', '/notes', 'post', 'security', '1'] },
        { schemes: [], at: ['paths', '/notes', 'post', 'security', '2'] },
      ],
      whose: 'own',
      at: ['paths', '/notes', 'post', 'security'],
    });
  });

  it('says no place for a way of its own a page cannot change by itself: one of two schemes in braces, any of a list on one line', () => {
    const waysOf = (list: string) => {
      const own = NOTES_API.replace('      security: []\n', list);
      expect(own).not.toBe(NOTES_API);
      const post = cardAt(own, 'openapi-3.1', ['paths', 'path:/notes', 'operation:/notes:post']);
      const section = labelled(post, 'authorization');
      return section.kind === 'ways' ? section.ways.map((way) => way.at) : null;
    };
    expect(waysOf('      security:\n        - {Login: [], ApiKey: []}\n        - {Login: []}\n')).toEqual([
      undefined,
      ['paths', '/notes', 'post', 'security', '1'],
    ]);
    expect(waysOf('      security: [{Login: []}]\n')).toEqual([undefined]);
  });

  it('says the place of its own list alone where it writes none and the document asks for none', () => {
    const open = NOTES_API.replace('security:\n  - ApiKey: []\n  - Login: [notes:read]\n', '');
    expect(open).not.toBe(NOTES_API);
    const get = cardAt(open, 'openapi-3.1', ['paths', 'path:/notes', 'operation:/notes:get']);
    expect(labelled(get, 'authorization')).toEqual({
      kind: 'ways',
      heading: { kind: 'label', label: 'authorization' },
      chips: [],
      ways: [],
      whose: 'document',
      at: ['paths', '/notes', 'get', 'security'],
    });
    // An empty list of its own still says none is asked.
    const post = cardAt(open, 'openapi-3.1', ['paths', 'path:/notes', 'operation:/notes:post']);
    expect(labelled(post, 'authorization')).toMatchObject({ kind: 'ways', ways: [], whose: 'none' });
  });

  it('says no place, and nothing of a sign-in none asks for, where the text takes no list from a page: one written in JSON', () => {
    const asked = {
      openapi: '3.1.0',
      info: { title: 'Notes API', version: '1.0.0' },
      security: [{ ApiKey: [] }],
      paths: { '/notes': { get: { responses: {} }, post: { security: [], responses: {} } } },
      components: { securitySchemes: { ApiKey: { type: 'apiKey', in: 'header', name: 'X-Key' } } },
    };
    const authorization = (document: object, verb: string) =>
      cardAt(JSON.stringify(document, null, 2), 'openapi-3.1', [
        'paths',
        'path:/notes',
        `operation:/notes:${verb}`,
      ]).sections.filter((s) => s.heading?.kind === 'label' && s.heading.label === 'authorization');
    expect(authorization(asked, 'get')).toEqual([
      {
        kind: 'ways',
        heading: { kind: 'label', label: 'authorization' },
        chips: [],
        ways: [{ schemes: [{ name: 'ApiKey', outlineKey: 'securityScheme:ApiKey', scopes: [] }] }],
        whose: 'document',
        documentKey: 'security',
      },
    ]);
    expect(authorization(asked, 'post')).toMatchObject([{ kind: 'ways', ways: [], whose: 'none' }]);
    expect(authorization(asked, 'post')[0]).not.toHaveProperty('at');
    const { security: _none, ...open } = asked;
    expect(authorization(open, 'get')).toEqual([]);
  });

  it('reads the body of a schema it names as that schema’s JSON, whole, and the schema’s own card every part of an allOf', () => {
    const body = labelled(notesCard('paths', 'path:/notes', 'operation:/notes:post'), 'body');
    // A body is what a call sends.
    expect(body.back).toBeUndefined();
    const [json] = schemasIn(partsOf(body));
    expect(json).toMatchObject({
      heading: { kind: 'text', text: 'application/json' },
      // The schema is the named one's to say: its JSON, whatever the text is written in, and that it is defined there.
      kind: 'lines',
      code: 'json',
      note: 'definedByReference',
      ref: { text: 'NewNote', outlineKey: 'schema:NewNote' },
      // It is one entry of the body's content, under its name.
      entry: true,
    });
    // The JSON is the schema whole: the schema it names in turn is written in the name's place.
    expect(JSON.parse(json.kind === 'lines' ? json.text : 'null')).toEqual({
      allOf: [
        { type: 'object', properties: { pinned: { type: 'boolean', default: false } } },
        { type: 'object', required: ['text'], properties: { text: { type: 'string' } } },
      ],
    });
    // Its fields are its own card's: through every part of its allOf.
    const own = notesCard('components', 'components:schemas', 'schema:NewNote');
    const fields = own.sections.map(readOf).flatMap((section) => (section.kind === 'fields' ? section.fields : []));
    expect(fields.filter((field) => ['pinned', 'text'].includes(field.name))).toMatchObject([
      { name: 'pinned', type: [{ text: 'boolean' }], facts: [{ keyword: 'default', text: 'false' }], required: false },
      { name: 'text', type: [{ text: 'string' }], required: true },
    ]);
  });

  it('takes its own parameter over its path’s, and names a schema the text does not hold without a lead', () => {
    const read = notesCard('paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:get');
    expect(read.deprecated).toBe(true);
    const byPath = read.sections.filter((s) => s.heading?.kind === 'label' && s.heading.label === 'parameters');
    expect(byPath).toHaveLength(1);
    expect(byPath[0].note).toBeUndefined();
    const schema = ['paths', '/notes/{noteId}', 'get', 'parameters', '0', 'schema'];
    expect(fieldsOf(byPath[0])).toEqual([
      {
        name: 'noteId',
        type: [{ text: 'string', at: [...schema, 'type'] }],
        facts: [{ text: 'uuid', at: [...schema, 'format'] }],
        required: true,
        deprecated: false,
        description: 'The id of the note to read',
        descriptionAt: ['paths', '/notes/{noteId}', 'get', 'parameters', '0', 'description'],
        // One carried in the path says no place for the word that it is required: the format asks it to be.
        // That it is no longer to be used it says as any other.
        deprecatedSaidAt: ['paths', '/notes/{noteId}', 'get', 'parameters', '0', 'deprecated'],
        place: 'path',
        at: ['paths', '/notes/{noteId}', 'get', 'parameters', '0'],
      },
    ]);
    const missing = schemasIn(partsOf(statusesOf(read)[1]));
    expect(missing).toMatchObject([{ heading: { text: 'application/json' }, of: [{ text: 'Missing' }], fields: [] }]);
  });
});

describe('a schema’s card', () => {
  it('lists its properties, the required ones marked, another file’s named as written', () => {
    const card = notesCard('components', 'components:schemas', 'schema:Note');
    expect(card).toMatchObject({ title: 'Note', chip: 'object', description: 'One note', external: true });
    // The schema is read two ways: its JSON, whole, and what the card reads of it — its properties.
    const [schema] = card.sections;
    expect(schema).toMatchObject({ kind: 'readings', heading: null });
    expect(JSON.parse(schema.kind === 'readings' ? schema.text : 'null')).toMatchObject({
      type: 'object',
      properties: { tags: { type: 'array', items: { type: 'string' } }, author: { $ref: './people.yaml#/Person' } },
    });
    expect(readOf(schema).heading).toBeNull();
    expect(partsOfReading(schema)[0].heading).toEqual({ kind: 'text', text: 'properties' });
    expect(fieldsOf(partsOfReading(schema)[0])).toMatchObject([
      { name: 'id', required: true },
      { name: 'text', required: true },
      { name: 'tags', type: [{ text: 'string' }, { text: '[]' }], required: false },
      { name: 'author', type: [{ text: './people.yaml#/Person', external: true }] },
    ]);
  });

  it('says what refers to it in the document’s order: an operation by its method and path, any other by its section', () => {
    const card = notesCard('components', 'components:schemas', 'schema:Note');
    expect(linksOf(labelled(card, 'usedBy'))).toEqual([
      { label: '/notes', outlineKey: 'operation:/notes:get', method: 'GET', detail: 'List notes' },
      { label: '/notes/{noteId}', outlineKey: 'operation:/notes/{noteId}:get', method: 'GET', detail: 'Read a note' },
      { label: 'NoteList', outlineKey: 'schema:NoteList', detail: 'schemas' },
    ]);
  });

  it('keeps the section, empty, for a schema nothing refers to', () => {
    const card = notesCard('components', 'components:schemas', 'schema:Error');
    expect(linksOf(labelled(card, 'usedBy'))).toEqual([]);
  });

  it('reads a list as what it is a list of', () => {
    const card = notesCard('components', 'components:schemas', 'schema:NoteList');
    expect(card.chip).toBe('Note[]');
    expect(fieldsOf(partsOfReading(card.sections[0])[0])).toMatchObject([
      { name: 'items', type: [{ text: 'Note', outlineKey: 'schema:Note' }] },
    ]);
  });
});

describe('the other OpenAPI cards', () => {
  it('reads the document’s head above every part, its servers names that lead to them', () => {
    const card = notesCard();
    expect(card).toMatchObject({
      where: [],
      title: 'Notes API',
      chip: 'OpenAPI 3.1',
      subtitle: '1.0.0',
      description: 'Write, tag and find **notes**',
    });
    expect(card.sections[0]).toMatchObject({
      heading: { kind: 'group', outlineKey: 'servers' },
      headingKey: 'servers',
    });
    expect(linksOf(card.sections[0])).toEqual([
      { label: 'https://api.openheaders.io/v1/', outlineKey: 'server:0', detail: 'Production' },
      { label: 'https://{region}.openheaders.io', outlineKey: 'server:1' },
    ]);
    // The document's own ways are no one else's: the section says none of whose they are.
    expect(labelled(card, 'authorization')).toEqual({
      kind: 'ways',
      heading: { kind: 'label', label: 'authorization' },
      chips: [],
      ways: [
        { schemes: [{ name: 'ApiKey', outlineKey: 'securityScheme:ApiKey', scopes: [] }] },
        { schemes: [{ name: 'Login', outlineKey: 'securityScheme:Login', scopes: ['notes:read'] }] },
      ],
    });
  });

  it('gives a group its parts as links, each part that holds parts under its own heading', () => {
    const paths = notesCard('paths');
    expect(paths).toMatchObject({ title: 'paths', titleGroup: 'paths' });
    expect(paths.sections[0]).toMatchObject({ heading: { kind: 'text', text: '/notes' }, headingKey: 'path:/notes' });
    expect(linksOf(paths.sections[0])).toEqual([
      { label: 'List notes', outlineKey: 'operation:/notes:get', method: 'GET' },
      { label: '/notes', outlineKey: 'operation:/notes:post', method: 'POST' },
    ]);
    const components = notesCard('components');
    expect(components.sections.map((section) => section.heading)).toEqual([
      { kind: 'group', outlineKey: 'components:schemas', text: 'schemas' },
      { kind: 'group', outlineKey: 'components:securitySchemes', text: 'securitySchemes' },
      { kind: 'group', outlineKey: 'components:parameters', text: 'parameters' },
    ]);
    expect(linksOf(components.sections[2])).toEqual([{ label: 'Trace', outlineKey: 'component:parameters:Trace' }]);
    expect(linksOf(notesCard('tags').sections[0])).toEqual([{ label: 'notes', outlineKey: 'tag:notes' }]);
  });

  it('gives a path its own parameters and its operations', () => {
    const card = notesCard('paths', 'path:/notes/{noteId}');
    const byPath = labelled(card, 'parameters');
    expect(byPath.note).toBeUndefined();
    expect(fieldsOf(byPath)).toMatchObject([{ name: 'noteId', description: "The note's id", place: 'path' }]);
    expect(linksOf(labelled(card, 'operations'))).toEqual([
      { label: '/notes/{noteId}', outlineKey: 'operation:/notes/{noteId}:get', method: 'GET', detail: 'Read a note' },
    ]);
  });

  it('gives a security scheme its own fields, in the document’s keywords, a flow under its name', () => {
    const key = notesCard('components', 'components:securitySchemes', 'securityScheme:ApiKey');
    expect(key.chip).toBe('apiKey');
    expect(fieldsOf(key.sections[0])).toMatchObject([
      { name: 'name', type: [{ text: 'X-Api-Key' }] },
      { name: 'in', type: [{ text: 'header' }] },
    ]);
    const login = notesCard('components', 'components:securitySchemes', 'securityScheme:Login');
    const [flow] = login.sections;
    expect(flow.heading).toEqual({ kind: 'text', text: 'implicit' });
    // Its address is a line of a label and a value; the scopes it grants stand under it by their names.
    const [addresses, scopes] = flow.kind === 'parts' ? flow.sections : [];
    expect(addresses).toMatchObject({ keywords: true });
    expect(fieldsOf(addresses)).toMatchObject([
      { name: 'authorizationUrl', type: [{ text: 'https://auth.openheaders.io/authorize' }] },
    ]);
    expect(fieldsOf(scopes)).toMatchObject([{ name: 'notes:read', description: 'Read notes' }]);
  });

  it('gives a server its variables, a tag its operations, a requirement the one way it is', () => {
    const server = notesCard('servers', 'server:1');
    expect(server.title).toBe('https://{region}.openheaders.io');
    expect(fieldsOf(labelled(server, 'variables'))).toMatchObject([
      {
        name: 'region',
        facts: [
          { keyword: 'default', text: 'eu' },
          { keyword: 'enum', text: 'eu, us' },
        ],
        description: 'Where the notes are kept',
      },
    ]);
    const tag = notesCard('tags', 'tag:notes');
    expect(tag.description).toBe('Notes and their tags');
    expect(linksOf(labelled(tag, 'operations'))).toEqual([
      { label: '/notes', outlineKey: 'operation:/notes:get', method: 'GET', detail: 'List notes' },
      { label: '/notes', outlineKey: 'operation:/notes:post', method: 'POST' },
    ]);
    expect(notesCard('security', 'security:1').sections).toEqual([
      {
        kind: 'ways',
        heading: null,
        chips: [],
        // The way says where the requirement is written: the part's own place.
        ways: [
          {
            schemes: [{ name: 'Login', outlineKey: 'securityScheme:Login', scopes: ['notes:read'] }],
            at: ['security', '1'],
          },
        ],
      },
    ]);
  });

  it('gives a reusable parameter the place it is carried in, what it says of itself and what refers to it', () => {
    const card = notesCard('components', 'components:parameters', 'component:parameters:Trace');
    expect(card).toMatchObject({ title: 'Trace', chip: 'header' });
    expect(fieldsOf(card.sections[0])).toMatchObject([{ name: 'name', type: [{ text: 'X-Trace' }] }]);
    expect(card.sections[1]).toMatchObject({
      kind: 'readings',
      heading: { kind: 'text', text: 'schema' },
      text: '{\n  "type": "string"\n}',
      typed: 'string',
    });
    expect(fieldsOf(readOf(card.sections[1]))).toMatchObject([{ name: 'type', type: [{ text: 'string' }] }]);
    expect(linksOf(labelled(card, 'usedBy'))).toEqual([
      { label: '/notes', outlineKey: 'operation:/notes:get', method: 'GET', detail: 'List notes' },
    ]);
  });

  it('leads only to parts the text holds, from every card it has', () => {
    const groups = groupsOf(NOTES_API, 'openapi-3.1');
    const keys = everyLead(NOTES_API, groups);
    expect(keys.length).toBeGreaterThan(20);
    expect(keys.filter((key) => findSpecOutlineSpan(groups, key) === null)).toEqual([]);
  });

  it('gives the card of the part it still holds for a chain the outline holds only the start of', () => {
    expect(notesCard('paths', 'path:/notes', 'operation:/notes:delete').title).toBe('/notes');
    expect(notesCard('gone').title).toBe('Notes API');
  });

  it('reads a name the author chose as a name, whatever it spells', () => {
    const text = `openapi: 3.1.0
info:
  title: Odd names
paths:
  /odd:
    get:
      parameters:
        - name: constructor
          in: toString
        - $ref: '#/components/parameters/__proto__'
      responses:
        '200':
          content:
            text/plain:
              schema:
                $ref: '#/components/schemas/constructor'
`;
    const card = cardAt(text, 'openapi-3.1', ['paths', 'path:/odd', 'operation:/odd:get']);
    // A place the format does not name is said as the document wrote it, in the one list.
    const placed = labelled(card, 'parameters');
    expect(fieldsOf(placed)).toMatchObject([{ name: 'constructor', place: 'toString' }]);
    // A reference that leads to no parameter in this text is named as written, with no lead, after the two lists.
    const named = card.sections.find((s) => s.heading?.kind === 'text' && s.heading.text === 'parameters');
    if (named === undefined) throw new Error('the card names no parameter as written');
    expect(card.sections.indexOf(named)).toBeGreaterThan(card.sections.indexOf(labelled(card, 'headerParameters')));
    expect(fieldsOf(named)).toMatchObject([{ name: '$ref', type: [{ text: '__proto__' }] }]);
    const [ok] = statusesOf(card);
    expect(schemasIn(partsOf(ok))).toMatchObject([{ heading: { text: 'text/plain' }, of: [{ text: 'constructor' }] }]);
  });
});

describe('an OpenAPI card on a text that holds every kind of part', () => {
  const httpCard = (...chain: string[]) => cardAt(NOTES_HTTP, 'openapi-3.1', chain);
  const component = (kind: string, name: string) =>
    httpCard('components', `components:${kind}`, `component:${kind}:${name}`);

  it('says the head’s plain facts, who it names and its docs, each under its keyword', () => {
    const card = httpCard();
    expect(card).toMatchObject({ title: 'Notes API', subtitle: '2.0.0', titleAt: ['info', 'title'] });
    expect(fieldsOf(card.sections[0])).toMatchObject([
      { name: 'summary', type: [{ text: 'Write, tag and find notes' }] },
      { name: 'termsOfService', type: [{ text: 'https://openheaders.io/terms' }] },
      { name: 'x-owner', type: [{ text: 'notes-team' }] },
      { name: 'contact', type: [{ text: 'OpenHeaders', href: 'https://openheaders.io' }] },
      { name: 'license', type: [{ text: 'Apache 2.0' }], facts: [{ keyword: 'identifier', text: 'Apache-2.0' }] },
      { name: 'externalDocs', facts: [{ keyword: 'description' }, { keyword: 'url' }] },
    ]);
    expect(linksOf(card.sections[1]).map((link) => link.detail)).toEqual([
      'Production, one a region',
      'Local playground',
    ]);
  });

  it('says a response’s headers, every content type it is offered in, an example and its links', () => {
    const list = httpCard('paths', 'path:/notes', 'operation:/notes:get');
    const [ok, unauthorized, fallback] = statusesOf(list);
    expect(ok).toMatchObject({ heading: { text: '200' }, description: 'One page of notes' });
    // One kind of thing at a time: the schema by content type, the headers, the examples, the links.
    const [schema, headers, examples, links] = aspectsIn(partsOf(ok));
    expect(schema.heading).toEqual(SCHEMA_HEADING);
    // The content types stand one under another, each an entry under its name with its schema's type in a word.
    expect(partsOf(schema)).toMatchObject([
      { kind: 'lines', entry: true, typed: 'object' },
      { kind: 'readings', entry: true, typed: 'string', text: '{\n  "type": "string"\n}' },
    ]);
    const [json, csv] = partsOf(schema).map(readOf);
    expect(headers).toMatchObject({ heading: HEADERS_HEADING, count: 2 });
    expect(fieldsOf(headers)).toMatchObject([
      {
        name: 'X-RateLimit-Remaining',
        type: [{ text: 'integer' }],
        ref: { text: 'RateLimitRemaining', outlineKey: 'component:headers:RateLimitRemaining' },
        description: 'Requests left in this minute',
      },
      { name: 'Link', type: [{ text: 'string' }], description: "The next page's address" },
    ]);
    expect(json).toMatchObject({
      heading: { kind: 'text', text: 'application/json' },
      kind: 'lines',
      code: 'json',
      note: 'definedByReference',
      ref: { text: 'NotePage', outlineKey: 'schema:NotePage' },
    });
    // A schema it names reads as that schema's JSON, whole: the schema of its items is written where it is named.
    const page = JSON.parse(json.kind === 'lines' ? json.text : 'null');
    expect(Object.keys(page)).toEqual(['type', 'required', 'properties']);
    expect(page.properties.items.items).toMatchObject({ type: 'object', required: ['id', 'title'] });
    expect(page.properties.nextCursor).toEqual({ type: ['string', 'null'] });
    // The examples stand under the content type that gives them, and say how many they are.
    expect(examples).toMatchObject({ heading: EXAMPLES_HEADING, count: 1 });
    const [ofJson] = partsOf(examples);
    expect(ofJson).toMatchObject({ entry: true, typed: 'object' });
    expect(ofJson.heading).toEqual({ kind: 'text', text: 'application/json' });
    // Those of one content type go by their names, one shown at a time beside the list of them.
    expect(partsOf(ofJson)).toMatchObject([{ kind: 'alternatives', entries: true, aside: true }]);
    const [example] = turnsOf(ofJson);
    expect(example).toMatchObject({
      kind: 'lines',
      heading: { kind: 'text', text: 'firstPage' },
      chips: [],
      // Its value reads as JSON, whatever the text is written in.
      code: 'json',
      ref: { text: 'notePage', outlineKey: 'component:examples:notePage' },
      summary: 'A first page',
      text: '{\n  "items": [],\n  "nextCursor": null\n}',
    });
    // A schema with no field says itself under its content type.
    expect(csv).toMatchObject({ heading: { text: 'text/csv' }, of: [], keywords: true });
    expect(fieldsOf(csv)).toMatchObject([{ name: 'type', type: [{ text: 'string' }] }]);
    expect(links).toMatchObject({
      heading: { kind: 'group', outlineKey: 'components:links', text: 'links' },
      count: 1,
    });
    expect(fieldsOf(links)).toMatchObject([
      {
        name: 'nextPage',
        type: [{ text: 'listNotes', outlineKey: 'operation:/notes:get' }],
        facts: [{ keyword: 'cursor', text: '$response.body#/nextCursor' }],
      },
    ]);
    // A response written as a reference is read through it and says the part it stands for.
    expect(unauthorized).toMatchObject({
      heading: { text: '401' },
      ref: { text: 'Unauthorized', outlineKey: 'component:responses:Unauthorized' },
      description: 'No sign-in, or one that has ended',
    });
    expect(aspectsIn(partsOf(unauthorized)).map((aspect) => aspect.heading)).toEqual([SCHEMA_HEADING, HEADERS_HEADING]);
    expect(schemasIn(partsOf(unauthorized)).map((section) => section.heading)).toEqual([
      { kind: 'text', text: 'application/problem+json' },
    ]);
    expect(fallback).toMatchObject({ ref: { text: './errors.yaml#/Problem', external: true }, sections: [] });
  });

  it('says the lines of a schema a JSON text names as JSON, and reads no lines through a reference that leads to none', () => {
    const document = (schema: string) => ({
      openapi: '3.1.0',
      info: { title: 'One', version: '1' },
      paths: {
        '/one': {
          get: {
            responses: { '200': { description: 'One', content: { 'application/json': { schema: { $ref: schema } } } } },
          },
        },
      },
      components: { schemas: { One: { type: 'object' } } },
    });
    const schemaOf = (schema: string) => {
      const card = cardAt(JSON.stringify(document(schema), null, 2), 'openapi-3.1', [
        'paths',
        'path:/one',
        'operation:/one:get',
      ]);
      return schemasIn(partsOf(statusesOf(card)[0]))[0];
    };
    expect(schemaOf('#/components/schemas/One')).toMatchObject({
      kind: 'lines',
      code: 'json',
      text: '{\n  "type": "object"\n}',
      note: 'definedByReference',
      ref: { text: 'One', outlineKey: 'schema:One' },
    });
    // A name the text holds no schema for, and one in another file, read as written: there are no lines to read.
    expect(schemaOf('#/components/schemas/None')).toMatchObject({ kind: 'fields', of: [{ text: 'None' }], fields: [] });
    expect(schemaOf('./other.json#/One')).toMatchObject({ kind: 'fields', of: [{ external: true }], fields: [] });
  });

  it('says a request body under one heading, the reusable one it stands for and every content type', () => {
    const create = httpCard('paths', 'path:/notes', 'operation:/notes:post');
    const body = labelled(create, 'body');
    expect(body).toMatchObject({
      kind: 'parts',
      ref: { text: 'NoteInput', outlineKey: 'component:requestBodies:NoteInput' },
      description: 'The note to write',
    });
    const [facts, said] = partsOf(body);
    const [schema, examples] = alternativesOf(said);
    const [json, xml] = partsOf(schema);
    const [example] = turnsOf(partsOf(examples)[0]);
    expect(fieldsOf(facts)).toMatchObject([{ name: 'required', type: [{ text: 'true' }] }]);
    expect(json).toMatchObject({ heading: { text: 'application/json' }, kind: 'lines', ref: { text: 'NoteInput' } });
    expect(example).toMatchObject({
      kind: 'lines',
      heading: { kind: 'text', text: 'text' },
      code: 'json',
      summary: 'A text note',
    });
    expect(example.ref).toBeUndefined();
    expect(xml).toMatchObject({ heading: { text: 'application/xml' }, ref: { outlineKey: 'schema:NoteInput' } });
  });

  it('names a callback and a link written as references by the parts they stand for', () => {
    const create = httpCard('paths', 'path:/notes', 'operation:/notes:post');
    const callbacks = create.sections.find((s) => s.heading?.kind === 'group' && s.heading.text === 'callbacks');
    if (callbacks === undefined) throw new Error('the card has no callbacks');
    expect(callbacks.heading).toEqual({ kind: 'group', outlineKey: 'components:callbacks', text: 'callbacks' });
    // A callback is a call made back: it stands with what comes back.
    expect(callbacks.back).toBe(true);
    expect(fieldsOf(partsOf(callbacks)[0])).toMatchObject([
      { name: 'created', ref: { text: 'noteCreated', outlineKey: 'component:callbacks:noteCreated' } },
    ]);
    const [created] = statusesOf(create);
    const links = aspectIn(partsOf(created), (s) => s.heading?.kind === 'group' && s.heading.text === 'links');
    expect(fieldsOf(links)).toMatchObject([
      {
        name: 'readCreatedNote',
        type: [{ text: 'readNote', outlineKey: 'operation:/notes/{noteId}:get' }],
        ref: { text: 'readNote', outlineKey: 'component:links:readNote' },
        description: 'The note just created',
      },
    ]);
  });

  it('says the parameters an operation takes from its path as shared, each the part it stands for', () => {
    const remove = httpCard('paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:delete');
    // Its own list stands first, empty: what its path shares is the list under the note.
    const shared = remove.sections.find((section) => section.note === 'sharedParameters');
    if (shared === undefined) throw new Error('the card says no shared parameters');
    expect(shared.heading).toEqual({ kind: 'label', label: 'parameters' });
    expect(fieldsOf(shared)).toMatchObject([
      {
        name: 'noteId',
        type: [{ text: 'NoteId', outlineKey: 'schema:NoteId' }],
        required: true,
        ref: { text: 'noteId', outlineKey: 'component:parameters:noteId' },
        place: 'path',
      },
    ]);
    // The path's own card says them as its own.
    expect(labelled(httpCard('paths', 'path:/notes/{noteId}'), 'parameters').note).toBeUndefined();
  });

  it('reads a path written as a reference through it: the part it stands for, and its operation’s URL', () => {
    const me = httpCard('paths', 'path:/me');
    expect(me.ref).toEqual({ text: 'me', outlineKey: 'component:pathItems:me' });
    expect(linksOf(labelled(me, 'operations'))).toEqual([
      { label: '/me', outlineKey: 'operation:/me:get', method: 'GET', detail: 'Read the signed-in person' },
    ]);
    const read = httpCard('paths', 'path:/me', 'operation:/me:get');
    expect(read).toMatchObject({
      method: 'GET',
      subtitle: 'readMe',
      url: { server: 'https://{region}.api.openheaders.io/v2', path: '/me' },
    });
    expect(read.ref).toBeUndefined();
  });

  it('says a webhook’s operation with no URL, and a tag’s operations under paths and webhooks alike', () => {
    const changed = httpCard('webhooks', 'webhook:noteChanged', 'webhook:noteChanged:operation:post');
    expect(changed).toMatchObject({ title: 'A note changed', method: 'POST' });
    expect(changed.url).toBeUndefined();
    expect(schemasIn(partsOf(labelled(changed, 'body')))).toMatchObject([{ heading: { text: 'application/json' } }]);
    expect(linksOf(labelled(httpCard('webhooks', 'webhook:noteChanged'), 'operations'))).toEqual([
      {
        label: 'noteChanged',
        outlineKey: 'webhook:noteChanged:operation:post',
        method: 'POST',
        detail: 'A note changed',
      },
    ]);
    const tagged = linksOf(labelled(httpCard('tags', 'tag:notes'), 'operations'));
    expect(tagged.map((link) => link.outlineKey)).toEqual([
      'operation:/notes:get',
      'operation:/notes:post',
      'operation:/notes/{noteId}:get',
      'operation:/notes/{noteId}:delete',
      'webhook:noteChanged:operation:post',
    ]);
  });

  it('gives a reusable response, request body, header and parameter what each says and what refers to it', () => {
    const unauthorized = component('responses', 'Unauthorized');
    expect(unauthorized.description).toBe('No sign-in, or one that has ended');
    expect(unauthorized.descriptionAt).toEqual(['components', 'responses', 'Unauthorized', 'description']);
    expect(aspectsIn(unauthorized.sections).map((aspect) => aspect.heading)).toEqual([
      SCHEMA_HEADING,
      HEADERS_HEADING,
      EXAMPLES_HEADING,
    ]);
    expect(schemasIn(unauthorized.sections).map((section) => section.heading)).toEqual([
      { kind: 'text', text: 'application/problem+json' },
    ]);
    expect(unauthorized.sections.map((section) => section.heading)).toEqual([null, { kind: 'label', label: 'usedBy' }]);
    expect(linksOf(labelled(unauthorized, 'usedBy')).map((link) => link.outlineKey)).toEqual([
      'operation:/notes:get',
      'operation:/me:get',
    ]);

    const input = component('requestBodies', 'NoteInput');
    expect(input.sections.map((section) => section.heading)).toEqual([null, null, { kind: 'label', label: 'usedBy' }]);
    expect(aspectsIn(input.sections).map((aspect) => aspect.heading)).toEqual([SCHEMA_HEADING, EXAMPLES_HEADING]);
    expect(schemasIn(input.sections).map((section) => section.heading)).toEqual([
      { kind: 'text', text: 'application/json' },
      { kind: 'text', text: 'application/xml' },
    ]);
    // A content type that gives no example yet stands among them too, where the text takes a first.
    expect(examplesIn(input.sections).map((section) => section.heading)).toEqual([
      { kind: 'text', text: 'application/json' },
      { kind: 'text', text: 'application/xml' },
    ]);

    const remaining = component('headers', 'RateLimitRemaining');
    expect(remaining.chip).toBeUndefined();
    expect(fieldsOf(readOf(remaining.sections[0]))).toMatchObject([{ name: 'type', type: [{ text: 'integer' }] }]);

    const limit = component('parameters', 'limit');
    expect(limit).toMatchObject({ chip: 'query', description: 'How many notes a page holds' });
    expect(fieldsOf(readOf(limit.sections[1]))).toMatchObject([
      { name: 'type', type: [{ text: 'integer' }] },
      { name: 'default', type: [{ text: '20' }] },
    ]);
  });

  it('says where a content type is written, for a body its part writes itself, and for no other heading', () => {
    const responses = ['paths', '/notes', 'get', 'responses', '200', 'content'];
    const list = httpCard('paths', 'path:/notes', 'operation:/notes:get');
    const [ok, unauthorized] = statusesOf(list);
    const places = (sections: readonly SpecCardSection[]) => sections.map((section) => section.headingAt);
    expect(places(schemasIn(partsOf(ok)))).toEqual([
      [...responses, 'application/json'],
      [...responses, 'text/csv'],
    ]);
    // Under the examples a content type is the same entry's name.
    expect(places(examplesIn(partsOf(ok)))).toEqual([
      [...responses, 'application/json'],
      [...responses, 'text/csv'],
    ]);
    // A kind of thing a response says is no name the document wrote.
    expect(places(aspectsIn(partsOf(ok)))).toEqual([undefined, undefined, undefined, undefined]);
    // The heading the responses stand under is no name the document wrote.
    expect(labelled(list, 'responses').headingAt).toBeUndefined();
    // A webhook's operation writes its body itself.
    const changed = httpCard('webhooks', 'webhook:noteChanged', 'webhook:noteChanged:operation:post');
    expect(places(schemasIn(partsOf(labelled(changed, 'body'))))).toEqual([
      ['webhooks', 'noteChanged', 'post', 'requestBody', 'content', 'application/json'],
    ]);
    // A reusable part says the places of its own.
    const input = ['components', 'requestBodies', 'NoteInput', 'content'];
    expect(places(schemasIn(component('requestBodies', 'NoteInput').sections))).toEqual([
      [...input, 'application/json'],
      [...input, 'application/xml'],
    ]);
    expect(places(examplesIn(component('requestBodies', 'NoteInput').sections))).toEqual([
      [...input, 'application/json'],
      [...input, 'application/xml'],
    ]);
    expect(places(schemasIn(component('responses', 'Unauthorized').sections))).toEqual([
      ['components', 'responses', 'Unauthorized', 'content', 'application/problem+json'],
    ]);
    // What an operation reads through a reference is the reusable part's to name.
    expect(places(schemasIn(partsOf(unauthorized)))).toEqual([undefined]);
    const body = partsOf(labelled(httpCard('paths', 'path:/notes', 'operation:/notes:post'), 'body'));
    expect(places([...schemasIn(body), ...examplesIn(body)])).toEqual([undefined, undefined, undefined]);
  });

  it('says where an example is written, where its value is, and where a content type takes one more', () => {
    const ok = ['paths', '/notes', 'get', 'responses', '200', 'content'];
    const [first] = statusesOf(httpCard('paths', 'path:/notes', 'operation:/notes:get'));
    const [ofJson, ofCsv] = examplesIn(partsOf(first));
    // The examples a content type names say where their map is written.
    expect(partsOf(ofJson)).toMatchObject([
      { kind: 'alternatives', aside: true, at: [...ok, 'application/json', 'examples'] },
    ]);
    // A content type that gives none yet stands among the examples as the place of its map alone.
    expect(ofCsv).toMatchObject({ heading: { kind: 'text', text: 'text/csv' }, entry: true });
    expect(partsOf(ofCsv)).toEqual([
      {
        kind: 'alternatives',
        heading: null,
        chips: [],
        sections: [],
        entries: true,
        aside: true,
        at: [...ok, 'text/csv', 'examples'],
      },
    ]);
    // One named by a reference is the content type's to take out, and that part's to change: it is defined there.
    const [page] = turnsOf(ofJson);
    expect(page).toMatchObject({
      note: 'definedByReference',
      ref: { text: 'notePage' },
      writtenAt: [...ok, 'application/json', 'examples', 'firstPage'],
    });
    expect(page.kind === 'lines' ? page.at : null).toBeUndefined();
    // One written in place says where its value is, and where its own entry is.
    const input = ['components', 'requestBodies', 'NoteInput', 'content'];
    const [inputJson, inputXml] = examplesIn(component('requestBodies', 'NoteInput').sections);
    const [text] = turnsOf(inputJson);
    expect(text).toMatchObject({
      kind: 'lines',
      at: [...input, 'application/json', 'examples', 'text', 'value'],
      writtenAt: [...input, 'application/json', 'examples', 'text'],
    });
    expect(text.note).toBeUndefined();
    expect(partsOf(inputXml)).toMatchObject([{ sections: [], at: [...input, 'application/xml', 'examples'] }]);
    // A reusable example says where its own value is.
    expect(component('examples', 'notePage').sections[1]).toMatchObject({
      kind: 'lines',
      at: ['components', 'examples', 'notePage', 'value'],
    });
    // What an operation reads through a reference is the reusable part's: no place is said, and no content
    // type stands with none.
    const body = partsOf(labelled(httpCard('paths', 'path:/notes', 'operation:/notes:post'), 'body'));
    const [named] = examplesIn(body);
    expect(examplesIn(body)).toHaveLength(1);
    expect(partsOf(named)).toMatchObject([{ kind: 'alternatives', aside: true }]);
    expect(partsOf(named)[0]).not.toHaveProperty('at');
    const [through] = turnsOf(named);
    expect(through.writtenAt).toBeUndefined();
    expect(through.kind === 'lines' ? through.at : null).toBeUndefined();
  });

  it('says how a parameter written in place writes its value out beside its type, and where it says a call must carry it; one named by a reference says no place', () => {
    const SAID = '          description: Only the notes carrying this tag\n';
    const tag = ['paths', '/notes', 'get', 'parameters', '1'];
    const styled = NOTES_HTTP.replace(
      SAID,
      `${SAID}          style: pipeDelimited\n          explode: false\n          required: true\n`,
    );
    if (styled === NOTES_HTTP) throw new Error('the fixture writes its parameter otherwise');
    const list = cardAt(styled, 'openapi-3.1', ['paths', 'path:/notes', 'operation:/notes:get']);
    const [limit, said] = fieldsOf(labelled(list, 'parameters'));
    expect(said).toMatchObject({
      name: 'tag',
      required: true,
      requiredSaidAt: [...tag, 'required'],
      deprecatedSaidAt: [...tag, 'deprecated'],
      descriptionAt: [...tag, 'description'],
      facts: [
        { keyword: 'style', text: 'pipeDelimited', at: [...tag, 'style'] },
        { keyword: 'explode', text: 'false', at: [...tag, 'explode'] },
      ],
    });
    // The reusable part's own to change.
    expect(limit.name).toBe('limit');
    expect(limit).not.toHaveProperty('requiredSaidAt');
    expect(limit).not.toHaveProperty('deprecatedSaidAt');
    expect(limit).not.toHaveProperty('descriptionAt');
  });

  it('says where an operation, a reusable parameter, header and schema say that they are no longer to be used, and each property a schema writes; a part with no such word, and what is written as a reference, says none', () => {
    const operation = httpCard('paths', 'path:/notes', 'operation:/notes:get');
    expect(operation.deprecated).toBe(false);
    expect(operation.deprecatedSaidAt).toEqual(['paths', '/notes', 'get', 'deprecated']);
    expect(component('parameters', 'limit').deprecatedSaidAt).toEqual([
      'components',
      'parameters',
      'limit',
      'deprecated',
    ]);
    expect(component('headers', 'RateLimitRemaining').deprecatedSaidAt).toEqual([
      'components',
      'headers',
      'RateLimitRemaining',
      'deprecated',
    ]);
    const NOTE = ['components', 'schemas', 'Note'];
    const note = httpCard('components', 'components:schemas', 'schema:Note');
    expect(note.deprecatedSaidAt).toEqual([...NOTE, 'deprecated']);
    const fields = note.sections.map(readOf).flatMap((section) => (section.kind === 'fields' ? section.fields : []));
    expect(fields.find(({ name }) => name === 'title')?.deprecatedSaidAt).toEqual([
      ...NOTE,
      'properties',
      'title',
      'deprecated',
    ]);
    // A property written as a reference says what another says.
    const id = fields.find(({ name }) => name === 'id');
    expect(id?.name).toBe('id');
    expect(id).not.toHaveProperty('deprecatedSaidAt');
    // The format has no such word for the document's head or for a response.
    expect(httpCard()).not.toHaveProperty('deprecatedSaidAt');
    expect(component('responses', 'NotFound')).not.toHaveProperty('deprecatedSaidAt');
    // Said, the card reads it and keeps its place, for a page that takes it out.
    const UNUSED = '    Unused:\n      type: object\n';
    const gone = NOTES_HTTP.replace(UNUSED, `${UNUSED}      deprecated: true\n`);
    if (gone === NOTES_HTTP) throw new Error('the fixture writes its schema otherwise');
    expect(cardAt(gone, 'openapi-3.1', ['components', 'components:schemas', 'schema:Unused'])).toMatchObject({
      deprecated: true,
      deprecatedSaidAt: ['components', 'schemas', 'Unused', 'deprecated'],
    });
  });

  it('says the examples a parameter and a header give under their rows, as a content type’s, and where each takes a first', () => {
    const TAG =
      '          description: Only the notes carrying this tag\n          schema:\n            type: string\n';
    const tag = ['paths', '/notes', 'get', 'parameters', '1'];
    const listOf = (text: string) => cardAt(text, 'openapi-3.1', ['paths', 'path:/notes', 'operation:/notes:get']);
    const tagOf = (text: string) => {
      const field = fieldsOf(labelled(listOf(text), 'parameters')).find(({ name }) => name === 'tag');
      if (field === undefined) throw new Error('the card lists no tag');
      return field;
    };
    // One that gives none says where it is written, where the text takes its first, and nothing under it.
    expect(tagOf(NOTES_HTTP)).toMatchObject({ at: tag });
    expect(tagOf(NOTES_HTTP)).not.toHaveProperty('sections');
    // Two by name stand in for one another under the row, each saying its places.
    const named = NOTES_HTTP.replace(
      TAG,
      `${TAG}          examples:\n            oneWord:\n              summary: One word\n              value: release\n            phrase:\n              value: release checklist\n`,
    );
    if (named === NOTES_HTTP) throw new Error('the fixture writes its parameter otherwise');
    const [byName] = tagOf(named).sections ?? [];
    expect(byName).toMatchObject({ kind: 'alternatives', aside: true, entries: true, at: [...tag, 'examples'] });
    expect(alternativesOf(byName)).toMatchObject([
      {
        kind: 'lines',
        heading: { kind: 'text', text: 'oneWord' },
        code: 'json',
        text: '"release"',
        summary: 'One word',
        at: [...tag, 'examples', 'oneWord', 'value'],
        writtenAt: [...tag, 'examples', 'oneWord'],
        headingAt: [...tag, 'examples', 'oneWord'],
        summaryAt: [...tag, 'examples', 'oneWord', 'summary'],
        moreAt: [...tag, 'examples', 'oneWord'],
      },
      {
        heading: { kind: 'text', text: 'phrase' },
        text: '"release checklist"',
        headingAt: [...tag, 'examples', 'phrase'],
      },
    ]);
    // Its one with no name, which takes a named one beside it.
    const [one] = tagOf(NOTES_HTTP.replace(TAG, `${TAG}          example: release\n`)).sections ?? [];
    expect(one).toMatchObject({ kind: 'alternatives', aside: true, at: [...tag, 'examples'] });
    expect(alternativesOf(one)).toMatchObject([
      {
        heading: { kind: 'label', label: 'example' },
        text: '"release"',
        at: [...tag, 'example'],
        writtenAt: [...tag, 'example'],
      },
    ]);
    // A header of a response says its own the same way.
    const LINK =
      "              description: The next page's address\n              schema:\n                type: string\n";
    const link = ['paths', '/notes', 'get', 'responses', '200', 'headers', 'Link'];
    const [ok] = statusesOf(listOf(NOTES_HTTP.replace(LINK, `${LINK}              example: next\n`)));
    const headers = aspectIn(partsOf(ok), (s) => s.heading?.kind === 'label' && s.heading.label === 'headerParameters');
    const said = fieldsOf(headers).find(({ name }) => name === 'Link');
    expect(said).toMatchObject({ at: link });
    expect(alternativesOf(said?.sections?.[0])).toMatchObject([{ text: '"next"', at: [...link, 'example'] }]);
  });

  it('says the examples of a parameter another part writes to be read, and a reusable one’s under a heading of its own', () => {
    const NOTE_ID = "      schema:\n        $ref: '#/components/schemas/NoteId'\n";
    const text = NOTES_HTTP.replace(NOTE_ID, `${NOTE_ID}      example: note_1\n`);
    if (text === NOTES_HTTP) throw new Error('the fixture writes its parameter otherwise');
    // An operation takes it from its path: the row and its example say no place.
    const remove = cardAt(text, 'openapi-3.1', ['paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:delete']);
    const shared = remove.sections.find((section) => section.note === 'sharedParameters');
    if (shared === undefined) throw new Error('the card says no shared parameters');
    const [noteId] = fieldsOf(shared);
    expect(noteId).not.toHaveProperty('at');
    const [list] = noteId.sections ?? [];
    expect(list).toMatchObject({ kind: 'alternatives', aside: true });
    expect(list).not.toHaveProperty('at');
    const [example] = alternativesOf(list);
    expect(example).toMatchObject({ kind: 'lines', code: 'json', text: '"note_1"' });
    expect(example).not.toHaveProperty('at');
    expect(example).not.toHaveProperty('writtenAt');
    // Its own card says it under the heading examples have, where it is written, and as no plain fact beside it.
    const own = cardAt(text, 'openapi-3.1', ['components', 'components:parameters', 'component:parameters:noteId']);
    const given = own.sections.find((section) => section.heading?.kind === 'group');
    expect(given).toMatchObject({ kind: 'parts', heading: EXAMPLES_HEADING });
    const at = ['components', 'parameters', 'noteId', 'example'];
    expect(turnsOf(given)).toMatchObject([{ text: '"note_1"', at, writtenAt: at }]);
    const facts = own.sections.flatMap((section) => (section.kind === 'fields' ? section.fields : []));
    expect(facts.map((field) => field.name)).not.toContain('example');
    // One that gives none has no such heading.
    expect(component('parameters', 'limit').sections.some((section) => section.heading?.kind === 'group')).toBe(false);
  });

  it('says where a schema written in place is written, for a page that writes a reference there — its own part’s alone, and in no text written in JSON', () => {
    const isSchema = (s: SpecCardSection) => s.heading?.kind === 'label' && s.heading.label === 'schema';
    const schemasOf = (section: SpecCardSection) => partsOf(aspectIn(partsOf(section), isSchema));
    const list = ['paths', 'path:/notes', 'operation:/notes:get'];
    const [ok] = statusesOf(httpCard(...list));
    // One named by a reference is the reusable schema's to say; one written where it stands says its place.
    const [json, csv] = schemasOf(ok);
    expect(json).not.toHaveProperty('at');
    expect(csv).toMatchObject({
      kind: 'readings',
      at: ['paths', '/notes', 'get', 'responses', '200', 'content', 'text/csv', 'schema'],
    });
    // A reusable parameter's own schema says its place the same way.
    const limit = httpCard('components', 'components:parameters', 'component:parameters:limit');
    expect(limit.sections.find((section) => section.kind === 'readings')).toMatchObject({
      at: ['components', 'parameters', 'limit', 'schema'],
    });
    // A response an operation names is another part's to change: its schema says its place in its own card alone.
    const PROBLEM = "          schema:\n            $ref: '#/components/schemas/Problem'\n";
    const inPlace = NOTES_HTTP.replace(PROBLEM, '          schema:\n            type: object\n');
    if (inPlace === NOTES_HTTP) throw new Error('the fixture writes its reusable response otherwise');
    const [, unauthorized] = statusesOf(cardAt(inPlace, 'openapi-3.1', list));
    const [named] = schemasOf(unauthorized);
    expect(named).toMatchObject({ kind: 'readings' });
    expect(named).not.toHaveProperty('at');
    const own = cardAt(inPlace, 'openapi-3.1', [
      'components',
      'components:responses',
      'component:responses:Unauthorized',
    ]);
    const [written] = partsOf(aspectIn(own.sections, isSchema));
    expect(written).toMatchObject({
      at: ['components', 'responses', 'Unauthorized', 'content', 'application/problem+json', 'schema'],
    });
    // A text written in JSON takes no entry written anew by a page.
    const asJson = convertSpecText(NOTES_HTTP, 'json', { tabSize: 2, insertSpaces: true });
    if (!asJson.ok) throw new Error('the fixture does not convert');
    const [first] = statusesOf(cardAt(asJson.text, 'openapi-3.1', list));
    const [, csvInJson] = schemasOf(first);
    expect(csvInJson).toMatchObject({ kind: 'readings' });
    expect(csvInJson).not.toHaveProperty('at');
  });

  it('says where an example’s name is written, where its summary is, and where it takes what it does not say yet', () => {
    const ok = ['paths', '/notes', 'get', 'responses', '200', 'content'];
    const [first] = statusesOf(httpCard('paths', 'path:/notes', 'operation:/notes:get'));
    const [ofJson] = examplesIn(partsOf(first));
    // One named by a reference goes by a name the content type writes; what it says is the reusable part's.
    const [page] = turnsOf(ofJson);
    expect(page).toMatchObject({
      summary: 'A first page',
      headingAt: [...ok, 'application/json', 'examples', 'firstPage'],
    });
    expect([page.summaryAt, page.moreAt]).toEqual([undefined, undefined]);
    // One written in place says all three.
    const input = ['components', 'requestBodies', 'NoteInput', 'content', 'application/json', 'examples', 'text'];
    const [inputJson] = examplesIn(component('requestBodies', 'NoteInput').sections);
    const [text] = turnsOf(inputJson);
    expect(text).toMatchObject({
      summary: 'A text note',
      headingAt: input,
      summaryAt: [...input, 'summary'],
      moreAt: input,
    });
    // What an operation reads through a reference is the reusable part's: no place is said.
    const body = partsOf(labelled(httpCard('paths', 'path:/notes', 'operation:/notes:post'), 'body'));
    const [through] = turnsOf(examplesIn(body)[0]);
    expect([through.headingAt, through.summaryAt, through.moreAt]).toEqual([undefined, undefined, undefined]);
  });

  it('says the one example a content type gives with no name the same way, and that it takes a named one beside it', () => {
    const csv = ['paths', '/notes', 'get', 'responses', '200', 'content', 'text/csv'];
    const schema = '            text/csv:\n              schema:\n                type: string\n';
    const ofCsv = (lines: string) => {
      const text = NOTES_HTTP.replace(schema, `${schema}${lines}`);
      if (text === NOTES_HTTP) throw new Error('the fixture writes its content type otherwise');
      const [first] = statusesOf(cardAt(text, 'openapi-3.1', ['paths', 'path:/notes', 'operation:/notes:get']));
      return examplesIn(partsOf(first))[1];
    };
    const block = ofCsv('              example: |\n                id,title\n                note_1,Release\n');
    expect(partsOf(block)).toMatchObject([{ kind: 'alternatives', aside: true, at: [...csv, 'examples'] }]);
    expect(turnsOf(block)).toMatchObject([
      {
        kind: 'lines',
        heading: { kind: 'label', label: 'example' },
        code: 'json',
        text: '"id,title\\nnote_1,Release\\n"',
        at: [...csv, 'example'],
        writtenAt: [...csv, 'example'],
      },
    ]);
    // A value written in braces is its entry's own all the same: it is written anew whole.
    const braces = ofCsv('              example: { id: note_1 }\n');
    expect(turnsOf(braces)).toMatchObject([
      { kind: 'lines', text: '{\n  "id": "note_1"\n}', at: [...csv, 'example'], writtenAt: [...csv, 'example'] },
    ]);
    // One that gives its examples both ways takes none more.
    const both = ofCsv(
      '              example: ok\n              examples:\n                one:\n                  value: ok\n',
    );
    expect(turnsOf(both).map((section) => section.heading)).toEqual([
      { kind: 'label', label: 'example' },
      { kind: 'text', text: 'one' },
    ]);
    expect(partsOf(both)[0]).not.toHaveProperty('at');
  });

  it('says no place of an example in a text written in JSON', () => {
    const json = convertSpecText(NOTES_HTTP, 'json', { tabSize: 2, insertSpaces: true });
    if (!json.ok) throw new Error('the fixture is not written as JSON');
    const [first] = statusesOf(cardAt(json.text, 'openapi-3.1', ['paths', 'path:/notes', 'operation:/notes:get']));
    // Only the content type that gives an example stands among them, and says no place.
    const given = examplesIn(partsOf(first));
    expect(given.map((section) => section.heading)).toEqual([{ kind: 'text', text: 'application/json' }]);
    expect(partsOf(given[0])[0]).not.toHaveProperty('at');
    expect(turnsOf(given[0])[0].writtenAt).toBeUndefined();
  });

  it('says where a response of an operation is written, and where its responses take one more', () => {
    const responses = ['paths', '/notes', 'get', 'responses'];
    const list = httpCard('paths', 'path:/notes', 'operation:/notes:get');
    const each = [
      [...responses, '200'],
      [...responses, '401'],
      [...responses, 'default'],
    ];
    // Where the text takes another status for it, and where it takes it out: one named by a reference too.
    expect(statusesOf(list).map((response) => response.headingAt)).toEqual(each);
    expect(statusesOf(list).map((response) => response.writtenAt)).toEqual(each);
    expect(partsOf(labelled(list, 'responses'))).toMatchObject([
      { kind: 'alternatives', entries: true, at: responses },
    ]);
    // An operation's only response stays: the format asks every operation for one.
    const deleted = ['paths', '/notes/{noteId}', 'delete', 'responses'];
    const remove = httpCard('paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:delete');
    const [only] = statusesOf(remove);
    expect(only.headingAt).toEqual([...deleted, '204']);
    expect(only.writtenAt).toBeUndefined();
    expect(partsOf(labelled(remove, 'responses'))).toMatchObject([{ at: deleted }]);
    // A webhook's operation says the places of its own.
    const changed = httpCard('webhooks', 'webhook:noteChanged', 'webhook:noteChanged:operation:post');
    expect(statusesOf(changed).map((response) => response.headingAt)).toEqual([
      ['webhooks', 'noteChanged', 'post', 'responses', '204'],
    ]);
    // A reusable response goes by a name its row writes: its card says no such place.
    const unauthorized = component('responses', 'Unauthorized');
    expect(unauthorized.sections.every((section) => section.writtenAt === undefined)).toBe(true);
  });

  it('says where a body’s content types and a response’s headers take another, and where an entry’s description is written', () => {
    /** Where each kind of thing an entry says takes another entry, where it says so. */
    const takes = (sections: readonly SpecCardSection[]) =>
      aspectsIn(sections).map((aspect) =>
        aspect.kind === 'parts' || aspect.kind === 'fields' ? aspect.at : undefined,
      );
    const ok = ['paths', '/notes', 'get', 'responses', '200'];
    const [first, unauthorized] = statusesOf(httpCard('paths', 'path:/notes', 'operation:/notes:get'));
    // Its schema and its headers; its examples and its links say none.
    expect(takes(partsOf(first))).toEqual([[...ok, 'content'], [...ok, 'headers'], undefined, undefined]);
    expect(first).toMatchObject({ description: 'One page of notes', descriptionAt: [...ok, 'description'] });
    // What an operation reads through a reference is the reusable part's to change.
    expect(takes(partsOf(unauthorized))).toEqual([undefined, undefined]);
    expect(unauthorized).toMatchObject({ description: 'No sign-in, or one that has ended' });
    expect(unauthorized.kind === 'parts' ? unauthorized.descriptionAt : null).toBeUndefined();
    // A response that says no body and no header: each kind stands as the place of its map alone.
    const deleted = ['paths', '/notes/{noteId}', 'delete', 'responses', '204'];
    const [only] = statusesOf(httpCard('paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:delete'));
    expect(aspectsIn(partsOf(only))).toEqual([
      { kind: 'parts', heading: SCHEMA_HEADING, chips: [], sections: [], at: [...deleted, 'content'] },
      { kind: 'fields', heading: HEADERS_HEADING, chips: [], of: [], fields: [], at: [...deleted, 'headers'] },
    ]);
    // A reusable response and a reusable request body say the places of their own.
    const notFound = ['components', 'responses', 'NotFound'];
    // The examples themselves say no place: each content type under them says that of its own.
    expect(takes(component('responses', 'NotFound').sections)).toEqual([
      [...notFound, 'content'],
      [...notFound, 'headers'],
      undefined,
    ]);
    expect(takes(component('requestBodies', 'NoteInput').sections)).toEqual([
      ['components', 'requestBodies', 'NoteInput', 'content'],
      undefined,
    ]);
    // A body an operation names by a reference says none; one a webhook's operation writes itself does.
    const body = labelled(httpCard('paths', 'path:/notes', 'operation:/notes:post'), 'body');
    expect(takes(partsOf(body))).toEqual([undefined, undefined]);
    expect(body.kind === 'parts' ? body.descriptionAt : null).toBeUndefined();
    const changed = httpCard('webhooks', 'webhook:noteChanged', 'webhook:noteChanged:operation:post');
    expect(takes(partsOf(labelled(changed, 'body')))).toEqual([
      ['webhooks', 'noteChanged', 'post', 'requestBody', 'content'],
      undefined,
    ]);
  });

  it('says where an operation’s and a path item’s parameters take one more: each of the two lists, written yet or not', () => {
    /** The lists of parameters a card says the place of: the heading, the place, which items, how many it lists. */
    const lists = (card: SpecCard) =>
      card.sections.flatMap((section) =>
        section.kind === 'fields' && section.itemsAt !== undefined
          ? [
              [
                section.heading?.kind === 'label' ? section.heading.label : null,
                section.itemsAt,
                section.carried,
                section.fields.length,
              ],
            ]
          : [],
      );
    const listed = ['paths', '/notes', 'get', 'parameters'];
    expect(lists(httpCard('paths', 'path:/notes', 'operation:/notes:get'))).toEqual([
      ['parameters', listed, undefined, 3],
      ['headerParameters', listed, 'header', 0],
    ]);
    // An operation that writes none: each list stands as its place alone, over what its path shares.
    const deleted = ['paths', '/notes/{noteId}', 'delete', 'parameters'];
    const remove = httpCard('paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:delete');
    expect(lists(remove)).toEqual([
      ['parameters', deleted, undefined, 0],
      ['headerParameters', deleted, 'header', 0],
    ]);
    // What a path shares is the path's to change: it says no place, and no list of headers where it shares none.
    const shared = remove.sections.filter((section) => section.note === 'sharedParameters');
    expect(shared.map((section) => (section.kind === 'fields' ? section.itemsAt : null))).toEqual([undefined]);
    // A webhook's operation and a reusable path item say the places of their own.
    const changed = ['webhooks', 'noteChanged', 'post', 'parameters'];
    expect(
      lists(httpCard('webhooks', 'webhook:noteChanged', 'webhook:noteChanged:operation:post')).map(([, at]) => at),
    ).toEqual([changed, changed]);
    const me = ['components', 'pathItems', 'me', 'parameters'];
    expect(lists(component('pathItems', 'me')).map(([, at]) => at)).toEqual([me, me]);
  });

  it('says no such place where the text takes no item there: parameters in braces, an operation in braces', () => {
    const chain = ['paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:delete'];
    const placesOf = (from: string, to: string) => {
      const text = NOTES_HTTP.replace(from, to);
      if (text === NOTES_HTTP) throw new Error('the fixture writes its last operation otherwise');
      return cardAt(text, 'openapi-3.1', chain).sections.flatMap((section) =>
        section.kind === 'fields' && section.itemsAt !== undefined ? [section.itemsAt] : [],
      );
    };
    expect(
      placesOf('      operationId: deleteNote\n', '      operationId: deleteNote\n      parameters: []\n'),
    ).toEqual([]);
    expect(
      placesOf(
        "      tags: [notes]\n      operationId: deleteNote\n      security: []\n      responses:\n        '204':\n          description: The note is deleted\n",
        "      { responses: { '204': { description: The note is deleted } } }\n",
      ),
    ).toEqual([]);
  });

  it('says no such place where the text takes no entry there: a response in braces, a key that says no map', () => {
    const inLines = "        '204':\n          description: The note is deleted\n";
    const chain = ['paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:delete'];
    const onlyOf = (to: string) => {
      const text = NOTES_HTTP.replace(inLines, to);
      if (text === NOTES_HTTP) throw new Error('the fixture writes its last operation otherwise');
      return statusesOf(cardAt(text, 'openapi-3.1', chain))[0];
    };
    const braces = onlyOf("        '204': { description: The note is deleted }\n");
    expect(partsOf(braces)).toEqual([]);
    expect(braces.kind === 'parts' ? braces.descriptionAt : null).toBeUndefined();
    // A key that says nothing, and one that says an empty map in braces, are no map a page writes under.
    const said = onlyOf(`${inLines}          content: {}\n          headers:\n`);
    expect(partsOf(said)).toEqual([]);
    expect(said).toMatchObject({
      descriptionAt: ['paths', '/notes/{noteId}', 'delete', 'responses', '204', 'description'],
    });
  });

  it('says no place for the responses the text takes no edit of: an operation’s written in flow style', () => {
    const inLines = "      responses:\n        '204':\n          description: The note is deleted\n";
    const braces = NOTES_HTTP.replace(
      inLines,
      "      responses: { '204': { description: The note is deleted }, '401': { description: No } }\n",
    );
    if (braces === NOTES_HTTP) throw new Error('the fixture writes its last operation otherwise');
    const card = cardAt(braces, 'openapi-3.1', ['paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:delete']);
    expect(statusesOf(card)).toMatchObject([{ heading: { text: '204' } }, { heading: { text: '401' } }]);
    expect(statusesOf(card).map((response) => [response.headingAt, response.writtenAt])).toEqual([
      [undefined, undefined],
      [undefined, undefined],
    ]);
    const [entries] = partsOf(labelled(card, 'responses'));
    expect(entries.kind === 'alternatives' ? entries.at : null).toBeUndefined();
  });

  it('says no place for a content type the text takes no other name for: one written in flow style', () => {
    const WEBHOOK = ['webhooks', 'webhook:noteChanged', 'webhook:noteChanged:operation:post'];
    const inLines =
      "        content:\n          application/json:\n            schema:\n              $ref: '#/components/schemas/Note'\n";
    const bodyOf = (text: string) => schemasIn(partsOf(labelled(cardAt(text, 'openapi-3.1', WEBHOOK), 'body')));
    const written = (to: string): string => {
      const text = NOTES_HTTP.replace(inLines, to);
      if (text === NOTES_HTTP) throw new Error('the fixture’s webhook writes its body otherwise');
      return text;
    };
    // A name that stands inside braces says none: the body reads as before.
    const braces = bodyOf(
      written("        content: { application/json: { schema: { $ref: '#/components/schemas/Note' } } }\n"),
    );
    expect(braces).toMatchObject([{ heading: { text: 'application/json' }, ref: { text: 'Note' } }]);
    expect(braces[0].headingAt).toBeUndefined();
    // A name on a line of its own keeps its place, whatever style its body is written in.
    const under = bodyOf(
      written("        content:\n          application/json: { schema: { $ref: '#/components/schemas/Note' } }\n"),
    );
    expect(under[0].headingAt).toEqual([
      'webhooks',
      'noteChanged',
      'post',
      'requestBody',
      'content',
      'application/json',
    ]);
  });

  it('gives a reusable example its value as JSON, and a link the operation it leads to', () => {
    const page = component('examples', 'notePage');
    expect(fieldsOf(page.sections[0])).toMatchObject([{ name: 'summary', type: [{ text: 'A first page' }] }]);
    expect(page.sections[1]).toMatchObject({
      kind: 'lines',
      code: 'json',
      text: '{\n  "items": [],\n  "nextCursor": null\n}',
    });
    expect(linksOf(labelled(page, 'usedBy')).map((link) => link.outlineKey)).toEqual(['operation:/notes:get']);

    const link = component('links', 'readNote');
    expect(fieldsOf(link.sections[0])).toMatchObject([
      { name: 'operationId', type: [{ text: 'readNote', outlineKey: 'operation:/notes/{noteId}:get' }] },
      { name: 'parameters', facts: [{ keyword: 'noteId', text: '$response.body#/id' }] },
    ]);
  });

  it('says a reusable callback’s operations in place, and a reusable path item’s as names where a path lists them', () => {
    const callback = component('callbacks', 'noteCreated');
    const [called, usedBy] = callback.sections;
    expect(called).toMatchObject({
      kind: 'parts',
      heading: { kind: 'text', text: '{$request.body#/callbackUrl}' },
      chips: ['POST'],
      summary: 'The note was created',
    });
    const responses = partsOf(called).find((s) => s.heading?.kind === 'label' && s.heading.label === 'responses');
    if (responses === undefined) throw new Error('the callback’s operation has no responses');
    expect(turnsOf(responses)).toMatchObject([{ heading: { text: '204' }, description: 'Taken' }]);
    expect(linksOf(usedBy).map((link) => link.outlineKey)).toEqual(['operation:/notes:post']);

    const item = component('pathItems', 'me');
    expect(linksOf(labelled(item, 'operations')).map((link) => link.outlineKey)).toEqual(['operation:/me:get']);
    expect(linksOf(labelled(item, 'usedBy'))).toEqual([{ label: '/me', outlineKey: 'path:/me', detail: 'paths' }]);
  });

  it('leads only to parts the text holds, from every card it has', () => {
    const groups = groupsOf(NOTES_HTTP, 'openapi-3.1');
    const keys = everyLead(NOTES_HTTP, groups);
    expect(keys.length).toBeGreaterThan(100);
    expect(keys.filter((key) => findSpecOutlineSpan(groups, key) === null)).toEqual([]);
  });
});

describe('a card of the other formats', () => {
  it('reads the outline alone: a name, a declared type, what it holds', () => {
    const groups = groupsOf(NOTES_SDL, 'graphql');
    const source = readSpecCardSource(NOTES_SDL, 'graphql', groups);
    expect(source.document).toBeNull();

    const typeChain = chainTo(groups, 'type:Note');
    if (typeChain === null) throw new Error('the outline holds no Note type');
    const type = buildSpecCard(source, typeChain);
    expect(type.title).toBe('Note');
    expect(type.where[0]).toMatchObject({ group: typeChain[0] });
    expect(linksOf(type.sections[0])).toEqual([
      { label: 'id', outlineKey: 'field:Note.id', detail: 'ID!' },
      { label: 'text', outlineKey: 'field:Note.text', detail: 'String!' },
    ]);

    const fieldChain = chainTo(groups, 'field:Query.notes');
    if (fieldChain === null) throw new Error('the outline holds no notes field');
    expect(buildSpecCard(source, fieldChain)).toMatchObject({
      title: 'notes',
      chip: '[Note!]!',
      deprecated: true,
      sections: [],
      external: false,
    });
  });

  it('lists the groups the text holds above every part', () => {
    const groups = groupsOf(NOTES_SDL, 'graphql');
    const head = buildSpecCard(readSpecCardSource(NOTES_SDL, 'graphql', groups), []);
    expect(head).toMatchObject({ title: '', chip: 'GraphQL', where: [] });
    const held = groups.filter((group) => group.offset !== null);
    expect(linksOf(head.sections[0]).map((link) => link.group)).toEqual(held.map((group) => group.key));
    expect(linksOf(head.sections[0]).every((link) => link.outlineKey === link.group)).toBe(true);
  });

  it('puts each part that holds parts under its own heading', () => {
    const card = cardAt(NOTES_PROTO, 'protobuf', ['services']);
    expect(card.titleGroup).toBe('services');
    expect(card.sections).toEqual([
      {
        kind: 'links',
        heading: { kind: 'text', text: 'Notes' },
        headingKey: 'service:notes.v1.Notes',
        chips: [],
        links: [{ label: 'List', outlineKey: 'rpc:notes.v1.Notes.List' }],
      },
    ]);
  });
});
