/**
 * IdbRecordEditorTab — an IndexedDB record opened as a full editor-tab
 * document. Fetches the record's serialized document one-shot over the
 * host seam (independent of the Storage tool window, which may be
 * hidden) and renders it full-width: Source is a Monaco view of the
 * exact JSON (or the read-only JSON-ish rendering for non-JSON values),
 * Preview is a collapsible tree — parsed JSON for editable documents,
 * the host-serialized preview tree for everything else. The
 * breadcrumb's "Reveal in Storage" links back to the originating store.
 *
 * Editing: exact-JSON documents (`editable: true`) edit in place in the
 * Source view. Dirty derives from draft-vs-document equality; Save puts
 * the draft back through the host seam (same-key only — the host
 * rejects a key change instead of creating a duplicate) and re-fetches
 * through the read path. Refresh while dirty arms first — a confirm
 * discards the draft, never silently.
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { RefreshIcon } from '@openheaders/ui/shared/icons';
import { useAskedRead, useAskedWrite, WorkingLine } from '@openheaders/ui/shared/working-line';
import ConflictDiffChip from '@openheaders/ui/shared/awareness/ConflictDiffChip';
import { App } from 'antd';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInspectedTabId } from '../../data/inspected-tab-context';
import type { IdbRecordInspectorTab } from '../../data/inspector-tab';
import { clipConflictValue, useStorageDocConflicts } from '../../data/storage/doc-conflicts';
import type { IdbRecordDocument, IdbRecordWriteFailure, StoreRead } from '../../data/storage/storage-inspector-host';
import { getStorageInspectorHost } from '../../data/storage/storage-inspector-host';
import { storeKeyParts } from '../../data/storage/storage-stores';
import { useDocumentReads } from '../../data/storage/use-document-reads';
import { useDocumentSync } from '../../data/storage/use-document-sync';
import { useStoreFrame } from '../../data/storage/use-store-frame';
import Skeleton from '../detail/Skeleton';
import { JsonTree } from '../JsonTree';
import { ArmedIconButton } from './ArmedIconButton';
import { IdbPreviewTree } from './IdbPreviewTree';
import { StorageDocSaveButton } from './StorageDocSaveButton';

// Lazy like every other Monaco consumer — a static import here would
// pull Monaco back into the panel's initial chunk. The review dialog is
// a file-path import for the same reason: the conflicts barrel pulls
// the merge editor (and Monaco) transitively.
const CodeViewer = lazy(() => import('../detail/CodeViewer'));
const EntityConflictDialog = lazy(() => import('@openheaders/ui/shared/conflicts/EntityConflictDialog'));

/** `gone` marks a canonical that vanished (or stopped being readable
 *  as before) under a dirty editor — the draft stays visible with an
 *  honest note instead of blanking (a clean editor re-seeds to the
 *  unavailable state instead). `away` marks a document whose last
 *  catch-up reached no frame of the store: it is the last one read,
 *  and nothing is known of the record since. */
type RecordDocument = IdbRecordDocument & { gone?: boolean; away?: boolean };

/** `away` is a document not read yet whose store is out of reach — it
 *  keeps looking, unlike `unavailable`, which a frame of the store said. */
type DocumentSlot = 'loading' | 'unavailable' | 'away' | RecordDocument;

type ViewMode = 'source' | 'preview';

const WRITE_FAILURE_NOTES: Record<IdbRecordWriteFailure, MessageKey> = {
  parse: 'panel.storage.doc.idb.saveFailed.parse',
  'key-changed': 'panel.storage.doc.idb.saveFailed.keyChanged',
  gone: 'panel.storage.doc.idb.saveFailed.gone',
  write: 'panel.storage.doc.idb.saveFailed.write',
};

interface IdbRecordEditorTabProps {
  tab: IdbRecordInspectorTab;
  onRevealInStorage: (database: string, store: string) => void;
  /** Mirrors the derived dirty state up into the tab (pill dot, close guard). */
  onDirtyChange?: (dirty: boolean) => void;
  /** Registers this tab's save action for the close guard's "Save
   *  changes" path; called with `null` on unmount. Resolves whether the
   *  save committed. */
  registerSave?: (save: (() => Promise<boolean>) | null) => void;
  /** Whether this document is the focused group's active tab — gates
   *  the Save keyboard chord when a split shows two documents. */
  isActiveDocument?: boolean;
}

export function IdbRecordEditorTab({
  tab,
  onRevealInStorage,
  onDirtyChange,
  registerSave,
  isActiveDocument,
}: IdbRecordEditorTabProps) {
  const t = useT();
  const { message } = App.useApp();
  const inspectedTabId = useInspectedTabId();
  const [slot, setSlot] = useState<DocumentSlot>('loading');
  const [mode, setMode] = useState<ViewMode>('source');
  // The Source edit buffer; null ⇒ pristine (mirrors the document).
  const [draftText, setDraftText] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<IdbRecordWriteFailure | null>(null);
  const reads = useDocumentReads();

  const { frameId, database, store, primaryKeyWire } = tab;
  const frame = useStoreFrame(tab.storeKey, frameId);

  const doc = typeof slot === 'object' ? slot : null;
  const sourceText = draftText ?? doc?.text ?? '';

  // Conflict tier over the single document-text leaf. Suppressed while
  // gone (deleted or turned non-editable) — the note supersedes it.
  const conflictForm = useMemo(() => ({ text: sourceText }), [sourceText]);
  const conflictCanonical = useMemo(() => (doc === null ? null : { text: doc.text }), [doc]);
  const {
    conflicts,
    seed: seedConflicts,
    dismiss: dismissConflict,
  } = useStorageDocConflicts<'text'>({
    enabled: doc !== null && doc.gone !== true && doc.editable,
    form: doc === null ? null : conflictForm,
    canonical: conflictCanonical,
  });
  const textConflict = conflicts.get('text') ?? null;
  const [reviewOpen, setReviewOpen] = useState(false);

  // A read the document starts from: what it shows, with no draft.
  const seat = useCallback(
    (read: StoreRead<IdbRecordDocument>) => {
      if (!read.reached) setSlot('away');
      else if (read.entry === null) setSlot('unavailable');
      else {
        setSlot(read.entry);
        seedConflicts({ text: read.entry.text });
      }
      setDraftText(null);
      setSaveError(null);
    },
    [seedConflicts],
  );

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
      host.readIndexedDbRecordDocument(tabId, through, database, store, primaryKeyWire, origin),
    );
    if (lands()) seat(read);
  }, [database, store, primaryKeyWire, seat, inspectedTabId, reads, frame]);

  useEffect(() => {
    void fetchDocument();
  }, [fetchDocument]);

  // The toolbar's re-read, pressed: answered with the document's working
  // line while it is out. The mount's read and a save's own say nothing.
  const reread = useAskedRead(fetchDocument);
  // A Save, pressed: the same line, landing on how the write went.
  const saved = useAskedWrite();
  const dirty = doc?.editable === true && draftText !== null && draftText !== doc.text;
  // Nothing is written through a frame that did not answer for the store.
  const savable = dirty && doc?.away !== true;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // Latest-state mirrors for the silent sync path — it lands after an
  // await and must merge against the CURRENT document + draft, not the
  // ones captured when the fetch started.
  const docRef = useRef(doc);
  docRef.current = doc;
  const slotRef = useRef(slot);
  slotRef.current = slot;
  const draftTextRef = useRef(draftText);
  draftTextRef.current = draftText;

  // Live canonical catch-up: on a host invalidation push or a poll
  // tick, re-read the record and fold the fresh document in — a
  // pristine editor adopts it, a touched draft is kept while the
  // canonical underneath advances. Never flips back to loading. A read
  // that reaches no frame of the store keeps what is shown, marked as
  // the last document read; a document with nothing read yet waits for
  // one.
  const syncDocument = useCallback(async () => {
    if (docRef.current === null && slotRef.current !== 'away') return;
    const host = getStorageInspectorHost();
    const tabId = inspectedTabId;
    if (!host || tabId === null) return;
    const lands = reads.catchUp();
    if (lands === null) return;
    const read = await frame.catchUp(host, tabId, (through, origin) =>
      host.readIndexedDbRecordDocument(tabId, through, database, store, primaryKeyWire, origin),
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
    const next = read.entry;
    const touched = current.editable && draftTextRef.current !== null && draftTextRef.current !== current.text;
    const markGone = () => {
      if (current.gone !== true || current.away === true) setSlot({ ...current, gone: true, away: false });
    };
    if (next === null) {
      // Deleted under the document: a clean editor re-seeds to the
      // honest empty state; the draft stays visible with a note.
      if (touched) markGone();
      else setSlot('unavailable');
      return;
    }
    if (touched && !next.editable) {
      // The record stopped being an editable JSON document under the
      // draft — adopting it would hide the draft and Save; keep the
      // document with the honest note instead.
      markGone();
      return;
    }
    const shown = current.gone !== true && current.away !== true;
    if (shown && next.text === current.text && next.editable === current.editable) return;
    setSlot(next);
    if (!touched) setDraftText(null);
  }, [database, store, primaryKeyWire, inspectedTabId, reads, frame, seat]);

  const runSync = useCallback(() => {
    void syncDocument();
  }, [syncDocument]);

  // The tab hands another frame — the record's row was opened again
  // after the page made its frames anew. The address moved, not the
  // document: one already shown catches up through it and keeps its
  // draft.
  useEffect(() => {
    if (!frame.handed(frameId)) return;
    if (docRef.current === null) void fetchDocument();
    else void syncDocument();
  }, [frameId, frame, fetchDocument, syncDocument]);

  const subscribeInvalidations = useCallback((listener: () => void) => {
    const host = getStorageInspectorHost();
    const tabId = inspectedTabId;
    if (!host || tabId === null) return () => {};
    return host.subscribeStorageInvalidations(tabId, 'indexeddb', listener);
  }, [inspectedTabId]);

  useDocumentSync({
    enabled: (doc !== null || slot === 'away') && !saving,
    sync: runSync,
    subscribe: subscribeInvalidations,
  });

  const handleSave = useCallback(async (): Promise<boolean> => {
    const host = getStorageInspectorHost();
    const tabId = inspectedTabId;
    if (!host || tabId === null || draftText === null || !savable) return false;
    setSaving(true);
    const result = await host.writeIndexedDbRecord(
      tabId,
      frame.current(),
      database,
      store,
      primaryKeyWire,
      draftText,
      frame.origin,
    );
    setSaving(false);
    if (result.ok) {
      // Commit-then-refetch through the read path — the document becomes
      // the store's truth again (the list poll picks up the preview).
      await fetchDocument();
      return true;
    }
    setSaveError(result.reason ?? 'write');
    // The read path says why: the store may be out of reach.
    void syncDocument();
    return false;
  }, [draftText, savable, frame, database, store, primaryKeyWire, fetchDocument, syncDocument, inspectedTabId]);

  useEffect(() => {
    registerSave?.(handleSave);
    return () => registerSave?.(null);
  }, [registerSave, handleSave]);

  // Preview parses what's on screen — the draft while editing — so it
  // never shows stale content; mid-edit invalid JSON just disables it.
  const previewValue = useMemo<unknown>(() => {
    if (!doc?.editable) return undefined;
    try {
      return JSON.parse(sourceText) as unknown;
    } catch {
      return undefined;
    }
  }, [doc, sourceText]);
  // Editable documents preview the parsed draft; read-only documents
  // preview the host-serialized bounded tree.
  const canPreview = doc !== null && (previewValue !== undefined || doc.preview !== undefined);
  const effectiveMode: ViewMode = mode === 'preview' && canPreview ? 'preview' : 'source';

  // Merge commit: the merged text becomes the draft — the editor stays
  // dirty and Save commits it to the record. Dismissing keeps the note
  // quiet until the browser diverges again.
  const handleResolveReview = useCallback(
    (text: string) => {
      setDraftText(text);
      setSaveError(null);
      dismissConflict('text');
      message.success(t('panel.storage.doc.idb.mergeToast'));
    },
    [dismissConflict, message, t],
  );

  const note =
    doc === null
      ? null
      : doc.truncated
        ? t('panel.storage.doc.idb.truncatedNote')
        : doc.editable
          ? null
          : t('panel.storage.doc.idb.nonJsonNote');
  const errorNote = saveError === null ? null : t(WRITE_FAILURE_NOTES[saveError]);
  const awayNote = t('panel.storage.doc.awayNote', { origin: storeKeyParts(tab.storeKey).origin });

  return (
    <div className="dt-storagedoc">
      <div className="dt-storagedoc-toolbar">
        {/* View modes live LEFT with the document identity; the action
            cluster (Save/Refresh/Reveal) stays right — different
            domains, different sides. */}
        <span className="dt-storagedoc-modes" role="tablist" aria-label={t('panel.storage.doc.idb.modeAria')}>
          <button
            type="button"
            className="dt-storagedoc-mode"
            role="tab"
            aria-selected={effectiveMode === 'preview'}
            data-active={effectiveMode === 'preview'}
            disabled={!canPreview}
            title={canPreview ? t('panel.storage.doc.idb.previewTitle') : t('panel.storage.doc.idb.previewNeedsDoc')}
            onClick={() => setMode('preview')}
          >
            {t('panel.storage.doc.preview')}
          </button>
          <button
            type="button"
            className="dt-storagedoc-mode"
            role="tab"
            aria-selected={effectiveMode === 'source'}
            data-active={effectiveMode === 'source'}
            title={t('panel.storage.doc.idb.sourceTitle')}
            onClick={() => setMode('source')}
          >
            {t('panel.storage.doc.source')}
          </button>
        </span>
        <span className="dt-storagedoc-crumb" title={`${database} › ${store} › ${tab.keyPreview}`}>
          {database} › {store} › <span className="dt-storagedoc-crumb-key">{tab.keyPreview}</span>
        </span>
        <span className="dt-storagedoc-toolbar-spacer" />
        {doc?.editable === true && (
          <StorageDocSaveButton
            savable={savable}
            saving={saving}
            dirty={dirty}
            saveHint={t('panel.storage.doc.idb.saveHint')}
            blockedHint={awayNote}
            isActiveDocument={isActiveDocument}
            onSave={() => void saved.ask(handleSave)}
          />
        )}
        {dirty ? (
          <ArmedIconButton
            icon={<RefreshIcon />}
            title={t('panel.storage.doc.idb.refreshTitle')}
            confirmTitle={t('panel.storage.doc.refreshConfirm')}
            ariaLabel={t('panel.storage.doc.idb.refreshAria')}
            onConfirm={reread.ask}
          />
        ) : (
          <button
            type="button"
            className="dt-storage-action"
            data-hover-name={t('panel.storage.doc.idb.refreshTitle')}
            aria-label={t('panel.storage.doc.idb.refreshAria')}
            onClick={reread.ask}
          >
            <RefreshIcon />
          </button>
        )}
        <button
          type="button"
          className="dt-storagedoc-reveal"
          title={t('panel.storage.doc.idb.revealTitle', { database, store })}
          onClick={() => onRevealInStorage(database, store)}
        >
          {t('panel.storage.doc.reveal')}
        </button>
      </div>
      <WorkingLine active={reread.asked || saved.asked} landing={saved.landing} />
      {note !== null && <div className="dt-storagedoc-note">{note}</div>}
      {textConflict !== null && (
        <div className="dt-storagedoc-note dt-storagedoc-note--conflict">
          {t('panel.storage.doc.idb.conflictNote')}
          <ConflictDiffChip
            theirs={clipConflictValue(t, textConflict.theirs)}
            base={clipConflictValue(t, textConflict.base)}
            local={clipConflictValue(t, sourceText)}
            onTakeTheirs={() => setDraftText(null)}
            onKeepMine={() => dismissConflict('text')}
          />
          <button type="button" className="dt-storagedoc-note-action" onClick={() => setReviewOpen(true)}>
            {t('panel.storage.doc.openMergeView')}
          </button>
        </div>
      )}
      {reviewOpen && textConflict !== null && (
        <Suspense fallback={null}>
          <EntityConflictDialog
            open
            savedText={textConflict.theirs}
            mineText={sourceText}
            baseText={textConflict.base}
            language="json"
            onResolveText={handleResolveReview}
            onClose={() => setReviewOpen(false)}
          />
        </Suspense>
      )}
      {doc?.away === true && <div className="dt-storagedoc-note">{awayNote}</div>}
      {doc?.gone === true && doc.away !== true && (
        <div className="dt-storagedoc-note">
          {t('panel.storage.doc.idb.goneNote')}
          <button
            type="button"
            className="dt-storagedoc-note-action"
            onClick={() => {
              setDraftText(null);
              setSlot('unavailable');
            }}
          >
            {t('panel.storage.doc.discardEdits')}
          </button>
        </div>
      )}
      {errorNote !== null && (
        <div className="dt-storagedoc-note dt-storagedoc-note--error" role="alert">
          {errorNote}
        </div>
      )}
      {slot === 'loading' ? (
        <div className="dt-empty">{t('panel.storage.empty.loading')}</div>
      ) : slot === 'away' ? (
        <div className="dt-empty">{awayNote}</div>
      ) : slot === 'unavailable' ? (
        <div className="dt-empty-hero">
          <strong>{t('panel.storage.doc.idb.unavailableTitle')}</strong>
          <span className="dt-empty-hero-sub">{t('panel.storage.doc.unavailableSub')}</span>
        </div>
      ) : effectiveMode === 'preview' ? (
        <div
          className={`dt-storagedoc-preview${previewValue === undefined ? ' dt-storagedoc-preview--tree' : ''}`}
          aria-label={t('panel.storage.doc.idb.previewAria')}
        >
          {previewValue !== undefined ? (
            <JsonTree value={previewValue} defaultExpandedDepth={2} />
          ) : slot.preview !== undefined ? (
            <IdbPreviewTree node={slot.preview} />
          ) : null}
        </div>
      ) : (
        <div className="dt-storagedoc-source">
          <Suspense fallback={<Skeleton />}>
            <CodeViewer
              value={sourceText}
              language={slot.editable ? 'json' : 'javascript'}
              readOnly={!slot.editable}
              onChange={
                slot.editable
                  ? (next) => {
                      setDraftText(next);
                      setSaveError(null);
                    }
                  : undefined
              }
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}
