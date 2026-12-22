/**
 * Shared chrome of the Administration pages: the body of a page under
 * its header row, and the timestamp formatters the rows read.
 */

import { theme } from 'antd';
import type React from 'react';
import { getDateTimeFormat } from '@openheaders/i18n';

const LIST_PAGE_WIDTH = 1000;
/** A list page keeps its head and a few rows in view: a pane shorter than this scrolls the page itself. */
const LIST_PAGE_MIN_HEIGHT = 420;

/**
 * The body of a server domain's page, under the page's header row: the
 * page's head, then what the page holds — a list, or the Server page's
 * parts — which takes the height left and scrolls inside: the page
 * itself does not.
 */
export const ListPage: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflowY: 'auto' }}>
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        flex: '0 1 100%',
        minHeight: LIST_PAGE_MIN_HEIGHT,
        boxSizing: 'border-box',
        width: '100%',
        maxWidth: LIST_PAGE_WIDTH,
        margin: '0 auto',
        padding: '16px 20px 32px',
      }}
      data-testid="server-admin-tab"
    >
      {children}
    </div>
  </div>
);

function formatWith(locale: string, ms: number | null | undefined, options: Intl.DateTimeFormatOptions): string {
  if (!ms) return '—';
  try {
    return getDateTimeFormat(locale, options).format(new Date(ms));
  } catch {
    return '—';
  }
}

/** The day alone, for a column read at a glance. */
export function formatDay(locale: string, ms: number | null | undefined): string {
  return formatWith(locale, ms, { dateStyle: 'medium' });
}

/** The day and the minute, for a line that says when something happened. */
export function formatDayTime(locale: string, ms: number | null | undefined): string {
  return formatWith(locale, ms, { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatTimestamp(locale: string, ms: number | null | undefined): string {
  if (!ms) return '—';
  try {
    return getDateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'medium' }).format(new Date(ms));
  } catch {
    return '—';
  }
}
