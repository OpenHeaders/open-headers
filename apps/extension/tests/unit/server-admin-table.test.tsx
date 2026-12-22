/**
 * The Administration table (`AdminTable`): a head over a row a line, the
 * cells in the columns' order and at their widths; a press on a sorting
 * column's head orders the rows by it, again the other way, a third
 * time back to their own order; one row stands open with its line right
 * under it; a list with no row says so, under its head as it is where a
 * search or a filter left none and under heads that are their names
 * alone where it holds no line at all; the rows scroll under a head
 * that stands; only a window of a long list is mounted; and a press on
 * a column's funnel, or in its menu, is the filter's, never a sort.
 */

import AdminTable from '@openheaders/ui/workbench/components/server-admin/AdminTable';
import type { AdminColumn } from '@openheaders/ui/workbench/components/server-admin/admin-columns';
import type { ColumnFilter } from '@openheaders/ui/workbench/components/server-admin/list-filter';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { funnel, valuesOffered } from '../helpers/column-filter';
import '../helpers/resize-observer';

interface Item {
  id: string;
  name: string;
  seen: number;
}

const ITEMS: Item[] = [
  { id: 'a', name: 'Alpha', seen: 3 },
  { id: 'b', name: 'Beta', seen: 1 },
  { id: 'c', name: 'Gamma', seen: 2 },
];

const COLUMNS: AdminColumn<Item>[] = [
  { key: 'name', title: 'Name', render: (item) => item.name },
  { key: 'seen', title: 'Seen', width: 80, sorter: (a, b) => a.seen - b.seen, render: (item) => String(item.seen) },
];

function draw(
  overrides: {
    rows?: readonly Item[];
    openKey?: string | null;
    empty?: string;
    none?: string;
    filter?: ColumnFilter;
  } = {},
): void {
  render(
    <AdminTable<Item>
      rows={overrides.rows ?? ITEMS}
      rowKey={(item) => item.id}
      columns={COLUMNS.map((column) => (column.key === 'seen' ? { ...column, filter: overrides.filter } : column))}
      onRow={(item) => ({ 'data-testid': `row-${item.id}` })}
      openKey={overrides.openKey ?? null}
      renderOpen={(item) => <div data-testid={`open-${item.id}`}>{item.name} open</div>}
      empty={overrides.empty}
      none={overrides.none}
    />,
  );
}

function order(): Array<string | null> {
  return screen.getAllByTestId(/^row-/).map((row) => row.getAttribute('data-testid'));
}

afterEach(cleanup);

describe('the Administration table', () => {
  it('draws a head of its columns over a row a line, the cells in the columns’ order', () => {
    draw();
    expect(screen.getAllByRole('columnheader').map((head) => head.textContent)).toEqual(['Name', 'Seen']);
    expect(order()).toEqual(['row-a', 'row-b', 'row-c']);
    expect(
      within(screen.getByTestId('row-b'))
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['Beta', '1']);
  });

  it('keeps a column’s width, head and cells alike, and gives the room left to the one with none', () => {
    draw();
    const [nameHead, seenHead] = screen.getAllByRole('columnheader');
    const [nameCell, seenCell] = within(screen.getByTestId('row-a')).getAllByRole('cell');
    expect([seenHead.style.flex, seenCell.style.flex]).toEqual(['0 1 80px', '0 1 80px']);
    expect([nameHead.style.flex, nameCell.style.flex]).toEqual(['1 1 0px', '1 1 0px']);
    // What a row is stays readable in a pane too narrow for every width.
    expect([nameHead.style.minWidth, nameCell.style.minWidth]).toEqual(['200px', '200px']);
  });

  it('orders the rows by a sorting column: ascending, then descending, then their own order again', () => {
    draw();
    const seen = screen.getAllByRole('columnheader')[1];
    fireEvent.click(seen);
    expect(order()).toEqual(['row-b', 'row-c', 'row-a']);
    expect(seen.getAttribute('aria-sort')).toBe('ascending');
    fireEvent.keyDown(seen, { key: 'Enter' });
    expect(order()).toEqual(['row-a', 'row-c', 'row-b']);
    expect(seen.getAttribute('aria-sort')).toBe('descending');
    fireEvent.click(seen);
    expect(order()).toEqual(['row-a', 'row-b', 'row-c']);
    expect(seen.getAttribute('aria-sort')).toBeNull();
    // A column without a sort takes no press.
    fireEvent.click(screen.getAllByRole('columnheader')[0]);
    expect(order()).toEqual(['row-a', 'row-b', 'row-c']);
  });

  it('draws the open line right under its row, and none for a key it does not hold', () => {
    draw({ openKey: 'b' });
    expect(screen.getByTestId('row-b').nextElementSibling?.contains(screen.getByTestId('open-b'))).toBe(true);
    expect(screen.queryByTestId('open-a')).toBeNull();
    cleanup();
    draw({ openKey: 'gone' });
    expect(screen.queryAllByTestId(/^open-/)).toEqual([]);
  });

  it('says so where it holds no row', () => {
    draw({ rows: [], empty: 'No item matches.' });
    expect(screen.getByText('No item matches.')).toBeTruthy();
    expect(screen.queryAllByTestId(/^row-/)).toEqual([]);
  });

  it('keeps its head as it is where a filter leaves no row: the funnel that lets the pick go, and the sort', () => {
    draw({
      rows: [],
      empty: 'No item matches.',
      filter: { picked: ['old'], single: false, offered: () => [], onPick: () => undefined },
    });
    const seen = screen.getAllByRole('columnheader')[1];
    expect(funnel('seen').getAttribute('aria-pressed')).toBe('true');
    expect(seen.querySelector('.oh-admin-head-carets')).not.toBeNull();
    fireEvent.click(seen);
    expect(seen.getAttribute('aria-sort')).toBe('ascending');
  });

  it('says a list holds no line at all under heads that are their names alone: no caret, no funnel, no sort', () => {
    draw({
      rows: [],
      empty: 'No item matches.',
      none: 'No items yet',
      filter: { picked: [], single: false, offered: () => [], onPick: () => undefined },
    });
    expect(screen.getByText('No items yet')).toBeTruthy();
    expect(screen.queryByText('No item matches.')).toBeNull();
    const heads = screen.getAllByRole('columnheader');
    expect(heads.map((head) => head.textContent)).toEqual(['Name', 'Seen']);
    expect(screen.queryByTestId('server-admin-filter-seen')).toBeNull();
    expect(heads[1].querySelector('.oh-admin-head-carets')).toBeNull();
    expect(heads[1].hasAttribute('tabindex')).toBe(false);
    fireEvent.click(heads[1]);
    fireEvent.keyDown(heads[1], { key: 'Enter' });
    expect(heads[1].getAttribute('aria-sort')).toBeNull();
  });

  it('gives way to the room its box has: the rows scroll inside, and the head does not shrink', () => {
    draw();
    const scroller = screen.getByTestId('row-a').closest<HTMLElement>('[style*="overflow-y"]');
    expect([scroller?.style.flex, scroller?.style.minHeight]).toEqual(['0 1 auto', '0px']);
    expect(scroller?.contains(screen.getAllByRole('columnheader')[0])).toBe(false);
    expect(screen.getAllByRole('columnheader')[0].parentElement?.style.flex).toBe('0 0 auto');
  });

  it('mounts a window of a long list, never the whole of it', () => {
    const many = Array.from({ length: 1_000 }, (_, at) => ({ id: `n${at}`, name: `Item ${at}`, seen: at }));
    draw({ rows: many });
    const mounted = screen.getAllByTestId(/^row-/).length;
    expect(mounted).toBeGreaterThan(0);
    expect(mounted).toBeLessThan(many.length);
  });

  it('keeps a press on a funnel and in its menu from sorting, and the menu open for the next value', async () => {
    const onPick = vi.fn();
    const offered = [
      { value: 'old', label: 'Old', count: 2 },
      { value: 'new', label: 'New', count: 1 },
    ];
    draw({ filter: { picked: ['old'], single: false, offered: () => offered, onPick } });
    const head = screen.getAllByRole('columnheader')[1];
    expect(funnel('seen').getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(funnel('seen'));
    expect(valuesOffered('seen')).toEqual(['Old 2', 'New 1']);
    fireEvent.click(screen.getByTestId('server-admin-filter-seen-value-new'));
    expect(onPick).toHaveBeenLastCalledWith(['old', 'new']);
    fireEvent.click(screen.getByTestId('server-admin-filter-seen-value-old'));
    expect(onPick).toHaveBeenLastCalledWith([]);
    fireEvent.keyDown(funnel('seen'), { key: 'Enter' });
    // Escape pressed in the menu reaches what closes it.
    const value = screen.getByTestId('server-admin-filter-seen-value-old');
    const menu = value.closest('.ant-dropdown');
    expect(menu?.className).not.toMatch(/ant-dropdown-hidden|-leave/);
    fireEvent.keyDown(value, { key: 'Escape', keyCode: 27 });
    await waitFor(() => expect(menu?.className).toMatch(/ant-dropdown-hidden|-leave/));
    expect(document.activeElement).toBe(funnel('seen'));
    expect(head.getAttribute('aria-sort')).toBeNull();
    expect(order()).toEqual(['row-a', 'row-b', 'row-c']);
  });

  it('counts a column’s values while its menu is open alone', () => {
    const offered = vi.fn(() => []);
    draw({ filter: { picked: [], single: true, offered, onPick: () => undefined } });
    expect(offered).not.toHaveBeenCalled();
    expect(funnel('seen').getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(funnel('seen'));
    expect(offered).toHaveBeenCalled();
  });
});
