/**
 * A column of the Administration table, and what its head and its cells
 * share: their one width, and the order a press on the head asks for.
 */

import type React from 'react';
import type { ColumnFilter } from './list-filter';

/** The least the column that says what a row is keeps, in a pane too narrow for every width. */
const NAME_MIN_PX = 200;

/** The cells' padding across, as the list's head and its open line have it too. */
export const CELL_INLINE_PX = 8;

/** How much sooner the column that yields gives up its width than the others do. */
const YIELDS_FIRST = 1000;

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
  /** What its head's funnel narrows the list by. */
  filter?: ColumnFilter;
}

export interface Sorted {
  key: string;
  order: 'ascend' | 'descend';
}

/** The next order a press on a column's head asks for: ascending, then descending, then the rows' own again. */
export function nextSort(sorted: Sorted | null, key: string): Sorted | null {
  if (sorted === null || sorted.key !== key) return { key, order: 'ascend' };
  return sorted.order === 'ascend' ? { key, order: 'descend' } : null;
}

export function cellStyle<T>(column: AdminColumn<T>): React.CSSProperties {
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
