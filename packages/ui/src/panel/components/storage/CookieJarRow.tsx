/**
 * One jar cookie in the Storage tool window's Cookies section — the
 * thin, request-free counterpart of the detail tab's CookieRow (no
 * direction, HAR joins, attribution chips or override CTA; those only
 * mean something on a captured request). Columns: Name · Value ·
 * Domain·Path · Partition · Expires · Sec, with the grid's hover
 * edit/delete lane.
 * A single click opens the cookie as a full editor-tab document; the
 * pencil's CookieEditPopover stays for quick edits.
 */

import { DeleteOutlined, EditOutlined, EyeOutlined, WarningOutlined } from '@ant-design/icons';
import { type Translate, useLocale } from '@openheaders/ui/context/LocaleContext';
import { useValueViewAction } from '@openheaders/ui/workbench/components/value-editors/useValueViewAction';
import { useMemo } from 'react';
import { introspectWithAuthScheme } from '../../data/auth-scheme';
import { type CookieEditFormValues, jarCookieToEditForm, jarCookieToKey } from '../../data/cookies/cookie-edit';
import { formatAbsoluteExpiry, formatRelativeExpiry } from '../../data/cookies/cookie-format';
import type { CookieWriteResult, JarCookie, JarCookieEdit } from '../../data/cookies/cookie-jar-cache';
import { introspectionDetected, introspectionHint } from '../../data/value-introspect';
import { useOpenValueViewDocument } from '../../data/value-view-intent';
import { CookieDeleteConfirm } from '../detail/cookies/CookieDeleteConfirm';
import { CookieEditPopover } from '../detail/cookies/CookieEditPopover';
import { SecurityGlyphs } from '../detail/cookies/SecurityGlyphs';

// Row copy resolved once per locale — the cookie loop reads this
// object, never `t()` (per-row law). Data-plane not-sent reasons ride
// as raw holes inside the keyed sentences.
export function buildCookieRowLabels(t: Translate) {
  return {
    notSentTitle: (host: string, reason: string) => t('panel.storage.cookieRow.notSentTitle', { host, reason }),
    notSentAria: (name: string, host: string, reason: string) =>
      t('panel.storage.cookieRow.notSentAria', { name, host, reason }),
    partitionedUnder: (key: string) => t('panel.storage.cookieRow.partitionedUnder', { key }),
    editTitle: t('panel.storage.cookieRow.editTitle'),
    editAria: (name: string) => t('panel.storage.cookieRow.editAria', { name }),
    deleteTitle: t('panel.storage.cookieRow.deleteTitle'),
    deleteAria: (name: string) => t('panel.storage.cookieRow.deleteAria', { name }),
  };
}
export type CookieRowLabels = ReturnType<typeof buildCookieRowLabels>;

interface CookieJarRowProps {
  cookie: JarCookie;
  /** Position in the section's display order — the grid's keyboard
   *  reveal finds the row through it (`data-entry-index`). */
  entryIndex: number;
  /** The URL of the host the cookie was read through — the edit
   *  popover's live jar sync reads through it. */
  scopeUrl: string;
  writable: boolean;
  now: number;
  /** Set on site-jar rows the browser would NOT attach to a request to
   *  the host they were read through — renders the not-sent badge
   *  naming that host and this reason. */
  notSent?: { host: string; reason: string };
  /** This cookie is the ACTIVE editor tab's document — the row renders
   *  highlighted. */
  active?: boolean;
  /** A header row's "Show in Storage" pointed at this cookie — marked,
   *  never selected. */
  highlighted?: boolean;
  /** Open the cookie as an editor-tab document (single-click gesture). */
  onOpen?: (cookie: JarCookie) => void;
  /** The same from the edit popover's link, carrying its unsaved fields
   *  — a host whose tabs take a hand-off. */
  onOpenWithEdits?: (cookie: JarCookie, form: CookieEditFormValues) => void;
  onApplyEdit: (edit: JarCookieEdit) => Promise<CookieWriteResult>;
  /** Runs once the bin's own question is answered. */
  onDelete: (cookie: JarCookie) => void;
  labels: CookieRowLabels;
}

export function CookieJarRow({
  cookie,
  entryIndex,
  scopeUrl,
  writable,
  now,
  notSent,
  active,
  highlighted,
  onOpen,
  onOpenWithEdits,
  onApplyEdit,
  onDelete,
  labels,
}: CookieJarRowProps) {
  const { locale } = useLocale();
  // Same registry pass the cookies TAB rows run — memoized per row (the
  // jar renders unwindowed, potentially hundreds of rows). The hit feeds
  // the hint glyph and the read-only view icon; depth beyond the modal
  // stays with the editor-tab document the row click opens.
  const introspection = useMemo(() => introspectWithAuthScheme(cookie.value), [cookie.value]);
  const hintKind = introspectionHint(introspection);
  const openValueView = useOpenValueViewDocument();
  const { viewProps, glance, viewerModal } = useValueViewAction(introspectionDetected(introspection), {
    openAsTab: openValueView,
    sourceLabel: cookie.name,
  });
  const hasView = 'viewTooltip' in viewProps;
  const scope = `${cookie.domain}${cookie.path && cookie.path !== '/' ? ` ${cookie.path}` : ''}`;
  const scopeTitle = `${cookie.domain}${cookie.path || '/'}`;
  return (
    <>
      {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: grid row doubles as the open affordance */}
      <div
        className={`dt-storage-row${active ? ' dt-storage-row--active' : ''}${
          highlighted ? ' dt-storage-row--highlighted' : ''
        }`}
        role="row"
        aria-selected={active ?? false}
        data-entry-index={entryIndex}
        onClick={() => onOpen?.(cookie)}
      >
        <span className="dt-storage-key" role="gridcell" title={cookie.name}>
          {notSent !== undefined && (
            <WarningOutlined
              className="dt-storage-cookie-warn"
              title={labels.notSentTitle(notSent.host, notSent.reason)}
              aria-label={labels.notSentAria(cookie.name, notSent.host, notSent.reason)}
            />
          )}
          {cookie.name}
        </span>
        <span className="dt-storage-value dt-storage-value--hinted" role="gridcell" title={cookie.value}>
          <span className="dt-storage-value-text">{cookie.value}</span>
          {hintKind === 'jwt' && <span className="dt-cookie-value-hint">JWT</span>}
          {hintKind === 'json' && <span className="dt-cookie-value-hint">JSON</span>}
          {hintKind === 'base64' && <span className="dt-cookie-value-hint">b64</span>}
        </span>
        <span className="dt-storage-cookie-scope" role="gridcell" title={scopeTitle}>
          {scope}
        </span>
        <span
          className="dt-storage-cookie-partition"
          role="gridcell"
          title={cookie.partitionKey ? labels.partitionedUnder(cookie.partitionKey) : undefined}
        >
          {cookie.partitionKey}
        </span>
        <span
          className="dt-storage-cookie-exp"
          role="gridcell"
          title={formatAbsoluteExpiry(cookie.expirationDate, cookie.session)}
        >
          {formatRelativeExpiry(cookie.expirationDate, cookie.session, now, locale)}
        </span>
        <span className="dt-storage-cookie-sec" role="gridcell">
          <SecurityGlyphs row={cookie} />
        </span>
        {(writable || hasView) && (
          // biome-ignore lint/a11y/noStaticElementInteractions: swallows row-open clicks under the action lane
          <span className="dt-storage-row-actions" onClick={(ev) => ev.stopPropagation()}>
            {hasView &&
              glance(
                <button
                  type="button"
                  className="dt-storage-action"
                  data-hover-name={viewProps.viewTooltip}
                  aria-label={viewProps.viewTooltip}
                >
                  <EyeOutlined />
                </button>,
              )}
            {writable && (
              <>
                <CookieEditPopover
                  mode="edit"
                  canonical={jarCookieToEditForm(cookie)}
                  document={{
                    scopeUrl,
                    cookieKey: jarCookieToKey(cookie),
                    ...(onOpen ? { onOpen: () => onOpen(cookie) } : {}),
                    ...(onOpenWithEdits ? { onOpenWithEdits: (form) => onOpenWithEdits(cookie, form) } : {}),
                  }}
                  onSubmit={onApplyEdit}
                  inRevealedList
                >
                  <button
                    type="button"
                    className="dt-storage-action"
                    data-hover-name={labels.editTitle}
                    aria-label={labels.editAria(cookie.name)}
                  >
                    <EditOutlined />
                  </button>
                </CookieEditPopover>
                <CookieDeleteConfirm name={cookie.name} onConfirm={() => onDelete(cookie)}>
                  <button
                    type="button"
                    className="dt-storage-action"
                    data-hover-name={labels.deleteTitle}
                    aria-label={labels.deleteAria(cookie.name)}
                  >
                    <DeleteOutlined />
                  </button>
                </CookieDeleteConfirm>
              </>
            )}
          </span>
        )}
      </div>
      {viewerModal}
    </>
  );
}
