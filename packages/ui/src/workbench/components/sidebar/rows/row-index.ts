/**
 * row-index — where each row of a list stands, by its id.
 *
 * A list is the same array for as long as its rows are (`keep-rows.ts`),
 * so its index is made once, at the first ask, and held with the list: a
 * key, a hover or a reveal finds a row's place without walking the rows,
 * and a list nobody asks about costs nothing here.
 */

import { useCallback, useRef } from 'react';

interface Listed {
  readonly id: string;
}

const placesByList = new WeakMap<readonly Listed[], ReadonlyMap<string, number>>();

/** Each row's place in the list, by id. */
export function rowPlaces(rows: readonly Listed[]): ReadonlyMap<string, number> {
  const held = placesByList.get(rows);
  if (held !== undefined) return held;
  const places = new Map<string, number>();
  for (let at = 0; at < rows.length; at++) places.set(rows[at].id, at);
  placesByList.set(rows, places);
  return places;
}

/** A row's place in the list; -1 for an id the list does not hold. */
export function placeOfRow(rows: readonly Listed[], id: string | null | undefined): number {
  if (id === null || id === undefined) return -1;
  return rowPlaces(rows).get(id) ?? -1;
}

/** The row of an id; none for an id the list does not hold. */
export function rowOfId<Row extends Listed>(rows: readonly Row[], id: string | null | undefined): Row | undefined {
  const at = placeOfRow(rows, id);
  return at < 0 ? undefined : rows[at];
}

/**
 * The rows of a list by id, for a gesture that walks rows up through
 * their parents: made when the gesture asks, for the list as it stands
 * then, and held until the list is another one.
 */
export function useRowsById<Row extends Listed>(rows: readonly Row[]): () => ReadonlyMap<string, Row> {
  const newest = useRef(rows);
  newest.current = rows;
  const held = useRef<{ rows: readonly Row[]; byId: ReadonlyMap<string, Row> } | null>(null);
  return useCallback(() => {
    if (held.current === null || held.current.rows !== newest.current) {
      held.current = { rows: newest.current, byId: new Map(newest.current.map((row) => [row.id, row])) };
    }
    return held.current.byId;
  }, []);
}
