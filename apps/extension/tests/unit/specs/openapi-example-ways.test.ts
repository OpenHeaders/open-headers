/**
 * The examples of an OpenAPI 3.2 text that say their value as data and
 * as a call carries it — on every card that reads an example, and in
 * what a page writes of one.
 *
 * Pins the contract: an example that says its data under `dataValue`
 * reads as the JSON it is, in the box an example has, written where the
 * example says it; one that says what a call carries too reads as the
 * two, its data over the text that is sent, each an entry under its own
 * label and each written where the example says it; one that says what
 * is sent alone reads as that text, line for line. It is one reading
 * for a content type's example, a parameter's and a reusable one; one
 * named by a reference says no place. A page writes the data anew
 * whole and what is sent as a text, and offers `value` to no example
 * that says its value already. The same text declared as 3.1 reads
 * `value` alone, and the two keywords as any it has no reading of.
 */

import { openApiLackedFields } from '@openheaders/ui/workbench/components/specs/openapi-fields';
import { buildSpecCardOf, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import type {
  SpecCard,
  SpecCardHeading,
  SpecCardSection,
} from '@openheaders/ui/workbench/components/specs/spec-card-shapes';
import { planSpecData, planSpecValue } from '@openheaders/ui/workbench/components/specs/spec-part-edits';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { describe, expect, it } from 'vitest';
import { ORDERS_31, ORDERS_32 } from '../../__fixtures__/openapi-orders';

const BODY = ['paths', '/orders', 'post', 'requestBody', 'content', 'application/json', 'examples'];
const CSV = ['paths', '/orders', 'get', 'responses', '200', 'content', 'text/csv', 'examples'];
const PAID = ['paths', '/orders', 'get', 'parameters', '0', 'examples'];
const BIG = ['components', 'examples', 'BigOrder'];

const PLACE_ORDER = 'operation:/orders:post';
const LIST_ORDERS = 'operation:/orders:get';
const BIG_ORDER = 'component:examples:BigOrder';

const json = (value: unknown) => JSON.stringify(value, null, 2);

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

/** The example a card reads under a name. */
function example(text: string, outlineKey: string, name: string): SpecCardSection {
  const found = everySection(cardOf(text, outlineKey).sections).find(
    ({ heading }) => heading?.kind === 'text' && heading.text === name,
  );
  if (found === undefined) throw new Error(`the card reads no example ${name}`);
  return found;
}

const word = (heading: SpecCardHeading | null) =>
  heading === null
    ? null
    : heading.kind === 'label'
      ? heading.label
      : heading.kind === 'names'
        ? heading.names.join(' ')
        : heading.text;

/** A box a value is read in: its heading, what it reads the value as, the value, and where a page writes it. */
function box(section: SpecCardSection) {
  if (section.kind !== 'lines') throw new Error(`a ${section.kind} is no box`);
  return { under: word(section.heading), reads: section.code, text: section.text, at: section.at ?? null };
}

/** The two boxes of an example that says its value both ways. */
function boxes(section: SpecCardSection) {
  if (section.kind !== 'parts') throw new Error(`a ${section.kind} holds no boxes`);
  return section.sections.map((inner) => ({ ...box(inner), entry: inner.entry === true }));
}

const names = (section: SpecCardSection) =>
  section.kind === 'fields' ? section.fields.map((field) => field.name) : null;

/** What a page offers to write under a part: the keywords it can say and does not. */
function lacked(text: string, at: string[]): string[] {
  const { document } = sourceOf(text);
  if (document?.format !== 'openapi') throw new Error('the text has no reader');
  return openApiLackedFields(document.reading, at).map((field) => field.keyword);
}

describe('an example a content type of a 3.2 text gives by name', () => {
  it('reads its data as the JSON it is, written where the example says it', () => {
    const small = example(ORDERS_32, PLACE_ORDER, 'small');
    expect(box(small)).toEqual({
      under: 'small',
      reads: 'json',
      text: json({ id: 'o-1', total: 12.5 }),
      at: [...BODY, 'small', 'dataValue'],
    });
    expect(small.summary).toBe('A small order');
    expect(small.writtenAt).toEqual([...BODY, 'small']);
  });

  it('reads one that says both ways as the two, its data over what is sent, each under its own label', () => {
    const asSent = example(ORDERS_32, PLACE_ORDER, 'asSent');
    expect(boxes(asSent)).toEqual([
      {
        under: 'data',
        reads: 'json',
        text: json({ id: 'o-2', total: 40 }),
        at: [...BODY, 'asSent', 'dataValue'],
        entry: true,
      },
      {
        under: 'asSent',
        reads: 'text',
        text: '{"id":"o-2","total":40}',
        at: [...BODY, 'asSent', 'serializedValue'],
        entry: true,
      },
    ]);
    // What takes the example out stands in its first box's corner.
    expect(asSent.kind === 'parts' ? asSent.sections.map((inner) => inner.writtenAt ?? null) : []).toEqual([
      [...BODY, 'asSent'],
      null,
    ]);
  });

  it('reads one that says what is sent alone as that text, line for line', () => {
    const twoRows = example(ORDERS_32, LIST_ORDERS, 'twoRows');
    expect(box(twoRows)).toEqual({
      under: 'twoRows',
      reads: 'text',
      text: 'id,total\no-1,12.5\no-2,40\n',
      at: [...CSV, 'twoRows', 'serializedValue'],
    });
    expect(twoRows.summary).toBe('Two orders');
  });

  it('reads `value` as it ever did', () => {
    expect(box(example(ORDERS_32, PLACE_ORDER, 'old'))).toEqual({
      under: 'old',
      reads: 'json',
      text: json({ id: 'o-3', total: 1 }),
      at: [...BODY, 'old', 'value'],
    });
  });

  it('reads one named by a reference the same way, with no place: it is the reusable part’s to change', () => {
    const shared = example(ORDERS_32, PLACE_ORDER, 'shared');
    expect(shared.note).toBe('definedByReference');
    expect(shared.ref?.text).toBe('BigOrder');
    expect(boxes(shared).map(({ under, reads, at }) => [under, reads, at])).toEqual([
      ['data', 'json', null],
      ['asSent', 'text', null],
    ]);
  });
});

describe('an example a parameter of a 3.2 text gives by name', () => {
  it('reads both ways as a content type’s does', () => {
    expect(boxes(example(ORDERS_32, LIST_ORDERS, 'yes'))).toEqual([
      { under: 'data', reads: 'json', text: 'true', at: [...PAID, 'yes', 'dataValue'], entry: true },
      { under: 'asSent', reads: 'text', text: 'paid=true', at: [...PAID, 'yes', 'serializedValue'], entry: true },
    ]);
    expect(boxes(example(ORDERS_32, LIST_ORDERS, 'no')).map(({ text }) => text)).toEqual(['false', 'paid=false']);
  });
});

describe('the card of a reusable example of a 3.2 text', () => {
  it('reads both ways under the heading an example has, each written where the part says it', () => {
    const card = cardOf(ORDERS_32, BIG_ORDER);
    const [facts, said, usedBy] = card.sections;
    expect(names(facts)).toEqual(['summary']);
    expect(word(said.heading)).toBe('example');
    expect(boxes(said)).toEqual([
      { under: 'data', reads: 'json', text: json({ id: 'o-9', total: 900 }), at: [...BIG, 'dataValue'], entry: true },
      {
        under: 'asSent',
        reads: 'text',
        text: '{"id":"o-9","total":900}',
        at: [...BIG, 'serializedValue'],
        entry: true,
      },
    ]);
    expect(usedBy.kind).toBe('links');
    expect(card.sections).toHaveLength(3);
  });
});

describe('what a page writes of an example of a 3.2 text', () => {
  it('is its data anew whole, under the keyword the example says it by', () => {
    const plan = planSpecData(ORDERS_32, 'openapi-3.1', 'yaml', {
      path: [...BODY, 'small', 'dataValue'],
      json: '{"id":"o-7"}',
    });
    if (plan === null) throw new Error('the text takes no data there');
    const written = ORDERS_32.slice(0, plan.plan.offset) + plan.plan.text + ORDERS_32.slice(plan.plan.end);
    expect(written).toBe(
      ORDERS_32.replace(
        '                dataValue:\n                  id: o-1\n                  total: 12.5\n',
        '                dataValue:\n                  id: o-7\n',
      ),
    );
    expect(written).not.toBe(ORDERS_32);
  });

  it('is what a call carries as a text, its lines kept as the block they are', () => {
    const plan = planSpecValue(ORDERS_32, 'openapi-3.1', 'yaml', {
      path: [...CSV, 'twoRows', 'serializedValue'],
      text: 'id,total\no-5,3',
      lines: true,
    });
    if (plan === null) throw new Error('the text takes no text there');
    const written = ORDERS_32.slice(0, plan.offset) + plan.text + ORDERS_32.slice(plan.end);
    expect(written).toBe(
      ORDERS_32.replace('                    o-1,12.5\n                    o-2,40\n', '                    o-5,3\n'),
    );
    expect(written).not.toBe(ORDERS_32);
  });

  it('offers `value` to no reusable example that says its value another way', () => {
    expect(lacked(ORDERS_32, BIG)).toEqual(['description']);
  });
});

describe('the same examples in the text declared as 3.1', () => {
  it('read `value` alone, and the two keywords as any the card has no reading of', () => {
    expect(names(example(ORDERS_31, PLACE_ORDER, 'small'))).toEqual(['dataValue']);
    expect(names(example(ORDERS_31, PLACE_ORDER, 'asSent'))).toEqual(['dataValue', 'serializedValue']);
    expect(names(example(ORDERS_31, LIST_ORDERS, 'twoRows'))).toEqual(['serializedValue']);
    expect(box(example(ORDERS_31, PLACE_ORDER, 'old')).at).toEqual([...BODY, 'old', 'value']);
  });

  it('are a reusable example that says no value: its card lists the keywords, and a page offers `value`', () => {
    const card = cardOf(ORDERS_31, BIG_ORDER);
    expect(names(card.sections[0])).toEqual(['summary', 'dataValue', 'serializedValue']);
    expect(card.sections.map((section) => section.kind)).toEqual(['fields', 'links']);
    expect(lacked(ORDERS_31, BIG)).toEqual(['description', 'value']);
  });
});
