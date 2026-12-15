/**
 * The bodies of an OpenAPI 3.2 text that are sequences of items — on
 * every card that reads a content type, and in what a page writes of
 * one.
 *
 * Pins the contract: a content type that says each item's schema alone
 * reads it in the box a body's schema has, under its own name, with the
 * type said to be each item's; one that says the whole body's too reads
 * each item's under it, under a heading of its own, and goes by the
 * whole body's type; so does one whose items have no type in a word,
 * which says no type. Each item's schema is a schema everywhere: a name
 * that leads to the reusable one it names, written where the content
 * type says it, a place a page names another at, shares and writes
 * fields under, and what refers to a reusable schema. The same text
 * declared as 3.1 reads its content types' whole body's schema alone,
 * and `itemSchema` as any keyword it has no reading of.
 */

import { openApiLackedFields } from '@openheaders/ui/workbench/components/specs/openapi-fields';
import { buildSpecCardOf, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import type {
  SpecCard,
  SpecCardHeading,
  SpecCardSection,
} from '@openheaders/ui/workbench/components/specs/spec-card-shapes';
import { planSpecShared } from '@openheaders/ui/workbench/components/specs/spec-part-shared';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { ORDER_STREAMS_31, ORDER_STREAMS_32 } from '../../__fixtures__/openapi-order-streams';

const STREAM = ['paths', '/orders/stream', 'get', 'responses', '200', 'content'];
const IMPORT = ['paths', '/orders/import', 'post', 'requestBody', 'content'];

const FOLLOW = 'operation:/orders/stream:get';
const IMPORT_ORDERS = 'operation:/orders/import:post';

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

/** The sections a card reads under a content type's name, in the card's order: its schema first, then its examples. */
function contentTypes(text: string, outlineKey: string, mediaType: string): SpecCardSection[] {
  return everySection(cardOf(text, outlineKey).sections).filter(
    (section) => section.entry === true && word(section.heading) === mediaType,
  );
}

/** The schema a card reads under a content type's name. */
function schemaUnder(text: string, outlineKey: string, mediaType: string): SpecCardSection {
  const [schema] = contentTypes(text, outlineKey, mediaType);
  if (schema === undefined) throw new Error(`the card reads no content type ${mediaType}`);
  return schema;
}

/** What a content type's line says beside its name: its schema's type, and whether that is each item's. */
const line = ({ typed, each }: SpecCardSection) => ({ typed: typed ?? null, each: each === true });

const under = (section: SpecCardSection) =>
  section.kind === 'parts' || section.kind === 'readings' ? section.sections : [];

const names = (section: SpecCardSection) =>
  section.kind === 'fields' ? section.fields.map((field) => field.name) : null;

/** What a page offers to write under a part: the keywords it can say and does not. */
function lacked(text: string, at: string[]): string[] {
  const { document } = sourceOf(text);
  if (document?.format !== 'openapi') throw new Error('the text has no reader');
  return openApiLackedFields(document.reading, at).map((field) => field.keyword);
}

describe('a content type of a 3.2 text that says each item’s schema alone', () => {
  it('reads a schema it names in the box a body’s schema has, its type said to be each item’s', () => {
    const events = schemaUnder(ORDER_STREAMS_32, FOLLOW, 'text/event-stream');
    expect(line(events)).toEqual({ typed: 'object', each: true });
    expect(events).toMatchObject({
      kind: 'lines',
      code: 'json',
      note: 'definedByReference',
      ref: {
        text: 'OrderEvent',
        outlineKey: 'schema:OrderEvent',
        // The reference is the content type's own to write: a page names another schema there.
        at: [...STREAM, 'text/event-stream', 'itemSchema', '$ref'],
      },
      headingAt: [...STREAM, 'text/event-stream'],
    });
    const schema = JSON.parse(events.kind === 'lines' ? events.text : 'null');
    expect(Object.keys(schema.properties)).toEqual(['event', 'data']);
  });

  it('reads one written in place two ways, as a body’s is, and says where a page shares it', () => {
    const log = schemaUnder(ORDER_STREAMS_32, FOLLOW, 'application/x-ndjson');
    expect(line(log)).toEqual({ typed: 'object', each: true });
    expect(log).toMatchObject({ kind: 'readings', at: [...STREAM, 'application/x-ndjson', 'itemSchema'] });
    expect(under(log).map(names)).toEqual([['level', 'message']]);
  });

  it('says the same on the content type’s line among the examples', () => {
    const [schema, examples] = contentTypes(ORDER_STREAMS_32, FOLLOW, 'application/jsonl');
    expect(line(schema)).toEqual({ typed: 'object', each: true });
    expect(line(examples)).toEqual({ typed: 'object', each: true });
  });

  it('reads the same in a request’s body', () => {
    const sent = schemaUnder(ORDER_STREAMS_32, IMPORT_ORDERS, 'application/jsonl');
    expect(line(sent)).toEqual({ typed: 'object', each: true });
    expect(sent).toMatchObject({
      kind: 'lines',
      ref: { text: 'Order', at: [...IMPORT, 'application/jsonl', 'itemSchema', '$ref'] },
    });
  });

  it('reads nothing of `itemSchema` as lines of the file', () => {
    const headings = everySection(cardOf(ORDER_STREAMS_32, FOLLOW).sections).map(({ heading }) => word(heading));
    expect(headings).not.toContain('itemSchema');
  });
});

describe('a content type of a 3.2 text that says the whole body’s schema and each item’s', () => {
  it('goes by the whole body’s type, and reads each item’s under it, under a heading of its own', () => {
    const records = schemaUnder(ORDER_STREAMS_32, FOLLOW, 'application/json-seq');
    expect(line(records)).toEqual({ typed: 'array', each: false });
    expect(records.kind).toBe('parts');
    const [whole, item] = under(records);
    expect(under(records)).toHaveLength(2);
    expect(whole).toMatchObject({
      heading: null,
      kind: 'readings',
      at: [...STREAM, 'application/json-seq', 'schema'],
    });
    expect(item).toMatchObject({
      heading: { kind: 'label', label: 'eachItem' },
      kind: 'lines',
      note: 'definedByReference',
      ref: { text: 'Order', at: [...STREAM, 'application/json-seq', 'itemSchema', '$ref'] },
    });
  });
});

describe('a content type of a 3.2 text whose items have no type in a word', () => {
  it('says no type, and reads each item’s schema under the heading it has', () => {
    const shapes = schemaUnder(ORDER_STREAMS_32, FOLLOW, 'application/geo+json-seq');
    expect(line(shapes)).toEqual({ typed: null, each: false });
    expect(under(shapes).map(({ heading, kind }) => [word(heading), kind])).toEqual([['eachItem', 'readings']]);
  });
});

describe('each item’s schema of a 3.2 text, as the schema it is', () => {
  it('is what refers to the reusable schema it names', () => {
    const usedBy = cardOf(ORDER_STREAMS_32, 'schema:OrderEvent').sections.at(-1);
    expect(usedBy?.kind === 'links' ? usedBy.links.map((link) => link.outlineKey) : null).toEqual([FOLLOW]);
  });

  it('takes from a page what a schema of its type takes', () => {
    // An object says its description; its properties are each added by a name.
    expect(lacked(ORDER_STREAMS_32, [...STREAM, 'application/x-ndjson', 'itemSchema'])).toEqual(['description']);
    expect(
      lacked(ORDER_STREAMS_32, [...STREAM, 'application/x-ndjson', 'itemSchema', 'properties', 'level']),
    ).toContain('minimum');
  });

  it('is written as a reference to a reusable schema where a page shares it, under its own keyword', () => {
    const sharing = planSpecShared(ORDER_STREAMS_32, 'openapi-3.1', 'yaml', {
      path: [...STREAM, 'application/x-ndjson', 'itemSchema'],
      name: 'Order',
      made: false,
    });
    if (sharing === null) throw new Error('the text takes no reference there');
    const [{ offset, end, text }] = sharing.stretches;
    expect(sharing.stretches).toHaveLength(1);
    expect(ORDER_STREAMS_32.slice(0, offset) + text + ORDER_STREAMS_32.slice(end)).toBe(
      ORDER_STREAMS_32.replace(
        '              itemSchema:\n                type: object\n                properties:\n                  level:\n                    type: integer\n                  message:\n                    type: string\n',
        "              itemSchema:\n                $ref: '#/components/schemas/Order'\n",
      ),
    );
  });
});

describe('the same content types in the text declared as 3.1', () => {
  const sections = everySection(cardOf(ORDER_STREAMS_31, FOLLOW).sections);

  it('say no type and no item: `itemSchema` is no keyword of theirs', () => {
    for (const type of ['text/event-stream', 'application/jsonl', 'application/x-ndjson', 'application/geo+json-seq']) {
      expect(line(schemaUnder(ORDER_STREAMS_31, FOLLOW, type))).toEqual({ typed: null, each: false });
    }
    expect(sections.some(({ heading }) => word(heading) === 'eachItem')).toBe(false);
    expect(sections.some(({ each }) => each === true)).toBe(false);
  });

  it('read one written in place as lines of the file, and the whole body’s schema as ever', () => {
    const log = schemaUnder(ORDER_STREAMS_31, FOLLOW, 'application/x-ndjson');
    expect(under(log).map(({ heading, kind }) => [word(heading), kind])).toEqual([
      [null, 'fields'],
      ['itemSchema', 'lines'],
    ]);
    const records = schemaUnder(ORDER_STREAMS_31, FOLLOW, 'application/json-seq');
    expect(line(records)).toEqual({ typed: 'array', each: false });
    expect(records).toMatchObject({ kind: 'readings', at: [...STREAM, 'application/json-seq', 'schema'] });
  });
});
