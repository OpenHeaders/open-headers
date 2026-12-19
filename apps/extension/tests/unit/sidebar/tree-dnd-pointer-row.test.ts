/**
 * The row under the pointer while a row is dragged, by arithmetic: the
 * list as it is drawn during the drag, and the row a pointer's height
 * falls in — at rest, with rows out of the layout, around the landing
 * slot, and in a list that opens with rows of another tree.
 */

import { RULE_ENTITY_TYPE } from '@openheaders/core/sync';

import { dragDisplay, LANDING_SLOT } from '@openheaders/ui/workbench/components/sidebar/tree-dnd/drag-display';
import { rowAtPointer } from '@openheaders/ui/workbench/components/sidebar/tree-dnd/pointer-row';
import {
  firstOwnRow,
  type TreeDndIdConfig,
  type TreeDndRow,
} from '@openheaders/ui/workbench/components/sidebar/tree-dnd/tree-dnd-ids';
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

  it('lands a pointer over the rows of another tree, ahead of the drag’s own, on the drag’s first row', () => {
    // Rows 0 to 2 are another tree's; the drag's tree begins at row 3.
    expect(rowAtPointer(null, 10, ROW, 300, 300 + ROW + 4, 3)).toEqual({ index: 3, top: 300 + 3 * ROW });
    expect(rowAtPointer(null, 10, ROW, 300, 10, 3)).toEqual({ index: 3, top: 300 + 3 * ROW });
    expect(rowAtPointer(null, 10, ROW, 300, 300 + 5 * ROW + 4, 3)).toEqual({ index: 5, top: 300 + 5 * ROW });
  });

  it('steps past a landing slot on its way to the drag’s first row, and is none where the list holds no such row', () => {
    const shown = dragDisplay(5, none, 3);
    expect(shown).toEqual([0, 1, 2, LANDING_SLOT, 3, 4]);
    expect(rowAtPointer(shown, 5, ROW, 0, ROW + 4, 3)).toEqual({ index: 3, top: 4 * ROW });
    expect(rowAtPointer(null, 3, ROW, 0, 4, 3)).toBeNull();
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

describe('firstOwnRow', () => {
  const config: TreeDndIdConfig = {
    collectionIdPrefix: 'tpl-col-',
    folderIdPrefix: 'tpl-folder-',
    leafKinds: [{ idPrefix: 'tpl-', entityType: RULE_ENTITY_TYPE }],
  };
  const row = (id: string, kind: TreeDndRow['kind'], depth: number, parentId?: string): TreeDndRow => ({
    id,
    kind,
    depth,
    parentId,
  });
  const system = [
    row('sys-tpl-col', 'group', 0),
    row('sys-tpl-header', 'folder', 1, 'sys-tpl-col'),
    row('sys-tpl-item-bearer', 'leaf', 2, 'sys-tpl-header'),
  ];

  it('is where the tree’s own rows begin in a list that opens with another tree’s', () => {
    expect(
      firstOwnRow([...system, row('tpl-col-c1', 'group', 0), row('tpl-t1', 'leaf', 1, 'tpl-col-c1')], config),
    ).toBe(3);
    expect(firstOwnRow([row('tpl-col-c1', 'group', 0)], config)).toBe(0);
  });

  it('is none in a list that holds no row of the tree', () => {
    expect(firstOwnRow(system, config)).toBe(-1);
  });
});
