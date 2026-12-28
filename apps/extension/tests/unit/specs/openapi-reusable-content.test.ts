/**
 * The content types an OpenAPI 3.2 text keeps as reusable parts — in
 * the sidebar's groups, on the page, on their own cards, and on every
 * card that reads a content type written as a reference to one.
 *
 * Pins the contract: the text's reusable content types are a kind of
 * part, the last of Components' groups, a row each with the type of its
 * schema as its mark and a card that says its schema and its examples,
 * one kind shown at a time, then what refers to it. A content type a
 * holder writes as a reference is read through it and says the part it
 * stands for on its line — where the reference is written, where the
 * holder writes it itself — under a request body, a response, a whole
 * query string and a parameter carried by its name; what is read under
 * it is that part's to change. A reference names a reusable content
 * type there, and a reusable one goes by a name of no set. The same
 * text declared as 3.1 keeps none: no group, no part, no name on a
 * content type's line.
 */

import { openApiNameSetAt, openApiNameSetUnder } from '@openheaders/ui/workbench/components/specs/openapi-open-sets';
import { openApiHeldAt } from '@openheaders/ui/workbench/components/specs/openapi-places';
import { openApiNamedAt, openApiPartUsers } from '@openheaders/ui/workbench/components/specs/openapi-relations';
import { buildSpecCardOf, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import type {
  SpecCard,
  SpecCardHeading,
  SpecCardSection,
} from '@openheaders/ui/workbench/components/specs/spec-card-shapes';
import type { SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { buildSpecPage } from '@openheaders/ui/workbench/components/specs/spec-page';
import { planSpecRename } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { ORDER_MEDIA_31, ORDER_MEDIA_32 } from '../../__fixtures__/openapi-order-media';

const JSON_TYPE = 'application/json';
const FORM = 'application/x-www-form-urlencoded';
const GROUP = 'components:mediaTypes';
const part = (name: string) => `component:mediaTypes:${name}`;
const written = (name: string) => ['components', 'mediaTypes', name];

const LIST = 'operation:/orders:get';
const REPLACE = 'operation:/orders:put';
const FIND = 'operation:/orders/find:get';

function groupsOf(text: string): SpecOutlineNode[] {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the text has no outline');
  return groups;
}

function sourceOf(text: string) {
  return readSpecCardSource(text, 'openapi-3.1', groupsOf(text));
}

function readingOf(text: string) {
  const { document } = sourceOf(text);
  if (document?.format !== 'openapi') throw new Error('the text has no reader');
  return document.reading;
}

function cardOf(text: string, outlineKey: string): SpecCard {
  const card = buildSpecCardOf(sourceOf(text), outlineKey);
  if (card === null) throw new Error(`the text has no part ${outlineKey}`);
  return card;
}

/** Every section a card holds, at any depth: under a section, and under a field's line. */
function everySection(sections: readonly SpecCardSection[]): SpecCardSection[] {
  return sections.flatMap((section) => {
    const under =
      section.kind === 'parts' || section.kind === 'alternatives' || section.kind === 'readings'
        ? section.sections
        : section.kind === 'fields'
          ? section.fields.flatMap((field) => field.sections ?? [])
          : [];
    return [section, ...everySection(under)];
  });
}

const word = (heading: SpecCardHeading | null) =>
  heading === null
    ? null
    : heading.kind === 'label'
      ? heading.label
      : heading.kind === 'names'
        ? heading.names.join(' ')
        : heading.text;

const under = (section: SpecCardSection | undefined) =>
  section !== undefined && (section.kind === 'parts' || section.kind === 'alternatives') ? section.sections : [];

/** The sections of a card that are a content type's entry, by the content type each is under, in the card's order. */
function entriesOf(text: string, outlineKey: string, mediaType: string): SpecCardSection[] {
  return everySection(cardOf(text, outlineKey).sections).filter(
    (section) => section.entry === true && word(section.heading) === mediaType,
  );
}

/** The kinds of thing a reusable content type's card says, one shown at a time, by their headings. */
function kinds(card: SpecCard): Map<string | null, SpecCardSection> {
  const alternatives = card.sections.find((section) => section.kind === 'alternatives');
  return new Map(under(alternatives).map((inner) => [word(inner.heading), inner]));
}

function componentGroups(text: string): [string, string[]][] {
  const components = groupsOf(text).find((group) => group.key === 'components');
  return (components?.children ?? []).map((group) => [group.key, group.children.map((row) => row.key)]);
}

describe('the reusable content types of a 3.2 text, as a kind of part', () => {
  it('are the last of the sidebar’s groups under Components, a row each', () => {
    expect(componentGroups(ORDER_MEDIA_32)).toEqual([
      ['components:schemas', ['schema:Order']],
      ['components:securitySchemes', []],
      ['components:responses', ['component:responses:Listed']],
      [GROUP, ['OrderList', 'OneOrder', 'OrderLines', 'Filter', 'Kept'].map(part)],
    ]);
  });

  it('are parts the reader holds, each written under its name', () => {
    const reading = readingOf(ORDER_MEDIA_32);
    expect(reading.componentsOf('mediaTypes').map(({ name, path }) => [name, path])).toEqual(
      ['OrderList', 'OneOrder', 'OrderLines', 'Filter', 'Kept'].map((name) => [name, written(name)]),
    );
    expect(reading.partAt(written('OrderList'))?.outlineKey).toBe(part('OrderList'));
  });

  it('are a group of the page’s Components, each row marked by the type of its schema and taking another name', () => {
    const page = buildSpecPage(sourceOf(ORDER_MEDIA_32));
    const components = page?.sections.find((section) => section.outlineKey === 'components');
    const group = components?.groups.find((listed) => listed.outlineKey === GROUP);
    expect(components?.groups.filter((listed) => listed.none !== true).map((listed) => listed.outlineKey)).toEqual([
      'components:schemas',
      'components:responses',
      GROUP,
    ]);
    expect(group?.insert).toBeUndefined();
    expect(group?.rows.map((row) => [row.name, row.chip ?? null, row.renames ?? false])).toEqual([
      ['OrderList', 'array', true],
      ['OneOrder', 'object', true],
      ['OrderLines', 'object', true],
      ['Filter', 'object', true],
      ['Kept', 'object', true],
    ]);
    // One written as a reference to another names the part it stands for.
    expect(group?.rows[4].ref).toEqual({ text: 'OneOrder', outlineKey: part('OneOrder') });
    expect(group?.none).toBeUndefined();
  });

  it('stand where the format’s way leads, with the schemas and the examples each says', () => {
    expect(openApiHeldAt(written('OrderList'))).toBe('mediaType');
    expect(openApiHeldAt([...written('OrderList'), 'schema'])).toBe('schema');
    expect(openApiHeldAt([...written('OrderList'), 'schema', 'items'])).toBe('schema');
    expect(openApiHeldAt([...written('OrderLines'), 'itemSchema'])).toBe('schema');
    expect(openApiHeldAt([...written('OrderList'), 'examples', 'two'])).toBe('example');
    expect(openApiHeldAt(['components', 'mediaTypes'])).toBeNull();
  });

  it('go by a name their author chose, of no set, and their references follow another name', () => {
    expect(openApiNameSetAt(written('OrderList'))).toBeNull();
    expect(openApiNameSetUnder(['components', 'mediaTypes'])).toBeNull();
    // The content type a holder is offered in is still one of the set.
    expect(openApiNameSetAt(['components', 'responses', 'Listed', 'content', JSON_TYPE])).toBe('contentType');
    const renamed = planSpecRename(
      ORDER_MEDIA_32,
      'openapi-3.1',
      'yaml',
      ORDER_MEDIA_32.indexOf('    OneOrder:') + 4,
      'Single',
    );
    expect(renamed?.stretches.map((stretch) => stretch.text)).toEqual([
      "'#/components/mediaTypes/Single'",
      "'#/components/mediaTypes/Single'",
      'Single',
      "'#/components/mediaTypes/Single'",
    ]);
  });
});

describe('the card of a reusable content type of a 3.2 text', () => {
  it('says its schema and its examples, one kind shown at a time, then what refers to it', () => {
    const card = cardOf(ORDER_MEDIA_32, part('OrderList'));
    expect(card.chip).toBe('array');
    expect(card.where.map((crumb) => crumb.group ?? crumb.text)).toEqual(['components', GROUP, 'OrderList']);
    expect(card.sections.map(({ kind }) => kind)).toEqual(['alternatives', 'links']);
    expect([...kinds(card).keys()]).toEqual(['schema', 'examples']);
  });

  it('says its schema where the part writes it, with the type in a word', () => {
    const schema = kinds(cardOf(ORDER_MEDIA_32, part('OrderList'))).get('schema');
    expect(schema).toMatchObject({
      kind: 'readings',
      heading: { kind: 'label', label: 'schema' },
      typed: 'array',
      at: [...written('OrderList'), 'schema'],
    });
    expect(schema?.entry).toBeUndefined();
  });

  it('says the examples it gives by name, each written where the part says it, and where one more is written', () => {
    const examples = kinds(cardOf(ORDER_MEDIA_32, part('OrderList'))).get('examples');
    expect(examples?.count).toBe(1);
    const [named] = under(examples);
    expect(named).toMatchObject({ kind: 'alternatives', aside: true, at: [...written('OrderList'), 'examples'] });
    const [two] = under(named);
    expect(two).toMatchObject({
      heading: { kind: 'text', text: 'two' },
      at: [...written('OrderList'), 'examples', 'two', 'dataValue'],
      writtenAt: [...written('OrderList'), 'examples', 'two'],
    });
  });

  it('stands, with no example yet, as the place a page writes a first at', () => {
    const examples = kinds(cardOf(ORDER_MEDIA_32, part('OneOrder'))).get('examples');
    expect(examples?.count).toBeUndefined();
    expect(under(examples)).toEqual([
      expect.objectContaining({ kind: 'alternatives', sections: [], at: [...written('OneOrder'), 'examples'] }),
    ]);
  });

  it('says a schema it names by the part that is, and each item’s as each item’s', () => {
    const one = kinds(cardOf(ORDER_MEDIA_32, part('OneOrder'))).get('schema');
    expect(one).toMatchObject({
      note: 'definedByReference',
      typed: 'object',
      ref: { text: 'Order', outlineKey: 'schema:Order', at: [...written('OneOrder'), 'schema', '$ref'] },
    });
    const lines = kinds(cardOf(ORDER_MEDIA_32, part('OrderLines'))).get('schema');
    expect(lines).toMatchObject({ typed: 'object', each: true, ref: { text: 'Order' } });
    expect(cardOf(ORDER_MEDIA_32, part('OrderLines')).chip).toBe('object');
  });

  it('says what refers to it: an operation, a reusable part, another content type', () => {
    const usedBy = (name: string) => {
      const links = cardOf(ORDER_MEDIA_32, part(name)).sections.find((section) => section.kind === 'links');
      return links?.kind === 'links' ? links.links.map((link) => [link.method ?? null, link.label]) : null;
    };
    expect(usedBy('OrderList')).toEqual([
      ['GET', '/orders'],
      [null, 'Listed'],
    ]);
    expect(usedBy('OneOrder')).toEqual([
      ['GET', '/orders'],
      ['PUT', '/orders'],
      [null, 'Kept'],
    ]);
    expect(usedBy('Kept')).toEqual([]);
    expect(openApiPartUsers(readingOf(ORDER_MEDIA_32), part('Filter'))).toEqual(['GET /orders/find']);
  });

  it('reads one written as a reference through it, names the part it stands for, and says no place of its own', () => {
    const card = cardOf(ORDER_MEDIA_32, part('Kept'));
    expect(card.ref).toEqual({ text: 'OneOrder', outlineKey: part('OneOrder') });
    expect(card.chip).toBe('object');
    const schema = kinds(card).get('schema');
    expect(schema).toMatchObject({ typed: 'object', ref: { text: 'Order', outlineKey: 'schema:Order' } });
    expect(schema?.ref?.at).toBeUndefined();
    // The other part's examples are that part's to give: no place for a first here.
    expect(kinds(card).has('examples')).toBe(false);
  });
});

describe('a content type of a 3.2 text written as a reference to a reusable one', () => {
  it('says the part it stands for on its line under a response, where the reference is written, and reads through it', () => {
    const [schema, examples] = entriesOf(ORDER_MEDIA_32, LIST, JSON_TYPE);
    const at = ['paths', '/orders', 'get', 'responses', '200', 'content', JSON_TYPE];
    expect(schema).toMatchObject({
      kind: 'parts',
      typed: 'array',
      headingAt: at,
      ref: { text: 'OrderList', outlineKey: part('OrderList'), at: [...at, '$ref'] },
    });
    // Its schema stands under its line, and is the reusable part's to change: it says no place.
    const [read] = under(schema);
    expect(under(schema)).toHaveLength(1);
    expect(read).toMatchObject({ kind: 'readings', heading: null, typed: 'array' });
    expect(read.kind === 'readings' ? (read.at ?? null) : undefined).toBeNull();
    // It stands among the examples by the one the part gives, named there too.
    expect(examples).toMatchObject({ kind: 'parts', ref: { text: 'OrderList', outlineKey: part('OrderList') } });
    const two = everySection(under(examples)).find(({ heading }) => word(heading) === 'two');
    expect(two?.kind === 'lines' ? (two.at ?? null) : undefined).toBeNull();
  });

  it('says each item’s type as each item’s through the reference', () => {
    const [lines] = entriesOf(ORDER_MEDIA_32, LIST, 'application/jsonl');
    expect(lines).toMatchObject({ typed: 'object', each: true, ref: { text: 'OrderLines' } });
  });

  it('says so under a request body, beside a content type written in place that names none', () => {
    const [named] = entriesOf(ORDER_MEDIA_32, REPLACE, JSON_TYPE);
    const [plain] = entriesOf(ORDER_MEDIA_32, REPLACE, 'text/plain');
    expect(named).toMatchObject({
      typed: 'object',
      ref: {
        text: 'OneOrder',
        outlineKey: part('OneOrder'),
        at: ['paths', '/orders', 'put', 'requestBody', 'content', JSON_TYPE, '$ref'],
      },
    });
    // The schema the reusable part names is said under the line, by its own name.
    expect(under(named)).toEqual([
      expect.objectContaining({
        heading: null,
        note: 'definedByReference',
        ref: { text: 'Order', outlineKey: 'schema:Order' },
      }),
    ]);
    expect(plain.ref).toBeUndefined();
    expect(plain).toMatchObject({ kind: 'readings', typed: 'string' });
  });

  it('says so under a parameter that is the whole query string', () => {
    const [form] = entriesOf(ORDER_MEDIA_32, FIND, FORM);
    expect(form).toMatchObject({
      typed: 'object',
      ref: {
        text: 'Filter',
        outlineKey: part('Filter'),
        at: ['paths', '/orders/find', 'get', 'parameters', '0', 'content', FORM, '$ref'],
      },
    });
  });

  it('gives a parameter carried by its name the type of the schema the reusable part says', () => {
    const parameters = cardOf(ORDER_MEDIA_32, LIST).sections.find((section) => word(section.heading) === 'parameters');
    const [like] = parameters?.kind === 'fields' ? parameters.fields : [];
    expect(like.name).toBe('like');
    expect(like.type).toEqual([{ text: 'Order', outlineKey: 'schema:Order' }]);
  });

  it('names a reference that leads to none as it is written, with nowhere to lead', () => {
    const [gone] = entriesOf(ORDER_MEDIA_32, FIND, JSON_TYPE);
    expect(gone.ref).toEqual({
      text: 'Gone',
      at: ['paths', '/orders/find', 'get', 'responses', '200', 'content', JSON_TYPE, '$ref'],
    });
    expect(gone.typed).toBeUndefined();
  });

  it('names a reusable content type, every one the text keeps offered in its place', () => {
    const reading = readingOf(ORDER_MEDIA_32);
    const offered = (at: string[]) => openApiNamedAt(reading, at)?.map((named) => [named.name, named.said]);
    expect(offered(['paths', '/orders', 'put', 'requestBody', 'content', JSON_TYPE, '$ref'])).toEqual([
      ['OrderList', false],
      ['OneOrder', true],
      ['OrderLines', false],
      ['Filter', false],
      ['Kept', false],
    ]);
    // A reusable content type that stands for another names any but itself.
    expect(offered([...written('Kept'), '$ref'])).toEqual([
      ['OrderList', false],
      ['OneOrder', true],
      ['OrderLines', false],
      ['Filter', false],
    ]);
  });
});

describe('the same text declared as 3.1', () => {
  it('keeps no content type as a reusable part: no group, no part, no row', () => {
    expect(componentGroups(ORDER_MEDIA_31).map(([key]) => key)).toEqual([
      'components:schemas',
      'components:securitySchemes',
      'components:responses',
    ]);
    const reading = readingOf(ORDER_MEDIA_31);
    expect(reading.componentsOf('mediaTypes')).toEqual([]);
    expect(reading.partAt(written('OrderList'))).toBeUndefined();
    const page = buildSpecPage(sourceOf(ORDER_MEDIA_31));
    const components = page?.sections.find((section) => section.outlineKey === 'components');
    expect(components?.groups.filter((listed) => listed.none !== true).map((listed) => listed.outlineKey)).toEqual([
      'components:schemas',
      'components:responses',
    ]);
    expect(buildSpecCardOf(sourceOf(ORDER_MEDIA_31), part('OrderList'))).toBeNull();
  });

  it('says no part on a content type’s line, and names none by what stands under one', () => {
    for (const outlineKey of [LIST, FIND]) {
      for (const entry of entriesOf(ORDER_MEDIA_31, outlineKey, JSON_TYPE)) expect(entry.ref).toBeUndefined();
    }
    // The one name on a content type's line is its schema's, as before: the schema is a part of this text.
    expect(entriesOf(ORDER_MEDIA_31, REPLACE, JSON_TYPE).map((entry) => [entry.kind, entry.ref])).toEqual([
      ['lines', { text: 'Order', outlineKey: 'schema:Order' }],
    ]);
    const reading = readingOf(ORDER_MEDIA_31);
    expect(
      openApiNamedAt(reading, ['paths', '/orders', 'put', 'requestBody', 'content', JSON_TYPE, '$ref']),
    ).toBeNull();
  });
});
