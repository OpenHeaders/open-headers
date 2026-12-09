/**
 * The draggable columns of a grid that fills its pane: the template its
 * header and rows share, and each header cell's grip. The dragged
 * widths are the holder's above when one is mounted
 * (`held-column-widths.tsx`), the grid's own otherwise — or the state a
 * caller hands in, for two grids that must move as one.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import { type PointerEvent as ReactPointerEvent, type RefObject, useCallback, useMemo, useRef } from 'react';
import { useColumnWidthsFor } from './held-column-widths';
import {
  type PaneGridModel,
  paneColumnMinWidth,
  paneGridTemplate,
  paneGripEdge,
  paneGrowRoom,
} from './pane-grid-columns';
import { type ColumnResizeEdge, type ColumnWidthsState, useColumnResize } from './use-column-resize';

/** A header cell's grip, as the grid's column hook hands it out. */
export interface ColumnGrip {
  /** The edge of the cell the grip sits on — the divider it moves. */
  edge: ColumnResizeEdge;
  ariaLabel: string;
  /** The drag measures the column's starting width from the cell. */
  cellRef: (el: HTMLElement | null) => void;
  onPointerDown: (e: ReactPointerEvent<HTMLElement>) => void;
  onDoubleClick: () => void;
}

export interface PaneGridColumns<Cell extends HTMLElement> {
  /** The grid-template the header and every row read. */
  template: string;
  /** A header cell's grip — none for a rail or the column that takes the spare room. */
  gripFor: (key: string, label: string) => ColumnGrip | undefined;
  /** For the header cell of the column that takes the spare room — a
   *  drag reads from it how much there is left to give. */
  stretchRef: RefObject<Cell | null>;
}

export function usePaneGridColumns<Cell extends HTMLElement = HTMLDivElement>(
  model: PaneGridModel,
  widths?: ColumnWidthsState<string>,
): PaneGridColumns<Cell> {
  const t = useT();
  const kept = useColumnWidthsFor(model.id);
  const minWidthFor = useCallback((key: string) => paneColumnMinWidth(model, key), [model]);
  const { columnWidths, registerCellRef, beginResize, resetColumnWidth } = useColumnResize(minWidthFor, widths ?? kept);
  const stretchRef = useRef<Cell | null>(null);

  const template = useMemo(() => paneGridTemplate(model, columnWidths), [model, columnWidths]);

  const gripFor = (key: string, label: string): ColumnGrip | undefined => {
    const edge = paneGripEdge(model, key);
    if (edge === null) return undefined;
    return {
      edge,
      ariaLabel: t('panel.inspector.streams.resizeColumnAria', { column: label }),
      cellRef: registerCellRef(key),
      onPointerDown: (e) => {
        const stretch = stretchRef.current;
        const room = stretch ? paneGrowRoom(model, stretch.getBoundingClientRect().width) : undefined;
        beginResize(e, key, edge, room);
      },
      onDoubleClick: () => resetColumnWidth(key),
    };
  };

  return { template, gripFor, stretchRef };
}
