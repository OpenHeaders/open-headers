/**
 * The Administration table (`AdminTable`): a head over a row a line, the
 * cells in the columns' order and at their widths; a press on a sorting
 * column's head orders the rows by it, again the other way, a third
 * time back to their own order; one row stands open with its line right
 * under it; a list with no row says so; a cap makes the list scroll
 * inside; and only a window of a long list is mounted.
 */

import AdminTable, {
  ADMIN_ROW_PX,
  type AdminColumn,
} from '@openheaders/ui/workbench/components/server-admin/AdminTable';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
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
  overrides: { rows?: readonly Item[]; openKey?: string | null; maxRows?: number; empty?: string } = {},
): void {
  render(
    <AdminTable<Item>
      rows={overrides.rows ?? ITEMS}
      rowKey={(item) => item.id}
      columns={COLUMNS}
      onRow={(item) => ({ 'data-testid': `row-${item.id}` })}
      openKey={overrides.openKey ?? null}
      renderOpen={(item) => <div data-testid={`open-${item.id}`}>{item.name} open</div>}
      maxRows={overrides.maxRows}
      empty={overrides.empty}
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
    expect([seenHead.style.flex, seenCell.style.flex]).toEqual(['0 0 80px', '0 0 80px']);
    expect([nameHead.style.flex, nameCell.style.flex]).toEqual(['1 1 0px', '1 1 0px']);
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

  it('is at most the rows it is given tall, and scrolls inside past them', () => {
    draw({ maxRows: 2 });
    const scroller = screen.getByTestId('row-a').closest<HTMLElement>('[style*="overflow-y"]');
    expect(scroller?.style.maxHeight).toBe(`${2 * ADMIN_ROW_PX}px`);
  });

  it('mounts a window of a long list, never the whole of it', () => {
    const many = Array.from({ length: 1_000 }, (_, at) => ({ id: `n${at}`, name: `Item ${at}`, seen: at }));
    draw({ rows: many });
    const mounted = screen.getAllByTestId(/^row-/).length;
    expect(mounted).toBeGreaterThan(0);
    expect(mounted).toBeLessThan(many.length);
  });
});
