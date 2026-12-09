/**
 * Column model of a request's Cookies tables — Response Cookies and
 * Request Cookies are two tables drawn from this one model, so their
 * columns line up and a dragged divider moves both.
 *
 * Status · Name · Value · Scope · Expires · Size · Sec. The status rail
 * is not dragged; Value takes the spare room. Each floor keeps the
 * column's head — its label and `(i)` — whole.
 */

import type { PaneGridModel } from '../../pane-grid-columns';

export const REQUEST_COOKIES_TABLE: PaneGridModel = {
  id: 'request-cookies',
  columns: [
    { key: 'status', track: '22px', minWidth: 22, fixed: true },
    { key: 'name', track: 'minmax(64px, 26%)', minWidth: 64 },
    { key: 'value', track: 'minmax(64px, 1fr)', minWidth: 64, stretch: true },
    { key: 'scope', track: 'minmax(64px, 180px)', minWidth: 64 },
    { key: 'expires', track: 'minmax(76px, 90px)', minWidth: 76 },
    { key: 'size', track: '56px', minWidth: 56 },
    { key: 'sec', track: '56px', minWidth: 56 },
  ],
};
