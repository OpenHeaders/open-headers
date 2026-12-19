/**
 * section-window — the places of a list that its scroller shows.
 *
 * Every place of a sidebar list is one row high (`ROW_HEIGHT`): a list
 * is as tall as its places and a place stands at its number times that
 * height. The window is arithmetic over what the list last read of its
 * scroller (`shared/virtual-window`), and nothing in the page is
 * measured for it.
 *
 * A scroller with a height shows the places at its position and a run
 * beyond each edge. One that had a height and lost it is hidden — a tool
 * window kept mounted behind another: its list keeps the window it had,
 * held to the places there are now, so a list nobody sees mounts nothing
 * new. One that never had a height is not laid out: it shows a first run
 * and no more.
 *
 * An engine holds a scroller's content to a tallest height (Chromium:
 * 33,554,428 px, a list of 1.5 million places); a list is taken to be
 * shorter than that.
 *
 * Pure — the read is `use-section-window.ts`.
 */

import { computeFixedRowWindow, type FixedRowGeometry, scrollTopForRow } from '@openheaders/ui/shared/virtual-window';
import { ROW_HEIGHT } from '../tree-geometry';

/** What a list last read of its scroller. */
export type ScrollerView =
  | { readonly state: 'unread' }
  | { readonly state: 'unlaid' }
  | {
      readonly state: 'laid';
      readonly scrollTop: number;
      readonly viewportPx: number;
      /** The scroller has no height now: what it read is from when it had one. */
      readonly hidden: boolean;
    };

export const UNREAD: ScrollerView = { state: 'unread' };
const UNLAID: ScrollerView = { state: 'unlaid' };

/** Places mounted under a scroller that never had a height. */
export const UNLAID_PLACES = 200;

/** A scroller read again: `viewportPx` is its height now, 0 for one with none. */
export function scrollerViewOf(held: ScrollerView, viewportPx: number, scrollTop: number): ScrollerView {
  if (viewportPx > 0) return { state: 'laid', scrollTop, viewportPx, hidden: false };
  if (held.state !== 'laid') return UNLAID;
  return held.hidden ? held : { ...held, hidden: true };
}

export interface PlaceWindow {
  /** First mounted place (inclusive). */
  readonly start: number;
  /** End of the mounted places (exclusive). */
  readonly end: number;
  /** The scroller has a height now: a place can be brought into its view. */
  readonly laid: boolean;
}

const geometryOf = (places: number, viewportPx: number): FixedRowGeometry => ({
  count: places,
  rowPx: ROW_HEIGHT,
  viewportPx,
  heightPx: places * ROW_HEIGHT,
});

/** The places a list of `places` mounts under a scroller read as `view`. */
export function placeWindow(view: ScrollerView, places: number): PlaceWindow {
  if (view.state === 'unread') return { start: 0, end: 0, laid: false };
  if (view.state === 'unlaid') return { start: 0, end: Math.min(places, UNLAID_PLACES), laid: false };
  const { start, end } = computeFixedRowWindow(geometryOf(places, view.viewportPx), view.scrollTop);
  return { start, end, laid: !view.hidden };
}

export function samePlaceWindow(a: PlaceWindow, b: PlaceWindow): boolean {
  return a.start === b.start && a.end === b.end && a.laid === b.laid;
}

/** The scroll position that shows a place whole, moved the least: the one given where it already shows. */
export function scrollTopToShow(places: number, place: number, viewportPx: number, scrollTop: number): number {
  return scrollTopForRow(geometryOf(places, viewportPx), place, 'nearest', scrollTop);
}

/** Where a place stands, from the top of its list. */
export function placeTopPx(place: number): number {
  return place * ROW_HEIGHT;
}
