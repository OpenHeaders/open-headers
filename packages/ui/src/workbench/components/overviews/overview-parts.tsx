/**
 * The parts an Overview list is made of, whichever family it lists —
 * the request family's ({@link RequestOverview}), the rule family's
 * ({@link RuleOverview}) and the template family's
 * ({@link TemplateOverview}): the windowed listbox with its keyboard, the
 * search field, the chips, the count with its Clear, the empty state,
 * and the cell that says where an entity's content matched.
 *
 * What a row shows, the model behind it and what the head offers stay
 * with each family.
 */

import { SearchOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import type { SearchFirstHit } from '@openheaders/ui/shared/search';
import { type FixedRowWindowApi, useFixedRowWindow } from '@openheaders/ui/shared/virtual-window';
import { Button, Input } from 'antd';
import type React from 'react';
import { useLayoutEffect, useRef, useState } from 'react';
import { highlightLabel } from '../sidebar/search-highlight';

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

interface OverviewHitProps {
  /** The editor's own name for the place the text lives in; null where it has none. */
  field: string | null;
  hit: SearchFirstHit;
  /** What the search lights in the text after the match. */
  query: string;
  /** Given where the found text is not a list's to print — a credential: what stands in its place. */
  named?: string;
}

/** How much of its line a hit shows before the match: enough to place it, little enough to leave the match the room. */
const HIT_LEAD_CHARS = 12;

/**
 * A row's second column where the search found the entity by what it
 * HOLDS: the editor's name for the place, then the line — a few
 * characters before the match, the match, what follows. What follows
 * gives way first (the stylesheet's), a split pane drops the lead
 * altogether, and the place's name gives way last: the line keeps the
 * room of its match and of the ellipsis that stands wherever the line
 * began before what is shown, so the match is in view at any width. A
 * credential is named, never printed.
 */
export const OverviewHit: React.FC<OverviewHitProps> = ({ field, hit, query, named }) => {
  const place = field === null ? null : <span className="oh-overview-hit-field">{field}</span>;
  if (named !== undefined) {
    return (
      <span className="oh-overview-hit">
        {place}
        <span className="oh-overview-hit-name">{named}</span>
      </span>
    );
  }
  const before = hit.cut ? hit.text.slice(0, hit.at) : hit.text.slice(0, hit.at).trimStart();
  const elided = hit.cut || before.length > HIT_LEAD_CHARS;
  const end = hit.at + hit.length;
  return (
    <span className="oh-overview-hit">
      {place}
      <span className="oh-overview-hit-text" style={{ minWidth: `${hit.length + 1}ch` }}>
        {before === '' ? null : (
          <>
            <span className={elided ? 'oh-overview-hit-cut is-cut' : 'oh-overview-hit-cut'} aria-hidden />
            <span className="oh-overview-hit-before">{elided ? before.slice(-HIT_LEAD_CHARS) : before}</span>
          </>
        )}
        <span className="rules-sidebar-search-hit">{hit.text.slice(hit.at, end)}</span>
        <span className="oh-overview-hit-after">{highlightLabel(hit.text.slice(end), query)}</span>
      </span>
    </span>
  );
};

interface OverviewStartProps {
  title: string;
  sentence?: string;
  /** The ways to begin, as the rows of the editor's landing (`ActionRow`); none where nothing may be made. */
  children?: React.ReactNode;
}

/**
 * An Overview with no list to show: the container is gone, or holds
 * nothing yet. It says so, then offers what may be put in it — or, where
 * nothing is made by a press, says where its content comes from.
 */
export const OverviewStart: React.FC<OverviewStartProps> = ({ title, sentence, children }) => (
  <div className="oh-overview oh-overview--start" data-testid="oh-overview-start">
    <div className="oh-overview-start-title">{title}</div>
    {sentence === undefined ? null : <div className="oh-overview-start-sentence">{sentence}</div>}
    {children ? <div className="oh-empty-actions">{children}</div> : null}
  </div>
);
