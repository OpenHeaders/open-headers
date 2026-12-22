/**
 * What narrows an Administration list by its columns: each column may
 * offer values, and a row is listed while every column holds it — a
 * column with nothing picked holds every row, one with picks holds the
 * rows that have any of them. A value is offered with how many rows it
 * would list beside the other columns' picks; one no row has is not
 * offered, unless it is picked, so that it can be let go.
 */

import type { ReactNode } from 'react';

export interface FilterValue {
  readonly value: string;
  readonly label: string;
  /** The mark the value's cell leads with, where it draws one (`filter-marks`). */
  readonly mark?: ReactNode;
}

/** What one column of a list filters by. */
export interface ListFilter<T> {
  /** In the order they are offered. */
  readonly values: readonly FilterValue[];
  /** Whether one value at a time is picked: values that overlap, such as spans of time. */
  readonly single?: boolean;
  has(row: T, value: string): boolean;
}

/** Column key → what it filters by. */
export type ListFilters<T> = Readonly<Record<string, ListFilter<T>>>;

/** Column key → the values picked there. */
export type FilterPicks = Readonly<Record<string, readonly string[]>>;

export interface OfferedValue extends FilterValue {
  /** How many rows it would list; none where the server narrows the list and gives no count. */
  readonly count?: number;
}

/** A column's filter as its head draws it. */
export interface ColumnFilter {
  readonly picked: readonly string[];
  readonly single: boolean;
  /** Counted when asked, so a list pays for it while a menu is open alone. */
  offered(): readonly OfferedValue[];
  onPick(values: readonly string[]): void;
}

function holds<T>(filters: ListFilters<T>, picks: FilterPicks, key: string, row: T): boolean {
  const picked = picks[key];
  if (picked === undefined || picked.length === 0) return true;
  return picked.some((value) => filters[key].has(row, value));
}

/** The rows every column holds, in the order given; `except` leaves one column's picks aside. */
export function narrowRows<T>(
  rows: readonly T[],
  filters: ListFilters<T>,
  picks: FilterPicks,
  except?: string,
): readonly T[] {
  const keys = Object.keys(filters).filter((key) => key !== except && (picks[key]?.length ?? 0) > 0);
  return keys.length === 0 ? rows : rows.filter((row) => keys.every((key) => holds(filters, picks, key, row)));
}

/** A column's values: `whole` says which the list has, `found` is what a search left of it to count. */
export function offeredValues<T>(
  whole: readonly T[],
  found: readonly T[],
  filters: ListFilters<T>,
  picks: FilterPicks,
  key: string,
): OfferedValue[] {
  const filter = filters[key];
  const picked = picks[key] ?? [];
  const counted = narrowRows(found, filters, picks, key);
  return filter.values
    .filter(({ value }) => picked.includes(value) || whole.some((row) => filter.has(row, value)))
    .map((offered) => ({ ...offered, count: counted.filter((row) => filter.has(row, offered.value)).length }));
}

/** The picks a press on a value leaves: it is let go if held, and stands alone or beside the others if not. */
export function togglePick(picked: readonly string[], value: string, single: boolean): readonly string[] {
  if (picked.includes(value)) return picked.filter((held) => held !== value);
  return single ? [value] : [...picked, value];
}
