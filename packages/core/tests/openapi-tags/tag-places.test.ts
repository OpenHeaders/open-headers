/**
 * Where the tags of an OpenAPI document stand among one another, by
 * the version its text declares: flat before 3.2; from 3.2 on a tag
 * under the tag its `parent` names, to any depth, with a kind that
 * says whether operations are listed under it. A parent no tag goes by
 * and a parent that leads back to the tag are not followed, and said.
 */

import { describe, expect, it } from 'vitest';
import {
  OPENAPI_NEWEST_TAG_RULE,
  openApiGroupingTag,
  openApiTagGroupedUnder,
  openApiTagGroups,
  openApiTagRule,
  openApiTags,
  openApiTagsUnder,
  openApiTagsWritten,
} from '../../src/openapi-tags';
import type { SpecVersion } from '../../src/spec-version';

const v = (major: number, minor: number | null): SpecVersion => ({ major, minor, edition: false });

const rule32 = openApiTagRule(v(3, 2));
const rule31 = openApiTagRule(v(3, 1));

const SHOP = [
  { name: 'store', summary: 'Store', kind: 'nav' },
  { name: 'plants', summary: 'Plants', parent: 'store', kind: 'nav' },
  { name: 'photos', summary: 'Photos', parent: 'plants' },
  { name: 'care-guides', summary: 'Care guides', parent: 'store', kind: 'nav' },
  { name: 'orders', summary: 'Orders' },
  { name: 'beta', summary: 'Beta', kind: 'badge' },
  { name: 'partner', kind: 'audience' },
];

describe('what a tag says of itself, by version', () => {
  it('is its name and its description alone before 3.2', () => {
    for (const version of [v(3, 0), v(3, 1), v(3, null), v(2, 0)]) {
      expect(openApiTagRule(version).nests).toBe(false);
    }
  });

  it('is its parent, its kind and its summary too from 3.2 on', () => {
    for (const version of [v(3, 2), v(3, 3), v(4, 0)]) {
      expect(openApiTagRule(version).nests).toBe(true);
    }
  });

  it('is read by the newest rule in a text that declares no version', () => {
    expect(openApiTagRule(null)).toBe(OPENAPI_NEWEST_TAG_RULE);
  });
});

describe('the tags a document’s list writes', () => {
  it('are its entries that say a name, each where it stands', () => {
    const written = openApiTagsWritten([
      { name: 'a', parent: 'b', kind: 'nav', summary: 'A' },
      { description: 'x' },
      7,
      { name: 2 },
    ]);
    expect(written).toEqual([
      { at: 0, name: 'a', parent: 'b', kind: 'nav', summary: 'A' },
      { at: 3, name: '2' },
    ]);
  });

  it('are none for a value that is no list', () => {
    expect(openApiTagsWritten(undefined)).toEqual([]);
    expect(openApiTagsWritten({ name: 'a' })).toEqual([]);
  });
});

describe('where each tag stands in a 3.2 text', () => {
  const tags = openApiTags(rule32, openApiTagsWritten(SHOP));

  it('is under its parents, a tag before the tags it holds', () => {
    expect(tags.places.map((place) => [place.name, place.parents])).toEqual([
      ['store', []],
      ['plants', ['store']],
      ['photos', ['store', 'plants']],
      ['care-guides', ['store']],
      ['orders', []],
      ['beta', []],
      ['partner', []],
    ]);
    expect(tags.byName.get('store')?.holds).toEqual(['plants', 'care-guides']);
    expect(openApiTagsUnder(tags, 'store')).toEqual(['plants', 'photos', 'care-guides']);
    expect(tags.faults).toEqual([]);
  });

  it('keeps each tag’s place in the list, its kind and its summary', () => {
    expect(tags.byName.get('photos')).toMatchObject({ at: 2, summary: 'Photos' });
    expect(tags.byName.get('photos')?.kind).toBeUndefined();
    expect(tags.byName.get('beta')).toMatchObject({ at: 5, kind: 'badge', summary: 'Beta' });
  });

  it('lists operations under a nav tag and one of no kind, under no other', () => {
    expect(tags.places.filter((place) => place.groups).map((place) => place.name)).toEqual([
      'store',
      'plants',
      'photos',
      'care-guides',
      'orders',
    ]);
    expect(openApiTagGroups(tags, 'warehouse')).toBe(true);
  });

  it('files an operation by the first tag it names that groups', () => {
    expect(openApiGroupingTag(tags, ['plants', 'beta'])).toBe('plants');
    expect(openApiGroupingTag(tags, ['beta', 'photos'])).toBe('photos');
    expect(openApiGroupingTag(tags, ['warehouse'])).toBe('warehouse');
    expect(openApiGroupingTag(tags, ['beta', 'partner'])).toBeNull();
    expect(openApiGroupingTag(tags, [])).toBeNull();
  });

  it('says the headings a tag’s own stands under', () => {
    expect(openApiTagGroupedUnder(tags, 'photos')).toEqual(['store', 'plants']);
    expect(openApiTagGroupedUnder(tags, 'store')).toEqual([]);
    expect(openApiTagGroupedUnder(tags, 'warehouse')).toEqual([]);
  });

  it('stands what a tag that groups nothing holds a heading up', () => {
    const under = openApiTags(
      rule32,
      openApiTagsWritten([
        { name: 'area' },
        { name: 'new', parent: 'area', kind: 'badge' },
        { name: 'drafts', parent: 'new' },
      ]),
    );
    expect(under.byName.get('drafts')?.parents).toEqual(['area', 'new']);
    expect(openApiTagGroupedUnder(under, 'drafts')).toEqual(['area']);
  });

  it('takes the first entry of a name as the tag', () => {
    const twice = openApiTags(rule32, openApiTagsWritten([{ name: 'a' }, { name: 'b', parent: 'a' }, { name: 'b' }]));
    expect(twice.places.map((place) => [place.name, place.at, place.parents])).toEqual([
      ['a', 0, []],
      ['b', 1, ['a']],
    ]);
  });
});

describe('a parent that cannot be followed', () => {
  it('is one no tag goes by: the tag stays at the top level', () => {
    const tags = openApiTags(rule32, openApiTagsWritten([{ name: 'plants', parent: 'nursery' }, { name: 'orders' }]));
    expect(tags.places.map((place) => [place.name, place.parents])).toEqual([
      ['plants', []],
      ['orders', []],
    ]);
    expect(tags.faults).toEqual([{ kind: 'unknown-parent', at: 0, tag: 'plants', parent: 'nursery' }]);
  });

  it('is one that leads back to the tag: every tag of the circle stays at the top level', () => {
    const tags = openApiTags(
      rule32,
      openApiTagsWritten([
        { name: 'orders', parent: 'store' },
        { name: 'store', parent: 'orders' },
        { name: 'returns', parent: 'orders' },
        { name: 'self', parent: 'self' },
      ]),
    );
    expect(tags.places.map((place) => [place.name, place.parents])).toEqual([
      ['orders', []],
      ['returns', ['orders']],
      ['store', []],
      ['self', []],
    ]);
    expect(tags.faults).toEqual([
      { kind: 'circular-parent', at: 0, tag: 'orders', parent: 'store' },
      { kind: 'circular-parent', at: 1, tag: 'store', parent: 'orders' },
      { kind: 'circular-parent', at: 3, tag: 'self', parent: 'self' },
    ]);
  });
});

describe('the same tags in a text before 3.2', () => {
  const tags = openApiTags(rule31, openApiTagsWritten([...SHOP, { name: 'lost', parent: 'nowhere' }]));

  it('stand flat, each grouping, with no kind, no summary and nothing wrong', () => {
    expect(tags.places.every((place) => place.parents.length === 0 && place.holds.length === 0)).toBe(true);
    expect(tags.places.every((place) => place.groups && place.kind === undefined && place.summary === undefined)).toBe(
      true,
    );
    expect(tags.places.map((place) => place.name)).toEqual([...SHOP.map((tag) => tag.name), 'lost']);
    expect(tags.faults).toEqual([]);
    expect(openApiGroupingTag(tags, ['beta', 'plants'])).toBe('beta');
  });
});
