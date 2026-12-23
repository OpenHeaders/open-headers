import { type MouseEvent as ReactMouseEvent, memo } from 'react';
import { type FireDotTier, rowFireTier } from '../../data/fire-evidence';
import type { InspectorRowWithFires } from '../../data/inspector-row-projection';
import { classifyRequestState, rowStateClass } from '../../data/request-state';
import { getSizeInfo } from '../../data/size-info';
import type { ColumnDef } from './columns';
import { type CellContext, renderCell } from './render-cell';
import { RowAnnotationCell } from './RowAnnotationCell';

/** What the rail says of a row: the tier of its fires, or a ring where a rule matched and none ran. */
type RowMark = FireDotTier | 'held';

const DOT_CLASS: Record<RowMark, string> = {
  applied: 'dt-fire-dot--auth',
  contradicted: 'dt-fire-dot--contradicted',
  inferred: 'dt-fire-dot--inferred',
  held: 'dt-fire-dot--held',
};

const DOT_TITLE: Record<FireDotTier, string> = {
  applied: 'Rule applied — confirmed by the engine, the in-page reporter, or the captured headers',
  contradicted: 'Rule contradicted — a claimed header change is disproven by the captured headers',
  inferred: 'Rule matched — application not verifiable for this request',
};

function rowMark(row: InspectorRowWithFires): RowMark | null {
  return rowFireTier(row.lifecycle, row.fires) ?? (row.heldBack ? 'held' : null);
}

interface TrafficRowProps {
  row: InspectorRowWithFires;
  columns: ColumnDef[];
  gridTemplate: string;
  showFireDots: boolean;
  selected: boolean;
  flash: boolean;
  onSelect: (requestId: string) => void;
  onContextMenu: (e: ReactMouseEvent, requestId: string) => void;
  ctx: CellContext;
}

/**
 * One request row. Memoized: while requests stream in only the rows whose
 * data actually changed re-render, and a pure scroll (which only shifts
 * the mounted window) re-renders nothing already on screen — `columns`,
 * `gridTemplate`, and `ctx` are referentially stable across those frames.
 */
function TrafficRowImpl({
  row,
  columns,
  gridTemplate,
  showFireDots,
  selected,
  flash,
  onSelect,
  onContextMenu,
  ctx,
}: TrafficRowProps) {
  const state = classifyRequestState(row.lifecycle);
  const sizeInfo = getSizeInfo(row.lifecycle, state);
  const stateClass = rowStateClass(row.lifecycle);
  const requestId = row.lifecycle.requestId;
  const mark = showFireDots ? rowMark(row) : null;
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      className={`dt-row dt-cols${stateClass ? ` ${stateClass}` : ''}${flash ? ' dt-row--flash' : ''}`}
      data-selected={selected}
      data-row-id={requestId}
      onClick={() => onSelect(requestId)}
      onContextMenu={(e) => onContextMenu(e, requestId)}
      style={{ gridTemplateColumns: gridTemplate }}
    >
      {showFireDots && (
        <span className="dt-col-dot">
          {mark !== null && (
            <span
              className={`dt-fire-dot ${DOT_CLASS[mark]}`}
              title={mark === 'held' ? ctx.cellMessages.heldBackTitle : DOT_TITLE[mark]}
            />
          )}
        </span>
      )}
      <RowAnnotationCell
        lifecycle={row.lifecycle}
        ctx={ctx.annotationCtx}
        messages={ctx.annotationMessages}
        redirectRewrite={row.redirectRewrite}
        onJump={ctx.onAnnotationJump}
        onWireSeenJump={ctx.onWireSeenJump}
      />
      {columns.map((col) => (
        <span key={col.key} className={col.align === 'right' ? 'dt-col-right' : undefined}>
          {renderCell(col, row, sizeInfo, ctx)}
        </span>
      ))}
    </button>
  );
}

export const TrafficRow = memo(TrafficRowImpl);
