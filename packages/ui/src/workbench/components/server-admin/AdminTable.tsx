/**
 * The one table every Administration list is drawn in — the Users list
 * and each Paired devices list: a head over rows of ONE height, drawn
 * the Git log's way (`shared/virtual-window`). Only the rows in view
 * are mounted, however long the list; a scroll is drawn inside its
 * event; and the rows stand in a holder that keeps to the viewport, so
 * a scrollbar dragged never shows a bare list. A row is drawn again for
 * what it shows, never for a scroll.
 *
 * One row at a time may stand OPEN, its line drawn under it as tall as
 * it measures; the rows after it stand that much lower. A press on a
 * column's head that sorts orders the rows by it, a press again the
 * other way, a third back to their own order; the column sorted by is
 * tinted. The columns keep their widths, and the one given none — what
 * a row is — takes the room the others leave: in a narrow pane it keeps
 * enough to be read, the column that yields gives up its own first and
 * the rest give way after it, so a row never outgrows its box. The list
 * is as tall as its rows and at
 * most the room its box has: past that it scrolls inside, its head
 * standing.
 */

import { CaretDownOutlined, CaretUpOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import { memo, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useFixedRowWindow } from '../../../shared/virtual-window';

/** A row's height with its divider: a mark and two lines of text, with the cells' padding. */
export const ADMIN_ROW_PX = 67;

/** The least the column that says what a row is keeps, in a pane too narrow for every width. */
const NAME_MIN_PX = 200;

/** The cells' padding across, as the list's head and its open line have it too. */
const CELL_INLINE_PX = 8;

export interface AdminColumn<T> {
  key: string;
  title: string;
  /** Its width; the one column without takes the room the others leave. */
  width?: number;
  /** Gives up its width first in a narrow pane; what it holds then stands over the end of the cell before it. */
  yields?: boolean;
  align?: 'right';
  render(row: T): React.ReactNode;
  /** The order a press on its head puts the rows in. */
  sorter?(a: T, b: T): number;
}

/** What a row is given besides its cells: its press, its keys, its look and its test id. */
export type AdminRowAttributes = React.HTMLAttributes<HTMLDivElement> & { 'data-testid': string };

type SortOrder = 'ascend' | 'descend';
interface Sorted {
  key: string;
  order: SortOrder;
}

/** The next order a press on a column's head asks for: its own order, then ascending, descending and back. */
function nextSort(sorted: Sorted | null, key: string): Sorted | null {
  if (sorted === null || sorted.key !== key) return { key, order: 'ascend' };
  return sorted.order === 'ascend' ? { key, order: 'descend' } : null;
}

/** How much sooner the column that yields gives up its width than the others do. */
const YIELDS_FIRST = 1000;

function cellStyle<T>(column: AdminColumn<T>): React.CSSProperties {
  return {
    flex: column.width === undefined ? '1 1 0px' : `0 ${column.yields ? YIELDS_FIRST : 1} ${column.width}px`,
    minWidth: column.width === undefined ? NAME_MIN_PX : 0,
    display: 'flex',
    alignItems: 'center',
    justifyContent: column.align === 'right' ? 'flex-end' : 'flex-start',
    // A row keeps its height: a line too long for its cell is cut, never broken into two.
    whiteSpace: 'nowrap',
    overflow: column.yields ? undefined : 'clip',
    padding: `0 ${CELL_INLINE_PX}px`,
    boxSizing: 'border-box',
  };
}

interface RowViewProps<T> {
  row: T;
  columns: readonly AdminColumn<T>[];
  sortedKey: string | null;
  onRow(row: T): AdminRowAttributes;
  divider: string;
  /** The tint of the column the rows are sorted by. */
  sortBg: string;
}

// A row is drawn again for what it shows: a scroll that moves the window passes it the same props.
const AdminRow = memo(function AdminRow<T>({
  row,
  columns,
  sortedKey,
  onRow,
  divider,
  sortBg,
}: RowViewProps<T>): React.ReactElement {
  const { style, ...given } = onRow(row);
  return (
    <div
      role="row"
      {...given}
      style={{
        ...style,
        display: 'flex',
        height: ADMIN_ROW_PX,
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
  /** What the list says when it holds no row. */
  empty?: React.ReactNode;
}

function AdminTable<T>({
  rows,
  rowKey,
  columns,
  onRow,
  openKey,
  renderOpen,
  empty,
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

  const listRef = useRef<HTMLDivElement>(null);
  const rowsRef = useRef<HTMLDivElement>(null);
  // The open line's element while it is drawn: another row's line is another element, measured anew.
  const [openEl, setOpenEl] = useState<HTMLDivElement | null>(null);
  const [openPx, setOpenPx] = useState(0);
  const openRow = openKey === null ? -1 : shown.findIndex((row) => rowKey(row) === openKey);
  const rowWindow = useFixedRowWindow(
    listRef,
    shown.length,
    ADMIN_ROW_PX,
    openRow < 0 ? null : { row: openRow, px: openPx },
  );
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
      <div
        role="row"
        style={{
          display: 'flex',
          flex: 'none',
          borderBottom: `1px solid ${divider}`,
          overflow: 'hidden',
          // The gutter the rows' scrollbar takes, kept here too, so the head stands over its columns.
          scrollbarGutter: 'stable',
        }}
      >
        {columns.map((column) => {
          const sortable = column.sorter !== undefined;
          const here = sortedKey === column.key ? sorted?.order : undefined;
          const press = (): void => setSorted((prev) => nextSort(prev, column.key));
          return (
            <div
              key={column.key}
              role="columnheader"
              aria-sort={here === 'ascend' ? 'ascending' : here === 'descend' ? 'descending' : undefined}
              tabIndex={sortable ? 0 : undefined}
              onClick={sortable ? press : undefined}
              onKeyDown={
                sortable
                  ? (event) => {
                      if (event.key !== 'Enter' && event.key !== ' ') return;
                      event.preventDefault();
                      press();
                    }
                  : undefined
              }
              style={{
                ...cellStyle(column),
                padding: `12px ${CELL_INLINE_PX}px`,
                lineHeight: '22px',
                fontWeight: 500,
                color: token.colorTextHeading,
                cursor: sortable ? 'pointer' : undefined,
                background: here === undefined ? undefined : token.colorFillSecondary,
              }}
            >
              <span style={{ flex: 1, minWidth: 0, overflow: 'clip' }}>{column.title}</span>
              {sortable && (
                <span
                  aria-hidden
                  style={{ display: 'inline-flex', flexDirection: 'column', fontSize: 12, lineHeight: 0 }}
                >
                  <CaretUpOutlined
                    style={{ color: here === 'ascend' ? token.colorPrimary : token.colorTextQuaternary }}
                  />
                  <CaretDownOutlined
                    style={{
                      marginTop: '-0.3em',
                      color: here === 'descend' ? token.colorPrimary : token.colorTextQuaternary,
                    }}
                  />
                </span>
              )}
            </div>
          );
        })}
      </div>
      {shown.length === 0 ? (
        <div style={{ padding: '24px 8px', textAlign: 'center', color: token.colorTextTertiary }}>{empty}</div>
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
