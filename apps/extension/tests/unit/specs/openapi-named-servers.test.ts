/**
 * The servers of an OpenAPI 3.2 text that say a name — on every surface
 * that says a server.
 *
 * Pins the contract: a server that says a name goes by it — its row in
 * the outline, its part's name, its name in the head card's list, its
 * card's title, whose box is then its URL; on the page its row says
 * its URL apart, as where it is reached; `name` is a value its card
 * reads, written where the text writes it, and no stray field. A server
 * that says none is known by its URL, as before. Two servers of one
 * name both go by it. The same text declared as 3.1 reads every server
 * by its URL, and `name` as any keyword it has no reading of.
 */

import type { OpenApiReading } from '@openheaders/ui/workbench/components/specs/openapi-reading';
import { openApiServerName } from '@openheaders/ui/workbench/components/specs/openapi-servers';
import {
  buildSpecCard,
  buildSpecCardOf,
  readSpecCardSource,
} from '@openheaders/ui/workbench/components/specs/spec-card';
import type { SpecCardField } from '@openheaders/ui/workbench/components/specs/spec-card-shapes';
import { buildSpecPage, buildSpecRowCard } from '@openheaders/ui/workbench/components/specs/spec-page';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { SHOP_31, SHOP_32 } from '../../__fixtures__/openapi-shop';

const PROD = 'https://api.openheaders.io';
const STAGING = 'https://staging.openheaders.io';
const LOCAL = 'http://localhost:8088';

/** The same document with its second server saying the first one's name. */
const SHOP_TWICE = SHOP_32.replace('name: staging', 'name: prod');

function sourceOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the text has no outline');
  return readSpecCardSource(text, 'openapi-3.1', groups);
}

function readingOf(text: string): OpenApiReading {
  const { document } = sourceOf(text);
  if (document?.format !== 'openapi') throw new Error('the text has no reader');
  return document.reading;
}

const serverRows = (text: string) =>
  (buildSpecOutlineGroups(text, 'openapi-3.1') ?? [])
    .find((group) => group.key === 'servers')
    ?.children.map((row) => [row.key, row.label]);

const cardOf = (text: string, outlineKey: string) => {
  const card = buildSpecCardOf(sourceOf(text), outlineKey);
  if (card === null) throw new Error(`the text has no part ${outlineKey}`);
  return card;
};
const said = (fields: SpecCardField[] | undefined) =>
  (fields ?? []).map((field) => [field.name, field.type.map((part) => part.text).join(''), field.type[0]?.at ?? null]);
const fieldsOf = (text: string, outlineKey: string): SpecCardField[] =>
  cardOf(text, outlineKey).sections.flatMap((section) => (section.kind === 'fields' ? section.fields : []));

describe('the servers of a 3.2 text in the outline', () => {
  it('are each a row by the name it says, by its URL where it says none, under its own key', () => {
    expect(serverRows(SHOP_32)).toEqual([
      ['server:0', 'prod'],
      ['server:1', 'staging'],
      ['server:2', LOCAL],
    ]);
  });

  it('both go by a name two of them say', () => {
    expect(serverRows(SHOP_TWICE)?.map(([, label]) => label)).toEqual(['prod', 'prod', LOCAL]);
  });

  it('are a row by a URL in the same text declared as 3.1', () => {
    expect(serverRows(SHOP_31)).toEqual([
      ['server:0', PROD],
      ['server:1', STAGING],
      ['server:2', LOCAL],
    ]);
  });
});

describe('the servers of a 3.2 text through the reader', () => {
  it('are named as their rows are, and say the name they go by', () => {
    const reading = readingOf(SHOP_32);
    expect(reading.servers.map((server) => server.name)).toEqual(['prod', 'staging', LOCAL]);
    expect(reading.servers.map((server) => openApiServerName(reading, server))).toEqual(['prod', 'staging', undefined]);
    expect(openApiServerName(reading, reading.tags[0])).toBeUndefined();
  });

  it('go by no name in the text declared as 3.1', () => {
    const reading = readingOf(SHOP_31);
    expect(reading.servers.map((server) => server.name)).toEqual([PROD, STAGING, LOCAL]);
    expect(reading.servers.map((server) => openApiServerName(reading, server))).toEqual([
      undefined,
      undefined,
      undefined,
    ]);
  });
});

describe('the servers of a 3.2 page', () => {
  const rows = (text: string) =>
    buildSpecPage(sourceOf(text))?.servers?.rows.map((row) => [row.name, row.place ?? null, row.summary ?? null]);

  it('say a server by its name with its URL apart, and one of no name by its URL alone', () => {
    expect(rows(SHOP_32)).toEqual([
      ['prod', PROD, 'Production'],
      ['staging', STAGING, null],
      [LOCAL, null, null],
    ]);
  });

  it('say every server by its URL alone in the text declared as 3.1', () => {
    expect(rows(SHOP_31)).toEqual([
      [PROD, null, 'Production'],
      [STAGING, null, null],
      [LOCAL, null, null],
    ]);
  });
});

describe('the card of a server of a 3.2 text', () => {
  it('is titled by the name it says, boxes its URL, and reads both as values written where the text writes them', () => {
    const card = cardOf(SHOP_32, 'server:0');
    expect(card.title).toBe('prod');
    expect(card.where.map((crumb) => crumb.text)).toEqual(['servers', 'prod']);
    expect(card.url).toEqual({ path: PROD });
    expect(card.description).toBe('Production');
    expect(said(card.lineFields)).toEqual([
      ['url', PROD, ['servers', '0', 'url']],
      ['name', 'prod', ['servers', '0', 'name']],
    ]);
    // Its name is read: no field says it a second time.
    expect(fieldsOf(SHOP_32, 'server:0').some((field) => field.name === 'name')).toBe(false);
  });

  it('leads its fields on the page with its URL and its name, where the page writes each anew', () => {
    const card = buildSpecRowCard(sourceOf(SHOP_32), 'server:1');
    const [first] = card?.sections ?? [];
    expect(said(first?.kind === 'fields' ? first.fields : [])).toEqual([
      ['url', STAGING, ['servers', '1', 'url']],
      ['name', 'staging', ['servers', '1', 'name']],
    ]);
  });

  it('is titled by its URL, with no box, for a server that says no name', () => {
    const card = cardOf(SHOP_32, 'server:2');
    expect(card.title).toBe(LOCAL);
    expect(card.url).toBeUndefined();
    expect(said(card.lineFields)).toEqual([['url', LOCAL, ['servers', '2', 'url']]]);
  });

  it('reads `name` as any keyword it has no reading of in the text declared as 3.1', () => {
    const card = cardOf(SHOP_31, 'server:0');
    expect(card.title).toBe(PROD);
    expect(card.url).toBeUndefined();
    expect(said(card.lineFields)).toEqual([['url', PROD, ['servers', '0', 'url']]]);
    expect(said(fieldsOf(SHOP_31, 'server:0'))).toEqual([['name', 'prod', ['servers', '0', 'name']]]);
  });
});

describe('the head card’s servers', () => {
  const listed = (text: string) =>
    buildSpecCard(sourceOf(text), []).sections.flatMap((section) =>
      section.kind === 'links' && section.heading?.kind === 'group' && section.heading.outlineKey === 'servers'
        ? section.links.map((link) => [link.label, link.outlineKey, link.detail ?? null])
        : [],
    );

  it('are each a name that leads to its server: the name it goes by, its URL where it goes by none', () => {
    expect(listed(SHOP_32)).toEqual([
      ['prod', 'server:0', 'Production'],
      ['staging', 'server:1', null],
      [LOCAL, 'server:2', null],
    ]);
  });

  it('are each a URL in the text declared as 3.1', () => {
    expect(listed(SHOP_31).map(([label]) => label)).toEqual([PROD, STAGING, LOCAL]);
  });
});
