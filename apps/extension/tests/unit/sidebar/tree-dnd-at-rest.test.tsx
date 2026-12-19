/**
 * The tree's drag layer while nothing is dragged: it writes no state and
 * reads no layout, so a rebuilt list costs the one commit that draws it.
 * And while a row is dragged: the row under the pointer is found from
 * the list's own place and the rows' one height, with no row measured.
 *
 * Pins the sidebar death: with the rows measured at every rebuild, each
 * rebuild left the drag layer's own state writes pending behind its
 * commit; React counts the commits in a row that leave work pending and
 * throws past fifty, so a run of writes with no idle moment between
 * them unmounted the page.
 */

import { RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { TreeDnd } from '@openheaders/ui/workbench/components/sidebar/tree-dnd/TreeDnd';
import type { TreeDndConfig } from '@openheaders/ui/workbench/components/sidebar/tree-dnd/tree-dnd-config';
import type { TreeNode } from '@openheaders/ui/workbench/components/sidebar/types';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { Profiler, useState } from 'react';
import { flushSync } from 'react-dom';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { listFrame } from '../../helpers/section-list';

class ResizeObserverStub implements ResizeObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
}

beforeAll(() => {
  // jsdom ships no ResizeObserver; the list watches its scroller with one.
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  // jsdom ships no PointerEvent; the drag starts on a primary pointer's press.
  class PointerEventPolyfill extends MouseEvent {
    isPrimary: boolean;
    constructor(type: string, init: PointerEventInit = {}) {
      super(type, init);
      this.isPrimary = init.isPrimary ?? false;
    }
  }
  Object.defineProperty(window, 'PointerEvent', { value: PointerEventPolyfill, configurable: true });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const CONFIG: TreeDndConfig = {
  collectionIdPrefix: 'col-',
  folderIdPrefix: 'folder-',
  leafKinds: [{ idPrefix: 'rule-', entityType: RULE_ENTITY_TYPE }],
  lookupChildren: () => [],
  lookupCollections: () => [],
  move: vi.fn(),
};

const COLLECTION: TreeNode = {
  id: 'col-c1',
  kind: 'group',
  label: 'Suite',
  depth: 0,
  expandable: true,
  icon: null,
  canRename: true,
  canDelete: true,
  canAddChild: true,
};

/** One open collection holding `count` rules. */
function rows(count: number): TreeNode[] {
  const rules = Array.from(
    { length: count },
    (_, i): TreeNode => ({
      id: `rule-r${i}`,
      kind: 'leaf',
      parentId: COLLECTION.id,
      label: `Rule ${i}`,
      depth: 1,
      expandable: false,
      icon: null,
      canRename: true,
      canDelete: true,
      canAddChild: false,
    }),
  );
  return [COLLECTION, ...rules];
}

const NO_SELECTION: ReadonlySet<string> = new Set();
const renderRow = (node: TreeNode) => <div data-item-id={node.id}>{node.label}</div>;

interface TreeProps {
  first: TreeNode[];
  expose: (show: (nodes: TreeNode[]) => void) => void;
  onCommit: () => void;
}

function Tree({ first, expose, onCommit }: TreeProps) {
  const [nodes, setNodes] = useState(first);
  const [frame] = useState(listFrame);
  expose(setNodes);
  return (
    <Profiler id="tree" onRender={onCommit}>
      <TreeDnd
        frame={frame}
        nodes={nodes}
        config={CONFIG}
        selectedIds={NO_SELECTION}
        onMoved={() => {}}
        renderNode={renderRow}
        pillOf={(node) => node}
      />
    </Profiler>
  );
}

function mountTree(first: TreeNode[]) {
  let show: (nodes: TreeNode[]) => void = () => {};
  let commits = 0;
  const { container } = render(
    <Tree
      first={first}
      expose={(set) => {
        show = set;
      }}
      onCommit={() => {
        commits += 1;
      }}
    />,
  );
  return {
    container,
    show: (nodes: TreeNode[]) => show(nodes),
    commits: () => commits,
    rowCount: () => container.querySelectorAll('[data-item-id]').length,
  };
}

/**
 * Counts the two layout reads one measurement of a row is made of, and the rect reads that were of a row other
 * than `grabbed` — the one row the library reads for the pill it carries.
 */
function watchLayoutReads(grabbed: Element | null = null) {
  const real = Element.prototype.getBoundingClientRect;
  const held = grabbed?.closest('.tree-dnd-row') ?? null;
  let ofOtherRows = 0;
  const rects = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    if (this !== held && this !== grabbed && this.matches('.tree-dnd-row, [data-item-id]')) ofOtherRows += 1;
    return real.call(this);
  });
  const styles = vi.spyOn(window, 'getComputedStyle');
  return {
    rects: () => rects.mock.calls.length,
    styles: () => styles.mock.calls.length,
    ofOtherRows: () => ofOtherRows,
  };
}

describe('TreeDnd at rest', () => {
  it('stays mounted through sixty rebuilds with no idle moment between them', () => {
    const tree = mountTree(rows(1));

    act(() => {
      for (let count = 2; count <= 61; count++) flushSync(() => tree.show(rows(count)));
    });

    expect(tree.rowCount()).toBe(62);
  });

  it('draws a rebuilt list in one commit, with no rect read and no style read from its first draw', () => {
    const reads = watchLayoutReads();
    const tree = mountTree(rows(49));
    // The library's context commits once more on its first redraw, whatever it holds.
    act(() => tree.show(rows(50)));
    const drawn = tree.commits();

    for (let count = 51; count <= 60; count++) act(() => tree.show(rows(count)));

    expect({ commits: tree.commits() - drawn, rects: reads.rects(), styles: reads.styles() }).toEqual({
      commits: 10,
      rects: 0,
      styles: 0,
    });
  });

  it('finds the row under the pointer from the list alone: a landing spot shows, and no row but the grabbed one is measured', async () => {
    const tree = mountTree(rows(5));
    const grabbed = tree.container.querySelector('[data-item-id="rule-r2"]');
    if (grabbed === null) throw new Error('no row to grab');
    const reads = watchLayoutReads(grabbed);

    fireEvent.pointerDown(grabbed, { button: 0, isPrimary: true, clientX: 10, clientY: 10 });
    fireEvent.pointerMove(document, { clientX: 10, clientY: 30 });
    fireEvent.pointerMove(document, { clientX: 10, clientY: 40 });

    expect(document.querySelector('.tree-dnd-pill')).not.toBeNull();
    // A landing spot shows only where a row was found under the pointer.
    expect(tree.container.querySelector('.tree-dnd-placeholder')).not.toBeNull();
    expect(reads.ofOtherRows()).toBe(0);

    fireEvent.pointerUp(document);
    await waitFor(() => expect(document.querySelector('.tree-dnd-pill')).toBeNull());
    const atTheDrop = reads.rects();
    act(() => tree.show(rows(6)));

    expect(reads.rects()).toBe(atTheDrop);
  });
});
