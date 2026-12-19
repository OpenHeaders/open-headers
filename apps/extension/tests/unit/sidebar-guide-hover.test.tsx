// @vitest-environment jsdom
/**
 * Hovering a sidebar row lights its parent's indent guide in the primary
 * down the parent's whole run of rows — the drop guide's picture for a
 * pointer at rest — as ONE line a list, placed from the list.
 *
 * Pins: the line runs from the parent's first child down its run, at the
 * parent's guide x, whatever of the run is in the page; a root row clears
 * it, leaving the list clears it, a live drag suspends it; a list that
 * changes under a resting pointer has the line placed again; and no row
 * is looked for in the page.
 */

import { ParentGuide } from '@openheaders/ui/workbench/components/sidebar/frame/ParentGuide';
import { type GuideRow, parentGuideLine } from '@openheaders/ui/workbench/components/sidebar/frame/parent-guide';
import { guideLeft } from '@openheaders/ui/workbench/components/sidebar/tree-dnd/tree-dnd-feedback';
import { ROW_HEIGHT } from '@openheaders/ui/workbench/components/sidebar/tree-geometry';
import { cleanup, fireEvent, render } from '@testing-library/react';
import type React from 'react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const row = (id: string, depth: number, parentId?: string): GuideRow => ({ id, depth, parentId });

// col > [a, sub > [b], c], other > [an empty container's row]
const ROWS: GuideRow[] = [
  row('col', 0),
  row('a', 1, 'col'),
  row('sub', 1, 'col'),
  row('b', 2, 'sub'),
  row('c', 1, 'col'),
  row('other', 0),
  row('other-empty', 1, 'other'),
];

/** A list with its guide; `inPage` are the rows drawn, the list's first rows where not said. */
const Tree: React.FC<{ rows: readonly GuideRow[]; inPage?: number; dragging?: boolean }> = ({
  rows,
  inPage = rows.length,
  dragging,
}) => {
  const [scroller, setScroller] = useState<HTMLDivElement | null>(null);
  return (
    <div ref={setScroller} data-testid="tree">
      {rows.slice(0, inPage).map((listed) => (
        <div key={listed.id} data-item-id={listed.id}>
          {listed.id}
        </div>
      ))}
      {scroller && <ParentGuide scroller={scroller} rows={rows} suspended={dragging} />}
    </div>
  );
};

/** The lit line as `[top, height, left]` in pixels; null while none is lit. */
function line(tree: HTMLElement): [number, number, number] | null {
  const lit = tree.querySelector<HTMLElement>('.rules-sidebar-item-guide--parent');
  if (lit === null) throw new Error('no guide');
  if (lit.hidden) return null;
  return [Number.parseFloat(lit.style.top), Number.parseFloat(lit.style.height), Number.parseFloat(lit.style.left)];
}

describe('parentGuideLine', () => {
  it('runs from the parent’s first child down its whole run, at the parent’s guide x', () => {
    expect(parentGuideLine(ROWS, 'col')).toEqual({
      parentId: 'col',
      top: ROW_HEIGHT,
      height: 4 * ROW_HEIGHT,
      left: guideLeft(0),
    });
    expect(parentGuideLine(ROWS, 'sub')).toEqual({
      parentId: 'sub',
      top: 3 * ROW_HEIGHT,
      height: ROW_HEIGHT,
      left: guideLeft(1),
    });
  });

  it('is none for a row the list does not hold, and for one with no row under it', () => {
    expect(parentGuideLine(ROWS, 'gone')).toBeNull();
    expect(parentGuideLine(ROWS, 'c')).toBeNull();
  });
});

describe('ParentGuide', () => {
  it('lights one line down the hovered row’s parent run, in the indent guides’ own classes', () => {
    const { getByTestId, getByText } = render(<Tree rows={ROWS} />);
    const tree = getByTestId('tree');
    expect(line(tree)).toBeNull();

    fireEvent.mouseOver(getByText('a'));
    expect(line(tree)).toEqual([ROW_HEIGHT, 4 * ROW_HEIGHT, guideLeft(0)]);
    expect(tree.querySelectorAll('.rules-sidebar-item-guide.rules-sidebar-item-guide--parent')).toHaveLength(1);

    fireEvent.mouseOver(getByText('b'));
    expect(line(tree)).toEqual([3 * ROW_HEIGHT, ROW_HEIGHT, guideLeft(1)]);
  });

  it('lights an empty container’s guide from the row that says it is empty', () => {
    const { getByTestId, getByText } = render(<Tree rows={ROWS} />);
    fireEvent.mouseOver(getByText('other-empty'));
    expect(line(getByTestId('tree'))).toEqual([6 * ROW_HEIGHT, ROW_HEIGHT, guideLeft(0)]);
  });

  it('clears on a root row and when the pointer leaves the list', () => {
    const { getByTestId, getByText } = render(<Tree rows={ROWS} />);
    const tree = getByTestId('tree');
    fireEvent.mouseOver(getByText('c'));
    expect(line(tree)).not.toBeNull();
    fireEvent.mouseOver(getByText('other'));
    expect(line(tree)).toBeNull();
    fireEvent.mouseOver(getByText('c'));
    fireEvent.mouseLeave(tree);
    expect(line(tree)).toBeNull();
  });

  it('stays dark while a drag is live, and goes dark when one starts', () => {
    const { getByTestId, getByText, rerender } = render(<Tree rows={ROWS} dragging />);
    const tree = getByTestId('tree');
    fireEvent.mouseOver(getByText('a'));
    expect(line(tree)).toBeNull();

    rerender(<Tree rows={ROWS} />);
    fireEvent.mouseOver(getByText('a'));
    expect(line(tree)).not.toBeNull();
    rerender(<Tree rows={ROWS} dragging />);
    expect(line(tree)).toBeNull();
  });

  it('is placed again when the list changes under a resting pointer, and goes with its parent', () => {
    const { getByTestId, getByText, rerender } = render(<Tree rows={ROWS} />);
    const tree = getByTestId('tree');
    fireEvent.mouseOver(getByText('a'));

    rerender(<Tree rows={[...ROWS.slice(0, 5), row('d', 1, 'col'), ...ROWS.slice(5)]} />);
    expect(line(tree)).toEqual([ROW_HEIGHT, 5 * ROW_HEIGHT, guideLeft(0)]);

    rerender(<Tree rows={ROWS.slice(5)} />);
    expect(line(tree)).toBeNull();
  });

  it('runs the whole run though one row of it is in the page, and looks for no row in the page', () => {
    const many = [row('col', 0), ...Array.from({ length: 5_000 }, (_, at) => row(`r${at}`, 1, 'col'))];
    const { getByTestId, getByText } = render(<Tree rows={many} inPage={3} />);
    const hovered = getByText('r1');
    const one = vi.spyOn(Element.prototype, 'querySelector');
    const all = vi.spyOn(Element.prototype, 'querySelectorAll');

    fireEvent.mouseOver(hovered);

    const searches = one.mock.calls.length + all.mock.calls.length;
    one.mockRestore();
    all.mockRestore();
    expect(searches).toBe(0);
    expect(line(getByTestId('tree'))).toEqual([ROW_HEIGHT, 5_000 * ROW_HEIGHT, guideLeft(0)]);
  });
});
