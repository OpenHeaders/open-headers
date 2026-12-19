/**
 * pointer-row — the row under the pointer while a row is dragged, found
 * by arithmetic: the list's own top on the screen, a place's height, the
 * places its rows take (`rows/row-places.ts`) and the list as it is
 * drawn during the drag (`drag-display`). No row
 * is registered as a place to land and none is measured, so a row need
 * not be in the page to be a place to land: one that comes into view in
 * the middle of a drag — the list scrolling under a held pointer —
 * writes nothing and is landed on at once.
 *
 * The row's band rides on the collision with the pointer's y: the move
 * callback reads the target from here, not from the library's `over` —
 * which stays empty, there being nothing registered to be over.
 */

import type { Collision, CollisionDetection } from '@dnd-kit/core';
import { type ListPlaces, uniformPlaces } from '../rows/row-places';
import { LANDING_SLOT } from './drag-display';
import type { RowRect } from './tree-dnd-zone';

export interface PointerRow {
  /** The row's place in the list. */
  index: number;
  /** The row's top edge on the screen. */
  top: number;
}

/**
 * The row whose band holds `pointerY`. `shown` is the list as drawn
 * during the drag, null while it is the list itself; a pointer above the
 * first row or below the last lands on that row, and one on the landing
 * slot on the row beside the half of the slot it is in. `from` is the
 * drag's first row where the list opens with rows of another tree: a
 * pointer above it lands on it, as above a list that began there.
 * `places` is what the drawn list's entries take, absent for a list of
 * one-place rows: a row is under the pointer on any of its places, and
 * its top is its first.
 */
export function rowAtPointer(
  shown: readonly number[] | null,
  rowCount: number,
  rowPx: number,
  listTop: number,
  pointerY: number,
  from = 0,
  places: ListPlaces = uniformPlaces(shown === null ? rowCount : shown.length),
): PointerRow | null {
  const entries = shown === null ? rowCount : shown.length;
  if (entries === 0 || rowPx <= 0) return null;
  const rowAt = (entry: number): number => (shown === null ? entry : shown[entry]);
  const under = places.entryAt(Math.min(places.count - 1, Math.max(0, Math.floor((pointerY - listTop) / rowPx))));
  let entry = under;
  if (rowAt(under) === LANDING_SLOT) {
    const lowerHalf = pointerY >= listTop + (places.firstPlaceOf(under) + 0.5) * rowPx;
    const [first, second] = lowerHalf ? [under + 1, under - 1] : [under - 1, under + 1];
    entry = first >= 0 && first < entries ? first : second;
    if (entry < 0 || entry >= entries) return null;
  }
  while (rowAt(entry) === LANDING_SLOT || rowAt(entry) < from) {
    entry += 1;
    if (entry >= entries) return null;
  }
  return { index: rowAt(entry), top: listTop + places.firstPlaceOf(entry) * rowPx };
}

/** What the collision reads of the list as it stands at a pointer move. */
export interface ListNow {
  /** The element the rows are drawn in: its top is the first place's, mounted or not. */
  list: HTMLElement | null;
  nodes: readonly { readonly id: string; readonly places?: number }[];
  shown: readonly number[] | null;
  /** The places of the list as drawn (`rows/row-places.ts`). */
  places: ListPlaces;
  rowPx: number;
  /** The drag's first row in the list (`rowAtPointer`). */
  from: number;
}

/** The library's collision step over a list read by arithmetic: one rect read a move, the list's. */
export function pointerRowCollision(now: () => ListNow): CollisionDetection {
  return ({ pointerCoordinates }) => {
    const { list, nodes, shown, places, rowPx, from } = now();
    if (!pointerCoordinates || list === null) return [];
    const listTop = list.getBoundingClientRect().top;
    const row = rowAtPointer(shown, nodes.length, rowPx, listTop, pointerCoordinates.y, from, places);
    if (row === null) return [];
    const node = nodes[row.index];
    const height = (node.places ?? 1) * rowPx;
    return [{ id: node.id, data: { pointerY: pointerCoordinates.y, top: row.top, height } }];
  };
}

export interface CollisionHit {
  id: string;
  pointerY: number;
  rect: RowRect;
}

export function collisionHit(collisions: Collision[] | null): CollisionHit | null {
  const first = collisions?.[0];
  if (!first) return null;
  const { pointerY, top, height } = first.data ?? {};
  if (typeof pointerY !== 'number' || typeof top !== 'number' || typeof height !== 'number') return null;
  return { id: String(first.id), pointerY, rect: { top, height } };
}

/**
 * A different row takes the landing spot over only once the pointer
 * is this far inside it. At a row edge the two rows can name spots
 * rows apart (into a container lands right under its row; before its
 * first child's own subtree end lands rows below), and a resting
 * hand's tremor would toggle them.
 */
const EDGE_HYSTERESIS = 3;

export function insideRow(hit: CollisionHit): boolean {
  const { pointerY, rect } = hit;
  return pointerY - rect.top >= EDGE_HYSTERESIS && rect.top + rect.height - pointerY >= EDGE_HYSTERESIS;
}
