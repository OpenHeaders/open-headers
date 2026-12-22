/**
 * The head of the Administration table: each column's name, the two
 * carets of one that sorts and the funnel of one that filters, over the
 * column's cells. A press on the head of a column that sorts orders the
 * rows by it, and the head sorted by is tinted; a press on its funnel,
 * or in the menu that opens, is the filter's alone. In a column too
 * narrow for all three the name stays: the stylesheet lets the carets
 * go and shows the funnel under the pointer, on focus, or while it
 * narrows the list. Over a list that holds no line a head is its name
 * alone: there is nothing to order and no value to narrow by.
 */

import { CaretDownOutlined, CaretUpOutlined } from '@ant-design/icons';
import { theme } from 'antd';
import type React from 'react';
import { type AdminColumn, CELL_INLINE_PX, cellStyle, type Sorted } from './admin-columns';
import ColumnFilterButton from './ColumnFilterButton';

const keepPress = (event: React.MouseEvent): void => event.stopPropagation();

const SortCarets: React.FC<{ order: Sorted['order'] | undefined }> = ({ order }) => {
  const { token } = theme.useToken();
  const tone = (at: Sorted['order']): string => (order === at ? token.colorPrimary : token.colorTextQuaternary);
  return (
    <span
      aria-hidden
      className="oh-admin-head-carets"
      style={{ flex: 'none', flexDirection: 'column', fontSize: 12, lineHeight: 0 }}
    >
      <CaretUpOutlined style={{ color: tone('ascend') }} />
      <CaretDownOutlined style={{ marginTop: '-0.3em', color: tone('descend') }} />
    </span>
  );
};

interface AdminTableHeadProps<T> {
  columns: readonly AdminColumn<T>[];
  sorted: Sorted | null;
  onSort: (key: string) => void;
  divider: string;
  /** The list holds no line: each head is its name alone. */
  plain: boolean;
}

function AdminTableHead<T>({ columns, sorted, onSort, divider, plain }: AdminTableHeadProps<T>): React.ReactElement {
  const { token } = theme.useToken();
  return (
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
        const sortable = !plain && column.sorter !== undefined;
        const order = sorted?.key === column.key ? sorted.order : undefined;
        return (
          <div
            key={column.key}
            role="columnheader"
            className="oh-admin-head"
            aria-sort={order === 'ascend' ? 'ascending' : order === 'descend' ? 'descending' : undefined}
            tabIndex={sortable ? 0 : undefined}
            onClick={sortable ? () => onSort(column.key) : undefined}
            onKeyDown={
              sortable
                ? (event) => {
                    // A key pressed on the funnel or in its menu is theirs, and goes on to what closes the menu.
                    if (event.target !== event.currentTarget) return;
                    if (event.key !== 'Enter' && event.key !== ' ') return;
                    event.preventDefault();
                    onSort(column.key);
                  }
                : undefined
            }
            style={{
              ...cellStyle(column),
              gap: 4,
              padding: `12px ${CELL_INLINE_PX}px`,
              lineHeight: '22px',
              fontWeight: 500,
              color: token.colorTextHeading,
              cursor: sortable ? 'pointer' : undefined,
              background: order === undefined ? undefined : token.colorFillSecondary,
            }}
          >
            <span
              title={column.title === '' ? undefined : column.title}
              style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}
            >
              {column.title}
            </span>
            {sortable && <SortCarets order={order} />}
            {!plain && column.filter !== undefined && (
              // A press on the funnel or in its menu stops here: it is not one on the head.
              <span
                className="oh-admin-head-funnel"
                data-on={column.filter.picked.length > 0}
                style={{ flex: 'none', display: 'inline-flex' }}
                onClick={keepPress}
              >
                <ColumnFilterButton
                  title={column.title}
                  filter={column.filter}
                  testId={`server-admin-filter-${column.key}`}
                />
              </span>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default AdminTableHead;
