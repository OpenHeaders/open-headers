/**
 * The Storage tool window's Cache Storage section. Two levels: the
 * listed stores' named caches — each saying its origin once more than
 * one store is listed, as two stores may hold a cache of one name —
 * then an opened cache's paged entry grid —
 * request metadata (URL + method + a bounded request-headers preview)
 * plus the stored response's size and storage-time columns (metadata
 * only; the body lives in the entry's editor tab, opened by the row
 * click). Either column renders an em dash when the host couldn't
 * derive it — size needs a `content-length` header, time exists only on
 * attached tabs. Deletes are in scope, all through the two-step
 * arm/confirm idiom — a stored response isn't recoverable.
 *
 * `caches` is a secure-context API, so an http: store legitimately has
 * no reach — with no listed store in reach that renders as an
 * explanatory empty state, not an error.
 */

import { DeleteOutlined, LeftOutlined, RightOutlined } from '@ant-design/icons';
import { type Translate, useT } from '@openheaders/ui/context/LocaleContext';
import type React from 'react';
import { useMemo } from 'react';
import { cacheEntryMatches, cacheMatches } from '../../data/storage/storage-filter';
import type { StorageStore } from '../../data/storage/storage-stores';
import { type CacheBrowserState, cacheRowId } from '../../data/storage/use-cache-browser';
import type { TextPredicate } from '../../data/text-match';
import { formatDateTime, formatSize } from '../traffic/formatters';
import { walkListSelection } from '../walk-list-selection';
import { ArmedIconButton } from './ArmedIconButton';
import { CacheEntryColumnInfo } from './CacheEntryColumnInfo';
import { StorageColumnHeaderCell } from './StorageColumnHeaderCell';
import { CACHES_GRID } from './storage-grid-columns';
import { useStorageGridColumns } from './use-storage-grid-columns';
import { buildStoreOriginLabels, StoreOrigin } from './StoreOrigin';

interface CacheStorageSectionProps {
  cache: CacheBrowserState;
  /** The listed stores — the ones the caches come from. More than one
   *  makes every cache, and the entries crumb, say its origin. */
  stores: ReadonlyArray<StorageStore>;
  filter: TextPredicate;
  /** Open one entry's stored response as an editor-tab document. */
  onOpenEntry?: (url: string, method: string) => void;
  /** Is this entry the ACTIVE editor tab? Exactly that row highlights. */
  isEntryActive?: (url: string, method: string) => boolean;
}

// Row copy resolved once per locale — the cache/entry loops read this
// object, never `t()` (per-row law). Names and URLs ride as raw holes.
function buildCacheRowLabels(t: Translate) {
  return {
    openTitle: (name: string) => t('panel.storage.cache.openTitle', { name }),
    deleteTitle: (name: string) => t('panel.storage.cache.deleteTitle', { name }),
    deleteConfirmTitle: (name: string) => t('panel.storage.cache.deleteConfirmTitle', { name }),
    deleteAria: (name: string) => t('panel.storage.cache.deleteAria', { name }),
    deleteEntryTitle: t('panel.storage.cache.deleteEntryTitle'),
    deleteEntryConfirmTitle: t('panel.storage.cache.deleteEntryConfirmTitle'),
    deleteEntryAria: (url: string) => t('panel.storage.cache.deleteEntryAria', { url }),
    origin: buildStoreOriginLabels(t),
  };
}

export function CacheStorageSection({ cache, stores, filter, onOpenEntry, isEntryActive }: CacheStorageSectionProps) {
  const t = useT();
  const rowLabels = useMemo(() => buildCacheRowLabels(t), [t]);
  const showOrigin = stores.length > 1;
  if (cache.selection !== null) {
    return (
      <EntriesView
        cache={cache}
        stores={stores}
        filter={filter}
        onOpenEntry={onOpenEntry}
        isEntryActive={isEntryActive}
      />
    );
  }
  if (cache.caches === null) {
    return <div className="dt-empty">{t('panel.storage.empty.loading')}</div>;
  }
  if (cache.unreadable) {
    return (
      <div className="dt-empty-hero">
        <strong>{t('panel.storage.cache.cantReadTitle')}</strong>
        <span className="dt-empty-hero-sub">{t('panel.storage.cache.cantReadSub')}</span>
      </div>
    );
  }
  if (cache.caches.length === 0) {
    return (
      <div className="dt-empty">
        {stores.length === 1 ? t('panel.storage.cache.noCaches') : t('panel.storage.cache.noCachesOrigins')}
      </div>
    );
  }

  const caches = filter.empty ? cache.caches : cache.caches.filter((c) => cacheMatches(c, filter));
  if (caches.length === 0) {
    return <div className="dt-empty">{t('panel.storage.cache.noCachesMatch')}</div>;
  }

  return (
    <div className="dt-storage-cache-list">
      {caches.map((c) => (
        <div key={cacheRowId(c)} className="dt-storage-cache-row">
          <button
            type="button"
            className="dt-storage-cache-open"
            onClick={() => cache.selectCache(c.store.key, c.name)}
            title={rowLabels.openTitle(c.name)}
          >
            {c.name}
          </button>
          {showOrigin && <StoreOrigin store={c.store} labels={rowLabels.origin} />}
          <ArmedIconButton
            icon={<DeleteOutlined />}
            title={rowLabels.deleteTitle(c.name)}
            confirmTitle={rowLabels.deleteConfirmTitle(c.name)}
            ariaLabel={rowLabels.deleteAria(c.name)}
            onConfirm={() => cache.deleteCache(c)}
          />
        </div>
      ))}
    </div>
  );
}

function EntriesView({ cache, stores, filter, onOpenEntry, isEntryActive }: CacheStorageSectionProps) {
  const t = useT();
  const rowLabels = useMemo(() => buildCacheRowLabels(t), [t]);
  const columns = useStorageGridColumns(CACHES_GRID);
  const head = {
    method: t('panel.storage.cache.col.method'),
    size: t('panel.storage.cache.col.size'),
    time: t('panel.storage.cache.col.time'),
  };
  const selection = cache.selection;
  if (selection === null) return null;
  const name = selection.cache;

  const pageData = cache.entriesPage;
  const entries = pageData
    ? filter.empty
      ? pageData.entries
      : pageData.entries.filter((e) => cacheEntryMatches(e, filter))
    : [];

  // Keyboard row navigation — StorageGrid's selection model on a
  // read-only, PAGINATED grid: no grid-local selection state; an arrow
  // move opens the entry document like a click (`onOpenEntry`) and the
  // highlight follows the active-editor-tab derivation
  // (`isEntryActive`). The walk is page-local by design — an active
  // document from another page reads as no selection here, so the
  // arrows restart at this page's ends; the pager buttons stay the page
  // gesture (`pageRows: null` keeps the Page keys unhandled too). Enter
  // has no gesture: the rows are read-only (no inline edit to twin) and
  // the document it could open is already open — the arrow move that
  // made the row active opened it. Stands down for presses on
  // interactive children (the armed delete lane).
  const handleGridKeyDown = (e: React.KeyboardEvent<HTMLDivElement>): void => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement).closest('button, input, select, textarea') !== null) return;
    if (entries.length === 0) return;
    const pos = isEntryActive ? entries.findIndex((en) => isEntryActive(en.url, en.method)) : -1;
    const next = walkListSelection(entries.length, pos, e.key, null);
    if (next === null) return;
    e.preventDefault();
    if (next !== pos) onOpenEntry?.(entries[next].url, entries[next].method);
    e.currentTarget.querySelector(`.dt-storage-row[data-entry-index="${next}"]`)?.scrollIntoView({ block: 'nearest' });
  };

  return (
    <>
      <div className="dt-storage-crumb">
        <button
          type="button"
          className="dt-storage-action"
          title={t('panel.storage.cache.backTitle')}
          aria-label={t('panel.storage.cache.backTitle')}
          onClick={cache.closeCache}
        >
          <LeftOutlined />
        </button>
        <span className="dt-storage-crumb-path" title={name}>
          {name}
        </span>
        {stores.length > 1 && <StoreOrigin store={selection.store} labels={rowLabels.origin} />}
        <span className="dt-storage-pager">
          <button
            type="button"
            className="dt-storage-action"
            title={t('panel.storage.pager.prevTitle')}
            aria-label={t('panel.storage.pager.prevTitle')}
            disabled={cache.page === 0}
            onClick={() => cache.setPage(cache.page - 1)}
          >
            <LeftOutlined />
          </button>
          <span className="dt-storage-meta">{t('panel.storage.pager.page', { page: cache.page + 1 })}</span>
          <button
            type="button"
            className="dt-storage-action"
            title={t('panel.storage.pager.nextTitle')}
            aria-label={t('panel.storage.pager.nextTitle')}
            disabled={!pageData?.truncated}
            onClick={() => cache.setPage(cache.page + 1)}
          >
            <RightOutlined />
          </button>
        </span>
      </div>
      {pageData === null ? (
        <div className="dt-empty">{t('panel.storage.empty.loading')}</div>
      ) : pageData.entries.length === 0 ? (
        <div className="dt-empty">
          {cache.page > 0
            ? t('panel.storage.cache.noEntriesPage', { name })
            : t('panel.storage.cache.noEntries', { name })}
        </div>
      ) : entries.length === 0 ? (
        <div className="dt-empty">{t('panel.storage.cache.noEntriesMatch')}</div>
      ) : (
        // role="grid" + focusable container, StorageGrid's anatomy: the
        // rows are plain divs, so a row click focuses the grid as the
        // nearest focusable ancestor; the active-row highlight is the
        // focus affordance, no ring on the box.
        <div
          className="dt-storage-grid dt-storage-grid--caches"
          role="grid"
          aria-label={t('panel.storage.cache.gridAria')}
          style={columns.gridStyle}
          tabIndex={0}
          onKeyDown={handleGridKeyDown}
        >
          <div className="dt-storage-grid-header" role="row">
            <StorageColumnHeaderCell
              label={t('panel.storage.cache.col.request')}
              info={<CacheEntryColumnInfo infoKey="request" />}
              cellRef={columns.stretchRef}
            />
            <StorageColumnHeaderCell
              label={head.method}
              info={<CacheEntryColumnInfo infoKey="method" />}
              resize={columns.resizeFor('method', head.method)}
            />
            <StorageColumnHeaderCell
              label={head.size}
              info={<CacheEntryColumnInfo infoKey="size" />}
              resize={columns.resizeFor('size', head.size)}
            />
            <StorageColumnHeaderCell
              label={head.time}
              info={<CacheEntryColumnInfo infoKey="time" />}
              resize={columns.resizeFor('time', head.time)}
            />
          </div>
          {entries.map((e, i) => (
            // biome-ignore lint/a11y/noNoninteractiveElementInteractions: grid row doubles as the open affordance
            <div
              className={`dt-storage-row${isEntryActive?.(e.url, e.method) ? ' dt-storage-row--active' : ''}`}
              role="row"
              aria-selected={isEntryActive?.(e.url, e.method) ?? false}
              data-entry-index={i}
              key={`${cache.page}:${i}:${e.url}`}
              onClick={() => onOpenEntry?.(e.url, e.method)}
            >
              <span
                className="dt-storage-key"
                role="gridcell"
                title={e.headersPreview ? `${e.url}\n${e.headersPreview}` : e.url}
              >
                {e.url}
              </span>
              <span className="dt-storage-value" role="gridcell">
                {e.method}
              </span>
              <span className="dt-storage-value" role="gridcell">
                {formatSize(e.contentLength) || '—'}
              </span>
              <span className="dt-storage-value" role="gridcell">
                {formatDateTime(e.responseTimeMs) || '—'}
              </span>
              {/* biome-ignore lint/a11y/noNoninteractiveElementInteractions: keeps the armed delete's clicks off the row's open gesture */}
              <span className="dt-storage-row-actions" onClick={(ev) => ev.stopPropagation()}>
                <ArmedIconButton
                  icon={<DeleteOutlined />}
                  title={rowLabels.deleteEntryTitle}
                  confirmTitle={rowLabels.deleteEntryConfirmTitle}
                  ariaLabel={rowLabels.deleteEntryAria(e.url)}
                  onConfirm={() => cache.deleteEntry(e.url, e.method)}
                />
              </span>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
