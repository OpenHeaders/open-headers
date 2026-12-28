/**
 * The parts of an OpenAPI 2.0 text — on every surface that lists one.
 *
 * Pins the contract: a 2.0 text keeps its reusable parts in four
 * sections of its root, and each is a part as a 3.x text's is — a row
 * under the same group, a part written where the text writes it, a
 * card, a name a reference leads to. A scheme a requirement names is
 * found where the text keeps it. The text lists no servers: it has one
 * for each address it is served at, written where the text says what
 * makes it a server of its own, whose card says the host, the base path
 * and its own scheme, each a value of its own. The head says none of
 * these again. An Add writes a part where the text keeps its kind and
 * never a 3.x section; the servers take none. A section of another
 * version's text is no part's.
 */

import { openApiHeldAt } from '@openheaders/ui/workbench/components/specs/openapi-places';
import type { OpenApiReading } from '@openheaders/ui/workbench/components/specs/openapi-reading';
import { openApiSchemesFor, openApiScopesDeclared } from '@openheaders/ui/workbench/components/specs/openapi-security';
import { buildSpecCardOf, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import type { SpecCardField } from '@openheaders/ui/workbench/components/specs/spec-card-shapes';
import type { SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { planSpecInsertion, type SpecInsertion } from '@openheaders/ui/workbench/components/specs/spec-outline-insert';
import { buildSpecPage } from '@openheaders/ui/workbench/components/specs/spec-page';
import {
  planSpecListed,
  planSpecRemoval,
  planSpecWays,
} from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { NOTES_20 } from '../../__fixtures__/openapi-notes-20';

const HTTPS = 'https://api.openheaders.io/v1';
const HTTP = 'http://api.openheaders.io/v1';

/** The same text served over one scheme. */
const ONE_SCHEME = NOTES_20.replace('  - https\n  - http\n', '  - https\n');
/** The same text saying no host. */
const NO_HOST = NOTES_20.replace('host: api.openheaders.io\n', '');
/** The same text saying neither a host nor a base path. */
const NO_ADDRESS = NO_HOST.replace('basePath: /v1\n', '');
/** The same text asking for no sign-in of its own. */
const NO_SECURITY = NOTES_20.replace('security:\n  - oauth: [read]\npaths:', 'paths:');
/** A 2.0 text that holds no reusable part. */
const BARE_20 = `swagger: '2.0'
info:
  title: Bare
  version: 1.0.0
paths:
  /notes:
    get:
      responses:
        '200':
          description: OK
`;
/** A 3.1 text that writes a section a 2.0 text keeps its schemas under. */
const STRAY_31 = `openapi: 3.1.0
info:
  title: Stray
  version: 1.0.0
paths: {}
definitions:
  Note:
    type: object
components:
  schemas:
    Kept:
      type: object
`;

function groupsOf(text: string): SpecOutlineNode[] {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the text has no outline');
  return groups;
}

function sourceOf(text: string) {
  return readSpecCardSource(text, 'openapi-3.1', groupsOf(text));
}

function readingOf(text: string): OpenApiReading {
  const { document } = sourceOf(text);
  if (document?.format !== 'openapi') throw new Error('the text has no reader');
  return document.reading;
}

function groupOf(text: string, key: string): SpecOutlineNode {
  const group = groupsOf(text).find((one) => one.key === key);
  if (group === undefined) throw new Error(`the outline has no group ${key}`);
  return group;
}

/** What a row's span holds of the text. */
const written = (text: string, row: SpecOutlineNode) =>
  row.offset === null ? null : text.slice(row.offset, row.end).trim();

const pageOf = (text: string) => {
  const page = buildSpecPage(sourceOf(text));
  if (page === null) throw new Error('the text has no page');
  return page;
};

const cardOf = (text: string, outlineKey: string) => {
  const card = buildSpecCardOf(sourceOf(text), outlineKey);
  if (card === null) throw new Error(`the text has no part ${outlineKey}`);
  return card;
};
const said = (fields: SpecCardField[]) =>
  fields.map((field) => [field.name, field.type.map((part) => part.text).join(''), field.type[0]?.at ?? null]);
const fieldsOf = (text: string, outlineKey: string): SpecCardField[] =>
  cardOf(text, outlineKey).sections.flatMap((section) => (section.kind === 'fields' ? section.fields : []));

function applied(text: string, plan: SpecInsertion | null): string {
  if (plan === null) throw new Error('the text takes no such part');
  return `${text.slice(0, plan.offset)}${plan.text}${text.slice(plan.offset)}`;
}

describe('the servers of a 2.0 text in the outline', () => {
  it('are a row for each address it is served at, by its URL, at its scheme’s place in the list', () => {
    const servers = groupOf(NOTES_20, 'servers');
    expect(servers.children.map((row) => [row.key, row.label, row.kind, written(NOTES_20, row)])).toEqual([
      ['server:0', HTTPS, 'server', 'https'],
      ['server:1', HTTP, 'server', 'http'],
    ]);
  });

  it('take no Add, and their group stands at no place: the text lists no servers', () => {
    const servers = groupOf(NOTES_20, 'servers');
    expect(servers.insert).toBeUndefined();
    expect(servers.offset).toBeNull();
  });

  it('are one row at the host where the text is served at one address', () => {
    const [row, ...more] = groupOf(ONE_SCHEME, 'servers').children;
    expect(more).toEqual([]);
    expect([row.label, written(ONE_SCHEME, row)]).toEqual([HTTPS, 'host: api.openheaders.io']);
  });

  it('are one row at the base path where the text says no host', () => {
    const [row, ...more] = groupOf(NO_HOST, 'servers').children;
    expect(more).toEqual([]);
    expect([row.label, written(NO_HOST, row)]).toEqual(['/v1', 'basePath: /v1']);
  });

  it('are none where the text says neither a host nor a base path', () => {
    expect(groupOf(NO_ADDRESS, 'servers').children).toEqual([]);
  });
});

describe('the reusable parts of a 2.0 text in the outline', () => {
  it('are rows under the groups a 3.x text has, each group over the section that keeps its kind', () => {
    const components = groupOf(NOTES_20, 'components');
    expect(components.offset).toBeNull();
    expect(components.children.map((group) => [group.key, group.offset, group.children.map((row) => row.key)])).toEqual(
      [
        ['components:schemas', NOTES_20.indexOf('definitions:'), ['schema:Note', 'schema:NewNote', 'schema:Failure']],
        [
          'components:securitySchemes',
          NOTES_20.indexOf('securityDefinitions:'),
          ['securityScheme:basic', 'securityScheme:key', 'securityScheme:oauth', 'securityScheme:oauthImplicit'],
        ],
        ['components:responses', NOTES_20.indexOf('\nresponses:') + 1, ['component:responses:Failure']],
        ['components:parameters', NOTES_20.indexOf('\nparameters:') + 1, ['component:parameters:traceId']],
      ],
    );
  });

  it('take a schema and a security scheme, as a 3.x text’s do', () => {
    const kinds = groupOf(BARE_20, 'components').children;
    expect(kinds.map((group) => [group.key, group.insert, group.offset])).toEqual([
      ['components:schemas', { kind: 'schema' }, null],
      ['components:securitySchemes', { kind: 'securityScheme' }, null],
    ]);
  });

  it('are none under a section of another version’s text', () => {
    const stray = `${NOTES_20}components:\n  schemas:\n    Stray:\n      type: object\n`;
    const keysUnder = (text: string) =>
      groupOf(text, 'components').children.flatMap((group) => group.children.map((row) => row.key));
    expect(keysUnder(stray)).not.toContain('schema:Stray');
    expect(keysUnder(STRAY_31)).toEqual(['schema:Kept']);
  });
});

describe('the parts a 2.0 text is read for', () => {
  it('are written where the text keeps each kind', () => {
    const reading = readingOf(NOTES_20);
    expect(reading.componentsOf('schemas').map((part) => part.path)).toEqual([
      ['definitions', 'Note'],
      ['definitions', 'NewNote'],
      ['definitions', 'Failure'],
    ]);
    expect(reading.componentsOf('parameters').map((part) => part.path)).toEqual([['parameters', 'traceId']]);
    expect(reading.componentsOf('responses').map((part) => part.path)).toEqual([['responses', 'Failure']]);
    expect(reading.componentsOf('securitySchemes').map((part) => part.path)).toEqual([
      ['securityDefinitions', 'basic'],
      ['securityDefinitions', 'key'],
      ['securityDefinitions', 'oauth'],
      ['securityDefinitions', 'oauthImplicit'],
    ]);
    expect(reading.componentsOf('examples')).toEqual([]);
    expect(reading.componentsOf('headers')).toEqual([]);
  });

  it('have a server for each address, written at its scheme, or at the host of one address', () => {
    expect(readingOf(NOTES_20).servers.map((part) => [part.outlineKey, part.name, part.path])).toEqual([
      ['server:0', HTTPS, ['schemes', '0']],
      ['server:1', HTTP, ['schemes', '1']],
    ]);
    expect(readingOf(ONE_SCHEME).servers.map((part) => [part.name, part.path])).toEqual([[HTTPS, ['host']]]);
    expect(readingOf(NO_HOST).servers.map((part) => [part.name, part.path])).toEqual([['/v1', ['basePath']]]);
    expect(readingOf(NO_ADDRESS).servers).toEqual([]);
  });

  it('say what refers to a part kept in a section of the root', () => {
    const reading = readingOf(NOTES_20);
    const failure = reading.partAt(['responses', 'Failure']);
    const trace = reading.partAt(['parameters', 'traceId']);
    if (failure === undefined || trace === undefined) throw new Error('the text keeps both');
    expect(reading.usesOf(failure).map((use) => use.part?.outlineKey)).toEqual(['operation:/notes:get']);
    expect(reading.usesOf(trace).map((use) => use.part?.outlineKey)).toEqual(['operation:/notes:get']);
    const note = reading.partAt(['definitions', 'Note']);
    if (note === undefined) throw new Error('the text keeps the schema');
    expect(reading.usesOf(note).map((use) => use.part?.outlineKey)).toEqual([
      'operation:/notes:get',
      'operation:/notes:post',
      'operation:/notes/{id}:get',
    ]);
  });

  it('are no part of a 3.x text that writes such a section', () => {
    const reading = readingOf(STRAY_31);
    expect(reading.componentsOf('schemas').map((part) => part.name)).toEqual(['Kept']);
    expect(reading.partAt(['definitions', 'Note'])).toBeUndefined();
  });
});

describe('what stands at a place of a 2.0 text', () => {
  it('is a reusable part of the kind its section of the root keeps', () => {
    expect(openApiHeldAt(['definitions', 'Note'])).toBe('schema');
    expect(openApiHeldAt(['definitions', 'Note', 'properties', 'id'])).toBe('schema');
    expect(openApiHeldAt(['parameters', 'traceId'])).toBe('parameter');
    expect(openApiHeldAt(['responses', 'Failure'])).toBe('response');
    expect(openApiHeldAt(['securityDefinitions', 'oauth'])).toBe('securityScheme');
  });

  it('is nothing at the section itself, nor under a scheme', () => {
    expect(openApiHeldAt(['definitions'])).toBeNull();
    expect(openApiHeldAt(['securityDefinitions', 'oauth', 'flow'])).toBeNull();
  });
});

describe('the page of a 2.0 text', () => {
  it('holds the servers in its head, with no Add', () => {
    const { servers } = pageOf(NOTES_20);
    expect(servers?.rows.map((row) => [row.outlineKey, row.name, row.place])).toEqual([
      ['server:0', HTTPS, undefined],
      ['server:1', HTTP, undefined],
    ]);
    expect(servers?.insert).toBeUndefined();
  });

  it('lists its reusable parts as a 3.x text’s, a group a kind', () => {
    const components = pageOf(NOTES_20).sections.find((section) => section.outlineKey === 'components');
    expect(components?.count).toBe(9);
    expect(components?.groups.map((group) => [group.outlineKey, group.rows.map((row) => row.name)])).toEqual([
      ['components:schemas', ['Note', 'NewNote', 'Failure']],
      ['components:securitySchemes', ['basic', 'key', 'oauth', 'oauthImplicit']],
      ['components:responses', ['Failure']],
      ['components:parameters', ['traceId']],
    ]);
  });

  it('names anew a part nothing names by its name, as a 3.x text’s', () => {
    const rows = pageOf(NOTES_20).sections.flatMap((section) => section.groups.flatMap((group) => group.rows));
    const renames = (key: string) => rows.find((row) => row.outlineKey === key)?.renames;
    expect(renames('schema:Note')).toBe(true);
    expect(renames('component:parameters:traceId')).toBe(true);
    expect(renames('securityScheme:oauthImplicit')).toBe(true);
    // A requirement asks for it by its name, which no rename would follow.
    expect(renames('securityScheme:oauth')).toBeUndefined();
  });

  it('says in its head neither its version’s keyword nor what its servers say', () => {
    const head = pageOf(NOTES_20).head.sections.flatMap((section) => (section.kind === 'fields' ? section.fields : []));
    expect(head.map((field) => field.name)).toEqual(['consumes', 'produces']);
  });

  it('keeps its schemes a fact of the head where it says no address, and has no servers that would take a first', () => {
    const page = pageOf(NO_ADDRESS);
    const head = page.head.sections.flatMap((section) => (section.kind === 'fields' ? section.fields : []));
    expect(page.servers).toBeUndefined();
    expect(head.map((field) => field.name)).toEqual(['schemes', 'consumes', 'produces']);
  });

  it('lists the two kinds a text is first given, its tags and its security though it holds none, with the Add that writes each', () => {
    const none = pageOf(BARE_20).sections.flatMap((section) => [
      ...(section.none === true ? [section] : []),
      ...section.groups.filter((group) => group.none === true),
    ]);
    expect(none.map((kind) => [kind.outlineKey, kind.insert])).toEqual([
      ['components:schemas', { kind: 'schema' }],
      ['components:securitySchemes', { kind: 'securityScheme' }],
      ['tags', { kind: 'tag' }],
      ['security', { kind: 'securityRequirement' }],
    ]);
  });
});

describe('the cards of a 2.0 text', () => {
  it('say of a server the host, the base path and its own scheme, each where the text writes it', () => {
    expect(said(fieldsOf(NOTES_20, 'server:1'))).toEqual([
      ['host', 'api.openheaders.io', ['host']],
      ['basePath', '/v1', ['basePath']],
      ['scheme', 'http', ['schemes', '1']],
    ]);
    expect(said(fieldsOf(ONE_SCHEME, 'server:0'))).toEqual([
      ['host', 'api.openheaders.io', ['host']],
      ['basePath', '/v1', ['basePath']],
      ['scheme', 'https', ['schemes', '0']],
    ]);
    expect(said(fieldsOf(NO_HOST, 'server:0'))).toEqual([['basePath', '/v1', ['basePath']]]);
  });

  it('say a server’s URL whole as the address in its box and as its first line, written nowhere', () => {
    expect(said(cardOf(NOTES_20, 'server:1').lineFields ?? [])).toEqual([['url', HTTP, null]]);
    expect(cardOf(NOTES_20, 'server:0').url).toEqual({ path: HTTPS });
    expect(cardOf(NOTES_20, 'server:1').url).toEqual({ path: HTTP });
    expect(cardOf(NO_HOST, 'server:0').url).toEqual({ path: '/v1' });
  });

  it('call an operation at the first address, by the schemes it lists of its own', () => {
    expect(cardOf(NOTES_20, 'operation:/notes:get').url).toEqual({ server: HTTPS, path: '/notes' });
    const own = NOTES_20.replace('schemes: [https]', 'schemes: [http]');
    expect(cardOf(own, 'operation:/notes/{id}/file:post').url).toEqual({ server: HTTP, path: '/notes/{id}/file' });
    expect(cardOf(NO_ADDRESS, 'operation:/notes:get').url).toEqual({ path: '/notes' });
  });

  it('lead from a way to sign in to the scheme the text keeps', () => {
    const ways = cardOf(NOTES_20, 'security:0').sections.flatMap((section) =>
      section.kind === 'ways' ? section.ways : [],
    );
    expect(ways.map((way) => way.schemes)).toEqual([
      [{ name: 'oauth', outlineKey: 'securityScheme:oauth', scopes: ['read'] }],
    ]);
  });

  it('read a reusable part where the text keeps it', () => {
    expect(cardOf(NOTES_20, 'securityScheme:key').chip).toBe('apiKey');
    expect(said(fieldsOf(NOTES_20, 'component:parameters:traceId')).slice(0, 2)).toEqual([
      ['name', 'X-Trace-Id', ['parameters', 'traceId', 'name']],
      ['type', 'string', ['parameters', 'traceId', 'type']],
    ]);
    expect(cardOf(NOTES_20, 'component:responses:Failure').description).toBe('What went wrong');
  });
});

describe('the schemes of a 2.0 text, for a page that changes a way', () => {
  it('declare their scopes of themselves', () => {
    const reading = readingOf(NOTES_20);
    expect(openApiScopesDeclared(reading, ['security', '0', 'oauth'])).toEqual(['read', 'write']);
  });

  it('are offered to a way that does not name them, by where the text keeps them', () => {
    const reading = readingOf(NOTES_20);
    expect(openApiSchemesFor(reading, ['security', '0'])).toEqual([
      { name: 'basic', type: 'basic' },
      { name: 'key', type: 'apiKey' },
      { name: 'oauthImplicit', type: 'oauth2' },
    ]);
  });
});

describe('what an Add writes into a 2.0 text', () => {
  it('is a schema under `definitions`, and never a 3.x section', () => {
    const text = applied(NOTES_20, planSpecInsertion(NOTES_20, { kind: 'schema' }));
    expect(text).not.toContain('components');
    expect(groupOf(text, 'components').children[0].children.map((row) => row.key)).toEqual([
      'schema:Note',
      'schema:NewNote',
      'schema:Failure',
      'schema:NewSchema',
    ]);
  });

  it('is a security scheme under `securityDefinitions`', () => {
    const text = applied(NOTES_20, planSpecInsertion(NOTES_20, { kind: 'securityScheme' }));
    expect(text).not.toContain('components');
    expect(text.endsWith("  NewSecurityScheme:\n    type: apiKey\n    in: header\n    name: 'X-Api-Key'\n")).toBe(true);
    expect(readingOf(text).partAt(['securityDefinitions', 'NewSecurityScheme'])).toBeDefined();
  });

  it('writes the section with its first part, where the text has none yet', () => {
    expect(applied(BARE_20, planSpecInsertion(BARE_20, { kind: 'schema' }))).toBe(
      `${BARE_20}definitions:\n  NewSchema:\n    type: object\n`,
    );
    expect(applied(BARE_20, planSpecInsertion(BARE_20, { kind: 'securityScheme' }))).toContain(
      'securityDefinitions:\n  NewSecurityScheme:\n',
    );
  });

  it('is no server: the text lists none', () => {
    expect(planSpecInsertion(NOTES_20, { kind: 'server' })).toBeNull();
    expect(planSpecInsertion(BARE_20, { kind: 'server' })).toBeNull();
  });

  it('is a requirement that names the first scheme the text keeps', () => {
    expect(planSpecInsertion(NOTES_20, { kind: 'securityRequirement' })?.text).toBe('  - basic: []\n');
  });

  it('is a reference to a reusable parameter, written as the text keeps it', () => {
    const list = ['paths', '/notes', 'post', 'parameters'];
    const plan = planSpecListed(NOTES_20, 'openapi-3.1', 'yaml', {
      path: list,
      written: '#/parameters/traceId',
      listed: true,
    });
    expect(plan?.kind).toBe('add');
    expect(plan?.plan.text).toBe("        - $ref: '#/parameters/traceId'\n");
    const newer = { path: list, written: '#/components/parameters/traceId', listed: true };
    expect(planSpecListed(NOTES_20, 'openapi-3.1', 'yaml', newer)).toBeNull();
  });

  it('is, for an operation’s own sign-in where the document asks for none, the first scheme the text keeps', () => {
    const plan = planSpecWays(NO_SECURITY, 'openapi-3.1', 'yaml', {
      path: ['paths', '/login', 'post', 'security'],
      whose: 'own',
    });
    expect(plan?.plan.text).toContain('security:\n        - basic: []\n');
  });
});

describe('a server taken out of a 2.0 text', () => {
  it('goes with its scheme’s line, where another address stands by another scheme', () => {
    const plan = planSpecRemoval(NOTES_20, 'openapi-3.1', 'yaml', groupsOf(NOTES_20), 'server:1');
    if (plan === null) throw new Error('the text takes the server out');
    const text = `${NOTES_20.slice(0, plan.offset)}${plan.text}${NOTES_20.slice(plan.end)}`;
    expect(text).toBe(ONE_SCHEME);
    expect(groupOf(text, 'servers').children.map((row) => row.label)).toEqual([HTTPS]);
  });
});
