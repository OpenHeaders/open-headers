/**
 * One column-header cell for the Storage tool window's grids — the
 * network table's header vocabulary (`.dt-col-header-cell` divider +
 * `.dt-col-sort` label + `.dt-col-resizer` grip) applied to the storage
 * grids so every table in the panel reads the same. The storage grids
 * don't sort, so the label button renders disabled (the Messages frame
 * grid's idiom for its non-sortable columns); the hover-revealed `(i)`
 * slot carries the grid's per-column info popover.
 */

import type { PointerEvent as ReactPointerEvent, ReactNode, Ref } from 'react';
import type { ColumnResizeEdge } from '../use-column-resize';

/** A header cell's grip, as the grid's column hook hands it out. */
export interface StorageColumnResize {
  /** The edge of the cell the grip sits on — the divider it moves. */
  edge: ColumnResizeEdge;
  ariaLabel: string;
  /** The drag measures the column's starting width from the cell. */
  cellRef: (el: HTMLDivElement | null) => void;
  onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
  onDoubleClick: () => void;
}

interface StorageColumnHeaderCellProps {
  label: string;
  /** The column's `(i)` info trigger element. */
  info: ReactNode;
  /** The column's grip — absent on the column that takes the spare room. */
  resize?: StorageColumnResize;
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
