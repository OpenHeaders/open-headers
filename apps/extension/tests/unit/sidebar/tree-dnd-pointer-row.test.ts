/**
 * The row under the pointer while a row is dragged, by arithmetic: the
 * list as it is drawn during the drag, and the row a pointer's height
 * falls in — at rest, with rows out of the layout, and around the
 * landing slot.
 */

import { dragDisplay, LANDING_SLOT } from '@openheaders/ui/workbench/components/sidebar/tree-dnd/drag-display';
import { rowAtPointer } from '@openheaders/ui/workbench/components/sidebar/tree-dnd/pointer-row';
import { describe, expect, it } from 'vitest';

const ROW = 22;
const none = (): boolean => false;

describe('dragDisplay', () => {
  it('is the list itself while no row is gone and no landing spot is live', () => {
    expect(dragDisplay(4, none, null)).toEqual([0, 1, 2, 3]);
  });

  it('leaves the rows that are out of the layout out', () => {
    expect(dragDisplay(5, (index) => index === 1 || index === 2, null)).toEqual([0, 3, 4]);
  });

  it('draws the landing slot ahead of the row it lands before, gone or not', () => {
    expect(dragDisplay(4, none, 2)).toEqual([0, 1, LANDING_SLOT, 2, 3]);
    expect(dragDisplay(4, (index) => index === 2, 2)).toEqual([0, 1, LANDING_SLOT, 3]);
  });

  it('draws a landing slot past the last row at the end', () => {
    expect(dragDisplay(2, none, 2)).toEqual([0, 1, LANDING_SLOT]);
  });
});

describe('rowAtPointer', () => {
  it('is the row whose band holds the pointer, with its top on the screen', () => {
    expect(rowAtPointer(null, 100, ROW, 300, 300)).toEqual({ index: 0, top: 300 });
    expect(rowAtPointer(null, 100, ROW, 300, 300 + 5 * ROW + 21)).toEqual({ index: 5, top: 300 + 5 * ROW });
  });

  it('reads a list scrolled far up as it reads one at its top: the list’s top is all it is told', () => {
    const scrolledTop = 300 - 9_000 * ROW;
    expect(rowAtPointer(null, 10_000, ROW, scrolledTop, 310)).toEqual({ index: 9_000, top: 300 });
  });

  it('holds a pointer above the list to the first row and one below it to the last', () => {
    expect(rowAtPointer(null, 3, ROW, 300, 10)).toEqual({ index: 0, top: 300 });
    expect(rowAtPointer(null, 3, ROW, 300, 9_000)).toEqual({ index: 2, top: 300 + 2 * ROW });
  });

  it('skips the rows out of the layout: the pointer reads the list as it is drawn', () => {
    const shown = dragDisplay(5, (index) => index === 1 || index === 2, null);
    expect(rowAtPointer(shown, 5, ROW, 0, ROW + 1)).toEqual({ index: 3, top: ROW });
  });

  it('on the landing slot is the row beside the half of the slot the pointer is in', () => {
    const shown = dragDisplay(4, none, 2);
    expect(rowAtPointer(shown, 4, ROW, 0, 2 * ROW + 2)).toEqual({ index: 1, top: ROW });
    expect(rowAtPointer(shown, 4, ROW, 0, 2 * ROW + 20)).toEqual({ index: 2, top: 3 * ROW });
  });

  it('on a landing slot at an end is the one row beside it', () => {
    const atEnd = dragDisplay(2, none, 2);
    expect(rowAtPointer(atEnd, 2, ROW, 0, 2 * ROW + 20)).toEqual({ index: 1, top: ROW });
    const atStart = dragDisplay(2, none, 0);
    expect(rowAtPointer(atStart, 2, ROW, 0, 2)).toEqual({ index: 0, top: ROW });
  });

  it('is none for a list with no row', () => {
    expect(rowAtPointer(null, 0, ROW, 0, 10)).toBeNull();
    expect(
      rowAtPointer(
        dragDisplay(1, () => true, 0),
        1,
        ROW,
        0,
        10,
      ),
    ).toBeNull();
  });
});
