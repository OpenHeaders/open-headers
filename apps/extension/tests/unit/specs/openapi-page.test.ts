/**
 * An OpenAPI text read as a page — the head with no list of its own,
 * the sections the text holds in the sidebar's order with what each
 * counts, a path and a webhook each a group of its operations, a group
 * for each kind of reusable part, a row's folded facts by the kind of
 * its part and whether it takes a name, what an Add writes at a head,
 * the sections and the kinds the text holds none of, and the card an
 * open row's body draws.
 */

import type { SpecFormat } from '@openheaders/core/types';
import { buildSpecCardOf, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import {
  buildSpecPage,
  buildSpecRowCard,
  type SpecPage,
  type SpecPageRow,
  specPageHeld,
} from '@openheaders/ui/workbench/components/specs/spec-page';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTES_HTTP } from '../../__fixtures__/openapi-notes';

const BARE =
  'openapi: 3.1.0\ninfo:\n  title: Bare\n  version: 1.0.0\npaths:\n  /only:\n    description: No operation yet\n';

function sourceOf(text: string, format: SpecFormat = 'openapi-3.1') {
  const groups = buildSpecOutlineGroups(text, format);
  if (groups === null) throw new Error('the fixture does not parse');
  return readSpecCardSource(text, format, groups);
}

function pageOf(text = NOTES_HTTP, format: SpecFormat = 'openapi-3.1'): SpecPage {
  const read = buildSpecPage(sourceOf(text, format));
  if (read === null) throw new Error('the fixture has no page');
  return read;
}

function rowOf(outlineKey: string, text = NOTES_HTTP): SpecPageRow {
  const page = pageOf(text);
  // The head's servers, then every section's rows.
  const rows = [page.servers, ...page.sections].flatMap((section) =>
    section === undefined ? [] : [...section.rows, ...section.groups.flatMap((group) => group.rows)],
  );
  const row = rows.find((candidate) => candidate.outlineKey === outlineKey);
  if (row === undefined) throw new Error(`the page has no row ${outlineKey}`);
  return row;
}

describe('the head of an OpenAPI page', () => {
  it('says the document’s name, version and description, and where the text writes the first two', () => {
    const { head } = pageOf();
    expect(head.title).toBe('Notes API');
    expect(head.subtitle).toBe('2.0.0');
    expect(head.description).toContain('Notes over **HTTP**.');
    expect(head.titleAt).toEqual(['info', 'title']);
    expect(head.subtitleAt).toEqual(['info', 'version']);
    expect(head.chip).toBe('OpenAPI 3.1');
    expect(head.where).toEqual([]);
    expect(head.external).toBe(false);
  });

  it('keeps the head’s own facts, and leaves the servers and the schemes every call must carry to the sections', () => {
    const { head } = pageOf();
    expect(head.sections).toHaveLength(1);
    const [facts] = head.sections;
    if (facts.kind !== 'fields') throw new Error('the head’s first section lists no fields');
    expect(facts.heading).toBeNull();
    expect(facts.fields.map((field) => field.name)).toEqual([
      'summary',
      'termsOfService',
      'x-owner',
      'contact',
      'license',
      'externalDocs',
    ]);
  });
});

describe('the sections of an OpenAPI page', () => {
  it('lists the sections the text holds in the sidebar’s order, each with how many of what it is named for', () => {
    // Three paths hold five operations: Paths counts its paths. Components counts its parts, whatever their kind.
    expect(pageOf().sections.map(({ outlineKey, count }) => [outlineKey, count])).toEqual([
      ['paths', 3],
      ['webhooks', 1],
      ['components', 18],
      ['tags', 2],
      ['security', 2],
    ]);
  });

  it('holds the servers for the head, no section of the page, with the Add that writes one more — the first, on a text that lists none', () => {
    const { servers, sections } = pageOf();
    expect(servers?.outlineKey).toBe('servers');
    expect(servers?.count).toBe(2);
    expect(servers?.insert).toEqual({ kind: 'server' });
    expect(sections.map((section) => section.outlineKey)).not.toContain('servers');
    expect(pageOf(BARE).servers).toEqual({
      outlineKey: 'servers',
      text: 'servers',
      insert: { kind: 'server' },
      none: true,
      count: 0,
      rows: [],
      groups: [],
    });
  });

  it('lists a server, a tag and a requirement as rows of their own', () => {
    const { servers, sections } = pageOf();
    if (servers === undefined) throw new Error('the page holds no servers');
    const [, , , tags, security] = sections;
    expect(servers.rows.map((row) => row.outlineKey)).toEqual(['server:0', 'server:1']);
    expect(tags.rows.map((row) => row.outlineKey)).toEqual(['tag:notes', 'tag:account']);
    expect(security.rows.map((row) => row.name)).toEqual(['bearerAuth', 'oauth2']);
    for (const section of [servers, tags, security]) expect(section.groups).toEqual([]);
  });

  it('lists a group for each path and each webhook, named as the text names it, its operations the rows', () => {
    const [paths, webhooks] = pageOf().sections;
    expect(paths.rows).toEqual([]);
    expect(
      paths.groups.map((group) => [group.outlineKey, group.text, group.rows.map((row) => row.outlineKey)]),
    ).toEqual([
      ['path:/notes', '/notes', ['operation:/notes:get', 'operation:/notes:post']],
      [
        'path:/notes/{noteId}',
        '/notes/{noteId}',
        ['operation:/notes/{noteId}:get', 'operation:/notes/{noteId}:delete'],
      ],
      // A path written as a reference lists the operations the reusable path item writes.
      ['path:/me', '/me', ['operation:/me:get']],
    ]);
    expect(
      webhooks.groups.map((group) => [group.outlineKey, group.text, group.rows.map((row) => row.outlineKey)]),
    ).toEqual([['webhook:noteChanged', 'noteChanged', ['webhook:noteChanged:operation:post']]]);
  });

  it('lists Components as a group for each kind the text holds, in the kinds’ own order', () => {
    const components = pageOf().sections[2];
    expect(components.rows).toEqual([]);
    expect(components.groups.map((group) => [group.outlineKey, group.rows.map((row) => row.name)])).toEqual([
      ['components:schemas', ['NoteId', 'Note', 'NoteInput', 'NotePage', 'Problem', 'Unused']],
      ['components:securitySchemes', ['bearerAuth', 'oauth2']],
      ['components:responses', ['Unauthorized', 'NotFound']],
      ['components:parameters', ['noteId', 'limit']],
      ['components:examples', ['notePage']],
      ['components:requestBodies', ['NoteInput']],
      ['components:headers', ['RateLimitRemaining']],
      ['components:links', ['readNote']],
      ['components:callbacks', ['noteCreated']],
      ['components:pathItems', ['me']],
    ]);
  });

  it('lists a section and a kind the text holds no part of all the same where it takes a first, and keeps a path that lists no operation', () => {
    const { sections } = pageOf(BARE);
    expect(sections.map(({ outlineKey, count, none }) => [outlineKey, count, none ?? false])).toEqual([
      ['paths', 1, false],
      ['components', 0, false],
      ['tags', 0, true],
      ['security', 0, true],
    ]);
    expect(sections[1].groups).toEqual([
      { outlineKey: 'components:schemas', text: 'schemas', insert: { kind: 'schema' }, rows: [], none: true },
      {
        outlineKey: 'components:securitySchemes',
        text: 'securitySchemes',
        insert: { kind: 'securityScheme' },
        rows: [],
        none: true,
      },
    ]);
    expect(sections.slice(2).map((section) => section.insert)).toEqual([
      { kind: 'tag' },
      { kind: 'securityRequirement' },
    ]);
    // A path that lists no operation is a part the text holds: its group says no such thing.
    expect(sections[0].groups).toEqual([
      {
        outlineKey: 'path:/only',
        text: '/only',
        rows: [],
        renames: true,
        insert: { kind: 'operation', pathKey: '/only' },
        address: true,
      },
    ]);
  });

  it('reads an OpenAPI 3.0 text the same way', () => {
    const text =
      'openapi: 3.0.3\ninfo:\n  title: Old\n  version: 1.0.0\npaths:\n  /a:\n    get:\n      summary: Read a\n';
    const read = pageOf(text, 'openapi-3.0');
    expect(read.head.chip).toBe('OpenAPI 3.0');
    expect(read.sections[0].groups[0].rows.map((row) => [row.method, row.name])).toEqual([['GET', 'Read a']]);
  });
});

describe('the operations of an OpenAPI page by the tags they name', () => {
  const tagged = (text = NOTES_HTTP) => pageOf(text).sections.find((section) => section.outlineKey === 'paths')?.tagged;
  const listed = (text?: string) =>
    tagged(text)?.groups.map((group) => [group.outlineKey, group.text, group.rows.map((row) => row.outlineKey)]);

  it('lists a group for each tag an operation names, in the order the document lists its tags', () => {
    expect(listed()).toEqual([
      [
        'paths:tag:notes',
        'notes',
        [
          'operation:/notes:get',
          'operation:/notes:post',
          'operation:/notes/{noteId}:get',
          'operation:/notes/{noteId}:delete',
        ],
      ],
      ['paths:tag:account', 'account', ['operation:/me:get']],
    ]);
    expect(tagged()?.untagged).toEqual([]);
    // A group of a tag is no part: it takes no name anew and no Add.
    for (const group of tagged()?.groups ?? []) {
      expect(group.renames).toBeUndefined();
      expect(group.insert).toBeUndefined();
    }
  });

  it('lists an operation under every tag it names, and a name the document lists no tag for after those it lists', () => {
    const text = NOTES_HTTP.replace(
      'tags: [notes]\n      summary: Create a note',
      'tags: [drafts, notes, account]\n      summary: Create a note',
    );
    expect(listed(text)).toEqual([
      [
        'paths:tag:notes',
        'notes',
        [
          'operation:/notes:get',
          'operation:/notes:post',
          'operation:/notes/{noteId}:get',
          'operation:/notes/{noteId}:delete',
        ],
      ],
      ['paths:tag:account', 'account', ['operation:/notes:post', 'operation:/me:get']],
      ['paths:tag:drafts', 'drafts', ['operation:/notes:post']],
    ]);
  });

  it('lists the operations that name no tag apart, and leaves out a tag no operation names', () => {
    const text = NOTES_HTTP.replace('      tags: [notes]\n      summary: List notes', '      summary: List notes');
    expect(tagged(text)?.untagged.map((row) => row.outlineKey)).toEqual(['operation:/notes:get']);
    const none = NOTES_HTTP.replace('        tags: [account]\n', '');
    expect(listed(none)?.map(([key]) => key)).toEqual(['paths:tag:notes']);
    expect(tagged(none)?.untagged.map((row) => row.outlineKey)).toEqual(['operation:/me:get']);
  });

  it('is said by no section whose operations name no tag, and by none but the section of paths', () => {
    expect(tagged(BARE)).toBeUndefined();
    expect(
      pageOf()
        .sections.filter((section) => section.tagged !== undefined)
        .map((section) => section.outlineKey),
    ).toEqual(['paths']);
  });

  it('has an operation say the path it is written under, which names the one that says no summary', () => {
    expect(rowOf('operation:/notes:post').under).toBe('/notes');
    expect(rowOf('operation:/me:get').under).toBe('/me');
    const unnamed = rowOf('operation:/notes/{noteId}:delete');
    expect([unnamed.name, unnamed.under]).toEqual(['/notes/{noteId}', '/notes/{noteId}']);
    // A webhook is no address, and no other part is written under a path.
    expect(rowOf('webhook:noteChanged:operation:post').under).toBeUndefined();
    expect(rowOf('tag:notes').under).toBeUndefined();
  });

  it('says of a path’s group that its name is an address, and of no webhook’s and no kind’s', () => {
    const [paths, webhooks, components] = pageOf().sections;
    expect(paths.groups.map((group) => group.address)).toEqual([true, true, true]);
    expect(webhooks.groups.map((group) => group.address)).toEqual([undefined]);
    expect(components.groups.every((group) => group.address === undefined)).toBe(true);
  });
});

describe('what an Add writes at a head of an OpenAPI page', () => {
  it('is the section’s own part at a top section’s head, and nothing at the head of Webhooks or of Components', () => {
    expect(pageOf().sections.map(({ outlineKey, insert }) => [outlineKey, insert])).toEqual([
      ['paths', { kind: 'path' }],
      ['webhooks', undefined],
      ['components', undefined],
      ['tags', { kind: 'tag' }],
      ['security', { kind: 'securityRequirement' }],
    ]);
  });

  it('is an operation at a path’s head, and nothing at the head of a path written as a reference or of a webhook', () => {
    const [paths, webhooks] = pageOf().sections;
    expect(paths.groups.map(({ outlineKey, insert }) => [outlineKey, insert])).toEqual([
      ['path:/notes', { kind: 'operation', pathKey: '/notes' }],
      ['path:/notes/{noteId}', { kind: 'operation', pathKey: '/notes/{noteId}' }],
      ['path:/me', undefined],
    ]);
    expect(webhooks.groups.map((group) => group.insert)).toEqual([undefined]);
  });

  it('is a schema and a security scheme at their groups’ heads, and nothing at the head of any other kind', () => {
    const takes = pageOf()
      .sections[2].groups.filter((group) => group.insert !== undefined)
      .map(({ outlineKey, insert }) => [outlineKey, insert]);
    expect(takes).toEqual([
      ['components:schemas', { kind: 'schema' }],
      ['components:securitySchemes', { kind: 'securityScheme' }],
    ]);
  });
});

describe('what an OpenAPI text holds none of', () => {
  it('is nothing where it holds a part of every kind that takes one', () => {
    const { servers, sections } = pageOf();
    expect(servers?.none).toBeUndefined();
    expect(
      sections.some((section) => section.none === true || section.groups.some((group) => group.none === true)),
    ).toBe(false);
    expect(specPageHeld(pageOf())).toEqual(pageOf());
  });

  it('is every section that takes a part, in the order the sections stand, on a text that holds none', () => {
    const read = pageOf('openapi: 3.1.0\n');
    expect(read.servers?.none).toBe(true);
    expect(read.sections.map(({ outlineKey, none }) => [outlineKey, none ?? false])).toEqual([
      ['paths', true],
      ['components', false],
      ['tags', true],
      ['security', true],
    ]);
    expect(read.sections[0]).toEqual({
      outlineKey: 'paths',
      text: 'paths',
      insert: { kind: 'path' },
      none: true,
      count: 0,
      rows: [],
      groups: [],
    });
  });

  it('is left out of the page read as what the text holds alone', () => {
    const held = specPageHeld(pageOf(BARE));
    expect(held.servers).toBeUndefined();
    expect(held.sections.map((section) => section.outlineKey)).toEqual(['paths']);
    expect(held.sections[0].groups.map((group) => group.outlineKey)).toEqual(['path:/only']);
  });
});

describe('a part of an OpenAPI page that takes a name', () => {
  const named = (text = NOTES_HTTP) =>
    pageOf(text)
      .sections.flatMap((section) => [...section.rows, ...section.groups.flatMap((group) => group.rows)])
      .filter((row) => row.renames === true)
      .map((row) => row.outlineKey);

  it('is a reusable part, which goes by its key and is named by references; no server, tag, operation or requirement', () => {
    const rows = named();
    expect(rows).toContain('schema:Note');
    expect(rows).toContain('component:parameters:limit');
    expect(rows).toContain('component:pathItems:me');
    expect(rows.filter((key) => /^(server|tag|operation|security|webhook):/.test(key))).toEqual([]);
    expect(rows).toHaveLength(16);
  });

  it('is a security scheme only while no requirement asks for it by its name', () => {
    expect(named()).not.toContain('securityScheme:bearerAuth');
    expect(named()).not.toContain('securityScheme:oauth2');
    // Asked for by no requirement of the document and by no operation.
    const free = NOTES_HTTP.replace('  - bearerAuth: []\n', '');
    expect(named(free)).toContain('securityScheme:bearerAuth');
    expect(named(free)).not.toContain('securityScheme:oauth2');
  });

  it('is a path and a webhook, each a group that says so for its head, and no group of a kind', () => {
    const [paths, webhooks, components] = pageOf().sections;
    expect(paths.groups.map((group) => group.renames)).toEqual([true, true, true]);
    expect(webhooks.groups.map((group) => group.renames)).toEqual([true]);
    expect(components.groups.every((group) => group.renames === undefined)).toBe(true);
  });
});

describe('a row of an OpenAPI page', () => {
  it('says an operation’s method, its summary as its name, the first line of its description and the tags it names', () => {
    expect(rowOf('operation:/notes:get')).toEqual({
      outlineKey: 'operation:/notes:get',
      name: 'List notes',
      method: 'GET',
      under: '/notes',
      summary: 'Returns the notes, newest first.',
      relations: [{ label: 'notes', outlineKey: 'tag:notes' }],
    });
  });

  it('names an operation that says no summary by the path it is listed under, and says no line where it says no description', () => {
    expect(rowOf('operation:/notes/{noteId}:delete')).toEqual({
      outlineKey: 'operation:/notes/{noteId}:delete',
      name: '/notes/{noteId}',
      method: 'DELETE',
      under: '/notes/{noteId}',
      relations: [{ label: 'notes', outlineKey: 'tag:notes' }],
    });
  });

  it('says that an operation is no longer to be used', () => {
    expect(rowOf('operation:/notes/{noteId}:get').deprecated).toBe(true);
    expect(rowOf('operation:/notes:get').deprecated).toBeUndefined();
  });

  it('reads the operation of a path written as a reference, and of a webhook', () => {
    expect(rowOf('operation:/me:get')).toEqual({
      outlineKey: 'operation:/me:get',
      name: 'Read the signed-in person',
      method: 'GET',
      under: '/me',
      relations: [{ label: 'account', outlineKey: 'tag:account' }],
    });
    expect(rowOf('webhook:noteChanged:operation:post')).toEqual({
      outlineKey: 'webhook:noteChanged:operation:post',
      name: 'A note changed',
      method: 'POST',
      relations: [{ label: 'notes', outlineKey: 'tag:notes' }],
    });
  });

  it('names a tag the document does not list, with nowhere to lead', () => {
    const text = [
      'openapi: 3.1.0',
      'info:',
      '  title: T',
      '  version: 1.0.0',
      'paths:',
      '  /a:',
      '    get:',
      '      tags: [loose]',
      '',
    ].join('\n');
    expect(rowOf('operation:/a:get', text).relations).toEqual([{ label: 'loose' }]);
  });

  it('says a server and a tag by its name and the first line of its description', () => {
    expect(rowOf('server:0')).toEqual({
      outlineKey: 'server:0',
      name: 'https://{region}.api.openheaders.io/v2',
      summary: 'Production, one a region',
      relations: [],
    });
    expect(rowOf('tag:notes')).toEqual({
      outlineKey: 'tag:notes',
      name: 'notes',
      summary: 'Notes and their content',
      relations: [],
    });
  });

  it('marks a parameter with the place it is carried in, and any other part with the type it says', () => {
    expect(rowOf('component:parameters:limit')).toEqual({
      outlineKey: 'component:parameters:limit',
      name: 'limit',
      summary: 'How many notes a page holds',
      chip: 'query',
      renames: true,
      relations: [],
    });
    expect(rowOf('schema:Note')).toEqual({
      outlineKey: 'schema:Note',
      name: 'Note',
      summary: 'One note',
      chip: 'object',
      renames: true,
      relations: [],
    });
    expect(rowOf('securityScheme:oauth2')).toEqual({
      outlineKey: 'securityScheme:oauth2',
      name: 'oauth2',
      chip: 'oauth2',
      relations: [],
    });
  });

  it('says a part’s summary before its description, and one line of a description of many', () => {
    expect(rowOf('component:examples:notePage').summary).toBe('A first page');
    const text = [
      'openapi: 3.1.0',
      'info:',
      '  title: T',
      '  version: 1.0.0',
      'tags:',
      '  - name: long',
      '    description: |',
      '',
      '      The first line.',
      '',
      '      A second paragraph.',
      '',
    ].join('\n');
    expect(rowOf('tag:long', text).summary).toBe('The first line.');
  });

  it('says a name alone for a part that says nothing of itself', () => {
    expect(rowOf('component:callbacks:noteCreated')).toEqual({
      outlineKey: 'component:callbacks:noteCreated',
      name: 'noteCreated',
      renames: true,
      relations: [],
    });
    expect(rowOf('security:0')).toEqual({ outlineKey: 'security:0', name: 'bearerAuth', relations: [] });
  });

  it('reads a reusable part written as a reference through it, and names the part it stands for', () => {
    const text = [
      'openapi: 3.1.0',
      'info:',
      '  title: T',
      '  version: 1.0.0',
      'components:',
      '  schemas:',
      '    Id:',
      '      type: string',
      '      description: An identifier',
      '    NoteId:',
      "      $ref: '#/components/schemas/Id'",
      '',
    ].join('\n');
    expect(rowOf('schema:NoteId', text)).toEqual({
      outlineKey: 'schema:NoteId',
      name: 'NoteId',
      summary: 'An identifier',
      chip: 'string',
      ref: { text: 'Id', outlineKey: 'schema:Id' },
      renames: true,
      relations: [],
    });
  });
});

describe('the card of an open row of an OpenAPI page', () => {
  const names = (outlineKey: string) => {
    const [first] = buildSpecRowCard(sourceOf(NOTES_HTTP), outlineKey)?.sections ?? [];
    return first?.kind === 'fields' && first.heading === null ? first.fields.map((field) => field.name) : null;
  };

  it('leads an operation’s fields with its summary, which its line draws as its name, then its id', () => {
    expect(names('operation:/notes:get')).toEqual(['summary', 'operationId', 'tags']);
    expect(names('operation:/notes/{noteId}:delete')).toEqual(['operationId', 'tags']);
  });

  it('says where the text writes them, and leaves the card of the Spec Preview window as it was', () => {
    const source = sourceOf(NOTES_HTTP);
    const card = buildSpecCardOf(source, 'operation:/notes:get');
    const row = buildSpecRowCard(source, 'operation:/notes:get');
    expect(card?.lineFields?.map((field) => [field.name, field.type.map((run) => run.at)])).toEqual([
      ['summary', [['paths', '/notes', 'get', 'summary']]],
      ['operationId', [['paths', '/notes', 'get', 'operationId']]],
    ]);
    expect(card?.title).toBe('List notes');
    expect(card?.subtitle).toBe('listNotes');
    expect(row?.sections.slice(1)).toEqual(card?.sections.slice(1));
  });

  it('leads a parameter’s fields with the place it is carried in, and a scheme’s with its type', () => {
    expect(names('component:parameters:limit')?.[0]).toBe('in');
    expect(names('securityScheme:bearerAuth')?.[0]).toBe('type');
  });

  it('is none for a key the outline does not hold', () => {
    expect(buildSpecRowCard(sourceOf(NOTES_HTTP), 'operation:/gone:get')).toBeNull();
  });
});

describe('an OpenAPI text that says almost nothing', () => {
  it('still has a page: a head with no name, and no section that holds a part', () => {
    const read = pageOf('openapi: 3.1.0\n');
    expect(read.sections.every((section) => section.count === 0)).toBe(true);
    expect(read.head.title).toBe('');
  });
});
