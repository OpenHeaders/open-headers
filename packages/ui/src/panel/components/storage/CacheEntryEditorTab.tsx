/**
 * CacheEntryEditorTab — a Cache Storage entry's stored response opened
 * as a full editor-tab document, read-only end to end (Cache Storage
 * has no write seam; delete is the only mutation). Fetches the document
 * one-shot over the host seam and renders the status line, the real
 * response-header pairs behind an always-on filter, and the body —
 * Monaco for textual content, an inline image for stored images, an
 * honest note for other binaries. Live-synced like the editable
 * documents, but with no draft to protect: an entry that changes
 * underneath silently adopts the fresh truth, and one that vanishes
 * falls to the unavailable state. A read that reaches no frame of the
 * store says nothing of the entry: the document keeps the last one
 * read, says so, and keeps looking.
 */

import { DeleteOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { RefreshIcon } from '@openheaders/ui/shared/icons';
import { useAskedRead, WorkingLine } from '@openheaders/ui/shared/working-line';
import { formatBody, isFormattableBody } from '@openheaders/ui/shared/body-format';
import { detectLanguage } from '@openheaders/ui/shared/mime';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInspectedTabId } from '../../data/inspected-tab-context';
import type { CacheEntryInspectorTab } from '../../data/inspector-tab';
import type { CacheEntryDocument, StoreRead } from '../../data/storage/storage-inspector-host';
import { getStorageInspectorHost } from '../../data/storage/storage-inspector-host';
import { storeKeyParts } from '../../data/storage/storage-stores';
import { useDocumentReads } from '../../data/storage/use-document-reads';
import { useDocumentSync } from '../../data/storage/use-document-sync';
import { useStoreFrame } from '../../data/storage/use-store-frame';
import { buildTextPredicate, DEFAULT_TEXT_MATCH_CONFIG, type TextMatchConfig } from '../../data/text-match';
import Skeleton from '../detail/Skeleton';
import { FilterInput } from '../FilterInput';
import { formatSize } from '../traffic/formatters';
import { ArmedIconButton } from './ArmedIconButton';
import { FormatModeToggle, type SourceFormatMode } from './format-aware-source';

// Lazy like every other Monaco consumer — a static import here would
// pull Monaco back into the panel's initial chunk.
const CodeViewer = lazy(() => import('../detail/CodeViewer'));

/** `away` marks a document whose last catch-up reached no frame of
 *  the store: it is the last one read. */
type EntryDocument = CacheEntryDocument & { away?: boolean };

/** `away` is a document not read yet whose store is out of reach — it
 *  keeps looking, unlike `unavailable`, which a frame of the store said. */
type DocumentSlot = 'loading' | 'unavailable' | 'away' | EntryDocument;

type BodyLanguage = 'json' | 'css' | 'javascript' | 'html' | 'plaintext';

/** Monaco language for a stored response's content-type — the shared
 *  mime classification (XML and SVG ride the HTML grammar there), with
 *  the viewer's plaintext floor for everything unclassified. */
export function cacheBodyLanguage(contentType: string): BodyLanguage {
  return detectLanguage(contentType) ?? 'plaintext';
}

function documentsEqual(a: CacheEntryDocument, b: CacheEntryDocument): boolean {
  return (
    a.status === b.status &&
    a.statusText === b.statusText &&
    a.body === b.body &&
    a.bodyBase64 === b.bodyBase64 &&
    a.bodyLength === b.bodyLength &&
    a.bodyTruncated === b.bodyTruncated &&
    a.headers.length === b.headers.length &&
    a.headers.every((h, i) => h.name === b.headers[i].name && h.value === b.headers[i].value)
  );
}

interface CacheEntryEditorTabProps {
  tab: CacheEntryInspectorTab;
  onRevealInStorage: (cache: string) => void;
}

export function CacheEntryEditorTab({ tab, onRevealInStorage }: CacheEntryEditorTabProps) {
  const t = useT();
  const inspectedTabId = useInspectedTabId();
  const [slot, setSlot] = useState<DocumentSlot>('loading');
  const [headerFilter, setHeaderFilter] = useState('');
  const [headerFilterConfig, setHeaderFilterConfig] = useState<TextMatchConfig>(DEFAULT_TEXT_MATCH_CONFIG);
  const [headersOpen, setHeadersOpen] = useState(true);
  const [bodyOpen, setBodyOpen] = useState(true);
  const [bodyFormat, setBodyFormat] = useState<SourceFormatMode>('formatted');
  const [deleteFailed, setDeleteFailed] = useState(false);
  const reads = useDocumentReads();

  const { frameId, cache, url, method } = tab;
  const frame = useStoreFrame(tab.storeKey, frameId);

  const doc = typeof slot === 'object' ? slot : null;

  // A read the document starts from: what it shows.
  const seat = useCallback((read: StoreRead<CacheEntryDocument>) => {
    setSlot(read.reached ? (read.entry ?? 'unavailable') : 'away');
    setDeleteFailed(false);
  }, []);

  const fetchDocument = useCallback(async () => {
    const host = getStorageInspectorHost();
    const tabId = inspectedTabId;
    if (!host || tabId === null) {
      reads.supersede();
      setSlot('unavailable');
      return;
    }
    const lands = reads.own();
    setSlot('loading');
    const read = await frame.read(host, tabId, (through, origin) =>
      host.readCacheEntryDocument(tabId, through, cache, url, method, origin),
    );
    if (lands()) seat(read);
  }, [cache, url, method, seat, inspectedTabId, reads, frame]);

  useEffect(() => {
    void fetchDocument();
  }, [fetchDocument]);

  // The toolbar's re-read, pressed: answered with the document's working
  // line while it is out. The mount's read and a save's say nothing.
  const reread = useAskedRead(fetchDocument);

  // Latest-document mirror for the silent sync path — it lands after an
  // await and must compare against the CURRENT document.
  const docRef = useRef(doc);
  docRef.current = doc;
  const slotRef = useRef(slot);
  slotRef.current = slot;

  // Live catch-up: re-read on invalidation pushes and the poll tick.
  // Read-only means no draft to protect — a changed entry adopts the
  // fresh truth, a vanished one falls to unavailable. Never flips back
  // to loading. A read that reaches no frame of the store keeps what is
  // shown, marked as the last document read; a document with nothing
  // read yet waits for one.
  const syncDocument = useCallback(async () => {
    if (docRef.current === null && slotRef.current !== 'away') return;
    const host = getStorageInspectorHost();
    const tabId = inspectedTabId;
    if (!host || tabId === null) return;
    const lands = reads.catchUp();
    if (lands === null) return;
    const read = await frame.catchUp(host, tabId, (through, origin) =>
      host.readCacheEntryDocument(tabId, through, cache, url, method, origin),
    );
    if (!lands()) return;
    const current = docRef.current;
    if (current === null) {
      if (slotRef.current === 'away' && read.reached) seat(read);
      return;
    }
    if (!read.reached) {
      if (current.away !== true) setSlot({ ...current, away: true });
      return;
    }
    if (read.entry === null) {
      setSlot('unavailable');
      return;
    }
    if (current.away === true || !documentsEqual(current, read.entry)) setSlot(read.entry);
  }, [cache, url, method, inspectedTabId, reads, frame, seat]);

  const runSync = useCallback(() => {
    void syncDocument();
  }, [syncDocument]);

  // The tab hands another frame — the entry's row was opened again after
  // the page made its frames anew. The address moved, not the document:
  // one already shown catches up through it.
  useEffect(() => {
    if (!frame.handed(frameId)) return;
    if (docRef.current === null) void fetchDocument();
    else void syncDocument();
  }, [frameId, frame, fetchDocument, syncDocument]);

  const subscribeInvalidations = useCallback((listener: () => void) => {
    const host = getStorageInspectorHost();
    const tabId = inspectedTabId;
    if (!host || tabId === null) return () => {};
    return host.subscribeStorageInvalidations(tabId, 'cachestorage', listener);
  }, [inspectedTabId]);

  useDocumentSync({
    enabled: doc !== null || slot === 'away',
    sync: runSync,
    subscribe: subscribeInvalidations,
  });

  // Nothing is deleted through a frame that did not answer for the store.
  const away = slot === 'away' || doc?.away === true;
  const awayNote = t('panel.storage.doc.awayNote', { origin: storeKeyParts(tab.storeKey).origin });

  const handleDelete = useCallback(async () => {
    const host = getStorageInspectorHost();
    const tabId = inspectedTabId;
    if (!host || tabId === null) return;
    const ok = await host.deleteCacheEntry(tabId, frame.current(), cache, url, method, frame.origin);
    if (ok) {
      setSlot('unavailable');
    } else {
      // A failed delete may mean the entry is already gone — re-check
      // through the read path instead of trusting the local outcome.
      setDeleteFailed(true);
      void syncDocument();
    }
  }, [frame, cache, url, method, syncDocument, inspectedTabId]);

  const contentType = useMemo(
    () => doc?.headers.find((h) => h.name.toLowerCase() === 'content-type')?.value ?? '',
    [doc],
  );

  const headerPredicate = useMemo(
    () => buildTextPredicate(headerFilter, headerFilterConfig),
    [headerFilter, headerFilterConfig],
  );
  const filteredHeaders = useMemo(() => {
    if (doc === null) return [];
    if (headerPredicate.empty) return doc.headers;
    return doc.headers.filter((h) => headerPredicate.test(h.name) || headerPredicate.test(h.value));
  }, [doc, headerPredicate]);

  const isImage = doc?.bodyBase64 === true && /^image\//i.test(contentType) && doc.bodyTruncated !== true;

  // View-only formatting over the textual body — the document is
  // read-only end to end (no cache write seam), so this is pure
  // presentation: Raw shows the stored bytes exactly, Formatted a
  // whitespace-only view over the same tokens. A truncated body fails
  // tokenize (cut JSON is unbalanced) and stays honestly Raw.
  const isTextBody = doc !== null && doc.bodyBase64 !== true && doc.body.length > 0;
  const bodyFormattable = useMemo(
    () => doc !== null && doc.bodyBase64 !== true && doc.body.length > 0 && isFormattableBody(doc.body),
    [doc],
  );
  const bodyEffectiveFormat: SourceFormatMode = bodyFormat === 'formatted' && bodyFormattable ? 'formatted' : 'raw';
  const bodyText = useMemo(
    () => (doc === null ? '' : bodyEffectiveFormat === 'formatted' ? formatBody(doc.body) : doc.body),
    [doc, bodyEffectiveFormat],
  );

  return (
    <div className="dt-storagedoc">
      <div className="dt-storagedoc-toolbar">
        <span className="dt-storagedoc-crumb" title={`${cache} › ${url}`}>
          {cache} › <span className="dt-storagedoc-crumb-key">{url}</span>
        </span>
        <span className="dt-storagedoc-toolbar-spacer" />
        {!away && (
          <ArmedIconButton
            icon={<DeleteOutlined />}
            title={t('panel.storage.doc.cache.deleteTitle')}
            confirmTitle={t('panel.storage.doc.cache.deleteConfirmTitle')}
            ariaLabel={t('panel.storage.doc.cache.deleteAria')}
            onConfirm={() => void handleDelete()}
          />
        )}
        <button
          type="button"
          className="dt-storage-action"
          data-hover-name={t('panel.storage.doc.cache.refreshTitle')}
          aria-label={t('panel.storage.doc.cache.refreshAria')}
          onClick={reread.ask}
        >
          <RefreshIcon />
        </button>
        <button
          type="button"
          className="dt-storagedoc-reveal"
          title={t('panel.storage.doc.cache.revealTitle', { cache })}
          onClick={() => onRevealInStorage(cache)}
        >
          {t('panel.storage.doc.reveal')}
        </button>
      </div>
      <WorkingLine active={reread.asked} />
      {deleteFailed && (
        <div className="dt-storagedoc-note dt-storagedoc-note--error" role="alert">
          {t('panel.storage.doc.cache.deleteFailed')}
        </div>
      )}
      {doc?.away === true && <div className="dt-storagedoc-note">{awayNote}</div>}
      {slot === 'loading' ? (
        <div className="dt-empty">{t('panel.storage.empty.loading')}</div>
      ) : slot === 'away' ? (
        <div className="dt-empty">{awayNote}</div>
      ) : slot === 'unavailable' ? (
        <div className="dt-empty-hero">
          <strong>{t('panel.storage.doc.cache.unavailableTitle')}</strong>
          <span className="dt-empty-hero-sub">{t('panel.storage.doc.unavailableSub')}</span>
        </div>
      ) : (
        <>
          <div className="dt-cachedoc-status">
            <span className="dt-cachedoc-status-line">
              {slot.status} {slot.statusText || ''}
            </span>
            <span className="dt-storage-meta">
              {tab.method} · {formatSize(slot.bodyLength)}
            </span>
          </div>
          {slot.bodyTruncated === true && (
            <div className="dt-storagedoc-note">
              {t('panel.storage.doc.cache.truncatedNote', { size: formatSize(slot.bodyLength) })}
            </div>
          )}
          <details
            className="dt-section dt-cachedoc-section"
            open={headersOpen}
            onToggle={(e) => setHeadersOpen((e.currentTarget as HTMLDetailsElement).open)}
          >
            <summary>
              <span className="dt-cachedoc-summary-label">
                {t('panel.storage.doc.cache.headersSummary', { count: slot.headers.length })}
              </span>
              <span className="dt-cachedoc-summary-controls" onClick={(e) => e.stopPropagation()}>
                <FilterInput
                  value={headerFilter}
                  onChange={setHeaderFilter}
                  config={headerFilterConfig}
                  onConfigChange={setHeaderFilterConfig}
                  hasError={headerPredicate.error}
                  placeholder={t('panel.storage.doc.cache.filterPlaceholder')}
                  ariaLabel={t('panel.storage.doc.cache.filterAria')}
                />
              </span>
            </summary>
          </details>
          {headersOpen && (
            <div className="dt-cachedoc-headers-list">
              {filteredHeaders.length === 0 ? (
                <div className="dt-storage-meta">
                  {slot.headers.length === 0
                    ? t('panel.storage.doc.cache.noHeaders')
                    : t('panel.storage.doc.cache.noHeadersMatch')}
                </div>
              ) : (
                filteredHeaders.map((h, i) => (
                  <div className="dt-cachedoc-header-row" key={`${h.name}:${i}`}>
                    <span className="dt-cachedoc-header-name">{h.name}</span>
                    <span className="dt-cachedoc-header-value">{h.value}</span>
                  </div>
                ))
              )}
            </div>
          )}
          <details
            className={`dt-section dt-cachedoc-section${bodyOpen ? '' : ' dt-cachedoc-section--closed-body'}`}
            open={bodyOpen}
            onToggle={(e) => setBodyOpen((e.currentTarget as HTMLDetailsElement).open)}
          >
            <summary>
              <span className="dt-cachedoc-summary-label">{t('panel.storage.doc.cache.bodySummary')}</span>
              {isTextBody && (
                <span className="dt-cachedoc-summary-controls" onClick={(e) => e.stopPropagation()}>
                  <FormatModeToggle
                    mode={bodyEffectiveFormat}
                    formattable={bodyFormattable}
                    onModeChange={setBodyFormat}
                    viewOnly
                  />
                </span>
              )}
              <span className="dt-storage-meta">{formatSize(slot.bodyLength)}</span>
            </summary>
          </details>
          {bodyOpen &&
            (isImage ? (
              <div className="dt-cachedoc-image" aria-label={t('panel.storage.doc.cache.imageAria')}>
                <img
                  src={`data:${contentType};base64,${slot.body}`}
                  alt={t('panel.storage.doc.cache.imageAlt', { url })}
                />
              </div>
            ) : slot.bodyBase64 === true ? (
              <div className="dt-storagedoc-note">
                {t('panel.storage.doc.cache.binaryBody', { size: formatSize(slot.bodyLength) })}
              </div>
            ) : slot.body.length === 0 ? (
              <div className="dt-storagedoc-note">{t('panel.storage.doc.cache.emptyBody')}</div>
            ) : (
              <div className="dt-storagedoc-source">
                <Suspense fallback={<Skeleton />}>
                  <CodeViewer value={bodyText} language={cacheBodyLanguage(contentType)} readOnly />
                </Suspense>
              </div>
            ))}
        </>
      )}
    </div>
  );
}
