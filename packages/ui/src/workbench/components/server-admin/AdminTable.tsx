/**
 * The one table every Administration list is drawn in — the Users list,
 * each Paired devices list, the Git list and the audit log: a head over
 * rows of ONE height, the lists' own unless a list of one-line rows names
 * its own (`rowPx`), drawn
 * the Git log's way (`shared/virtual-window`). Only the rows in view
 * are mounted, however long the list; a scroll is drawn inside its
 * event; and the rows stand in a holder that keeps to the viewport, so
 * a scrollbar dragged never shows a bare list. A row is drawn again for
 * what it shows, never for a scroll.
 *
 * One row at a time may stand OPEN, its line drawn under it as tall as
 * it measures; the rows after it stand that much lower. A press on a
 * column's head that sorts (`AdminTableHead`) orders the rows by it, a
 * press again the other way, a third back to their own order; the
 * column sorted by is tinted. What a head's funnel narrows, the page
 * has already left out of the rows it hands over. The columns keep
 * their widths (`admin-columns`), and the one given none — what
 * a row is — takes the room the others leave: in a narrow pane it keeps
 * enough to be read, the column that yields gives up its own first and
 * the rest give way after it, so a row never outgrows its box. The list
 * is as tall as its rows and at
 * most the room its box has: past that it scrolls inside, its head
 * standing. A list read from the server a part at a time is told when a
 * scroll brings its end near (`onNearEnd`), and reads on.
 *
 * A list with no row keeps its head and says so where the rows would
 * stand: what a search or a filter left none of (`empty`), under the
 * head as it is; or, where the list holds no line at all (`none`),
 * under heads that are their names alone.
 */

import { theme } from 'antd';
import type React from 'react';
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFixedRowWindow } from '../../../shared/virtual-window';
import AdminTableHead from './AdminTableHead';
import { type AdminColumn, CELL_INLINE_PX, cellStyle, nextSort, type Sorted } from './admin-columns';

/** A row's height with its divider: a mark and two lines of text, with the cells' padding. */
export const ADMIN_ROW_PX = 67;

/** How close to its end a scroll brings a list before the list is told. */
const NEAR_END_PX = 240;

/** What a row is given besides its cells: its press, its keys, its look and its test id. */
export type AdminRowAttributes = React.HTMLAttributes<HTMLDivElement> & { 'data-testid': string };

interface RowViewProps<T> {
  row: T;
  columns: readonly AdminColumn<T>[];
  sortedKey: string | null;
  onRow(row: T): AdminRowAttributes;
  divider: string;
  /** The tint of the column the rows are sorted by. */
  sortBg: string;
  rowPx: number;
}

// A row is drawn again for what it shows: a scroll that moves the window passes it the same props.
const AdminRow = memo(function AdminRow<T>({
  row,
  columns,
  sortedKey,
  onRow,
  divider,
  sortBg,
  rowPx,
}: RowViewProps<T>): React.ReactElement {
  const { style, ...given } = onRow(row);
  return (
    <div
      role="row"
      {...given}
      style={{
        ...style,
        display: 'flex',
        height: rowPx,
        boxSizing: 'border-box',
        borderBottom: `1px solid ${divider}`,
      }}
    >
      {columns.map((column) => (
        <div
          key={column.key}
          role="cell"
          style={{ ...cellStyle(column), background: column.key === sortedKey ? sortBg : undefined }}
        >
          {column.render(row)}
        </div>
      ))}
    </div>
  );
});

interface AdminTableProps<T> {
  rows: readonly T[];
  rowKey: (row: T) => string;
  columns: readonly AdminColumn<T>[];
  onRow(row: T): AdminRowAttributes;
  /** The row that stands open, if one does. */
  openKey: string | null;
  renderOpen: (row: T) => React.ReactNode;
  /** What the list says when a search or a filter leaves it no row. */
  empty?: React.ReactNode;
  /** Given while the list holds no line at all: what it says then. */
  none?: React.ReactNode;
  /** A row's height with its divider, where the list's rows are not the lists' own. */
  rowPx?: number;
  /** Told on each scroll that brings the list's end near. */
  onNearEnd?: () => void;
}

function AdminTable<T>({
  rows,
  rowKey,
  columns,
  onRow,
  openKey,
  renderOpen,
  empty,
  none,
  rowPx = ADMIN_ROW_PX,
  onNearEnd,
}: AdminTableProps<T>): React.ReactElement {
  const { token } = theme.useToken();
  const [sorted, setSorted] = useState<Sorted | null>(null);
  const sorter = sorted === null ? undefined : columns.find((column) => column.key === sorted.key)?.sorter;
  const order = sorted?.order;
  const shown = useMemo(() => {
    if (sorter === undefined) return rows;
    const sign = order === 'descend' ? -1 : 1;
    return [...rows].sort((a, b) => sign * sorter(a, b));
  }, [rows, sorter, order]);
  const sortedKey = sorter === undefined ? null : (sorted?.key ?? null);
  const holdsNone = none !== undefined;

  const listRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  // The open line's element while it is drawn: another row's line is another element, measured anew.
  const [openEl, setOpenEl] = useState<HTMLDivElement | null>(null);
  const [openPx, setOpenPx] = useState(0);
  const openRow = openKey === null ? -1 : shown.findIndex((row) => rowKey(row) === openKey);
  const rowWindow = useFixedRowWindow(listRef, shown.length, rowPx, openRow < 0 ? null : { row: openRow, px: openPx });
  // Rows gone since the window was measured (a search narrows the list) are not there to draw.
  const start = Math.min(rowWindow.start, shown.length);
  const end = Math.min(rowWindow.end, shown.length);
  // Made once for what it shows: a scroll does not draw it again.
  const openLine = useMemo(() => (openRow < 0 ? null : renderOpen(shown[openRow])), [shown, openRow, renderOpen]);

  // The open line is as tall as it measures, read again as it grows: the rows after it stand that much lower.
  useLayoutEffect(() => {
    if (openEl === null) return;
    const read = (): void => setOpenPx(openEl.offsetHeight);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(openEl);
    return () => observer.disconnect();
  }, [openEl]);

  // Where the rows stand in the holder is written where the scroller is read: on its scroll, and after every draw.
  const rowsAt = useRef(rowWindow.offsetPx);
  rowsAt.current = rowWindow.offsetPx;
  const place = useCallback((): void => {
    const list = listRef.current;
    const drawn = rowsRef.current;
    if (list === null || drawn === null) return;
    // On a whole pixel of the screen: rows that meet at a fraction of one show a hairline of what is under them.
    const ratio = window.devicePixelRatio || 1;
    drawn.style.transform = `translateY(${Math.round((rowsAt.current - list.scrollTop) * ratio) / ratio}px)`;
  }, []);
  useLayoutEffect(place);
  const handleScroll = (): void => {
    rowWindow.onScroll();
    place();
    const list = listRef.current;
    if (list !== null && list.scrollTop + list.clientHeight >= list.scrollHeight - NEAR_END_PX) onNearEnd?.();
  };

  const divider = token.colorBorderSecondary;
  const drawn: React.ReactNode[] = [];
  for (let at = start; at < end; at += 1) {
    const row = shown[at];
    const key = rowKey(row);
    drawn.push(
      <AdminRow
        key={key}
        row={row}
        columns={columns}
        sortedKey={sortedKey}
        onRow={onRow}
        divider={divider}
        sortBg={token.colorFillAlter}
        rowPx={rowPx}
      />,
    );
    if (at === openRow) {
      drawn.push(
        <div
          key={`${key}:open`}
          ref={setOpenEl}
          style={{ padding: `12px ${CELL_INLINE_PX}px`, borderBottom: `1px solid ${divider}` }}
        >
          {openLine}
        </div>,
      );
    }
  }

  return (
    <div role="table" style={{ display: 'flex', flexDirection: 'column', flex: '0 1 auto', minHeight: 0 }}>
      <AdminTableHead
        columns={columns}
        sorted={holdsNone || sortedKey === null ? null : sorted}
        onSort={(key) => setSorted((prev) => nextSort(prev, key))}
        divider={divider}
        plain={holdsNone}
      />
      {shown.length === 0 ? (
        <div style={{ padding: '24px 8px', textAlign: 'center', color: token.colorTextTertiary }}>
          {holdsNone ? none : empty}
        </div>
      ) : (
        <div
          ref={listRef}
          onScroll={handleScroll}
          style={{ flex: '0 1 auto', minHeight: 0, overflowY: 'auto', scrollbarGutter: 'stable' }}
        >
          <div style={{ height: rowWindow.spacerPx }}>
            {/* The holder keeps to the viewport wherever the scroller stands, and shows no row past its edges. It
                clips rather than hides: a hidden overflow is scrolled by a row taking the focus, the list is not. */}
            <div style={{ position: 'sticky', top: 0, height: rowWindow.viewportPx, overflow: 'clip' }}>
              <div ref={rowsRef} style={{ willChange: 'transform' }}>
                {drawn}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default AdminTable;
