/**
 * One column head of a request's Cookies table: the label, its `(i)`,
 * and the grip on the divider the column's drag moves.
 */

import type { Ref } from 'react';
import type { ColumnGrip } from '../../use-pane-grid-columns';
import { CookieColumnInfo, type CookieColumnInfoKey } from './CookieColumnInfo';

interface Props {
  label: string;
  infoKey: CookieColumnInfoKey;
  align?: 'right' | 'center';
  /** The column's grip — absent on the column that takes the spare room. */
  grip?: ColumnGrip;
  /** The cell itself, for the column that takes the spare room. */
  cellRef?: Ref<HTMLTableCellElement>;
}

export function CookieColumnHead({ label, infoKey, align, grip, cellRef }: Props) {
  return (
    <th className={align ? `dt-col-${align}` : undefined} ref={grip?.cellRef ?? cellRef}>
      <span className={`dt-cookie-col-head${align ? ` dt-cookie-col-head--${align}` : ''}`}>
        <span className="dt-cookie-col-label">{label}</span>
        <CookieColumnInfo infoKey={infoKey} />
      </span>
      {grip && (
        <button
          type="button"
          tabIndex={-1}
          className={`dt-col-resizer${grip.edge === 'start' ? ' dt-col-resizer--start' : ''}`}
          aria-label={grip.ariaLabel}
          onPointerDown={grip.onPointerDown}
          onDoubleClick={grip.onDoubleClick}
        />
      )}
    </th>
  );
}
