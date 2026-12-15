/**
 * readOpenApiDocument — the reader of an OpenAPI document: a part is
 * one only where the outline has its row, an operation is written under
 * its path item and says the path or the webhook it is listed under, a
 * reference inside the text is followed and one to another file is not,
 * what refers to a part is said by the innermost part that holds the
 * reference, and a value's lines are the file's own.
 */

import { buildOpenApiOutline } from '@openheaders/ui/workbench/components/specs/openapi-outline';
import { OPENAPI_COMPONENT_KINDS } from '@openheaders/ui/workbench/components/specs/openapi-part-keys';
import {
  type OpenApiPart,
  type OpenApiReading,
  readOpenApiDocument,
} from '@openheaders/ui/workbench/components/specs/openapi-reading';
import { parseSpecDocument } from '@openheaders/ui/workbench/components/specs/spec-doc-path';
import { own } from '@openheaders/ui/workbench/components/specs/spec-doc-values';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

function read(text: string): OpenApiReading {
  const doc = parseSpecDocument(text);
  const groups = buildOpenApiOutline(text);
  const held = doc === null || groups === null ? null : readOpenApiDocument(doc, text, groups);
  if (held === null) throw new Error('the fixture has no reader');
  return held;
}

function partOf(held: OpenApiReading, outlineKey: string): OpenApiPart {
  const part = held.partOf(outlineKey);
  if (part === undefined) throw new Error(`no part goes by ${outlineKey}`);
  return part;
}

/** A use as the section it is of and the name it goes by, an operation with what it is listed under. */
function said(use: { name: string; part?: OpenApiPart }): string {
  const { part } = use;
  if (part === undefined) return use.name;
  return part.under !== undefined ? `${part.kind} ${part.name} ${part.under.name}` : `${part.kind} ${part.name}`;
}

describe('the parts of an OpenAPI document', () => {
  it('lists a list’s entries by where they stand and a tag by its name', () => {
    const held = read(NOTES_HTTP);
    expect(held.servers).toEqual([
      {
        kind: 'servers',
        name: 'https://{region}.api.openheaders.io/v2',
        path: ['servers', '0'],
        outlineKey: 'server:0',
      },
      { kind: 'servers', name: 'http://localhost:3000/v2', path: ['servers', '1'], outlineKey: 'server:1' },
    ]);
    expect(held.tags).toEqual([
      { kind: 'tags', name: 'notes', path: ['tags', '0'], outlineKey: 'tag:notes' },
      { kind: 'tags', name: 'account', path: ['tags', '1'], outlineKey: 'tag:account' },
    ]);
    expect(held.security).toEqual([
      { kind: 'security', name: 'bearerAuth', path: ['security', '0'], outlineKey: 'security:0' },
      { kind: 'security', name: 'oauth2', path: ['security', '1'], outlineKey: 'security:1' },
    ]);
    expect(held.partAt(['servers', '1'])).toBe(held.servers[1]);
    expect(held.partOf('tag:account')).toBe(held.tags[1]);
  });

  it('lists a path’s operations under it, each written under the path and saying it', () => {
    const held = read(NOTES_HTTP);
    expect(held.paths.map((part) => [part.name, part.outlineKey])).toEqual([
      ['/notes', 'path:/notes'],
      ['/notes/{noteId}', 'path:/notes/{noteId}'],
      ['/me', 'path:/me'],
    ]);
    const notes = partOf(held, 'path:/notes');
    expect(held.operationsOf(notes)).toEqual([
      {
        kind: 'operations',
        name: 'get',
        path: ['paths', '/notes', 'get'],
        outlineKey: 'operation:/notes:get',
        under: notes,
        method: 'GET',
      },
      {
        kind: 'operations',
        name: 'post',
        path: ['paths', '/notes', 'post'],
        outlineKey: 'operation:/notes:post',
        under: notes,
        method: 'POST',
      },
    ]);
    // A path item's own entries that are no verb — its summary, its parameters — are no operation.
    expect(held.operationsOf(partOf(held, 'path:/notes/{noteId}')).map((part) => part.name)).toEqual(['get', 'delete']);
    expect(held.partAt(['paths', '/notes', 'post'])).toBe(partOf(held, 'operation:/notes:post'));
    expect(held.operationsOf(partOf(held, 'tag:notes'))).toEqual([]);
  });

  it('reads a path written as a reference for the operations its path item writes, where they are written', () => {
    const held = read(NOTES_HTTP);
    const me = partOf(held, 'path:/me');
    expect(me.path).toEqual(['paths', '/me']);
    expect(held.read(me)).toMatchObject({ path: ['components', 'pathItems', 'me'], ref: '#/components/pathItems/me' });
    expect(held.operationsOf(me)).toEqual([
      {
        kind: 'operations',
        name: 'get',
        path: ['components', 'pathItems', 'me', 'get'],
        outlineKey: 'operation:/me:get',
        under: me,
        method: 'GET',
      },
    ]);
    // The reusable path item is one part; the operation is the path's.
    expect(held.partAt(['components', 'pathItems', 'me'])?.outlineKey).toBe('component:pathItems:me');
    expect(held.partAt(['components', 'pathItems', 'me', 'get'])?.outlineKey).toBe('operation:/me:get');
  });

  it('lists a webhook and its operations as it does a path’s', () => {
    const held = read(NOTES_HTTP);
    const [changed] = held.webhooks;
    expect(changed).toEqual({
      kind: 'webhooks',
      name: 'noteChanged',
      path: ['webhooks', 'noteChanged'],
      outlineKey: 'webhook:noteChanged',
    });
    expect(held.operationsOf(changed)).toEqual([
      {
        kind: 'operations',
        name: 'post',
        path: ['webhooks', 'noteChanged', 'post'],
        outlineKey: 'webhook:noteChanged:operation:post',
        under: changed,
        method: 'POST',
      },
    ]);
  });

  it('lists the reusable parts of every kind in the document’s order, and none for a kind it lacks', () => {
    const held = read(NOTES_HTTP);
    expect(
      OPENAPI_COMPONENT_KINDS.map((kind) => [kind, held.componentsOf(kind).map((part) => part.outlineKey)]),
    ).toEqual([
      [
        'schemas',
        ['schema:NoteId', 'schema:Note', 'schema:NoteInput', 'schema:NotePage', 'schema:Problem', 'schema:Unused'],
      ],
      ['securitySchemes', ['securityScheme:bearerAuth', 'securityScheme:oauth2']],
      ['responses', ['component:responses:Unauthorized', 'component:responses:NotFound']],
      ['parameters', ['component:parameters:noteId', 'component:parameters:limit']],
      ['examples', ['component:examples:notePage']],
      ['requestBodies', ['component:requestBodies:NoteInput']],
      ['headers', ['component:headers:RateLimitRemaining']],
      ['links', ['component:links:readNote']],
      ['callbacks', ['component:callbacks:noteCreated']],
      ['pathItems', ['component:pathItems:me']],
      // A text before 3.2 keeps no content type as a reusable part.
      ['mediaTypes', []],
    ]);
    expect(held.partAt(['components', 'responses', 'NotFound'])).toEqual({
      kind: 'responses',
      name: 'NotFound',
      path: ['components', 'responses', 'NotFound'],
      outlineKey: 'component:responses:NotFound',
    });
    const bare = read('openapi: 3.1.0\ninfo:\n  title: Bare\n  version: 1.0.0\n');
    expect(OPENAPI_COMPONENT_KINDS.flatMap((kind) => bare.componentsOf(kind))).toEqual([]);
    expect([bare.servers, bare.tags, bare.paths, bare.webhooks, bare.security]).toEqual([[], [], [], [], []]);
    // A group is no part.
    expect(held.partOf('components:schemas')).toBeUndefined();
    expect(held.partOf('paths')).toBeUndefined();
  });

  it('gives a key only for a part the outline has a row for', () => {
    const doc = parseSpecDocument(NOTES_HTTP);
    const groups = buildOpenApiOutline(NOTES_HTTP);
    if (doc === null || groups === null) throw new Error('the fixture does not parse');
    const withoutPaths = groups.filter((group) => group.key !== 'paths');
    const held = readOpenApiDocument(doc, NOTES_HTTP, withoutPaths);
    expect(held?.paths).toEqual([]);
    expect(held?.partOf('operation:/notes:get')).toBeUndefined();
    expect(held?.partAt(['paths', '/notes'])).toBeUndefined();
    expect(held?.webhooks.map((part) => part.name)).toEqual(['noteChanged']);
  });
});

describe('what an OpenAPI document’s parts name', () => {
  it('follows a reference inside the text to where its value is written, and keeps one to another file as written', () => {
    const held = read(NOTES_HTTP);
    const list = held.read(partOf(held, 'operation:/notes:get'));
    const unauthorized = held.follow(own(own(list.value, 'responses'), '401'), [...list.path, 'responses', '401']);
    expect(unauthorized).toMatchObject({
      path: ['components', 'responses', 'Unauthorized'],
      ref: '#/components/responses/Unauthorized',
    });
    expect(own(unauthorized.value, 'description')).toBe('No sign-in, or one that has ended');
    const elsewhere = held.follow(own(own(list.value, 'responses'), 'default'), [...list.path, 'responses', 'default']);
    expect(elsewhere).toEqual({
      value: undefined,
      path: ['paths', '/notes', 'get', 'responses', 'default'],
      ref: './errors.yaml#/Problem',
      refAt: ['paths', '/notes', 'get', 'responses', 'default', '$ref'],
    });
  });

  it('says what refers to a part by the innermost part that writes the reference', () => {
    const held = read(NOTES_HTTP);
    // An operation before its path, a path for what it writes of its own, a reusable part by itself.
    expect(held.usesOf(partOf(held, 'schema:Note')).map(said)).toEqual([
      'operations post /notes',
      'operations get /notes/{noteId}',
      'operations post noteChanged',
      'schemas NotePage',
    ]);
    expect(held.usesOf(partOf(held, 'component:parameters:noteId')).map(said)).toEqual(['paths /notes/{noteId}']);
    expect(held.usesOf(partOf(held, 'schema:NoteId')).map(said)).toEqual(['schemas Note', 'parameters noteId']);
    // What a path's own operation refers to through a reusable path item is that operation's.
    expect(held.usesOf(partOf(held, 'component:responses:Unauthorized')).map(said)).toEqual([
      'operations get /notes',
      'operations get /me',
    ]);
    expect(held.usesOf(partOf(held, 'component:pathItems:me')).map(said)).toEqual(['paths /me']);
    expect(held.usesOf(partOf(held, 'schema:Unused'))).toEqual([]);
  });

  it('reads a value’s lines as the file writes them, and says what the text takes at a place', () => {
    const held = read(NOTES_HTTP);
    expect(held.linesAt(['servers', '0', 'variables'])).toBe(
      'region:\n  description: Where the service runs\n  enum: [eu, us]\n  default: eu',
    );
    expect(held.plainKindAt(['info', 'title'])).toBe('string');
    expect(held.plainKindAt(['info', 'contact'])).toBeNull();
    expect(held.takesTextAt(['info', 'description'])).toBe(true);
    expect(held.takesFieldsAt(['paths', '/notes', 'get'])).toBe(true);
    expect(held.takesWordsAt(['paths', '/notes', 'get', 'tags'])).toBe(true);
    // A list whose key shares the line of a sequence's `- ` takes words only where it is said to stay.
    expect(held.takesWordsAt(['security', '1', 'oauth2'])).toBe(false);
    expect(held.takesWordsAt(['security', '1', 'oauth2'], true)).toBe(true);
    expect(held.plainItemsAt(['security', '1', 'oauth2'])).toBeNull();
    expect(held.plainItemsAt(['security', '1', 'oauth2'], true)).toEqual({ kind: 'string', said: ['notes:read'] });
    expect(held.takesItemsAt(['paths', '/notes', 'get', 'parameters'])).toBe(true);
    // An entry of a mapping in block style takes another name, under an item of a list too; one the text does
    // not write takes none.
    expect(held.takesNameAt(['paths', '/notes', 'get', 'responses', '200', 'content', 'text/csv'])).toBe(true);
    expect(held.takesNameAt(['paths', '/notes', 'get', 'responses', '200', 'content', 'text/html'])).toBe(false);
    expect(held.takesNameAt(['paths', '/notes', 'get', 'parameters', '1', 'schema'])).toBe(true);
    expect(held.takesNameAt(['paths', '/notes', 'get', 'parameters', '9', 'schema'])).toBe(false);
  });
});
