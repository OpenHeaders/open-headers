/**
 * The parts an Overview list is made of, whichever family it lists —
 * the request family's ({@link RequestOverview}), the rule family's
 * ({@link RuleOverview}) and the template family's
 * ({@link TemplateOverview}): the windowed listbox with its keyboard, the
 * search field, the chips, the count with its Clear, the empty state.
 *
 * What a row shows, the model behind it and what the head offers stay
 * with each family.
 */

import { SearchOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { type FixedRowWindowApi, useFixedRowWindow } from '@openheaders/ui/shared/virtual-window';
import { Button, Empty, Input } from 'antd';
import type React from 'react';
import { useLayoutEffect, useRef, useState } from 'react';

/** One row's height — the window's and the stylesheet's (`.oh-overview-row`). */
export const OVERVIEW_ROW_PX = 32;

export interface OverviewRowsApi {
  listRef: React.RefObject<HTMLDivElement | null>;
  rowWindow: FixedRowWindowApi;
  /** The row the keyboard stands on; none until an arrow is pressed. */
  cursor: number | null;
  /** For the Overview's root: Up / Down walk the rows from the search field and from the list, Enter opens one. */
  handleKeys: (event: React.KeyboardEvent) => void;
  handleListClick: (event: React.MouseEvent) => void;
}

/**
 * The list's window, its cursor and its keys.
 *
 * `list` is whatever makes the list a NEW one — a memo of the search,
 * the filters and the container: when it changes the list is read from
 * its top, with the cursor on no row.
 */
export function useOverviewRows(count: number, open: (index: number) => void, list: unknown): OverviewRowsApi {
  const listRef = useRef<HTMLDivElement>(null);
  const rowWindow = useFixedRowWindow(listRef, count, OVERVIEW_ROW_PX);
  const [cursor, setCursor] = useState<number | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: a new list resets it, not a new window over the same one
  useLayoutEffect(() => {
    setCursor(null);
    if (listRef.current !== null) listRef.current.scrollTop = 0;
    rowWindow.remeasure();
  }, [list]);

  const handleListClick = (event: React.MouseEvent): void => {
    const hit = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-row]') : null;
    if (hit !== null) open(Number(hit.dataset.row));
  };

  const handleKeys = (event: React.KeyboardEvent): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (count === 0) return;
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      const from = cursor ?? (step === 1 ? -1 : count);
      const next = Math.min(count - 1, Math.max(0, from + step));
      setCursor(next);
      const top = rowWindow.scrollTopFor(next, 'nearest');
      if (top !== null && listRef.current !== null) {
        listRef.current.scrollTop = top;
        rowWindow.remeasure();
      }
    } else if (event.key === 'Enter' && cursor !== null) {
      event.preventDefault();
      open(cursor);
    }
  };

  return { listRef, rowWindow, cursor, handleKeys, handleListClick };
}

interface OverviewSearchProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  cursor: number | null;
}

/** The search field; Esc empties it before the key reaches anything above. */
export const OverviewSearch: React.FC<OverviewSearchProps> = ({ value, onChange, placeholder, cursor }) => (
  <Input
    size="small"
    allowClear
    className="oh-overview-search"
    data-testid="oh-overview-search"
    prefix={<SearchOutlined />}
    placeholder={placeholder}
    value={value}
    aria-controls="oh-overview-list"
    aria-activedescendant={cursor === null ? undefined : `oh-overview-row-${cursor}`}
    onChange={(event) => onChange(event.target.value)}
    onKeyDown={(event) => {
      if (event.key === 'Escape' && value !== '') {
        event.stopPropagation();
        onChange('');
      }
    }}
  />
);

interface OverviewCountProps {
  /** "N of M …" while a search or a filter narrows the list; null at rest. */
  shownOf: string | null;
  onClear: () => void;
  /** What the container holds, at rest. */
  children: React.ReactNode;
}

export const OverviewCount: React.FC<OverviewCountProps> = ({ shownOf, onClear, children }) => {
  const t = useT();
  return (
    <span className="oh-overview-count" data-testid="oh-overview-count">
      {shownOf === null ? (
        children
      ) : (
        <>
          {shownOf}
          <Button type="link" size="small" onClick={onClear}>
            {t('workbench.overview.filter.clear')}
          </Button>
        </>
      )}
    </span>
  );
};

interface OverviewChipProps {
  pressed: boolean;
  onPress: () => void;
  count: number;
  testId: string;
  /** What the chip filters on: a word, or a `span` wearing the fact's own face and tint. */
  children: React.ReactNode;
}

export const OverviewChip: React.FC<OverviewChipProps> = ({ pressed, onPress, count, testId, children }) => (
  <button type="button" className="oh-overview-kind" aria-pressed={pressed} data-testid={testId} onClick={onPress}>
    {children}
    <i>{count}</i>
  </button>
);

interface OverviewListProps {
  rows: OverviewRowsApi;
  count: number;
  /** A search's or a filter's list: its rows say which folders they live in. */
  located: boolean;
  /** More rows may still come (a search still reading): no row yet is not "nothing matches". */
  reading?: boolean;
  /** The row at an index — called for the rows in view alone. */
  children: (index: number) => React.ReactNode;
}

/** The ONE scroll box: a listbox that mounts the rows in view, or says that nothing matches — once that is known. */
export const OverviewList: React.FC<OverviewListProps> = ({ rows, count, located, reading = false, children }) => {
  const t = useT();
  const { listRef, rowWindow, cursor, handleListClick } = rows;
  const mounted: React.ReactNode[] = [];
  for (let index = rowWindow.start; index < Math.min(rowWindow.end, count); index += 1) mounted.push(children(index));
  return (
    <div
      ref={listRef}
      id="oh-overview-list"
      role="listbox"
      tabIndex={0}
      aria-label={t('workbench.overview.caption.contents')}
      aria-activedescendant={cursor === null ? undefined : `oh-overview-row-${cursor}`}
      className="oh-overview-list"
      data-testid="oh-overview-list"
      data-total={count}
      onScroll={rowWindow.onScroll}
      onClick={handleListClick}
    >
      {count === 0 ? (
        reading ? null : (
          <div className="oh-overview-none">
            <b>{t('workbench.overview.empty.noMatch')}</b>
            {t('workbench.overview.empty.noMatchHint')}
          </div>
        )
      ) : (
        <div
          className={located ? 'oh-overview-rows oh-overview-rows--located' : 'oh-overview-rows'}
          style={{ height: rowWindow.spacerPx }}
        >
          <div style={{ transform: `translateY(${rowWindow.offsetPx}px)` }}>{mounted}</div>
        </div>
      )}
    </div>
  );
};

/** An Overview with no list to show: the container is gone, or holds nothing yet. */
export const OverviewEmpty: React.FC<{ description: string; children?: React.ReactNode }> = ({
  description,
  children,
}) => (
  <div className="oh-overview oh-overview--empty">
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={description}>
      {children}
    </Empty>
  </div>
);
