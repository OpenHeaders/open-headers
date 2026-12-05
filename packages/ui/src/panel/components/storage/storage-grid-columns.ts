/**
 * Column models of the Storage tool window's grids — each grid's
 * tracks, its drag floors, and the resolver that turns a person's
 * dragged widths into the one grid-template the header and every row
 * share (the traffic table's `columns.ts` in miniature).
 *
 * A Storage grid always fills its pane: one column takes the spare
 * room and is never dragged itself. A divider therefore moves one
 * boundary — it sizes the column before it when that column lies
 * before the stretch one, and the column after it otherwise — so the
 * dragged divider is the one that follows the pointer.
 */

import type { ColumnResizeEdge, ColumnWidths } from '../use-column-resize';

export interface StorageGridColumn {
  key: string;
  /** The track the column takes until it is dragged. */
  track: string;
  /** Floor of a drag (px). */
  minWidth: number;
  /** The one column that takes the grid's spare room. */
  stretch?: true;
}

export interface StorageGridModel {
  /** What the dragged widths are kept under — two models of one id
   *  share them (Local and Session storage, with or without Origin). */
  id: string;
  columns: readonly StorageGridColumn[];
}

/** Local / Session storage of one store: Key · Value. */
export const DOM_GRID: StorageGridModel = {
  id: 'dom',
  columns: [
    { key: 'key', track: 'minmax(120px, 30%)', minWidth: 60 },
    { key: 'value', track: '1fr', minWidth: 60, stretch: true },
  ],
};

/** The same list joined over several stores: Key · Value · Origin. */
export const DOM_ORIGINS_GRID: StorageGridModel = {
  id: 'dom',
  columns: [
    { key: 'key', track: 'minmax(110px, 24%)', minWidth: 60 },
    { key: 'value', track: 'minmax(0, 1fr)', minWidth: 60, stretch: true },
    { key: 'origin', track: 'minmax(170px, 34%)', minWidth: 90 },
  ],
};

/** Cookies: Name · Value · Domain·Path · Expires · Sec. */
export const COOKIES_GRID: StorageGridModel = {
  id: 'cookies',
  columns: [
    { key: 'name', track: 'minmax(90px, 18%)', minWidth: 60 },
    { key: 'value', track: 'minmax(0, 1fr)', minWidth: 60, stretch: true },
    { key: 'scope', track: 'minmax(90px, 18%)', minWidth: 60 },
    { key: 'expires', track: 'minmax(52px, auto)', minWidth: 52 },
    { key: 'sec', track: '52px', minWidth: 52 },
  ],
};

/** An object store's records: Key · Value. */
export const IDB_GRID: StorageGridModel = {
  id: 'idb',
  columns: [
    { key: 'key', track: 'minmax(120px, 30%)', minWidth: 60 },
    { key: 'value', track: '1fr', minWidth: 60, stretch: true },
  ],
};

/** A cache's entries: Request URL · Method · Size · Time. */
export const CACHES_GRID: StorageGridModel = {
  id: 'caches',
  columns: [
    { key: 'request', track: 'minmax(0, 1fr)', minWidth: 60, stretch: true },
    { key: 'method', track: '76px', minWidth: 52 },
    { key: 'size', track: '64px', minWidth: 48 },
    { key: 'time', track: 'minmax(120px, auto)', minWidth: 80 },
  ],
};

export function storageColumnMinWidth(model: StorageGridModel, key: string): number {
  return model.columns.find((column) => column.key === key)?.minWidth ?? 40;
}

/**
 * Which edge of `key`'s header cell carries its grip — none for the
 * stretch column, whose two dividers belong to its neighbours.
 */
export function storageGripEdge(model: StorageGridModel, key: string): ColumnResizeEdge | null {
  const at = model.columns.findIndex((column) => column.key === key);
  const stretch = model.columns.findIndex((column) => column.stretch);
  if (at === -1 || at === stretch) return null;
  return at < stretch ? 'end' : 'start';
}

/**
 * The grid-template of a model under a person's widths. A dragged
 * column may still give way down to its floor, so a pane made narrower
 * afterwards squeezes the columns instead of scrolling sideways.
 */
export function storageGridTemplate(model: StorageGridModel, widths: ColumnWidths<string>): string {
  return model.columns
    .map((column) => {
      const dragged = column.stretch ? undefined : widths[column.key];
      if (dragged == null) return column.track;
      return `minmax(${column.minWidth}px, ${Math.max(dragged, column.minWidth)}px)`;
    })
    .join(' ');
}
