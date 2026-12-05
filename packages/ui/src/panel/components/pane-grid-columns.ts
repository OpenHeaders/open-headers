/**
 * The column rule of a grid that fills its pane — the Storage tool
 * window's grids and a request's Cookies tables: a model's tracks, its
 * drag floors, and the resolver that turns a person's dragged widths
 * into the one grid-template the header and every row share (the
 * traffic table's `columns.ts` in miniature).
 *
 * Such a grid never scrolls sideways for a drag: one column takes the
 * spare room and is never dragged itself. A divider therefore moves one
 * boundary — it sizes the column before it when that column lies
 * before the stretch one, and the column after it otherwise — so the
 * dragged divider is the one that follows the pointer. What a column
 * gains the stretch one gives, down to its own floor and no further.
 */

import type { ColumnResizeEdge, ColumnWidths } from './use-column-resize';

export interface PaneGridColumn {
  key: string;
  /** The track the column takes until it is dragged. */
  track: string;
  /** Floor of a drag (px). */
  minWidth: number;
  /** The one column that takes the grid's spare room. */
  stretch?: true;
  /** A rail: its track is its width, and it has no grip. */
  fixed?: true;
}

export interface PaneGridModel {
  /** What the dragged widths are kept under — two models of one id
   *  share them. */
  id: string;
  columns: readonly PaneGridColumn[];
}

export function paneColumnMinWidth(model: PaneGridModel, key: string): number {
  return model.columns.find((column) => column.key === key)?.minWidth ?? 40;
}

/** How far a column may still grow, given the stretch column's width now. */
export function paneGrowRoom(model: PaneGridModel, stretchWidth: number): number {
  const floor = model.columns.find((column) => column.stretch)?.minWidth ?? 0;
  return Math.max(stretchWidth - floor, 0);
}

/**
 * Which edge of `key`'s header cell carries its grip — none for a rail,
 * and none for the stretch column, whose two dividers belong to its
 * neighbours.
 */
export function paneGripEdge(model: PaneGridModel, key: string): ColumnResizeEdge | null {
  const at = model.columns.findIndex((column) => column.key === key);
  const stretch = model.columns.findIndex((column) => column.stretch);
  if (at === -1 || at === stretch || model.columns[at]?.fixed) return null;
  return at < stretch ? 'end' : 'start';
}

/**
 * The grid-template of a model under a person's widths. A dragged
 * column may still give way down to its floor, so a pane made narrower
 * afterwards squeezes the columns instead of scrolling sideways — and
 * beside a dragged column the stretch one holds its floor too.
 */
export function paneGridTemplate(model: PaneGridModel, widths: ColumnWidths<string>): string {
  const dragged = (column: PaneGridColumn): number | undefined =>
    column.stretch || column.fixed ? undefined : widths[column.key];
  const anyDragged = model.columns.some((column) => dragged(column) != null);
  return model.columns
    .map((column) => {
      if (column.stretch) return anyDragged ? `minmax(${column.minWidth}px, 1fr)` : column.track;
      const width = dragged(column);
      if (width == null) return column.track;
      return `minmax(${column.minWidth}px, ${Math.max(width, column.minWidth)}px)`;
    })
    .join(' ');
}
