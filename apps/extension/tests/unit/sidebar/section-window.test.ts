/**
 * The places of a list that its scroller shows, by arithmetic: what a
 * scroller with a height shows, what a hidden one keeps, what one never
 * laid out shows, and where a scroller is moved to show a place.
 */

import {
  placeTopPx,
  placeWindow,
  type ScrollerView,
  samePlaceWindow,
  scrollerViewOf,
  scrollTopToShow,
  UNLAID_PLACES,
  UNREAD,
} from '@openheaders/ui/workbench/components/sidebar/frame/section-window';
import { ROW_HEIGHT } from '@openheaders/ui/workbench/components/sidebar/tree-geometry';
import { describe, expect, it } from 'vitest';

const VIEWPORT = 400;
/** The run mounted beyond each edge of the viewport (`shared/virtual-window`). */
const BEYOND = 600;

const laid = (scrollTop: number, viewportPx = VIEWPORT): ScrollerView => scrollerViewOf(UNREAD, viewportPx, scrollTop);

describe('scrollerViewOf', () => {
  it('reads a scroller with a height as laid out, where it stands', () => {
    expect(laid(88)).toEqual({ state: 'laid', scrollTop: 88, viewportPx: VIEWPORT, hidden: false });
  });

  it('reads one that never had a height as not laid out', () => {
    expect(scrollerViewOf(UNREAD, 0, 0)).toEqual({ state: 'unlaid' });
    expect(scrollerViewOf(scrollerViewOf(UNREAD, 0, 0), 0, 0)).toEqual({ state: 'unlaid' });
  });

  it('keeps what a scroller read while it had a height once it has none, and marks it hidden', () => {
    const hidden = scrollerViewOf(laid(880), 0, 0);
    expect(hidden).toEqual({ state: 'laid', scrollTop: 880, viewportPx: VIEWPORT, hidden: true });
    expect(scrollerViewOf(hidden, 0, 0)).toBe(hidden);
    expect(scrollerViewOf(hidden, VIEWPORT, 880)).toEqual({ ...hidden, hidden: false });
  });
});

describe('placeWindow', () => {
  it('holds no place before the scroller is read', () => {
    expect(placeWindow(UNREAD, 10_000)).toEqual({ start: 0, end: 0, laid: false });
  });

  it('holds a first run under a scroller never laid out, and no more than the list has', () => {
    const unlaid = scrollerViewOf(UNREAD, 0, 0);
    expect(placeWindow(unlaid, 10_000)).toEqual({ start: 0, end: UNLAID_PLACES, laid: false });
    expect(placeWindow(unlaid, 12)).toEqual({ start: 0, end: 12, laid: false });
  });

  it('holds what the scroller shows and a run beyond each edge, whatever the list’s length', () => {
    for (const places of [1_000, 10_000, 1_000_000]) {
      expect(placeWindow(laid(0), places)).toEqual({
        start: 0,
        end: Math.ceil((VIEWPORT + BEYOND) / ROW_HEIGHT),
        laid: true,
      });
      const scrollTop = 500 * ROW_HEIGHT;
      expect(placeWindow(laid(scrollTop), places)).toEqual({
        start: Math.floor((scrollTop - BEYOND) / ROW_HEIGHT),
        end: Math.ceil((scrollTop + VIEWPORT + BEYOND) / ROW_HEIGHT),
        laid: true,
      });
    }
  });

  it('holds every place of a list shorter than its window', () => {
    expect(placeWindow(laid(0), 7)).toEqual({ start: 0, end: 7, laid: true });
    expect(placeWindow(laid(0), 0)).toEqual({ start: 0, end: 0, laid: true });
  });

  it('holds the list’s last places where the scroller stands past a list that shrank', () => {
    const { start, end } = placeWindow(laid(9_000 * ROW_HEIGHT), 100);
    expect(end).toBe(100);
    expect(start).toBe(Math.floor((100 * ROW_HEIGHT - VIEWPORT - BEYOND) / ROW_HEIGHT));
  });

  it('keeps under a hidden scroller the window it had, held to the places there are now', () => {
    const hidden = scrollerViewOf(laid(500 * ROW_HEIGHT), 0, 0);
    const shown = placeWindow(laid(500 * ROW_HEIGHT), 10_000);
    expect(placeWindow(hidden, 10_000)).toEqual({ ...shown, laid: false });
    expect(placeWindow(hidden, 20).end).toBe(20);
  });
});

describe('samePlaceWindow', () => {
  it('is the same window while a scroll crosses no row’s edge, and another once it does', () => {
    const at = placeWindow(laid(500 * ROW_HEIGHT + 1), 10_000);
    expect(samePlaceWindow(at, placeWindow(laid(500 * ROW_HEIGHT + 3), 10_000))).toBe(true);
    expect(samePlaceWindow(at, placeWindow(laid(501 * ROW_HEIGHT + 1), 10_000))).toBe(false);
    expect(samePlaceWindow(at, { ...at, laid: false })).toBe(false);
  });
});

describe('scrollTopToShow', () => {
  it('leaves the scroller where a place already shows whole', () => {
    expect(scrollTopToShow(10_000, 5, VIEWPORT, 0)).toBe(0);
    expect(scrollTopToShow(10_000, 510, VIEWPORT, 500 * ROW_HEIGHT)).toBe(500 * ROW_HEIGHT);
  });

  it('moves the least that shows it: its top to the top edge from above, its bottom to the bottom edge from below', () => {
    expect(scrollTopToShow(10_000, 100, VIEWPORT, 500 * ROW_HEIGHT)).toBe(placeTopPx(100));
    expect(scrollTopToShow(10_000, 900, VIEWPORT, 500 * ROW_HEIGHT)).toBe(placeTopPx(901) - VIEWPORT);
  });

  it('shows the list’s last place at the end of its travel', () => {
    expect(scrollTopToShow(1_000, 999, VIEWPORT, 0)).toBe(1_000 * ROW_HEIGHT - VIEWPORT);
  });

  it('moves nothing in a list that fits its scroller', () => {
    expect(scrollTopToShow(5, 4, VIEWPORT, 0)).toBe(0);
  });
});
