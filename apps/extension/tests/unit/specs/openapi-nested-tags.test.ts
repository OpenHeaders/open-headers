/**
 * The tags of an OpenAPI 3.2 text that stand under one another — on
 * every surface that lists a tag.
 *
 * Pins the contract: a tag's row stands under its parent's in the
 * outline, to any depth; in the page's Tags section it follows its
 * parent's and says the way down to it, and what the tag says it is
 * for is its mark; the page's operations by tags stand under a heading
 * for each tag operations are listed under — a tag's after its
 * parent's, read by its summary and the way down — and under none for a badge
 * or an audience, so an operation that names only such tags is listed
 * with those that name none; a tag's card says its parent as a name
 * that leads to it and is picked from the tags that would not lead
 * back, and lists the tags it holds; a tag is named by the tags under
 * it as by its operations. The same text declared as 3.1 reads flat, as
 * it always did.
 */

import type { OpenApiReading } from '@openheaders/ui/workbench/components/specs/openapi-reading';
import { openApiTagParentsAt, openApiTagsStanding } from '@openheaders/ui/workbench/components/specs/openapi-tags';
import { buildSpecCardOf, readSpecCardSource } from '@openheaders/ui/workbench/components/specs/spec-card';
import type { SpecCardField, SpecCardLink } from '@openheaders/ui/workbench/components/specs/spec-card-shapes';
import type { SpecOutlineNode } from '@openheaders/ui/workbench/components/specs/spec-outline';
import { specOutlinePartAt } from '@openheaders/ui/workbench/components/specs/spec-outline-part';
import { buildSpecPage, type SpecPageSection } from '@openheaders/ui/workbench/components/specs/spec-page';
import { specPartUsers } from '@openheaders/ui/workbench/components/specs/spec-part-users';
import { buildSpecOutlineGroups } from '@openheaders/ui/workbench/components/specs/spec-validation';
import { specValueKind } from '@openheaders/ui/workbench/components/specs/spec-value-kinds';
import { describe, expect, it } from 'vitest';
import { SHOP_31, SHOP_32 } from '../../__fixtures__/openapi-shop';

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

function sectionOf(text: string, key: string): SpecPageSection {
  const section = buildSpecPage(sourceOf(text))?.sections.find((held) => held.outlineKey === key);
  if (section === undefined) throw new Error(`the page has no section ${key}`);
  return section;
}

/** A row of the outline and the rows under it, by their labels. */
type Shape = [string, Shape[]];
const shapeOf = (node: SpecOutlineNode): Shape => [node.label, node.children.map(shapeOf)];
const tagRows = (text: string): Shape[] =>
  (buildSpecOutlineGroups(text, 'openapi-3.1') ?? []).find((group) => group.key === 'tags')?.children.map(shapeOf) ??
  [];

const cardOf = (text: string, outlineKey: string) => {
  const card = buildSpecCardOf(sourceOf(text), outlineKey);
  if (card === null) throw new Error(`the text has no part ${outlineKey}`);
  return card;
};
const fieldsOf = (text: string, outlineKey: string): SpecCardField[] =>
  cardOf(text, outlineKey).sections.flatMap((section) => (section.kind === 'fields' ? section.fields : []));
const linksOf = (text: string, outlineKey: string): [string, SpecCardLink[]][] =>
  cardOf(text, outlineKey).sections.flatMap((section): [string, SpecCardLink[]][] => {
    if (section.kind !== 'links' || section.heading === null) return [];
    const { heading } = section;
    if (heading.kind === 'names') return [];
    return [[heading.kind === 'label' ? heading.label : heading.text, section.links]];
  });

describe('the tags of a 3.2 text in the outline', () => {
  it('stand each under its parent, to any depth, a level in the order the list writes it', () => {
    expect(tagRows(SHOP_32)).toEqual([
      [
        'store',
        [
          ['plants', [['photos', []]]],
          ['care-guides', []],
        ],
      ],
      ['orders', []],
      ['beta', []],
      ['partner', []],
    ]);
  });

  it('keep each its own key and its own place in the text, so the caret in one names the rows over it', () => {
    const groups = buildSpecOutlineGroups(SHOP_32, 'openapi-3.1');
    const part = specOutlinePartAt(groups, SHOP_32.indexOf('summary: Photos'));
    expect(part?.chain).toEqual(['tags', 'tag:store', 'tag:plants', 'tag:photos']);
    expect(specOutlinePartAt(groups, SHOP_32.indexOf('summary: Orders'))?.chain).toEqual(['tags', 'tag:orders']);
  });

  it('leave a tag whose parent cannot be followed, and an entry that is no tag by its name, at the top level', () => {
    const broken = SHOP_32.replace(
      'parent: store\n    kind: nav\n  - name: photos',
      'parent: nursery\n  - name: photos',
    )
      .replace('    summary: Orders\n', '    summary: Orders\n    parent: orders\n')
      .replace('  - name: partner\n', '  - name: partner\n  - name: plants\n  - description: No name\n');
    expect(tagRows(broken)).toEqual([
      ['store', [['care-guides', []]]],
      ['plants', [['photos', []]]],
      ['orders', []],
      ['beta', []],
      ['partner', []],
      ['plants', []],
      ['tags[8]', []],
    ]);
  });

  it('stand flat in the same text declared as 3.1', () => {
    expect(tagRows(SHOP_31)).toEqual(
      ['store', 'plants', 'photos', 'care-guides', 'orders', 'beta', 'partner'].map((name) => [name, []]),
    );
  });
});

describe('the Tags section of a 3.2 page', () => {
  const rows = (text: string) =>
    sectionOf(text, 'tags').rows.map((row) => [row.name, row.way ?? null, row.chip ?? null, row.summary ?? null]);

  it('lists a tag after its parent, by its name, with the way down to it and what it is for as its mark', () => {
    expect(rows(SHOP_32)).toEqual([
      ['store', null, 'nav', 'Store'],
      ['plants', ['store'], 'nav', 'Plants'],
      ['photos', ['store', 'plants'], null, 'Photos'],
      ['care-guides', ['store'], 'nav', 'Care guides'],
      ['orders', null, null, 'Orders'],
      ['beta', null, 'badge', 'Beta'],
      ['partner', null, 'audience', null],
    ]);
    expect(sectionOf(SHOP_32, 'tags').count).toBe(7);
  });

  it('lists the same tags with no way down and no mark in the text declared as 3.1', () => {
    expect(rows(SHOP_31).map(([name, way, chip]) => [name, way, chip])).toEqual(
      ['store', 'plants', 'photos', 'care-guides', 'orders', 'beta', 'partner'].map((name) => [name, null, null]),
    );
  });

  it('says the tags as they stand through the reader too', () => {
    expect(
      openApiTagsStanding(readingOf(SHOP_32)).map(({ part, parents, kind }) => [part.outlineKey, parents, kind]),
    ).toEqual([
      ['tag:store', [], 'nav'],
      ['tag:plants', ['store'], 'nav'],
      ['tag:photos', ['store', 'plants'], undefined],
      ['tag:care-guides', ['store'], 'nav'],
      ['tag:orders', [], undefined],
      ['tag:beta', [], 'badge'],
      ['tag:partner', [], 'audience'],
    ]);
  });
});

describe('the operations of a 3.2 page by the tags they name', () => {
  const tagged = (text: string) => sectionOf(text, 'paths').tagged;
  const listed = (text: string) =>
    tagged(text)?.groups.map((group) => [
      group.text,
      group.heading ?? null,
      group.way ?? null,
      group.rows.map((row) => row.name),
    ]);

  it('stand under a heading for each tag that lists operations, a tag’s after its parent’s, read by its summary and the way down', () => {
    expect(listed(SHOP_32)).toEqual([
      ['store', 'Store', null, []],
      ['plants', 'Plants', ['Store'], ['List plants', 'Add a plant']],
      ['photos', 'Photos', ['Store', 'Plants'], ["List a plant's photos"]],
      ['care-guides', 'Care guides', ['Store'], ['List care guides']],
      ['warehouse', null, null, ['Stock']],
    ]);
  });

  it('say the way down by a parent’s name where the parent says no summary', () => {
    const bare = SHOP_32.replace('    summary: Store\n', '');
    expect(listed(bare)?.[1]).toEqual(['plants', 'Plants', ['store'], ['List plants', 'Add a plant']]);
  });

  it('stand under no heading for a badge or an audience: an operation that names only such is with those that name none', () => {
    expect(tagged(SHOP_32)?.untagged.map((row) => row.name)).toEqual(['List flags', 'Ping']);
    // The badge stays the quiet word on each operation that names it.
    const plants = tagged(SHOP_32)?.groups.find((group) => group.text === 'plants');
    expect(plants?.rows[0].relations.map((tag) => tag.label)).toEqual(['plants', 'beta']);
  });

  it('leave out a tag no operation names, with none under it that one names', () => {
    expect(listed(SHOP_32)?.some(([name]) => name === 'orders')).toBe(false);
  });

  it('stand under a heading a name, flat, for every tag in the text declared as 3.1', () => {
    expect(listed(SHOP_31)).toEqual([
      ['plants', null, null, ['List plants', 'Add a plant']],
      ['photos', null, null, ["List a plant's photos"]],
      ['care-guides', null, null, ['List care guides']],
      ['beta', null, null, ['List plants', 'List flags']],
      ['partner', null, null, ['Add a plant']],
      ['warehouse', null, null, ['Stock']],
    ]);
    expect(tagged(SHOP_31)?.untagged.map((row) => row.name)).toEqual(['Ping']);
  });
});

describe('the card of a tag of a 3.2 text', () => {
  it('says its parent as a name that leads to that tag, and where the text writes it', () => {
    const parent = fieldsOf(SHOP_32, 'tag:plants').find((field) => field.name === 'parent');
    expect(parent?.type).toEqual([
      { text: 'store', outlineKey: 'tag:store', detail: 'Everything the shop sells', at: ['tags', '1', 'parent'] },
    ]);
    expect(fieldsOf(SHOP_32, 'tag:store').some((field) => field.name === 'parent')).toBe(false);
  });

  it('says a parent that is no tag as the text wrote it, leading nowhere', () => {
    const broken = SHOP_32.replace('parent: plants', 'parent: nursery');
    const parent = fieldsOf(broken, 'tag:photos').find((field) => field.name === 'parent');
    expect(parent?.type).toEqual([{ text: 'nursery', at: ['tags', '2', 'parent'] }]);
  });

  it('lists the tags it holds, each a name that leads to it, before the operations that name it', () => {
    expect(linksOf(SHOP_32, 'tag:store')).toEqual([
      [
        'tags',
        [
          { label: 'plants', outlineKey: 'tag:plants', detail: 'Plants' },
          { label: 'care-guides', outlineKey: 'tag:care-guides', detail: 'Care guides' },
        ],
      ],
    ]);
    expect(
      linksOf(SHOP_32, 'tag:plants').map(([heading, links]) => [heading, links.map((link) => link.label)]),
    ).toEqual([
      ['tags', ['photos']],
      ['operations', ['/plants', '/plants']],
    ]);
    expect(linksOf(SHOP_32, 'tag:photos').map(([heading]) => heading)).toEqual(['operations']);
  });

  it('reads `parent` as any keyword it has no reading of in the text declared as 3.1', () => {
    const parent = fieldsOf(SHOP_31, 'tag:plants').find((field) => field.name === 'parent');
    expect(parent?.type).toEqual([{ text: 'store', at: ['tags', '1', 'parent'] }]);
    expect(linksOf(SHOP_31, 'tag:store').map(([heading]) => heading)).toEqual([]);
  });
});

describe('the tag a tag’s parent can name', () => {
  const picked = (text: string, at: string[]) =>
    openApiTagParentsAt(readingOf(text), at)?.map(({ name, written, said }) => [name, written, said]);

  it('is any tag but itself and the tags it holds, the one it names marked', () => {
    expect(picked(SHOP_32, ['tags', '1', 'parent'])).toEqual([
      ['store', 'store', true],
      ['care-guides', 'care-guides', false],
      ['orders', 'orders', false],
      ['beta', 'beta', false],
      ['partner', 'partner', false],
    ]);
    expect(picked(SHOP_32, ['tags', '0', 'parent'])?.map(([name]) => name)).toEqual(['orders', 'beta', 'partner']);
  });

  it('is what the page draws the value as: one of the text’s own parts', () => {
    const kind = specValueKind(sourceOf(SHOP_32), ['tags', '2', 'parent']);
    expect(kind.kind).toBe('part');
    expect(kind.kind === 'part' ? kind.parts.filter((part) => part.said).map((part) => part.name) : []).toEqual([
      'plants',
    ]);
  });

  it('is none at any other place, and in the text declared as 3.1', () => {
    const reading = readingOf(SHOP_32);
    expect(openApiTagParentsAt(reading, ['tags', '1', 'name'])).toBeNull();
    expect(openApiTagParentsAt(reading, ['tags', '1'])).toBeNull();
    expect(openApiTagParentsAt(reading, ['paths', '/plants', 'parent'])).toBeNull();
    expect(openApiTagParentsAt(readingOf(SHOP_31), ['tags', '1', 'parent'])).toBeNull();
    expect(specValueKind(sourceOf(SHOP_31), ['tags', '1', 'parent'])).toEqual({ kind: 'text' });
  });
});

describe('what names a tag of a 3.2 text', () => {
  it('is the operations that list it, then the tags that stand under it', () => {
    expect(specPartUsers(sourceOf(SHOP_32), 'tag:store')).toEqual(['plants', 'care-guides']);
    expect(specPartUsers(sourceOf(SHOP_32), 'tag:plants')).toEqual(['GET /plants', 'POST /plants', 'photos']);
    expect(specPartUsers(sourceOf(SHOP_32), 'tag:orders')).toEqual([]);
  });

  it('is its operations alone in the text declared as 3.1', () => {
    expect(specPartUsers(sourceOf(SHOP_31), 'tag:store')).toEqual([]);
    expect(specPartUsers(sourceOf(SHOP_31), 'tag:plants')).toEqual(['GET /plants', 'POST /plants']);
  });
});
