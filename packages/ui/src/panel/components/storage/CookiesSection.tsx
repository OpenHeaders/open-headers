/**
 * The Storage tool window's Cookies section — the listed hosts' slice
 * of the browser jar as one grid of jar-only rows, each row carrying
 * the host URL it was read through. Purely presentational:
 * the panel owns the data (sticky jar hook), filtering, and the write
 * plumbing it passes down.
 */

import { useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { useMemo } from 'react';
import type { CookieEditFormValues } from '../../data/cookies/cookie-edit';
import { explainFilteredOut } from '../../data/cookies/cookie-enrich';
import {
  type CookieWriteResult,
  type JarCookie,
  type JarCookieEdit,
  jarCookieRowKey,
  type SiteJarCookie,
} from '../../data/cookies/cookie-jar-cache';
import type { ScopedJarCookie } from '../../data/cookies/site-jar-union';
import { walkListSelection } from '../walk-list-selection';
import { buildCookieRowLabels, CookieJarRow } from './CookieJarRow';
import { JarCookieColumnInfo } from './JarCookieColumnInfo';
import { StorageColumnHeaderCell } from './StorageColumnHeaderCell';
import { COOKIES_GRID } from './storage-grid-columns';
import { useStorageGridColumns } from './use-storage-grid-columns';

interface CookiesSectionProps {
  /** Each row's `scopeUrl` is the host its not-sent badge explains it
   *  against ("why doesn't this host receive this cookie?"). */
  cookies: ReadonlyArray<ScopedJarCookie>;
  writable: boolean;
  onApplyEdit: (edit: JarCookieEdit) => Promise<CookieWriteResult>;
  onDelete: (cookie: JarCookie) => void;
  /** Open one cookie as an editor-tab document (single-click gesture). */
  onOpen?: (cookie: ScopedJarCookie) => void;
  /** Open one cookie's document carrying its edit popover's unsaved
   *  fields — a host whose tabs take a hand-off. */
  onOpenWithEdits?: (cookie: ScopedJarCookie, form: CookieEditFormValues) => void;
  /** Whether a cookie is the ACTIVE editor tab's document — exactly
   *  that row renders highlighted, tracking tab switches. */
  isActive?: (cookie: SiteJarCookie) => boolean;
  /** Whether a header row's "Show in Storage" pointed at a cookie. */
  isHighlighted?: (cookie: SiteJarCookie) => boolean;
}

function safeParseUrl(url: string): URL | null {
  try {
    return new URL(url);
  } catch {
    return null;
  }
}

export function CookiesSection({
  cookies,
  writable,
  onApplyEdit,
  onDelete,
  onOpen,
  onOpenWithEdits,
  isActive,
  isHighlighted,
}: CookiesSectionProps) {
  const t = useT();
  const rowLabels = useMemo(() => buildCookieRowLabels(t), [t]);
  const columns = useStorageGridColumns(COOKIES_GRID);
  const head = {
    name: t('panel.storage.cookies.col.name'),
    scope: t('panel.storage.cookies.col.scope'),
    partition: t('panel.storage.cookies.col.partition'),
    sec: t('panel.storage.cookies.col.sec'),
  };
  const now = Date.now();
  // Parsed once per host, not once per row.
  const parsedScopes = new Map<string, URL | null>();
  const parsedScope = (url: string): URL | null => {
    if (!parsedScopes.has(url)) parsedScopes.set(url, safeParseUrl(url));
    return parsedScopes.get(url) ?? null;
  };
  const notSent = (cookie: ScopedJarCookie): { host: string; reason: string } | undefined => {
    if (cookie.sendable) return undefined;
    const scope = parsedScope(cookie.scopeUrl);
    return scope === null ? undefined : { host: scope.hostname, reason: explainFilteredOut(cookie, scope, now) };
  };

  // Keyboard row navigation — StorageGrid's selection model verbatim:
  // no grid-local selection state; an arrow move opens the cookie
  // document like a click (`onOpen`) and the row highlight follows the
  // same active-editor-tab derivation the click rides (`isActive`).
  // Two deltas from the DOM-storage grid. There is no inline edit row —
  // edits ride the pencil's CookieEditPopover — so the stand-down
  // watches for an OPEN popover instead of a mounted edit row: the
  // popover body exists in the document exactly while open
  // (`destroyOnHidden`), and its fields' presses bubble here through
  // the React tree despite the portal. And Enter has NO gesture: the
  // inline edit it twins on the DOM grid doesn't exist here, the
  // popover is trigger-anchored antd state only its pencil opens, and
  // the document Enter could otherwise open is already open — the
  // arrow move that made the row active opened it. PageUp/PageDown
  // stay unhandled (`pageRows: null` — panel-shell scroller, rows not
  // pinned-height).
  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement).closest('button, input, select, textarea') !== null) return;
    if (e.currentTarget.ownerDocument.querySelector('.dt-cookie-edit-popover') !== null) return;
    if (cookies.length === 0) return;
    const pos = isActive ? cookies.findIndex((c) => isActive(c)) : -1;
    const next = walkListSelection(cookies.length, pos, e.key, null);
    if (next === null) return;
    e.preventDefault();
    if (next !== pos) onOpen?.(cookies[next]);
    // Rows aren't windowed — a plain nearest reveal suffices; the rows'
    // scroll-margin-top keeps the target clear of the sticky header.
    e.currentTarget.querySelector(`.dt-storage-row[data-entry-index="${next}"]`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    // role="grid" + focusable container, StorageGrid's anatomy: the rows
    // are plain divs, so a row click focuses the grid as the nearest
    // focusable ancestor; the active-row highlight is the focus
    // affordance, no ring on the box.
    <div
      className="dt-storage-grid dt-storage-grid--cookies"
      role="grid"
      aria-label={t('panel.storage.nav.cookies')}
      style={columns.gridStyle}
      tabIndex={0}
      onKeyDown={handleGridKeyDown}
    >
      <div className="dt-storage-grid-header" role="row">
        <StorageColumnHeaderCell
          label={head.name}
          info={<JarCookieColumnInfo infoKey="name" />}
          resize={columns.resizeFor('name', head.name)}
        />
        <StorageColumnHeaderCell
          label={t('panel.storage.cookies.col.value')}
          info={<JarCookieColumnInfo infoKey="value" />}
          cellRef={columns.stretchRef}
        />
        <StorageColumnHeaderCell
          label={head.scope}
          info={<JarCookieColumnInfo infoKey="scope" />}
          resize={columns.resizeFor('scope', head.scope)}
        />
        <StorageColumnHeaderCell
          label={head.partition}
          info={<JarCookieColumnInfo infoKey="partition" />}
          resize={columns.resizeFor('partition', head.partition)}
        />
        <StorageColumnHeaderCell
          label="Expires"
          info={<JarCookieColumnInfo infoKey="expires" />}
          resize={columns.resizeFor('expires', 'Expires')}
        />
        <StorageColumnHeaderCell
          label={head.sec}
          info={<JarCookieColumnInfo infoKey="sec" />}
          resize={columns.resizeFor('sec', head.sec)}
        />
      </div>
      {cookies.map((c, i) => (
        <CookieJarRow
          key={jarCookieRowKey(c)}
          cookie={c}
          entryIndex={i}
          scopeUrl={c.scopeUrl}
          writable={writable}
          now={now}
          notSent={notSent(c)}
          active={isActive?.(c)}
          highlighted={isHighlighted?.(c)}
          onOpen={onOpen ? () => onOpen(c) : undefined}
          onOpenWithEdits={onOpenWithEdits ? (_cookie, form) => onOpenWithEdits(c, form) : undefined}
          onApplyEdit={onApplyEdit}
          onDelete={onDelete}
          labels={rowLabels}
        />
      ))}
    </div>
  );
}
