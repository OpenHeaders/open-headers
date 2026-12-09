/**
 * One column-header cell for the Storage tool window's grids — the
 * network table's header vocabulary (`.dt-col-header-cell` divider +
 * `.dt-col-sort` label + `.dt-col-resizer` grip) applied to the storage
 * grids so every table in the panel reads the same. The storage grids
 * don't sort, so the label button renders disabled (the Messages frame
 * grid's idiom for its non-sortable columns); the hover-revealed `(i)`
 * slot carries the grid's per-column info popover.
 */

import type { ReactNode, Ref } from 'react';
import type { ColumnGrip } from '../use-pane-grid-columns';

interface StorageColumnHeaderCellProps {
  label: string;
  /** The column's `(i)` info trigger element. */
  info: ReactNode;
  /** The column's grip — absent on the column that takes the spare room. */
  resize?: ColumnGrip;
  /** The cell itself, for the column that takes the spare room. */
  cellRef?: Ref<HTMLDivElement>;
}

export function StorageColumnHeaderCell({ label, info, resize, cellRef }: StorageColumnHeaderCellProps) {
  return (
    <div className="dt-col-header-cell" role="columnheader" ref={resize?.cellRef ?? cellRef}>
      {info}
      <button type="button" className="dt-col-sort" disabled>
        {label}
      </button>
      {resize && (
        <button
          type="button"
          tabIndex={-1}
          className={`dt-col-resizer${resize.edge === 'start' ? ' dt-col-resizer--start' : ''}`}
          aria-label={resize.ariaLabel}
          onPointerDown={resize.onPointerDown}
          onDoubleClick={resize.onDoubleClick}
        />
      )}
    </div>
  );
}
