// @vitest-environment jsdom
/**
 * A section's body — its scroller and its one list — in a scroller of a
 * known height. jsdom lays nothing out, so the scroller's height is
 * handed to it here and its resize is told by hand.
 *
 * Pins:
 *   - the rows in the page are the ones the scroller shows, in a box as
 *     tall as the whole list with the first mounted row at its own place;
 *   - a scroll step mounts the rows that came into view, and a step that
 *     crosses no row's edge draws nothing;
 *   - the row being renamed and a row with an open menu stay in the page
 *     when the list scrolls away, each at its own place, as the same
 *     element when the list scrolls back;
 *   - an ask to bring a row into view moves the scroller the least that
 *     shows it and puts the row in the page; an ask whose row is not
 *     listed waits for the list that lists it;
 *   - a hidden scroller keeps the window it had and mounts nothing new,
 *     and serves a waiting ask once it has a height again;
 *   - a scroller never laid out shows a first run;
 *   - a drag list is windowed the same, its other tree's rows among it;
 *   - a section with no row shows its empty state, none under a filter.
 */

import { RULE_ENTITY_TYPE } from '@openheaders/core/sync';
import { SectionRows } from '@openheaders/ui/workbench/components/sidebar/frame/SectionRows';
import { UNLAID_PLACES } from '@openheaders/ui/workbench/components/sidebar/frame/section-window';
import type { SectionList } from '@openheaders/ui/workbench/components/sidebar/frame/use-section-list';
import type { TreeRow } from '@openheaders/ui/workbench/components/sidebar/rows/tree-row';
import type { TreeDndConfig } from '@openheaders/ui/workbench/components/sidebar/tree-dnd/tree-dnd-config';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { sectionList } from '../../helpers/section-list';

const ROW_PX = 22;
const VIEWPORT_PX = 400;
/** The rows a 400 px scroller mounts: what it shows and 600 px beyond each edge, and one for a row cut at an edge. */
const WINDOW_ROWS = Math.ceil((VIEWPORT_PX + 2 * 600) / ROW_PX) + 1;

/** The scrollers' height, as the page would lay them out; 0 for a scroller with none. */
let viewportPx = VIEWPORT_PX;
const resized = new Set<() => void>();

class ResizeObserverStub implements ResizeObserver {
  constructor(private readonly tell: ResizeObserverCallback) {}
  observe(): void {
    resized.add(this.told);
  }
  unobserve(): void {}
  disconnect(): void {
    resized.delete(this.told);
  }
  private readonly told = (): void => this.tell([], this);
}

/** The scrollers take another height: a tool window hidden behind another, or shown again. */
function resizeTo(px: number): void {
  viewportPx = px;
  act(() => {
    for (const tell of [...resized]) tell();
  });
}

beforeEach(() => {
  viewportPx = VIEWPORT_PX;
  resized.clear();
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(function (this: HTMLElement) {
    return this.style.overflowY === 'auto' ? viewportPx : 0;
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** `count` rows of one tree, flat. */
function flat(count: number): TreeRow[] {
  return Array.from({ length: count }, (_, at) => ({
    id: `row-${at}`,
    tree: 'listed',
    kind: 'leaf',
    label: `Row ${at}`,
    depth: 0,
    expandable: false,
    of: {},
  }));
}

function mount(rows: readonly TreeRow[], over: Partial<SectionList> = {}, config: TreeDndConfig | null = null) {
  let list = sectionList(over);
  const body = (listed: readonly TreeRow[]) => <SectionRows list={list} rows={listed} dndConfig={config} />;
  const { container, rerender } = render(body(rows));
  const scroller = container.querySelector<HTMLElement>('.oh-scroll-topline');
  if (scroller === null) throw new Error('no scroller');
  const ids = (): string[] =>
    [...container.querySelectorAll('[data-item-id]')].map((row) => row.getAttribute('data-item-id') ?? '');
  return {
    container,
    scroller,
    list: () => list,
    ids,
    box: (): HTMLElement => {
      const box = container.querySelector<HTMLElement>('.rules-sidebar-rows');
      if (box === null) throw new Error('no list');
      return box;
    },
    slotOf: (id: string): HTMLElement => {
      const slot = container
        .querySelector(`[data-item-id="${id}"]`)
        ?.closest<HTMLElement>('.rules-sidebar-row-slot, .tree-dnd-row');
      if (!slot) throw new Error(`${id} is not in the page`);
      return slot;
    },
    scrollTo(place: number): void {
      scroller.scrollTop = place * ROW_PX;
      fireEvent.scroll(scroller);
    },
    /** The section renders again: other rows, or another fact of its list. */
    again(listed: readonly TreeRow[], change: Partial<SectionList> = {}): void {
      list = { ...list, ...change };
      rerender(body(listed));
    },
  };
}

describe('a section’s list in a scroller 400 px tall', () => {
  it('holds in the page the rows its scroller shows, in a box as tall as the whole list', () => {
    const section = mount(flat(1_000));

    expect(section.ids()).toEqual(flat(Math.ceil((VIEWPORT_PX + 600) / ROW_PX)).map((row) => row.id));
    expect(section.box().style.height).toBe(`${1_000 * ROW_PX}px`);
    expect(section.box().style.paddingTop).toBe('0px');
  });

  it('mounts at a scroll step the rows that came into view, the first at its own place', () => {
    const section = mount(flat(1_000));

    section.scrollTo(500);

    const first = Math.floor((500 * ROW_PX - 600) / ROW_PX);
    expect(section.ids().length).toBeLessThanOrEqual(WINDOW_ROWS);
    expect(section.ids()[0]).toBe(`row-${first}`);
    expect(section.ids()).toContain('row-500');
    expect(section.box().style.paddingTop).toBe(`${first * ROW_PX}px`);
    expect(section.box().style.height).toBe(`${1_000 * ROW_PX}px`);
  });

  it('draws nothing at a scroll step that crosses no row’s edge', () => {
    const renderRow = vi.fn(sectionList().renderRow);
    const section = mount(flat(1_000), { renderRow });
    section.scrollTo(500);
    renderRow.mockClear();

    section.scroller.scrollTop = 500 * ROW_PX + 3;
    fireEvent.scroll(section.scroller);

    expect(renderRow).not.toHaveBeenCalled();
  });

  it('holds every row of a list shorter than its scroller’s window', () => {
    const section = mount(flat(7));
    expect(section.ids()).toHaveLength(7);
    expect(section.box().style.height).toBe(`${7 * ROW_PX}px`);
  });

  it('follows a list that grows and shrinks under a scroller that stands still', () => {
    const section = mount(flat(10));
    expect(section.ids()).toHaveLength(10);

    section.again(flat(1_000));
    expect(section.ids()).toHaveLength(Math.ceil((VIEWPORT_PX + 600) / ROW_PX));

    section.again(flat(3));
    expect(section.ids()).toEqual(['row-0', 'row-1', 'row-2']);
  });
});

describe('a pinned row', () => {
  it('keeps the row being renamed in the page when the list scrolls away, at its own place', () => {
    const rows = flat(1_000);
    const section = mount(rows, { renamingId: 'row-5' });
    const renamed = section.slotOf('row-5');

    section.scrollTo(700);

    expect(section.ids()).toContain('row-5');
    expect(section.ids()[0]).toBe('row-5');
    expect(section.slotOf('row-5')).toBe(renamed);
    expect(renamed.style.position).toBe('absolute');
    expect(renamed.style.top).toBe(`${5 * ROW_PX}px`);
    expect(section.ids().length).toBeLessThanOrEqual(WINDOW_ROWS + 1);
  });

  it('is the same element back in the list’s flow when the list scrolls back, and leaves the page once it is let go', () => {
    const rows = flat(1_000);
    const section = mount(rows, { renamingId: 'row-5' });
    const renamed = section.slotOf('row-5');
    section.scrollTo(700);

    section.scrollTo(0);
    expect(section.slotOf('row-5')).toBe(renamed);
    expect(renamed.style.position).toBe('');
    expect(section.ids().slice(0, 7)).toEqual(flat(7).map((row) => row.id));

    section.scrollTo(700);
    section.again(rows, { renamingId: null });
    expect(section.ids()).not.toContain('row-5');
  });

  it('keeps a row below the window after the window’s rows', () => {
    const section = mount(flat(1_000), { renamingId: 'row-900' });
    const ids = section.ids();
    expect(ids.at(-1)).toBe('row-900');
    expect(section.slotOf('row-900').style.top).toBe(`${900 * ROW_PX}px`);
  });

  it('keeps a row with an open menu in the page, and lets it go when the menu closes', () => {
    const section = mount(flat(1_000));
    act(() => section.list().openMenus.tell('row-3', true));
    section.scrollTo(700);
    expect(section.ids()[0]).toBe('row-3');

    act(() => section.list().openMenus.tell('row-3', false));
    expect(section.ids()).not.toContain('row-3');
  });

  it('draws no pinned row twice, and none the list does not hold', () => {
    const section = mount(flat(50), { renamingId: 'row-4' });
    act(() => section.list().openMenus.tell('row-4', true));
    act(() => section.list().openMenus.tell('gone', true));
    expect(section.ids().filter((id) => id === 'row-4')).toHaveLength(1);
    expect(section.ids()).toHaveLength(Math.ceil((VIEWPORT_PX + 600) / ROW_PX));
  });
});

describe('a row asked into view', () => {
  it('moves the scroller the least that shows it, and puts it in the page', () => {
    const section = mount(flat(1_000));
    expect(section.ids()).not.toContain('row-900');

    act(() => section.list().reveal.ask('row-900'));

    expect(section.scroller.scrollTop).toBe(901 * ROW_PX - VIEWPORT_PX);
    expect(section.ids()).toContain('row-900');
    expect(section.list().reveal.read()).toBeNull();
  });

  it('moves nothing for a row that already shows', () => {
    const section = mount(flat(1_000));
    act(() => section.list().reveal.ask('row-3'));
    expect(section.scroller.scrollTop).toBe(0);
    expect(section.list().reveal.read()).toBeNull();
  });

  it('brings a row above the scroller’s position to its top edge', () => {
    const section = mount(flat(1_000));
    section.scrollTo(500);
    act(() => section.list().reveal.ask('row-100'));
    expect(section.scroller.scrollTop).toBe(100 * ROW_PX);
    expect(section.ids()).toContain('row-100');
  });

  it('leaves an ask whose row is not listed standing, and serves it at the commit that lists the row', () => {
    const section = mount(flat(50));
    act(() => section.list().reveal.ask('row-900'));
    expect(section.scroller.scrollTop).toBe(0);
    expect(section.list().reveal.read()).toEqual({ id: 'row-900' });

    section.again(flat(1_000));

    expect(section.scroller.scrollTop).toBe(901 * ROW_PX - VIEWPORT_PX);
    expect(section.ids()).toContain('row-900');
    expect(section.list().reveal.read()).toBeNull();
  });

  it('is served by the list that holds the row, and by no other', () => {
    const list = sectionList();
    const { container } = render(
      <>
        <SectionRows list={list} rows={flat(1_000)} />
        <SectionRows list={list} rows={flat(1_000).map((row) => ({ ...row, id: `other-${row.id}` }))} />
      </>,
    );
    const [first, second] = container.querySelectorAll<HTMLElement>('.oh-scroll-topline');

    act(() => list.reveal.ask('other-row-900'));

    expect(first.scrollTop).toBe(0);
    expect(second.scrollTop).toBe(901 * ROW_PX - VIEWPORT_PX);
  });
});

describe('a scroller with no height', () => {
  it('keeps, once hidden, the window it had and mounts nothing new as its list is made again', () => {
    const renderRow = vi.fn(sectionList().renderRow);
    const section = mount(flat(1_000), { renderRow });
    section.scrollTo(500);
    const shown = section.ids();

    resizeTo(0);
    expect(section.ids()).toEqual(shown);

    section.again(flat(1_000));
    expect(section.ids()).toEqual(shown);
    expect(section.ids().length).toBeLessThanOrEqual(WINDOW_ROWS);
  });

  it('holds a hidden list to the rows there are', () => {
    const section = mount(flat(1_000));
    section.scrollTo(500);
    resizeTo(0);

    section.again(flat(20));
    expect(section.ids()).toEqual(flat(20).map((row) => row.id));
    expect(section.box().style.height).toBe(`${20 * ROW_PX}px`);
  });

  it('leaves an ask standing while hidden, and serves it once the scroller has a height again', () => {
    const section = mount(flat(1_000));
    resizeTo(0);
    act(() => section.list().reveal.ask('row-900'));
    expect(section.list().reveal.read()).toEqual({ id: 'row-900' });
    expect(section.ids()).not.toContain('row-900');

    resizeTo(VIEWPORT_PX);

    expect(section.scroller.scrollTop).toBe(901 * ROW_PX - VIEWPORT_PX);
    expect(section.ids()).toContain('row-900');
  });

  it('shows a first run where it was never laid out, and the window once it is', () => {
    viewportPx = 0;
    const section = mount(flat(1_000));
    expect(section.ids()).toHaveLength(UNLAID_PLACES);

    resizeTo(VIEWPORT_PX);
    expect(section.ids()).toHaveLength(Math.ceil((VIEWPORT_PX + 600) / ROW_PX));
  });
});

describe('a drag list', () => {
  const CONFIG: TreeDndConfig = {
    collectionIdPrefix: 'col-',
    folderIdPrefix: 'folder-',
    leafKinds: [{ idPrefix: 'rule-', entityType: RULE_ENTITY_TYPE }],
    lookupChildren: () => [],
    lookupCollections: () => [],
    move: vi.fn(),
  };

  /** Three rows of another tree, then a collection of `count` rules. */
  function tree(count: number): TreeRow[] {
    const row = (id: string, kind: TreeRow['kind'], depth: number, parentId?: string): TreeRow => ({
      id,
      tree: 'listed',
      kind,
      label: id,
      depth,
      expandable: kind !== 'leaf',
      ...(parentId === undefined ? {} : { parentId }),
      of: {},
    });
    return [
      row('sys-group', 'group', 0),
      row('sys-folder', 'folder', 1, 'sys-group'),
      row('sys-item', 'leaf', 2, 'sys-folder'),
      row('col-c1', 'group', 0),
      ...Array.from({ length: count }, (_, at) => row(`rule-r${at}`, 'leaf', 1, 'col-c1')),
    ];
  }

  it('holds in the page the rows its scroller shows, the other tree’s rows among them, in one box', () => {
    const section = mount(tree(1_000), {}, CONFIG);

    const ids = section.ids();
    expect(ids.slice(0, 5)).toEqual(['sys-group', 'sys-folder', 'sys-item', 'col-c1', 'rule-r0']);
    expect(ids).toHaveLength(Math.ceil((VIEWPORT_PX + 600) / ROW_PX));
    expect(section.container.querySelectorAll('.tree-dnd-list')).toHaveLength(1);
    expect(section.box().style.height).toBe(`${1_004 * ROW_PX}px`);
  });

  it('makes a drag source of its own tree’s rows, and of no row of the other', () => {
    const section = mount(tree(10), {}, CONFIG);
    const source = (id: string): string | null => section.slotOf(id).getAttribute('aria-roledescription');
    expect(source('rule-r3')).toBe('draggable');
    expect(source('col-c1')).toBe('draggable');
    expect(source('sys-item')).toBeNull();
  });

  it('keeps a pinned row at its own place when the list scrolls away, and serves an ask', () => {
    const section = mount(tree(1_000), { renamingId: 'rule-r2' }, CONFIG);
    section.scrollTo(700);
    expect(section.ids()[0]).toBe('rule-r2');
    // Three rows of the other tree and the collection stand above the rules.
    expect(section.slotOf('rule-r2').style.top).toBe(`${6 * ROW_PX}px`);

    act(() => section.list().reveal.ask('rule-r999'));
    expect(section.scroller.scrollTop).toBe(1_004 * ROW_PX - VIEWPORT_PX);
    expect(section.ids()).toContain('rule-r999');
  });
});

describe('a section with no row', () => {
  it('shows its empty state with the roads it is handed, and none under a live filter', () => {
    const create = vi.fn();
    const list = sectionList();
    const empty = {
      title: 'No rules yet',
      sentence: 'Create a collection to hold your rules.',
      actions: [{ label: 'New collection', onClick: create }],
    };
    const body = (filterActive: boolean) => <SectionRows list={{ ...list, filterActive }} rows={[]} empty={empty} />;
    const { container, rerender } = render(body(false));

    // The block an empty container shows: its title, its sentence and its button, on four rows of room.
    const block = container.querySelector<HTMLElement>('.rules-sidebar-placeholder.rules-sidebar-empty-state');
    if (block === null) throw new Error('no empty state');
    expect(block.querySelector('.rules-sidebar-placeholder-title')?.textContent).toBe('No rules yet');
    expect(block.querySelector('.rules-sidebar-placeholder-message')?.textContent).toBe(empty.sentence);
    expect(block.style.height).toBe(`${4 * ROW_PX}px`);
    const road = block.querySelector<HTMLElement>('.rules-sidebar-create-btn');
    if (road === null) throw new Error('no road');
    expect(road.textContent).toBe('New collection');
    fireEvent.click(road);
    expect(create).toHaveBeenCalledTimes(1);
    expect(container.querySelector('.rules-sidebar-rows')).toBeNull();

    rerender(body(true));
    expect(container.querySelector('.rules-sidebar-empty-state')).toBeNull();
  });

  it('says its title alone, on one row, where no road is handed', () => {
    const { container } = render(
      <SectionRows
        list={sectionList()}
        rows={[]}
        empty={{ title: 'No rules yet', sentence: 'Create a collection to hold your rules.', actions: [] }}
      />,
    );
    const block = container.querySelector<HTMLElement>('.rules-sidebar-empty-state');
    expect(block?.textContent).toBe('No rules yet');
    expect(block?.style.height).toBe(`${ROW_PX}px`);
    expect(container.querySelector('.rules-sidebar-create-btn')).toBeNull();
  });

  it('draws nothing where the section hands no empty state', () => {
    const { container } = render(<SectionRows list={sectionList()} rows={[]} />);
    expect(container.querySelector('.rules-sidebar-placeholder')).toBeNull();
  });

  it('takes the room its view has left, or is as tall as its rows where it is told to', () => {
    const { container } = render(
      <>
        <SectionRows list={sectionList()} rows={[]} />
        <SectionRows list={sectionList()} rows={[]} fills={false} />
      </>,
    );
    const [filling, fitting] = container.querySelectorAll<HTMLElement>('.oh-scroll-topline');
    expect(filling.style.flex).not.toBe('');
    expect(fitting.style.flex).toBe('');
    expect(fitting.style.overflowY).toBe('auto');
  });
});
