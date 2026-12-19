/**
 * A list whose rows are not all one place high: the block of an empty
 * container takes several. Where a row stands, which row a place belongs
 * to, what the window draws, where the pointer is and how far the parent
 * guide runs are all read from the list — and a list of one-place rows
 * reads as it always did.
 */

import { parentGuideLine } from '@openheaders/ui/workbench/components/sidebar/frame/parent-guide';
import {
  drawnRows,
  rowSlotStyle,
  rowsBoxStyle,
  windowFirstPlace,
} from '@openheaders/ui/workbench/components/sidebar/frame/pinned-rows';
import type { PlaceWindow } from '@openheaders/ui/workbench/components/sidebar/frame/section-window';
import {
  displayPlaces,
  rowPlacesOf,
  uniformPlaces,
} from '@openheaders/ui/workbench/components/sidebar/rows/row-places';
import { dragDisplay, LANDING_SLOT } from '@openheaders/ui/workbench/components/sidebar/tree-dnd/drag-display';
import { rowAtPointer } from '@openheaders/ui/workbench/components/sidebar/tree-dnd/pointer-row';
import { ROW_HEIGHT } from '@openheaders/ui/workbench/components/sidebar/tree-geometry';
import { BLOCK_PLACES, emptyBlockPlaces } from '@openheaders/ui/workbench/components/sidebar/trees/empty-block';
import { describe, expect, it } from 'vitest';

const held = (start: number, end: number): PlaceWindow => ({ start, end, laid: true });

/** col, its empty block (four places), a second col, a rule under it. */
const ROWS = [
  { id: 'col-a', depth: 0 },
  { id: 'col-a-empty', depth: 1, parentId: 'col-a', places: 4 },
  { id: 'col-b', depth: 0 },
  { id: 'rule-1', depth: 1, parentId: 'col-b' },
];

describe('the places an empty block takes', () => {
  it('is four with buttons, three with a sentence alone, one with its title alone', () => {
    expect(emptyBlockPlaces({ buttons: true, sentence: true })).toBe(BLOCK_PLACES.withButtons);
    expect(emptyBlockPlaces({ buttons: false, sentence: true })).toBe(BLOCK_PLACES.sentenceAlone);
    expect(emptyBlockPlaces({ buttons: false, sentence: false })).toBe(1);
    expect([BLOCK_PLACES.withButtons, BLOCK_PLACES.sentenceAlone]).toEqual([4, 3]);
  });
});

describe('rowPlacesOf', () => {
  it('reads a list of one-place rows as the list itself', () => {
    const plain: { id: string; places?: number }[] = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
    const places = rowPlacesOf(plain);
    expect(places.count).toBe(3);
    expect([0, 1, 2, 3].map((entry) => places.firstPlaceOf(entry))).toEqual([0, 1, 2, 3]);
    expect([0, 1, 2].map((place) => places.entryAt(place))).toEqual([0, 1, 2]);
    expect(places.spanOf(1)).toBe(1);
  });

  it('gives a block its places and stands the rows after it below them', () => {
    const places = rowPlacesOf(ROWS);
    expect(places.count).toBe(7);
    expect([0, 1, 2, 3, 4].map((entry) => places.firstPlaceOf(entry))).toEqual([0, 1, 5, 6, 7]);
    expect([0, 1, 2, 3, 4, 5, 6].map((place) => places.entryAt(place))).toEqual([0, 1, 1, 1, 1, 2, 3]);
    expect([0, 1, 2, 3].map((entry) => places.spanOf(entry))).toEqual([1, 4, 1, 1]);
  });

  it('holds what it read with the list, and reads two blocks', () => {
    expect(rowPlacesOf(ROWS)).toBe(rowPlacesOf(ROWS));
    const twoBlocks = [{ id: 'a', places: 3 }, { id: 'b' }, { id: 'c', places: 4 }, { id: 'd' }];
    const two = rowPlacesOf(twoBlocks);
    expect(two.count).toBe(9);
    expect([0, 1, 2, 3].map((entry) => two.firstPlaceOf(entry))).toEqual([0, 3, 4, 8]);
    expect([0, 2, 3, 4, 7, 8].map((place) => two.entryAt(place))).toEqual([0, 0, 1, 2, 2, 3]);
  });

  it('is the same arithmetic as a plain count where no row is tall', () => {
    const plain = uniformPlaces(1_000);
    expect(plain.count).toBe(1_000);
    expect(plain.firstPlaceOf(640)).toBe(640);
    expect(plain.entryAt(640)).toBe(640);
  });
});

describe('displayPlaces', () => {
  it('counts the landing slot as one place and a block as its own', () => {
    // The block's row is drawn; the slot is ahead of the last row.
    const shown = dragDisplay(ROWS.length, () => false, 3);
    expect(shown).toEqual([0, 1, 2, LANDING_SLOT, 3]);
    const places = displayPlaces(shown, ROWS);
    expect(places.count).toBe(8);
    expect([0, 1, 2, 3, 4].map((entry) => places.firstPlaceOf(entry))).toEqual([0, 1, 5, 6, 7]);
  });
});

describe('what a list with a block draws', () => {
  const places = rowPlacesOf(ROWS);

  it('draws the block once, for a window that begins in its middle, and stands it at its own first place', () => {
    // The window holds places 3..6: the block's last two, then the two rows after it.
    expect(drawnRows(null, held(3, 7), [], places)).toEqual([{ index: 1 }, { index: 2 }, { index: 3 }]);
    expect(windowFirstPlace(places, held(3, 7))).toBe(1);
    expect(rowsBoxStyle(places.count, held(3, 7), windowFirstPlace(places, held(3, 7)))).toEqual({
      height: 7 * ROW_HEIGHT,
      paddingTop: ROW_HEIGHT,
    });
  });

  it('holds a pinned row below a block at its place in the list', () => {
    expect(drawnRows(null, held(0, 1), [3], places)).toEqual([{ index: 0 }, { index: 3, heldAt: 6 * ROW_HEIGHT }]);
  });

  it('gives a block’s slot the height of its places', () => {
    expect(rowSlotStyle(undefined, 4)).toEqual({ height: 4 * ROW_HEIGHT });
    expect(rowSlotStyle(ROW_HEIGHT, 4)).toMatchObject({ top: ROW_HEIGHT, height: 4 * ROW_HEIGHT });
  });
});

describe('the row under the pointer, over a block', () => {
  const places = rowPlacesOf(ROWS);
  const at = (y: number) => rowAtPointer(null, ROWS.length, ROW_HEIGHT, 100, y, 0, places);

  it('is the block anywhere on its four places, with its own top', () => {
    expect(at(100 + ROW_HEIGHT + 1)).toEqual({ index: 1, top: 100 + ROW_HEIGHT });
    expect(at(100 + 4 * ROW_HEIGHT + 21)).toEqual({ index: 1, top: 100 + ROW_HEIGHT });
  });

  it('is the row after the block below it, at its own place', () => {
    expect(at(100 + 5 * ROW_HEIGHT + 1)).toEqual({ index: 2, top: 100 + 5 * ROW_HEIGHT });
    expect(at(100 + 6 * ROW_HEIGHT + 1)).toEqual({ index: 3, top: 100 + 6 * ROW_HEIGHT });
  });
});

describe('the parent guide over a block', () => {
  it('runs the whole of the block under its container', () => {
    expect(parentGuideLine(ROWS, 'col-a')).toMatchObject({ top: ROW_HEIGHT, height: 4 * ROW_HEIGHT });
  });

  it('starts below the block for the container after it', () => {
    expect(parentGuideLine(ROWS, 'col-b')).toMatchObject({ top: 6 * ROW_HEIGHT, height: ROW_HEIGHT });
  });
});
