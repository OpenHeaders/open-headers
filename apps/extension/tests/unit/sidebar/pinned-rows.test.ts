/**
 * What a list draws: the places its window holds and the rows pinned
 * outside it, in the list's own order — at rest and while a drag draws
 * the list with rows out and a landing slot in — and where a pinned row
 * is held.
 */

import {
  drawnRows,
  pinnedPlaces,
  rowSlotStyle,
  rowsBoxStyle,
} from '@openheaders/ui/workbench/components/sidebar/frame/pinned-rows';
import type { PlaceWindow } from '@openheaders/ui/workbench/components/sidebar/frame/section-window';
import { dragDisplay, LANDING_SLOT } from '@openheaders/ui/workbench/components/sidebar/tree-dnd/drag-display';
import { ROW_HEIGHT } from '@openheaders/ui/workbench/components/sidebar/tree-geometry';
import { describe, expect, it } from 'vitest';

const held = (start: number, end: number): PlaceWindow => ({ start, end, laid: true });
const none = (): boolean => false;

describe('drawnRows at rest', () => {
  it('is the window’s places where no row is pinned', () => {
    expect(drawnRows(null, held(3, 6), [])).toEqual([{ index: 3 }, { index: 4 }, { index: 5 }]);
  });

  it('draws a row pinned inside the window once, in the window', () => {
    expect(drawnRows(null, held(3, 6), [4])).toEqual([{ index: 3 }, { index: 4 }, { index: 5 }]);
  });

  it('holds a row pinned above the window ahead of its rows, and one below after them, each at its own place', () => {
    expect(drawnRows(null, held(10, 12), [900, 2, 2])).toEqual([
      { index: 2, heldAt: 2 * ROW_HEIGHT },
      { index: 10 },
      { index: 11 },
      { index: 900, heldAt: 900 * ROW_HEIGHT },
    ]);
  });

  it('keeps a row its neighbours as the window passes over it: above, inside, below', () => {
    const order = (start: number, end: number): number[] =>
      drawnRows(null, held(start, end), [5]).map((drawn) => (drawn === LANDING_SLOT ? LANDING_SLOT : drawn.index));
    expect(order(8, 11)).toEqual([5, 8, 9, 10]);
    expect(order(4, 7)).toEqual([4, 5, 6]);
    expect(order(0, 3)).toEqual([0, 1, 2, 5]);
  });

  it('draws only the pinned rows where the window holds no place', () => {
    expect(drawnRows(null, held(0, 0), [7])).toEqual([{ index: 7, heldAt: 7 * ROW_HEIGHT }]);
  });
});

describe('drawnRows during a drag', () => {
  it('draws the landing slot among the window’s places, and the rows as the drag lists them', () => {
    // Rows 1 and 2 travel and are out of the layout; the slot is drawn ahead of row 4.
    const shown = dragDisplay(6, (index) => index === 1 || index === 2, 4);
    expect(shown).toEqual([0, 3, LANDING_SLOT, 4, 5]);
    expect(drawnRows(shown, held(0, 5), [])).toEqual([
      { index: 0 },
      { index: 3 },
      LANDING_SLOT,
      { index: 4 },
      { index: 5 },
    ]);
  });

  it('holds the grabbed row out of the layout once it travels, between the rows it stood between', () => {
    const shown = dragDisplay(6, (index) => index === 1 || index === 2, 4);
    expect(drawnRows(shown, held(0, 5), [1])).toEqual([
      { index: 0 },
      { index: 1, heldAt: null },
      { index: 3 },
      LANDING_SLOT,
      { index: 4 },
      { index: 5 },
    ]);
  });

  it('holds a pinned row outside the window at its place in the list as it is drawn', () => {
    // Row 0 is out of the layout: row 5 stands at the fifth place, not the sixth.
    const shown = dragDisplay(1_000, (index) => index === 0, null);
    expect(drawnRows(shown, held(500, 502), [5])).toEqual([
      { index: 5, heldAt: 4 * ROW_HEIGHT },
      { index: 501 },
      { index: 502 },
    ]);
  });

  it('draws a slot at the list’s end where the window reaches it', () => {
    const shown = dragDisplay(3, none, 3);
    expect(drawnRows(shown, held(2, 4), [])).toEqual([{ index: 2 }, LANDING_SLOT]);
  });
});

describe('pinnedPlaces', () => {
  const rows = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];

  it('is the places of the pinned ids the list holds, the grabbed row’s among them', () => {
    expect(pinnedPlaces(rows, new Set(['c', 'gone']))).toEqual([2]);
    expect(pinnedPlaces(rows, new Set(['c']), 'a')).toEqual([2, 0]);
    expect(pinnedPlaces(rows, new Set(), 'b')).toEqual([1]);
  });

  it('is none for a list with no pinned row', () => {
    expect(pinnedPlaces(rows, new Set())).toEqual([]);
  });
});

describe('the boxes', () => {
  it('gives a list’s box the height of its places and stands its first mounted row at its own place', () => {
    expect(rowsBoxStyle(1_000, held(40, 110))).toEqual({ height: 1_000 * ROW_HEIGHT, paddingTop: 40 * ROW_HEIGHT });
  });

  it('gives a row in the window its one height, a held row its own place, and takes a travelling one out', () => {
    expect(rowSlotStyle(undefined)).toEqual({ height: ROW_HEIGHT });
    expect(rowSlotStyle(900 * ROW_HEIGHT)).toEqual({
      position: 'absolute',
      top: 900 * ROW_HEIGHT,
      left: 0,
      right: 0,
      height: ROW_HEIGHT,
    });
    expect(rowSlotStyle(null)).toEqual({ display: 'none' });
  });
});
