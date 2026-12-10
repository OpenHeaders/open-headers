/**
 * One cookies section (Request / Response). Filters, sorts, optionally
 * groups by role, and renders the table.
 *
 * The columns are a fixed set (Status · Name · Value · Scope · Expires ·
 * Size · Sec) — the per-column visibility toggles that the Chrome tab
 * carries don't apply here because Security collapses three columns
 * into one glyph cell. Their widths come from the column model
 * (`cookie-table-columns.ts`) under the widths the Cookies tab hands
 * in, the same for both of its tables.
 */

import { useT, type Translate } from '@openheaders/ui/context/LocaleContext';
import { useMemo, useRef, type CSSProperties, type RefObject } from 'react';
import { useMeasuredCssHeights } from '@openheaders/ui/shared/hooks/dom/useMeasuredStickyOffset';
import { InfoPopover, type InfoPopoverContent } from '@openheaders/ui/shared/info-popover';
import { type CookieEditFormValues, isJarEditableRow } from '../../../data/cookies/cookie-edit';
import type { CookieWriteResult, JarCookieEdit, JarCookieKey } from '../../../data/cookies/cookie-jar-cache';
import type { CookieRow as CookieRowModel } from '../../../data/cookies/cookie-model';
import type { CookieFilterToken, CookieRowMeta } from '../../../data/cookies/cookie-filter';
import { matchesCookieQuery } from '../../../data/cookies/cookie-filter';
import { classifyCookie, roleSectionLabel, roleSortOrder, type CookieRole } from '../../../data/cookies/cookie-role';
import { introspectWithAuthScheme } from '../../../data/auth-scheme';
import { isOtherSiteCookieDomain, type PageSite, readPageSite } from '../../../data/page-site';
import type { ValueIntrospection } from '../../../data/value-introspect';
import type { DevpanelCookiesSortSetting } from '../../../../workbench/settings/schema/devpanel-cookies';
import type { ColumnWidthsState } from '../../use-column-resize';
import { usePaneGridColumns } from '../../use-pane-grid-columns';
import { CookieColumnHead } from './CookieColumnHead';
import { CookieRow } from './CookieRow';
import { REQUEST_COOKIES_TABLE } from './cookie-table-columns';

const COLUMN_SPAN = REQUEST_COOKIES_TABLE.columns.length;

function statusRailInfo(t: Translate): InfoPopoverContent {
  return {
    title: t('panel.inspector.cookies.statusRail.title'),
    kicker: 'OpenHeaders',
    summary: t('panel.inspector.cookies.statusRail.summary'),
    sections: [
      {
        heading: t('panel.inspector.cookies.statusRail.colorsHeading'),
        items: [
          {
            label: t('panel.inspector.cookies.statusRail.blue'),
            desc: t('panel.inspector.cookies.statusRail.blueDesc'),
          },
          {
            label: t('panel.inspector.cookies.statusRail.grey'),
            desc: t('panel.inspector.cookies.statusRail.greyDesc'),
          },
        ],
      },
    ],
  };
}

interface Props {
  label: string;
  direction: 'request' | 'response';
  rows: readonly CookieRowModel[];
  problemNames: ReadonlySet<string>;
  droppedNames: ReadonlySet<string>;
  pageOrigin: string | null;
  compiledQuery: readonly CookieFilterToken[];
  sortMode: DevpanelCookiesSortSetting;
  expiresFormat: 'relative' | 'absolute';
  decodeValues: boolean;
  showChips: boolean;
  groupByRole: boolean;
  now: number;
  /** The dragged column widths, held by the Cookies tab for both of its tables. */
  columnWidths: ColumnWidthsState<string>;
  summaryRef?: RefObject<HTMLElement | null>;
  /** Row Override button — anchorEl is the clicked button, for the
   *  in-panel create popover. Handed in only where the person may make
   *  a rule: with none no row draws the button. */
  onMakeRule?: (row: CookieRowModel, anchorEl: HTMLElement) => void;
  /** Whether a host has wired a jar-write path — gates Edit / Delete. */
  writable: boolean;
  /** A rule that fired on this request modifies this direction's cookie
   *  header — drives the blue status square on every row. */
  ruleTouched: boolean;
  /** The inspected request's URL — the edit popover's live jar sync
   *  reads through it. */
  scopeUrl: string;
  /** Open a cookie as an editor-tab document (popover footer link) —
   *  with the popover's unsaved fields when it holds any: the host's
   *  tabs take the hand-off. */
  onOpenDocument?: (cookieKey: JarCookieKey, handOff?: CookieEditFormValues) => void;
  /** Persists an add/edit; resolves `true` on success. */
  onApplyEdit: (edit: JarCookieEdit) => Promise<CookieWriteResult>;
  onDelete: (row: CookieRowModel) => void;
}

function isHostPrefix(name: string): boolean {
  return name.startsWith('__Host-');
}
function isSecurePrefix(name: string): boolean {
  return name.startsWith('__Secure-');
}

function metaFor(row: CookieRowModel, problemNames: ReadonlySet<string>, pageSite: PageSite | null, now: number): CookieRowMeta {
  const expired = row.expirationDate != null && row.expirationDate * 1000 < now;
  return {
    name: row.name,
    value: row.value,
    domain: row.domain ?? '',
    path: row.path ?? '',
    secure: !!row.secure,
    httpOnly: !!row.httpOnly,
    session: !!row.session,
    expired,
    sameSite: row.sameSite ? String(row.sameSite) : '',
    partitioned: !!row.partitionKey,
    hostPrefix: isHostPrefix(row.name),
    securePrefix: isSecurePrefix(row.name),
    thirdParty: pageSite !== null && row.domain !== undefined && isOtherSiteCookieDomain(row.domain, pageSite),
    isSet: row.attribution === 'response-set',
    isSent: row.attribution !== 'filtered-out' && row.direction === 'request',
    isFilteredOut: row.attribution === 'filtered-out',
    problem: problemNames.has(row.name),
    ruleModified: false,
  };
}

function sortRows(rows: readonly CookieRowModel[], mode: DevpanelCookiesSortSetting): readonly CookieRowModel[] {
  if (mode === 'original') return rows;
  const copy = [...rows];
  if (mode === 'az') copy.sort((a, b) => a.name.localeCompare(b.name));
  else if (mode === 'size') copy.sort((a, b) => b.size - a.size);
  else if (mode === 'expires') {
    copy.sort((a, b) => {
      const ae = a.expirationDate ?? Number.POSITIVE_INFINITY;
      const be = b.expirationDate ?? Number.POSITIVE_INFINITY;
      return ae - be;
    });
  }
  return copy;
}

interface PreparedRow {
  row: CookieRowModel;
  role: CookieRole;
  vendor: string | undefined;
  meta: CookieRowMeta;
  introspection: ValueIntrospection;
}

export function CookieSection({
  label,
  direction,
  rows,
  problemNames,
  droppedNames,
  pageOrigin,
  compiledQuery,
  sortMode,
  expiresFormat,
  decodeValues,
  showChips,
  groupByRole,
  now,
  columnWidths,
  summaryRef,
  onMakeRule,
  writable,
  ruleTouched,
  scopeUrl,
  onOpenDocument,
  onApplyEdit,
  onDelete,
}: Props) {
  const t = useT();
  const statusInfo = useMemo(() => statusRailInfo(t), [t]);
  const columns = usePaneGridColumns<HTMLTableCellElement>(REQUEST_COOKIES_TABLE, columnWidths);
  const tableStyle = useMemo(() => ({ '--dt-cookie-cols': columns.template }) as CSSProperties, [columns.template]);
  const head = {
    name: t('panel.inspector.cookies.col.name'),
    value: t('panel.inspector.cookies.col.value'),
    scope: t('panel.inspector.cookies.col.scope'),
    size: t('panel.inspector.cookies.col.size'),
    sec: t('panel.inspector.cookies.col.sec'),
  };
  // `label` stays the raw section identifier; only the display form
  // localizes, mapped here at the render site.
  const displayLabel =
    label === 'Response Cookies'
      ? t('panel.inspector.cookies.section.responseCookies')
      : t('panel.inspector.cookies.section.requestCookies');
  // Measure the actual rendered thead height so the sticky role
  // heading's `top: …` lands flush against the column-header row,
  // not 0.5-1px above or below it (the gap the hardcoded 20px
  // fallback used to leave when fonts / borders rendered at
  // fractional heights). Published to the section's own root so the
  // var inherits to descendants — siblings get their own value.
  const sectionRef = useRef<HTMLDetailsElement | null>(null);
  const theadRef = useRef<HTMLTableSectionElement | null>(null);
  useMeasuredCssHeights(sectionRef as RefObject<HTMLElement | null>, [
    { ref: theadRef as RefObject<HTMLElement | null>, cssVar: '--oh-cookies-thead-h' },
  ]);

  const pageSite = useMemo(() => (pageOrigin === null ? null : readPageSite(pageOrigin)), [pageOrigin]);
  const prepared = useMemo<readonly PreparedRow[]>(() => {
    return rows.map((row) => {
      const meta = metaFor(row, problemNames, pageSite, now);
      const classification = classifyCookie({
        name: row.name,
        value: row.value,
        httpOnly: row.httpOnly,
        session: row.session,
        thirdParty: meta.thirdParty,
      });
      const introspection = introspectWithAuthScheme(row.value);
      return { row, role: classification.role, vendor: classification.vendor, meta, introspection };
    });
  }, [rows, problemNames, pageSite, now]);

  const filtered = useMemo(() => {
    if (compiledQuery.length === 0) return prepared;
    return prepared.filter((p) => matchesCookieQuery(p.meta, compiledQuery));
  }, [prepared, compiledQuery]);

  const sorted = useMemo<readonly PreparedRow[]>(() => {
    const sortedRows = sortRows(filtered.map((p) => p.row), sortMode);
    // Re-attach metadata via name lookup (sortRows returns CookieRow[]).
    const byId = new Map(filtered.map((p) => [p.row.id, p]));
    return sortedRows.map((r) => byId.get(r.id)).filter((p): p is PreparedRow => !!p);
  }, [filtered, sortMode]);

  if (sorted.length === 0) return null;

  const visibleCount = sorted.length;
  const totalCount = rows.length;
  const totalBytes = sorted.reduce((n, p) => n + p.row.size, 0);

  const renderRow = (p: PreparedRow): React.ReactNode => (
    <CookieRow
      key={p.row.id}
      row={p.row}
      role={p.role}
      vendor={p.vendor}
      problem={p.meta.problem}
      thirdParty={p.meta.thirdParty}
      prefixHint={p.meta.hostPrefix ? 'host' : p.meta.securePrefix ? 'secure' : null}
      dropped={droppedNames.has(p.row.name) && p.row.attribution === 'response-set'}
      expiresFormat={expiresFormat}
      decodeValues={decodeValues}
      showChips={showChips}
      suppressRoleChip={groupByRole}
      introspection={p.introspection}
      now={now}
      columnSpan={COLUMN_SPAN}
      onMakeRule={onMakeRule ? (anchorEl) => onMakeRule(p.row, anchorEl) : undefined}
      ruleTouched={ruleTouched}
      canEdit={writable && isJarEditableRow(p.row)}
      scopeUrl={scopeUrl}
      onOpenDocument={onOpenDocument}
      onApplyEdit={onApplyEdit}
      onDelete={() => onDelete(p.row)}
    />
  );

  let bodyRows: React.ReactNode;
  if (groupByRole) {
    const groups = new Map<CookieRole, PreparedRow[]>();
    for (const p of sorted) {
      const arr = groups.get(p.role) ?? [];
      arr.push(p);
      groups.set(p.role, arr);
    }
    const orderedRoles = [...groups.keys()].sort((a, b) => roleSortOrder(a) - roleSortOrder(b));
    bodyRows = orderedRoles.map((role) => (
      <tbody key={role} className={`dt-cookie-role-group dt-cookie-role-group--${role}`}>
        <tr className="dt-cookie-role-heading">
          <td colSpan={COLUMN_SPAN}>
            {roleSectionLabel(t, role)} <span className="dt-cookie-role-count">{groups.get(role)?.length ?? 0}</span>
          </td>
        </tr>
        {groups.get(role)?.map(renderRow)}
      </tbody>
    ));
  } else {
    bodyRows = <tbody>{sorted.map(renderRow)}</tbody>;
  }

  return (
    <details className="dt-section dt-cookie-section" open data-direction={direction} ref={sectionRef}>
      <summary ref={summaryRef ?? undefined}>
        <span className="dt-cookie-section-title">{displayLabel}</span>
        <span className="dt-cookie-section-count">
          {visibleCount === totalCount
            ? visibleCount
            : t('panel.inspector.cookies.section.countOf', { visible: visibleCount, total: totalCount })}
          {' · '}
          {totalBytes} B
        </span>
      </summary>
      <div className="dt-cookie-table-wrap">
        <table className="dt-cookie-table" style={tableStyle}>
          <thead ref={theadRef}>
            <tr>
              <th className="dt-cookie-status-head-cell">
                <InfoPopover content={statusInfo} trigger="hover" placement="bottomLeft">
                  <span className="dt-cookie-status-head">
                    <span className="dt-cookie-status-head-dot" />
                  </span>
                </InfoPopover>
              </th>
              <CookieColumnHead label={head.name} infoKey="name" grip={columns.gripFor('name', head.name)} />
              <CookieColumnHead label={head.value} infoKey="value" cellRef={columns.stretchRef} />
              <CookieColumnHead label={head.scope} infoKey="scope" grip={columns.gripFor('scope', head.scope)} />
              <CookieColumnHead label="Expires" infoKey="expires" grip={columns.gripFor('expires', 'Expires')} />
              <CookieColumnHead
                label={head.size}
                infoKey="size"
                align="right"
                grip={columns.gripFor('size', head.size)}
              />
              <CookieColumnHead label={head.sec} infoKey="sec" align="center" grip={columns.gripFor('sec', head.sec)} />

            </tr>
          </thead>
          {bodyRows}
        </table>
      </div>
    </details>
  );
}
