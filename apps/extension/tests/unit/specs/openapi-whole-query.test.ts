/**
 * The parameters of an OpenAPI 3.2 text that are the whole query string
 * of a call — on every card that reads a parameter, and in what a page
 * offers to write of one.
 *
 * Pins the contract: such a parameter is no line of its part's
 * parameters. It stands after them and before the headers, under a
 * heading of its own, the name it goes by its mark, with its
 * description and its own plain facts, then what a body has: its schema
 * and its examples under its content type, one kind shown at a time,
 * each written where the parameter says it. The format has it say one
 * content type, so a page is offered no second. The examples it gives
 * itself stand after its content type's. One its path item shares is
 * said as shared and names no place; an operation that says one of its
 * own takes none from its path item. A reusable one's card reads its
 * content the same way. A page offers it neither a schema of its own
 * nor how its value is written out. The same text declared as 3.1 reads
 * each as a parameter of its list, carried in a place the card has no
 * word for.
 */

import { openApiLackedFields } from '@openheaders/ui/workbench/components/specs/openapi-fields';
import { buildSpecCardOf, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import type {
  SpecCard,
  SpecCardHeading,
  SpecCardSection,
} from '@openheaders/ui/workbench/components/specs/spec-card-shapes';
import { planSpecField } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { ORDER_QUERIES_31, ORDER_QUERIES_32 } from '../../__fixtures__/openapi-order-queries';

const FORM = 'application/x-www-form-urlencoded';
const FILTER = ['paths', '/orders', 'get', 'parameters', '1'];
const LEVEL = ['paths', '/orders/search', 'post', 'parameters', '0'];
const RAW = ['components', 'parameters', 'Raw'];

const FIND = 'operation:/orders:get';
const SEARCH = 'operation:/orders/search:get';
const BY_LEVEL = 'operation:/orders/search:post';
const RAW_PART = 'component:parameters:Raw';

function sourceOf(text: string) {
  const groups = buildSpecOutlineGroups(text, 'openapi-3.1');
  if (groups === null) throw new Error('the text has no outline');
  return readSpecCardSource(text, 'openapi-3.1', groups);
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

const names = (section: SpecCardSection | undefined) =>
  section?.kind === 'fields' ? section.fields.map((field) => field.name) : null;

/** The sections a card says a whole query string under, in the card's order. */
function queryStrings(text: string, outlineKey: string): SpecCardSection[] {
  return cardOf(text, outlineKey).sections.filter((section) => word(section.heading) === 'queryString');
}

function queryString(text: string, outlineKey: string): SpecCardSection {
  const [section] = queryStrings(text, outlineKey);
  if (section === undefined) throw new Error(`the card of ${outlineKey} says no whole query string`);
  return section;
}

/** What a whole query string says by content type: the kinds of thing shown one at a time, by their headings. */
function kinds(section: SpecCardSection): Map<string | null, SpecCardSection> {
  const alternatives = under(section).find((inner) => inner.kind === 'alternatives');
  return new Map(under(alternatives).map((inner) => [word(inner.heading), inner]));
}

/** Every field a card lists by a name, with where a call carries it. */
function listed(text: string, outlineKey: string) {
  return cardOf(text, outlineKey).sections.flatMap((section) =>
    section.kind === 'fields' && section.keywords !== true
      ? section.fields.map((field) => [word(section.heading), field.name, field.place ?? null])
      : [],
  );
}

/** What a page offers to write under a part: the keywords it can say and does not. */
function lacked(text: string, at: string[]): string[] {
  const { document } = sourceOf(text);
  if (document?.format !== 'openapi') throw new Error('the text has no reader');
  return openApiLackedFields(document.reading, at).map((field) => field.keyword);
}

describe('a parameter of a 3.2 text that is the whole query string', () => {
  it('stands under a heading of its own, after the parameters and before the headers', () => {
    const headings = cardOf(ORDER_QUERIES_32, FIND).sections.map(({ heading }) => word(heading));
    const at = (heading: string) => headings.indexOf(heading);
    expect(at('queryString')).toBeGreaterThan(at('parameters'));
    expect(at('headerParameters')).toBeGreaterThan(at('queryString'));
    // It is no name and value of the list: the header alone is listed.
    expect(listed(ORDER_QUERIES_32, FIND)).toEqual([['headerParameters', 'X-Trace', null]]);
  });

  it('says the name it goes by as its mark, its description where it is written, and its own plain facts', () => {
    const section = queryString(ORDER_QUERIES_32, FIND);
    expect(section).toMatchObject({
      kind: 'parts',
      chips: ['filter'],
      description: 'Which orders to find',
      descriptionAt: [...FILTER, 'description'],
    });
    const [facts] = under(section);
    expect(facts).toMatchObject({ kind: 'fields', keywords: true, heading: null });
    expect(names(facts)).toEqual(['required']);
    expect(under(section).map(({ kind }) => kind)).toEqual(['fields', 'alternatives']);
  });

  it('says its schema under its content type, as a body does, written where the parameter says it', () => {
    const schema = kinds(queryString(ORDER_QUERIES_32, FIND)).get('schema');
    const [form] = under(schema);
    expect(under(schema)).toHaveLength(1);
    expect(form).toMatchObject({
      kind: 'readings',
      heading: { kind: 'text', text: FORM },
      entry: true,
      typed: 'object',
      headingAt: [...FILTER, 'content', FORM],
      at: [...FILTER, 'content', FORM, 'schema'],
    });
    expect(form.kind === 'readings' ? form.sections.map(names) : null).toEqual([['status', 'since']]);
  });

  it('is offered no second content type: the format has it say one', () => {
    const schema = kinds(queryString(ORDER_QUERIES_32, FIND)).get('schema');
    expect(schema?.kind === 'parts' ? (schema.at ?? null) : undefined).toBeNull();
  });

  it('says its content type’s examples both ways, each written where the example says it', () => {
    const examples = kinds(queryString(ORDER_QUERIES_32, FIND)).get('examples');
    expect(examples?.count).toBe(1);
    const paidToday = everySection(under(examples)).find(({ heading }) => word(heading) === 'paidToday');
    expect(under(paidToday).map((box) => [word(box.heading), box.kind === 'lines' ? box.text : null])).toEqual([
      ['data', JSON.stringify({ status: 'paid', since: '2026-12-14' }, null, 2)],
      ['asSent', 'status=paid&since=2026-12-14'],
    ]);
    expect(under(paidToday).map((box) => (box.kind === 'lines' ? box.at : null))).toEqual([
      [...FILTER, 'content', FORM, 'examples', 'paidToday', 'dataValue'],
      [...FILTER, 'content', FORM, 'examples', 'paidToday', 'serializedValue'],
    ]);
  });

  it('says the examples it gives itself after its content type’s, with no name for a mark where it goes by none', () => {
    const section = queryString(ORDER_QUERIES_32, BY_LEVEL);
    expect(section.chips).toEqual([]);
    const examples = kinds(section).get('examples');
    expect(examples?.count).toBe(1);
    // Its content type gives none, and is no second place for a first: the parameter's own list takes one more.
    expect(under(examples).map(({ kind, heading }) => [kind, word(heading)])).toEqual([['alternatives', null]]);
    expect(under(examples)[0]).toMatchObject({ aside: true, at: [...LEVEL, 'examples'] });
    const loud = everySection(under(examples)).find(({ heading }) => word(heading) === 'loud');
    expect(under(loud).map((box) => (box.kind === 'lines' ? box.at : null))).toEqual([
      [...LEVEL, 'examples', 'loud', 'dataValue'],
      [...LEVEL, 'examples', 'loud', 'serializedValue'],
    ]);
  });
});

describe('the whole query string a path item of a 3.2 text shares', () => {
  it('is said as shared, by the reusable part it stands for, and names no place', () => {
    const section = queryString(ORDER_QUERIES_32, SEARCH);
    expect(section).toMatchObject({
      note: 'sharedParameters',
      chips: ['raw'],
      ref: { text: 'Raw', outlineKey: RAW_PART },
    });
    expect(section.ref?.at).toBeUndefined();
    const [json] = under(kinds(section).get('schema'));
    expect(json).toMatchObject({ heading: { kind: 'text', text: 'application/json' }, typed: 'object' });
    expect(json.headingAt).toBeUndefined();
    // The operation's own named parameter stays a line of its list.
    expect(listed(ORDER_QUERIES_32, SEARCH)).toEqual([['parameters', 'q', 'query']]);
  });

  it('is not taken by an operation that says one of its own: a call has one', () => {
    const sections = queryStrings(ORDER_QUERIES_32, BY_LEVEL);
    expect(sections).toHaveLength(1);
    expect(sections[0].note).toBeUndefined();
  });
});

describe('the card of a reusable parameter of a 3.2 text that is the whole query string', () => {
  it('says its place as its mark, and its schema under its content type', () => {
    const card = cardOf(ORDER_QUERIES_32, RAW_PART);
    expect(card.chip).toBe('querystring');
    expect(card.deprecated).toBe(true);
    expect(card.sections.map(({ kind }) => kind)).toEqual(['fields', 'alternatives', 'links']);
    expect(names(card.sections[0])).toEqual(['name']);
    const [schema] = under(card.sections[1]);
    expect(word(schema.heading)).toBe('schema');
    expect(under(schema)[0]).toMatchObject({
      heading: { kind: 'text', text: 'application/json' },
      typed: 'object',
      headingAt: [...RAW, 'content', 'application/json'],
    });
  });
});

describe('what a page offers a whole query string of a 3.2 text', () => {
  it('is neither a schema of its own nor how its value is written out', () => {
    expect(lacked(ORDER_QUERIES_32, FILTER)).toEqual(['example']);
    expect(lacked(ORDER_QUERIES_32, RAW)).toEqual(['description', 'required', 'example']);
    // One that gives examples by name takes the one with no name no more, as any parameter.
    expect(lacked(ORDER_QUERIES_32, LEVEL)).toEqual(['description']);
    for (const keyword of ['explode', 'style', 'schema']) {
      expect(planSpecField(ORDER_QUERIES_32, 'openapi-3.1', 'yaml', { path: RAW, keyword })).toBeNull();
    }
    expect(planSpecField(ORDER_QUERIES_32, 'openapi-3.1', 'yaml', { path: FILTER, keyword: 'explode' })).toBeNull();
  });
});

describe('the same parameters in the text declared as 3.1', () => {
  it('are each a line of the list, carried in a place the card has no word for', () => {
    expect(queryStrings(ORDER_QUERIES_31, FIND)).toEqual([]);
    expect(listed(ORDER_QUERIES_31, FIND)).toEqual([
      ['parameters', 'filter', 'querystring'],
      ['headerParameters', 'X-Trace', null],
    ]);
    expect(listed(ORDER_QUERIES_31, SEARCH)).toEqual([
      ['parameters', 'q', 'query'],
      ['parameters', 'raw', 'querystring'],
    ]);
    expect(queryStrings(ORDER_QUERIES_31, BY_LEVEL)).toEqual([]);
  });

  it('are offered what any parameter is, and a reusable one’s card reads its content as written', () => {
    expect(lacked(ORDER_QUERIES_31, FILTER)).toEqual(['explode', 'example']);
    expect(lacked(ORDER_QUERIES_31, RAW)).toEqual(['description', 'required', 'explode', 'schema', 'example']);
    expect(cardOf(ORDER_QUERIES_31, RAW_PART).sections.map(({ kind }) => kind)).toEqual(['fields', 'lines', 'links']);
  });
});
