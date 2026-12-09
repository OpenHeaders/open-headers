/**
 * buildSpecCard — the card of the part a caret is in, derived from the
 * text: an OpenAPI part reads the document, a part of the other formats
 * reads the outline alone, and a name leads only to a part the text
 * holds.
 */

import type { SpecFormat } from '@openheaders/core/types';
import {
  buildSpecCard,
  readSpecCardSource,
  type SpecCard,
  type SpecCardSection,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import { findSpecOutlineSpan, type SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';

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

function fieldsOf(section: SpecCardSection) {
  if (section.kind !== 'fields') throw new Error('not a section of fields');
  return section.fields;
}

function linksOf(section: SpecCardSection) {
  if (section.kind !== 'links') throw new Error('not a section of links');
  return section.links;
}

describe('an operation’s card', () => {
  const card = notesCard('paths', 'path:/notes', 'operation:/notes:get');

  it('says where it is, its method, its id and the URL a call goes to', () => {
    expect(card.where).toEqual([{ text: 'paths', group: 'paths' }, { text: '/notes' }, { text: 'List notes' }]);
    expect(card).toMatchObject({
      title: 'List notes',
      method: 'GET',
      subtitle: 'listNotes',
      url: 'https://api.openheaders.io/v1/notes',
      deprecated: false,
    });
  });

  it('names the schemes a call must carry, each leading to its own part', () => {
    expect(linksOf(labelled(card, 'authorization'))).toEqual([
      { label: 'ApiKey', outlineKey: 'securityScheme:ApiKey' },
      { label: 'Login', outlineKey: 'securityScheme:Login', detail: 'notes:read' },
    ]);
  });

  it('lists its parameters by place, a named parameter read where it is defined', () => {
    expect(fieldsOf(labelled(card, 'queryParameters'))).toEqual([
      {
        name: 'tag',
        type: [{ text: 'string' }],
        facts: [],
        required: false,
        deprecated: false,
        description: 'Only the notes carrying this tag',
      },
      {
        name: 'limit',
        type: [{ text: 'integer' }],
        facts: [{ text: 'int32' }, { keyword: 'default', text: '20' }],
        required: false,
        deprecated: false,
      },
    ]);
    expect(fieldsOf(labelled(card, 'headerParameters')).map((field) => field.name)).toEqual(['X-Trace']);
  });

  it('reads a response’s schema as a name that leads to it', () => {
    const [ok, fallback] = fieldsOf(labelled(card, 'responses'));
    expect(ok).toMatchObject({
      name: '200',
      type: [{ text: 'Note', outlineKey: 'schema:Note' }, { text: '[]' }],
      facts: [{ text: 'application/json' }],
      description: 'The notes, newest first',
    });
    expect(fallback).toMatchObject({ name: 'default', type: [{ text: './errors.yaml#/Problem', external: true }] });
    expect(card.external).toBe(true);
  });

  it('reads as its path where it has no summary, and carries no scheme where it asks for none', () => {
    const post = notesCard('paths', 'path:/notes', 'operation:/notes:post');
    expect(post.title).toBe('/notes');
    expect(post.method).toBe('POST');
    expect(post.where[2]).toEqual({ text: 'POST' });
    expect(post.sections.some((s) => s.heading?.kind === 'label' && s.heading.label === 'authorization')).toBe(false);
    expect(post.external).toBe(false);
  });

  it('reads its body’s fields through the schema it names, every part of an allOf', () => {
    const body = labelled(notesCard('paths', 'path:/notes', 'operation:/notes:post'), 'body');
    expect(body).toMatchObject({
      chips: ['application/json'],
      of: [{ text: 'NewNote', outlineKey: 'schema:NewNote' }],
    });
    expect(fieldsOf(body)).toMatchObject([
      { name: 'pinned', type: [{ text: 'boolean' }], facts: [{ keyword: 'default', text: 'false' }], required: false },
      { name: 'text', type: [{ text: 'string' }], required: true },
    ]);
  });

  it('takes its own parameter over its path’s, and names a schema the text does not hold without a lead', () => {
    const read = notesCard('paths', 'path:/notes/{noteId}', 'operation:/notes/{noteId}:get');
    expect(read.deprecated).toBe(true);
    expect(fieldsOf(labelled(read, 'pathParameters'))).toEqual([
      {
        name: 'noteId',
        type: [{ text: 'string' }],
        facts: [{ text: 'uuid' }],
        required: true,
        deprecated: false,
        description: 'The id of the note to read',
      },
    ]);
    expect(fieldsOf(labelled(read, 'responses'))[1]).toMatchObject({ name: '404', type: [{ text: 'Missing' }] });
  });
});

describe('a schema’s card', () => {
  it('lists its properties, the required ones marked, another file’s named as written', () => {
    const card = notesCard('components', 'components:schemas', 'schema:Note');
    expect(card).toMatchObject({ title: 'Note', chip: 'object', description: 'One note', external: true });
    expect(fieldsOf(card.sections[0])).toMatchObject([
      { name: 'id', required: true },
      { name: 'text', required: true },
      { name: 'tags', type: [{ text: 'string' }, { text: '[]' }], required: false },
      { name: 'author', type: [{ text: './people.yaml#/Person', external: true }] },
    ]);
  });

  it('says what refers to it: the schemas first, then the operations', () => {
    const card = notesCard('components', 'components:schemas', 'schema:Note');
    expect(linksOf(labelled(card, 'usedBy'))).toEqual([
      { label: 'NoteList', outlineKey: 'schema:NoteList' },
      { label: 'List notes', outlineKey: 'operation:/notes:get', method: 'GET' },
      { label: 'Read a note', outlineKey: 'operation:/notes/{noteId}:get', method: 'GET' },
    ]);
  });

  it('keeps the section, empty, for a schema nothing refers to', () => {
    const card = notesCard('components', 'components:schemas', 'schema:Error');
    expect(linksOf(labelled(card, 'usedBy'))).toEqual([]);
  });

  it('reads a list as what it is a list of', () => {
    const card = notesCard('components', 'components:schemas', 'schema:NoteList');
    expect(card.chip).toBe('Note[]');
    expect(fieldsOf(card.sections[0])).toMatchObject([
      { name: 'items', type: [{ text: 'Note', outlineKey: 'schema:Note' }] },
    ]);
  });
});

describe('the other OpenAPI cards', () => {
  it('reads the document’s head above every part', () => {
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
    expect(fieldsOf(card.sections[0])).toMatchObject([
      { name: 'https://api.openheaders.io/v1/', description: 'Production' },
      { name: 'https://{region}.openheaders.io' },
    ]);
    expect(linksOf(labelled(card, 'authorization')).map((link) => link.label)).toEqual(['ApiKey', 'Login']);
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
    expect(fieldsOf(labelled(card, 'pathParameters'))).toMatchObject([
      { name: 'noteId', description: "The note's id" },
    ]);
    expect(linksOf(labelled(card, 'operations'))).toEqual([
      { label: 'Read a note', outlineKey: 'operation:/notes/{noteId}:get', method: 'GET' },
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
    expect(login.sections[0].heading).toEqual({ kind: 'text', text: 'implicit' });
    expect(fieldsOf(login.sections[0])).toMatchObject([
      { name: 'authorizationUrl', type: [{ text: 'https://auth.openheaders.io/authorize' }] },
      { name: 'notes:read', description: 'Read notes' },
    ]);
  });

  it('gives a server its variables, a tag its operations, a requirement its schemes', () => {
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
    expect(linksOf(labelled(tag, 'operations')).map((link) => link.outlineKey)).toEqual([
      'operation:/notes:get',
      'operation:/notes:post',
    ]);
    expect(linksOf(notesCard('security', 'security:1').sections[0])).toEqual([
      { label: 'Login', outlineKey: 'securityScheme:Login', detail: 'notes:read' },
    ]);
  });

  it('leads only to parts the text holds, from every card it has', () => {
    const groups = groupsOf(NOTES_API, 'openapi-3.1');
    const source = readSpecCardSource(NOTES_API, 'openapi-3.1', groups);
    const keys: string[] = [];
    for (const chain of [[], ...everyChain(groups)]) {
      for (const section of buildSpecCard(source, chain).sections) {
        if (section.headingKey !== undefined) keys.push(section.headingKey);
        if (section.kind === 'links') {
          keys.push(...section.links.flatMap((link) => link.outlineKey ?? []));
          continue;
        }
        if (section.kind !== 'fields') continue;
        const parts = [...section.of, ...section.fields.flatMap((field) => field.type)];
        keys.push(...parts.flatMap((part) => part.outlineKey ?? []));
      }
    }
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
    expect(card.sections[0]).toMatchObject({ heading: { kind: 'text', text: 'toString' } });
    expect(fieldsOf(card.sections[0]).map((field) => field.name)).toEqual(['constructor']);
    expect(fieldsOf(labelled(card, 'responses'))[0].type).toEqual([{ text: 'constructor' }]);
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
