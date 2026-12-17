/**
 * What narrows an Administration list by its columns, with no page: a
 * row is listed while every column holds it; a value is offered with
 * how many rows it would list beside the other columns' picks; a span
 * of time holds the moments in it; a name orders before none.
 */

import { getTranslator } from '@openheaders/i18n';
import { compareNames } from '@openheaders/ui/workbench/components/server-admin/compare-names';
import {
  type ListFilters,
  narrowRows,
  offeredValues,
  togglePick,
} from '@openheaders/ui/workbench/components/server-admin/list-filter';
import { momentFilter } from '@openheaders/ui/workbench/components/server-admin/moment-filter';
import { describe, expect, it } from 'vitest';

interface Item {
  id: string;
  kind: string;
  owner: string;
}

const ITEMS: Item[] = [
  { id: 'a', kind: 'app', owner: 'jane' },
  { id: 'b', kind: 'app', owner: 'john' },
  { id: 'c', kind: 'tab', owner: 'jane' },
];

const named = (...values: string[]) => values.map((value) => ({ value, label: value }));
const FILTERS: ListFilters<Item> = {
  kind: { values: named('app', 'tab', 'server'), has: (item, value) => item.kind === value },
  owner: { values: named('jane', 'john'), has: (item, value) => item.owner === value },
};

const ids = (items: readonly Item[]): string[] => items.map((item) => item.id);

describe('the rows a list’s filters leave', () => {
  it('is every row while nothing is picked, the same list handed back', () => {
    expect(narrowRows(ITEMS, FILTERS, {})).toBe(ITEMS);
    expect(narrowRows(ITEMS, FILTERS, { kind: [] })).toBe(ITEMS);
  });

  it('is the rows with any of a column’s picks, and with every column’s', () => {
    expect(ids(narrowRows(ITEMS, FILTERS, { kind: ['app', 'tab'] }))).toEqual(['a', 'b', 'c']);
    expect(ids(narrowRows(ITEMS, FILTERS, { kind: ['app'] }))).toEqual(['a', 'b']);
    expect(ids(narrowRows(ITEMS, FILTERS, { kind: ['app'], owner: ['jane'] }))).toEqual(['a']);
    expect(ids(narrowRows(ITEMS, FILTERS, { kind: ['tab'], owner: ['john'] }))).toEqual([]);
  });
});

describe('the values a column offers', () => {
  const said = (found: readonly Item[], picks: Record<string, string[]>, key: string): string[] =>
    offeredValues(ITEMS, found, FILTERS, picks, key).map(({ value, count }) => `${value} ${count}`);

  it('are the ones the list has, each with how many rows it would list', () => {
    expect(said(ITEMS, {}, 'kind')).toEqual(['app 2', 'tab 1']);
  });

  it('are counted beside the other columns’ picks and the search, never beside the column’s own', () => {
    expect(said(ITEMS, { kind: ['app'], owner: ['jane'] }, 'kind')).toEqual(['app 1', 'tab 1']);
    expect(said([ITEMS[1]], {}, 'kind')).toEqual(['app 1', 'tab 0']);
  });

  it('keep one that is picked though no row has it, so that it can be let go', () => {
    expect(said(ITEMS, { kind: ['server'] }, 'kind')).toEqual(['app 2', 'tab 1', 'server 0']);
  });

  it('are picked beside one another, or alone where they overlap, and let go by a second press', () => {
    expect(togglePick(['app'], 'tab', false)).toEqual(['app', 'tab']);
    expect(togglePick(['app'], 'tab', true)).toEqual(['tab']);
    expect(togglePick(['app', 'tab'], 'app', false)).toEqual(['tab']);
    expect(togglePick(['app'], 'app', true)).toEqual([]);
  });
});

describe('a filter by when something last happened', () => {
  const NOW = 1_760_000_000_000;
  const HOUR = 3_600_000;
  const DAY = 24 * HOUR;
  const filter = momentFilter((moment: number | null | undefined) => moment, NOW, getTranslator('en'));
  const spans = (moment: number | null | undefined): string[] =>
    filter.values.filter(({ value }) => filter.has(moment, value)).map(({ label }) => label);

  it('holds a moment in every span it is in, and one that never was in Never alone', () => {
    expect(filter.single).toBe(true);
    expect(spans(NOW - HOUR)).toEqual(['Last 24 hours', 'Last 7 days']);
    expect(spans(NOW - 3 * DAY)).toEqual(['Last 7 days']);
    expect(spans(NOW - 20 * DAY)).toEqual([]);
    expect(spans(NOW - 31 * DAY)).toEqual(['Over 30 days ago']);
    expect(spans(null)).toEqual(['Never']);
  });

  it('holds a moment an older server does not say in no span', () => {
    expect(spans(undefined)).toEqual([]);
  });
});

describe('the order of names', () => {
  it('is the alphabet’s, whatever the case, with none last', () => {
    const order = (names: Array<string | null>) => [...names].sort((a, b) => compareNames(a, b, 'en'));
    expect(order([null, 'office', 'CI deploy', 'Box 10', 'Box 9'])).toEqual([
      'Box 9',
      'Box 10',
      'CI deploy',
      'office',
      null,
    ]);
    expect(compareNames(null, null, 'en')).toBe(0);
  });
});
