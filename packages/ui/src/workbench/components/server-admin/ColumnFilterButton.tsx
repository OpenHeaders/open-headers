/**
 * The funnel in a column's head, and the menu it opens: the column's
 * values, each with how many rows it would list where the list counts
 * them, then Clear. A press on
 * a value is taken at once and the menu stays, so several are picked in
 * one visit; Clear lets them all go and closes it. The funnel is filled
 * in the primary colour while it narrows the list.
 */

import { FilterFilled, FilterOutlined } from '@ant-design/icons';
import { Button, Checkbox, Dropdown, Radio, theme } from 'antd';
import type React from 'react';
import { useState } from 'react';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { usePopoverViewportFit } from '@openheaders/ui/shared/popover';
import { type ColumnFilter, togglePick } from './list-filter';

const MENU_MIN_PX = 212;
/** A mark's own width: Clear, which has none, keeps it, so every label starts on one line. */
const MARK_PX = 16;

/** No value is spelled so: a value is a kind, a state, a role or a user's id. */
const CLEAR = 'oh:clear';

/** The mark is the row's to press: a press on the mark alone would be heard twice. */
const MARK: React.CSSProperties = { pointerEvents: 'none' };

const ColumnFilterButton: React.FC<{ title: string; filter: ColumnFilter; testId: string }> = ({
  title,
  filter,
  testId,
}) => {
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
  const mark = (held: boolean): React.ReactNode =>
    single ? (
      <Radio checked={held} tabIndex={-1} style={MARK} />
    ) : (
      <Checkbox checked={held} tabIndex={-1} style={MARK} />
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
          ...(open ? filter.offered() : []).map(({ value, label, count }) => ({
            key: value,
            icon: mark(picked.includes(value)),
            label: (
              <span style={{ display: 'flex', gap: 20 }}>
                <span style={{ flex: 1 }}>{label}</span>
                {count !== undefined && <span style={{ color: token.colorTextTertiary }}>{count}</span>}
              </span>
            ),
            'data-testid': `${testId}-value-${value}`,
          })),
          { type: 'divider' },
          {
            key: CLEAR,
            icon: <span aria-hidden style={{ width: MARK_PX }} />,
            label: <span style={{ color: on ? token.colorPrimary : undefined }}>{t('workbench.serverAdmin.list.clear')}</span>,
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
      <Button
        ref={fit.triggerRef}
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
    </Dropdown>
  );
};

export default ColumnFilterButton;
