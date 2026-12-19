/**
 * pinned-rows — what a list draws: the places its window holds, and the
 * rows that stay in the page wherever the window stands — the row being
 * renamed, a row with an open menu, the row a drag grabbed. A pinned row
 * outside the window is out of view by definition; it is drawn at its
 * own place, so a menu follows it and a field is where it was when the
 * list scrolls back.
 *
 * The rows are listed in the order of the list, the held ones among the
 * window's: a row that passes between "held" and "in the window" as the
 * scroller moves keeps its place among its neighbours in the page, so
 * its element is never moved — and a field in it keeps the focus.
 *
 * Pure — `PlainRows` and `TreeDnd` draw what this lists.
 */

import type React from 'react';
import { rowPlaces } from '../rows/row-index';
import { LANDING_SLOT } from '../tree-dnd/drag-display';
import { ROW_HEIGHT } from '../tree-geometry';
import { type PlaceWindow, placeTopPx } from './section-window';

export interface DrawnRow {
  /** The row's place among the list's rows. */
  readonly index: number;
  /**
   * For a row held outside the window: its top in the list, or null for
   * one out of the layout (a travelling row). Absent for a row the
   * window holds.
   */
  readonly heldAt?: number | null;
}

/** A row, or the landing slot of a drag. */
export type Drawn = DrawnRow | typeof LANDING_SLOT;

const NO_PLACES: readonly number[] = [];

/** The places of the pinned ids in `rows` — `also` is one more id, a drag's grabbed row. */
export function pinnedPlaces(
  rows: readonly { readonly id: string }[],
  pinnedIds: ReadonlySet<string>,
  also: string | null = null,
): readonly number[] {
  if (pinnedIds.size === 0 && also === null) return NO_PLACES;
  const places = rowPlaces(rows);
  const pinned: number[] = [];
  for (const id of also === null ? pinnedIds : [...pinnedIds, also]) {
    const at = places.get(id);
    if (at !== undefined) pinned.push(at);
  }
  return pinned;
}

function heldRow(shown: readonly number[] | null, index: number): DrawnRow {
  const place = shown === null ? index : shown.indexOf(index);
  return { index, heldAt: place < 0 ? null : placeTopPx(place) };
}

/**
 * What is drawn, in the list's order. `shown` is the list as drawn
 * during a drag (`drag-display`), null while it is the rows themselves;
 * `held` is the window over its places; `pinned` are places among the
 * rows.
 */
export function drawnRows(shown: readonly number[] | null, held: PlaceWindow, pinned: readonly number[]): Drawn[] {
  const flow: number[] = [];
  for (let place = held.start; place < held.end; place++) flow.push(shown === null ? place : shown[place]);
  const inFlow = pinned.length === 0 ? null : new Set(flow);
  const outside =
    inFlow === null ? NO_PLACES : [...new Set(pinned)].filter((index) => !inFlow.has(index)).sort((a, b) => a - b);

  const drawn: Drawn[] = [];
  let next = 0;
  for (const entry of flow) {
    if (entry === LANDING_SLOT) {
      drawn.push(LANDING_SLOT);
      continue;
    }
    while (next < outside.length && outside[next] < entry) drawn.push(heldRow(shown, outside[next++]));
    drawn.push({ index: entry });
  }
  while (next < outside.length) drawn.push(heldRow(shown, outside[next++]));
  return drawn;
}

const IN_THE_WINDOW: React.CSSProperties = { height: ROW_HEIGHT };
const OUT_OF_THE_LAYOUT: React.CSSProperties = { display: 'none' };

/** The box of one drawn row: in the list's flow, or held at its own place. */
export function rowSlotStyle(heldAt: number | null | undefined): React.CSSProperties {
  if (heldAt === undefined) return IN_THE_WINDOW;
  if (heldAt === null) return OUT_OF_THE_LAYOUT;
  return { position: 'absolute', top: heldAt, left: 0, right: 0, height: ROW_HEIGHT };
}

/** The one box a list's rows are drawn in: as tall as its places, the first mounted one at its own place. */
export function rowsBoxStyle(places: number, held: PlaceWindow): React.CSSProperties {
  return { height: placeTopPx(places), paddingTop: placeTopPx(held.start) };
}
