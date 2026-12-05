import {
  type Dispatch,
  type PointerEvent as ReactPointerEvent,
  type SetStateAction,
  useCallback,
  useRef,
  useState,
} from 'react';

/** Which edge of its column a grip sits on. A grip on the `start` edge
 *  grows the column as the pointer moves back — for a column that lies
 *  after the one that takes the grid's spare room, so the dragged
 *  divider is the one that follows the pointer. */
export type ColumnResizeEdge = 'start' | 'end';

export type ColumnWidths<K extends string> = Partial<Record<K, number>>;

/** Where the overrides are kept — a grid that outlives its own mount
 *  hands in a state held above it. */
export type ColumnWidthsState<K extends string> = readonly [ColumnWidths<K>, Dispatch<SetStateAction<ColumnWidths<K>>>];

export interface ColumnResizeApi<K extends string> {
  /** Per-column user-override widths (px). Absent → the column's track default. */
  columnWidths: ColumnWidths<K>;
  /** Ref callback for a header cell, used as the resize measurement anchor. */
  registerCellRef: (key: K) => (el: HTMLDivElement | null) => void;
  /** Begin a pointer-drag resize for a column, from the grip on its
   *  `end` edge unless told otherwise. `room` is the most the column may
   *  grow by (px) — for a grid that takes the growth from a neighbour
   *  instead of scrolling sideways. */
  beginResize: (e: ReactPointerEvent<HTMLElement>, columnKey: K, edge?: ColumnResizeEdge, room?: number) => void;
  /** Drop one column's override, restoring its default track. */
  resetColumnWidth: (columnKey: K) => void;
  /** Drop every override. */
  resetAllWidths: () => void;
}

/**
 * User-resizable column widths for a grid — the traffic table and the
 * Messages frame grid share this. Tracks per-column overrides and the
 * pointer-drag interaction (live drag, Escape to cancel, double-click to
 * reset). Header cells register a ref so a drag can measure the starting
 * width from the live element; `minWidthFor` supplies each column's
 * resize floor from the caller's own column model. The overrides live
 * in the hook unless `held` hands in a state kept elsewhere.
 */
export function useColumnResize<K extends string>(
  minWidthFor: (key: K) => number,
  held?: ColumnWidthsState<K>,
): ColumnResizeApi<K> {
  const own = useState<ColumnWidths<K>>({});
  const [columnWidths, setColumnWidths] = held ?? own;
  const cellRefs = useRef<Map<K, HTMLDivElement>>(new Map());

  const registerCellRef = useCallback(
    (key: K) => (el: HTMLDivElement | null) => {
      if (el) cellRefs.current.set(key, el);
      else cellRefs.current.delete(key);
    },
    [],
  );

  const beginResize = useCallback(
    (e: ReactPointerEvent<HTMLElement>, columnKey: K, edge: ColumnResizeEdge = 'end', room?: number) => {
      e.preventDefault();
      e.stopPropagation();
      const cellEl = cellRefs.current.get(columnKey);
      if (!cellEl) return;
      const startWidth = cellEl.getBoundingClientRect().width;
      const startX = e.clientX;
      const colMin = minWidthFor(columnKey);
      const colMax = room === undefined ? Number.POSITIVE_INFINITY : Math.max(startWidth + room, colMin);

      const onMove = (ev: PointerEvent) => {
        const delta = edge === 'start' ? startX - ev.clientX : ev.clientX - startX;
        const next = Math.min(Math.max(Math.round(startWidth + delta), colMin), Math.round(colMax));
        setColumnWidths((prev) => (prev[columnKey] === next ? prev : { ...prev, [columnKey]: next }));
      };
      const onUp = () => {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('pointerup', onUp);
        window.removeEventListener('keydown', onKey);
        document.body.classList.remove('dt-resizing-col');
      };
      const onKey = (ev: KeyboardEvent) => {
        if (ev.key === 'Escape') {
          setColumnWidths((prev) => {
            const next = { ...prev };
            delete next[columnKey];
            return next;
          });
          onUp();
        }
      };
      window.addEventListener('pointermove', onMove);
      window.addEventListener('pointerup', onUp);
      window.addEventListener('keydown', onKey);
      document.body.classList.add('dt-resizing-col');
    },
    [minWidthFor, setColumnWidths],
  );

  const resetColumnWidth = useCallback(
    (columnKey: K) => {
      setColumnWidths((prev) => {
        if (!(columnKey in prev)) return prev;
        const next = { ...prev };
        delete next[columnKey];
        return next;
      });
    },
    [setColumnWidths],
  );

  const resetAllWidths = useCallback(() => setColumnWidths({}), [setColumnWidths]);

  return { columnWidths, registerCellRef, beginResize, resetColumnWidth, resetAllWidths };
}
