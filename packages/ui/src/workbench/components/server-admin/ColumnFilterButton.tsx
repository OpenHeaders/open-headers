/**
 * The funnel in a column's head, and the menu it opens: the column's
 * values, each led by the mark its cell leads with where it draws one,
 * and with how many rows it would list where the list counts them, then
 * Clear. A press on
 * a value is taken at once and the menu stays, so several are picked in
 * one visit; Clear lets them all go and closes it. The funnel is filled
 * in the primary colour while it narrows the list.
 *
 * The menu is its own piece (`ColumnFilterMenu`): a list that filters
 * from a bar hangs it from a button of its own.
 */

import { FilterFilled, FilterOutlined } from '@ant-design/icons';
import { Button, Checkbox, Dropdown, Radio, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { usePopoverViewportFit } from '@openheaders/ui/shared/popover';
import { FILTER_MARK_PX } from './filter-marks';
import { type ColumnFilter, togglePick } from './list-filter';

const MENU_MIN_PX = 212;
/** A tick's own width: Clear, which has none, keeps it, so every label starts on one line. */
const TICK_PX = 16;

/** No value is spelled so: a value is a kind, a state, a role or a user's id. */
const CLEAR = 'oh:clear';

/** The tick is the row's to press: a press on the tick alone would be heard twice. */
const TICK: React.CSSProperties = { pointerEvents: 'none' };

interface ColumnFilterMenuProps {
  filter: ColumnFilter;
  testId: string;
  /** The button the menu hangs from: it takes the ref, so a menu closed from inside hands it the focus back. */
  trigger: (ref: React.RefObject<HTMLButtonElement | null>, on: boolean) => React.ReactElement;
}

export const ColumnFilterMenu: React.FC<ColumnFilterMenuProps> = ({ filter, testId, trigger }) => {
  const t = useT();
  const { token } = theme.useToken();
  const [open, setOpen] = useState(false);
  const fit = usePopoverViewportFit<HTMLButtonElement>();
  const { picked, single } = filter;
  const on = picked.length > 0;

  const show = (next: boolean): void => {
    setOpen(next);
    fit.onOpenChange(next);
    // Closed from inside the menu, the focus goes back to the funnel, not to the page's start.
    if (!next) fit.triggerRef.current?.focus({ preventScroll: true });
  };
  const tick = (held: boolean): React.ReactNode =>
    single ? (
      <Radio checked={held} tabIndex={-1} style={TICK} />
    ) : (
      <Checkbox checked={held} tabIndex={-1} style={TICK} />
    );
  const offered = open ? filter.offered() : [];
  // A menu with a marked value keeps a mark's room on every row, Clear's too, so every word starts on one line.
  const marked = offered.some((each) => each.mark !== undefined);
  const lead = (mark: React.ReactNode): React.ReactNode =>
    marked && (
      <span
        aria-hidden
        style={{
          display: 'inline-flex',
          flex: 'none',
          width: FILTER_MARK_PX,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {mark}
      </span>
    );

  return (
    <Dropdown
      trigger={['click']}
      placement="bottomLeft"
      open={open}
      onOpenChange={(next, info) => {
        // A value's press keeps the menu; a press anywhere else closes it.
        if (next || info.source !== 'menu') show(next);
      }}
      menu={{
        selectable: false,
        style: { minWidth: MENU_MIN_PX, maxHeight: fit.maxHeight, overflowY: 'auto' },
        items: [
          ...offered.map(({ value, label, count, mark }) => ({
            key: value,
            icon: tick(picked.includes(value)),
            label: (
              <span style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                <span style={{ display: 'flex', flex: 1, alignItems: 'center', gap: 8 }}>
                  {lead(mark)}
                  <span>{label}</span>
                </span>
                {count !== undefined && <span style={{ color: token.colorTextTertiary }}>{count}</span>}
              </span>
            ),
            'data-testid': `${testId}-value-${value}`,
          })),
          { type: 'divider' },
          {
            key: CLEAR,
            icon: <span aria-hidden style={{ width: TICK_PX }} />,
            label: (
              <span
                style={{ display: 'flex', alignItems: 'center', gap: 8, color: on ? token.colorPrimary : undefined }}
              >
                {lead(null)}
                {t('workbench.serverAdmin.list.clear')}
              </span>
            ),
            disabled: !on,
            'data-testid': `${testId}-clear`,
          },
        ],
        onClick: ({ key }) => {
          if (key !== CLEAR) {
            filter.onPick(togglePick(picked, key, single));
            return;
          }
          filter.onPick([]);
          show(false);
        },
      }}
    >
      {trigger(fit.triggerRef, on)}
    </Dropdown>
  );
};

const ColumnFilterButton: React.FC<{ title: string; filter: ColumnFilter; testId: string }> = ({
  title,
  filter,
  testId,
}) => {
  const t = useT();
  const { token } = theme.useToken();
  return (
    <ColumnFilterMenu
      filter={filter}
      testId={testId}
      trigger={(ref, on) => (
        <Button
          ref={ref}
          type="text"
          size="small"
          icon={on ? <FilterFilled /> : <FilterOutlined />}
          aria-label={t('workbench.serverAdmin.list.filterBy', { column: title })}
          aria-pressed={on}
          style={{
            flex: 'none',
            width: 20,
            minWidth: 20,
            height: 20,
            fontSize: 12,
            color: on ? token.colorPrimary : token.colorTextTertiary,
          }}
          data-testid={testId}
        />
      )}
    />
  );
};

export default ColumnFilterButton;
