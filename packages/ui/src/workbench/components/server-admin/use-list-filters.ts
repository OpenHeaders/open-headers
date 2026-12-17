/**
 * A list page's column filters: the picks it holds, the rows they leave
 * of what the search found, and each column's filter as its head draws
 * it. The picks are the page's own, gone when the page is.
 */

import { useState } from 'react';
import { type ColumnFilter, type FilterPicks, type ListFilters, narrowRows, offeredValues } from './list-filter';

const NO_PICKS: FilterPicks = {};

export interface ListFiltersApi<T> {
  /** The rows to list. */
  readonly shown: readonly T[];
  /** A column's filter; none for a column that has none. */
  filterOf(key: string): ColumnFilter | undefined;
  clear(): void;
}

/** `whole` is the list, `found` what the search left of it. */
export function useListFilters<T>(
  whole: readonly T[],
  found: readonly T[],
  filters: ListFilters<T>,
): ListFiltersApi<T> {
  const [picks, setPicks] = useState(NO_PICKS);
  return {
    shown: narrowRows(found, filters, picks),
    filterOf: (key) =>
      filters[key] === undefined
        ? undefined
        : {
            picked: picks[key] ?? [],
            single: filters[key].single === true,
            offered: () => offeredValues(whole, found, filters, picks, key),
            onPick: (values) => setPicks((held) => ({ ...held, [key]: values })),
          },
    clear: () => setPicks(NO_PICKS),
  };
}
