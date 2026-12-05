/**
 * Column models of the Storage tool window's grids — each grid's
 * tracks and drag floors. The rule they follow (one column takes the
 * spare room, a divider moves one boundary) is `pane-grid-columns.ts`.
 */

import type { PaneGridModel } from '../pane-grid-columns';

/** Local / Session storage of one store: Key · Value. */
export const DOM_GRID: PaneGridModel = {
  id: 'dom',
  columns: [
    { key: 'key', track: 'minmax(120px, 30%)', minWidth: 60 },
    { key: 'value', track: '1fr', minWidth: 60, stretch: true },
  ],
};

/** The same list joined over several stores: Key · Value · Origin.
 *  Shares `dom`'s widths — with or without Origin. */
export const DOM_ORIGINS_GRID: PaneGridModel = {
  id: 'dom',
  columns: [
    { key: 'key', track: 'minmax(110px, 24%)', minWidth: 60 },
    { key: 'value', track: 'minmax(0, 1fr)', minWidth: 60, stretch: true },
    { key: 'origin', track: 'minmax(170px, 34%)', minWidth: 90 },
  ],
};

/** Cookies: Name · Value · Domain·Path · Partition · Expires · Sec. */
export const COOKIES_GRID: PaneGridModel = {
  id: 'cookies',
  columns: [
    { key: 'name', track: 'minmax(90px, 18%)', minWidth: 60 },
    { key: 'value', track: 'minmax(0, 1fr)', minWidth: 60, stretch: true },
    { key: 'scope', track: 'minmax(90px, 18%)', minWidth: 60 },
    { key: 'partition', track: 'minmax(104px, 18%)', minWidth: 60 },
    { key: 'expires', track: 'minmax(52px, auto)', minWidth: 52 },
    { key: 'sec', track: '52px', minWidth: 52 },
  ],
};

/** An object store's records: Key · Value. */
export const IDB_GRID: PaneGridModel = {
  id: 'idb',
  columns: [
    { key: 'key', track: 'minmax(120px, 30%)', minWidth: 60 },
    { key: 'value', track: '1fr', minWidth: 60, stretch: true },
  ],
};

/** A cache's entries: Request URL · Method · Size · Time. */
export const CACHES_GRID: PaneGridModel = {
  id: 'caches',
  columns: [
    { key: 'request', track: 'minmax(0, 1fr)', minWidth: 60, stretch: true },
    { key: 'method', track: '76px', minWidth: 52 },
    { key: 'size', track: '64px', minWidth: 48 },
    { key: 'time', track: 'minmax(120px, auto)', minWidth: 80 },
  ],
};
