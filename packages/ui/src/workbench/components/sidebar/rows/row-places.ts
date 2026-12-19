/**
 * row-places — the places a list's rows take.
 *
 * A place is one row high (`ROW_HEIGHT`) and a list is as tall as its
 * places. A row takes one place; the block of an open, empty container
 * takes several, a whole number the row itself says (`places`). So where
 * a row stands is its first place, and a place belongs to one row — read
 * from the list, never from the page.
 *
 * A list with no tall row is the list itself: a row's place is its
 * number, by the same arithmetic as before there was a tall row. One with
 * tall rows keeps them alone, in order, and finds a place by a search of
 * those few.
 *
 * What a list read is held with the list (`keep-rows.ts` hands the same
 * array for as long as its rows are the same).
 */

import { LANDING_SLOT } from '../tree-dnd/drag-display';

/** What the places read of a row: how many it takes, one where it does not say. */
export interface Placed {
  readonly places?: number;
}

/**
 * The places of what a list draws, top to bottom. An entry is a row at
 * rest, and a row or the landing slot while a drag draws the list.
 */
export interface ListPlaces {
  /** Places in all. */
  readonly count: number;
  /** The first place of an entry; the count for the entry past the last. */
  firstPlaceOf(entry: number): number;
  /** The entry a place belongs to. */
  entryAt(place: number): number;
  /** The places an entry takes. */
  spanOf(entry: number): number;
}

const identity = (at: number): number => at;
const one = (): number => 1;

/** A list whose every entry takes one place. */
export function uniformPlaces(count: number): ListPlaces {
  return { count, firstPlaceOf: identity, entryAt: identity, spanOf: one };
}

/** How many of `sorted` are below `value`. */
function countBelow(sorted: readonly number[], value: number): number {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (sorted[mid] < value) low = mid + 1;
    else high = mid;
  }
  return low;
}

/** The places of `count` entries, each as tall as `spanAt` says. */
export function placesOf(count: number, spanAt: (entry: number) => number): ListPlaces {
  /** The tall entries, in order. */
  const tall: number[] = [];
  const spans: number[] = [];
  /** Each tall entry's first place. */
  const firsts: number[] = [];
  let extra = 0;
  for (let entry = 0; entry < count; entry++) {
    const span = spanAt(entry);
    if (span <= 1) continue;
    tall.push(entry);
    spans.push(span);
    firsts.push(entry + extra);
    extra += span - 1;
  }
  if (tall.length === 0) return uniformPlaces(count);

  /** The places the tall entries ahead of the `ahead`-th one take beyond their own. */
  const extraAhead = (ahead: number): number =>
    ahead === 0 ? 0 : firsts[ahead - 1] - tall[ahead - 1] + spans[ahead - 1] - 1;

  return {
    count: count + extra,
    firstPlaceOf: (entry) => entry + extraAhead(countBelow(tall, entry)),
    entryAt: (place) => {
      // The last tall entry that begins at or above the place.
      const upTo = countBelow(firsts, place + 1);
      if (upTo === 0) return place;
      const last = upTo - 1;
      return place < firsts[last] + spans[last] ? tall[last] : place - extraAhead(upTo);
    },
    spanOf: (entry) => {
      const at = countBelow(tall, entry);
      return tall[at] === entry ? spans[at] : 1;
    },
  };
}

const placesByList = new WeakMap<readonly Placed[], ListPlaces>();

/** The places of a list at rest, read once a list. */
export function rowPlacesOf(rows: readonly Placed[]): ListPlaces {
  const held = placesByList.get(rows);
  if (held !== undefined) return held;
  const places = placesOf(rows.length, (entry) => rows[entry].places ?? 1);
  placesByList.set(rows, places);
  return places;
}

/** The places of a list as a drag draws it (`drag-display`): the landing slot takes one. */
export function displayPlaces(shown: readonly number[], rows: readonly Placed[]): ListPlaces {
  return placesOf(shown.length, (entry) => (shown[entry] === LANDING_SLOT ? 1 : (rows[shown[entry]].places ?? 1)));
}
