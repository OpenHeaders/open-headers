/**
 * DomStorageEntryEditorTab — one localStorage / sessionStorage entry
 * opened as a full editor-tab document. Fetches the entry's FULL value
 * one-shot over the host seam (the grid only ever holds the clipped
 * preview) and renders it full-width: Source is the raw string in
 * Monaco, Preview a collapsible tree offered when the current text
 * parses as JSON. The breadcrumb's "Reveal in Storage" links back to
 * the originating area's grid.
 *
 * Editing covers BOTH fields: the value in Source and the key in the
 * identity row. Dirty derives from draft-vs-document equality across
 * the pair; one Save commits them together — a same-key save is a plain
 * write, a changed key rides the host's collision-guarded rename (never
 * a silent overwrite) and re-keys the tab via `onRenamed`. A value past
 * the host's edit ceiling renders read-only. Refresh while dirty arms
 * first — a confirm discards the drafts, never silently.
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { RefreshIcon } from '@openheaders/ui/shared/icons';
import { leaveWriteLanding, useAskedRead, useAskedWrite, WorkingLine } from '@openheaders/ui/shared/working-line';
import ConflictDiffChip from '@openheaders/ui/shared/awareness/ConflictDiffChip';
import { App } from 'antd';
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useInspectedTabId } from '../../data/inspected-tab-context';
import {
  type DomStorageEntryInspectorTab,
  domStorageAreaName,
  domStorageEntryTabId,
} from '../../data/inspector-tab';
import { clipConflictValue, useStorageDocConflicts } from '../../data/storage/doc-conflicts';
import { notifyDomStorageWrite, subscribeDomStorageWrites } from '../../data/storage/dom-storage-write-notifier';
import type {
  DomStorageArea,
  DomStorageFullValue,
  DomStorageRenameFailure,
  StoreRead,
} from '../../data/storage/storage-inspector-host';
import { getStorageInspectorHost } from '../../data/storage/storage-inspector-host';
import { storeKeyParts } from '../../data/storage/storage-stores';
import { useDocumentReads } from '../../data/storage/use-document-reads';
import { useDocumentSync } from '../../data/storage/use-document-sync';
import { useStoreFrame } from '../../data/storage/use-store-frame';
import Skeleton from '../detail/Skeleton';
import { JsonTree } from '../JsonTree';
import { ArmedIconButton } from './ArmedIconButton';
import { FormatModeToggle, useFormatAwareSource } from './format-aware-source';
import { StorageDocSaveButton } from './StorageDocSaveButton';

// Lazy like every other Monaco consumer — a static import here would
// pull Monaco back into the panel's initial chunk. The review dialog is
// a file-path import for the same reason: the conflicts barrel pulls
// the merge editor (and Monaco) transitively.
const CodeViewer = lazy(() => import('../detail/CodeViewer'));
const EntityConflictDialog = lazy(() => import('@openheaders/ui/shared/conflicts/EntityConflictDialog'));

interface EntryDocument {
  value: string;
  /** The canonical vanished under a dirty editor — the drafts stay
   *  visible with an honest note instead of blanking (a clean editor
   *  re-seeds to the unavailable state instead). */
  gone?: boolean;
  /** The last catch-up reached no frame of the store: `value` is the
   *  last one read, and nothing is known of the entry since. */
  away?: boolean;
}

/** `away` is a document not read yet whose store is out of reach — it
 *  keeps looking, unlike `unavailable`, which a frame of the store said. */
type DocumentSlot = 'loading' | 'unavailable' | 'too-large' | 'away' | EntryDocument;

type ViewMode = 'source' | 'preview';

/** `write` is the value-only save's unreasoned failure. */
type SaveFailure = DomStorageRenameFailure | 'write';

const SAVE_FAILURE_NOTES: Record<SaveFailure, MessageKey> = {
  collision: 'panel.storage.doc.dom.saveFailed.collision',
  gone: 'panel.storage.doc.dom.saveFailed.gone',
  quota: 'panel.storage.doc.dom.saveFailed.quota',
  write: 'panel.storage.doc.dom.saveFailed.write',
};

interface DomStorageEntryEditorTabProps {
  tab: DomStorageEntryInspectorTab;
  onRevealInStorage: (area: DomStorageArea) => void;
  /** Mirrors the derived dirty state up into the tab (pill dot, close guard). */
  onDirtyChange?: (dirty: boolean) => void;
  /** A committed rename — the parent re-keys the tab (id, label,
   *  entryKey) so re-opens and row highlights keep matching. */
  onRenamed?: (newKey: string) => void;
  /** Registers this tab's save action for the close guard's "Save
   *  changes" path; called with `null` on unmount. Resolves whether the
   *  save committed. */
  registerSave?: (save: (() => Promise<boolean>) | null) => void;
  /** Whether this document is the focused group's active tab — gates
   *  the Save keyboard chord when a split shows two documents. */
  isActiveDocument?: boolean;
}

export function DomStorageEntryEditorTab({
  tab,
  onRevealInStorage,
  onDirtyChange,
  onRenamed,
  registerSave,
  isActiveDocument,
}: DomStorageEntryEditorTabProps) {
  const t = useT();
  const { message } = App.useApp();
  const inspectedTabId = useInspectedTabId();
  const [slot, setSlot] = useState<DocumentSlot>('loading');
  const [mode, setMode] = useState<ViewMode>('source');
  // Edit buffers; null ⇒ pristine (mirrors the document).
  const [keyDraft, setKeyDraft] = useState<string | null>(null);
  const [valueDraft, setValueDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<SaveFailure | null>(null);
  const reads = useDocumentReads();

  const { frameId, area, entryKey, storeKey } = tab;
  const frame = useStoreFrame(storeKey, frameId);

  const doc = typeof slot === 'object' ? slot : null;
  const sourceText = valueDraft ?? doc?.value ?? '';

  // The Source plane's Formatted/Raw machine — the form value (the
  // draft, dirty, conflicts, save) STAYS wire text; Formatted is a
  // whitespace-only view re-encoded per edit with the verbatim
  // short-circuit, so a no-edit Save writes the stored bytes exactly.
  const handleWireChange = useCallback((wire: string) => {
    setValueDraft(wire);
    setSaveError(null);
  }, []);
  const sourceView = useFormatAwareSource(sourceText, handleWireChange);

  // Conflict tier over the single value leaf — the entry key can't
  // conflict (a key change under the document reads as deleted-under-
  // you). Suppressed while gone; the note supersedes the chip.
  const conflictForm = useMemo(() => ({ value: sourceText }), [sourceText]);
  const conflictCanonical = useMemo(() => (doc === null ? null : { value: doc.value }), [doc]);
  const {
    conflicts,
    seed: seedConflicts,
    dismiss: dismissConflict,
  } = useStorageDocConflicts<'value'>({
    enabled: doc !== null && doc.gone !== true,
    form: doc === null ? null : conflictForm,
    canonical: conflictCanonical,
  });
  const valueConflict = conflicts.get('value') ?? null;
  const [reviewOpen, setReviewOpen] = useState(false);

  // A read the document starts from: what it shows, with no draft.
  const seat = useCallback(
    (read: StoreRead<DomStorageFullValue>) => {
      if (!read.reached) setSlot('away');
      else if (read.entry === null) setSlot('unavailable');
      else if (read.entry.value === null) setSlot('too-large');
      else {
        setSlot({ value: read.entry.value });
        seedConflicts({ value: read.entry.value });
      }
      setKeyDraft(null);
      setValueDraft(null);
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
      host.readDomStorageValue(tabId, through, area, entryKey, origin),
    );
    if (lands()) seat(read);
  }, [area, entryKey, seat, inspectedTabId, reads, frame]);

  useEffect(() => {
    void fetchDocument();
  }, [fetchDocument]);

  // The toolbar's re-read, pressed: answered with the document's working
  // line while it is out. The mount's read and a save's own say nothing.
  const reread = useAskedRead(fetchDocument);
  // A Save, pressed: the same line, landing on how the write went. A
  // rename re-keys the tab — the document mounted under the new key
  // lands the line this one left.
  const saved = useAskedWrite(domStorageEntryTabId(storeKey, area, entryKey));

  const keyText = keyDraft ?? entryKey;
  const dirty =
    doc !== null &&
    ((keyDraft !== null && keyDraft !== entryKey) || (valueDraft !== null && valueDraft !== doc.value));
  // A rename to an empty key can never commit, and nothing is written
  // through a frame that did not answer for the store — Save stays
  // disabled.
  const savable = dirty && keyText.length > 0 && doc?.away !== true;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  // Latest-state mirrors for the silent sync path — it lands after an
  // await and must merge against the CURRENT document + drafts, not
  // the ones captured when the fetch started.
  const docRef = useRef(doc);
  docRef.current = doc;
  const slotRef = useRef(slot);
  slotRef.current = slot;
  const keyDraftRef = useRef(keyDraft);
  keyDraftRef.current = keyDraft;
  const valueDraftRef = useRef(valueDraft);
  valueDraftRef.current = valueDraft;

  // Live canonical catch-up: on a write notify or a poll tick, re-read
  // the entry and fold the fresh value in — a pristine editor adopts
  // it, a touched value draft is kept while the canonical underneath
  // advances. Never flips the document back to loading. A read that
  // reaches no frame of the store keeps what is shown, marked as the
  // last value read; a document with nothing read yet waits for one.
  const syncDocument = useCallback(async () => {
    if (docRef.current === null && slotRef.current !== 'away') return;
    const host = getStorageInspectorHost();
    const tabId = inspectedTabId;
    if (!host || tabId === null) return;
    const lands = reads.catchUp();
    if (lands === null) return;
    const read = await frame.catchUp(host, tabId, (through, origin) =>
      host.readDomStorageValue(tabId, through, area, entryKey, origin),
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
    const full = read.entry;
    const keyTouched = keyDraftRef.current !== null && keyDraftRef.current !== entryKey;
    const valueTouched = valueDraftRef.current !== null && valueDraftRef.current !== current.value;
    if (full === null || full.value === null) {
      // Deleted under the document: a clean editor re-seeds to the
      // honest empty state; drafts stay visible with a note.
      if (keyTouched || valueTouched) {
        if (current.gone !== true || current.away === true) setSlot({ value: current.value, gone: true });
      } else {
        setSlot(full === null ? 'unavailable' : 'too-large');
      }
      return;
    }
    if (current.gone !== true && current.away !== true && full.value === current.value) return;
    setSlot({ value: full.value });
    if (!valueTouched) setValueDraft(null);
  }, [area, entryKey, inspectedTabId, reads, frame, seat]);

  const runSync = useCallback(() => {
    void syncDocument();
  }, [syncDocument]);

  // The tab hands another frame — the entry's row was opened again after
  // the page made its frames anew. The address moved, not the document:
  // one already shown catches up through it and keeps its drafts.
  useEffect(() => {
    if (!frame.handed(frameId)) return;
    if (docRef.current === null) void fetchDocument();
    else void syncDocument();
  }, [frameId, frame, fetchDocument, syncDocument]);

  useDocumentSync({
    enabled: (doc !== null || slot === 'away') && !saving,
    sync: runSync,
    subscribe: subscribeDomStorageWrites,
  });

  const handleSave = useCallback(async (): Promise<boolean> => {
    const host = getStorageInspectorHost();
    const tabId = inspectedTabId;
    if (!host || tabId === null || doc === null || !savable) return false;
    const nextKey = keyDraft ?? entryKey;
    const nextValue = valueDraft ?? doc.value;
    setSaving(true);
    if (nextKey === entryKey) {
      const ok = await host.writeDomStorage(tabId, frame.current(), area, entryKey, nextValue, frame.origin);
      setSaving(false);
      if (!ok) {
        setSaveError('write');
        // The read path says why: the store may be out of reach.
        void syncDocument();
        return false;
      }
      // Commit-then-refetch through the read path — the document becomes
      // the area's truth again (the grid's poll picks it up).
      notifyDomStorageWrite();
      await fetchDocument();
      return true;
    }
    const result = await host.renameDomStorage(
      tabId,
      frame.current(),
      area,
      entryKey,
      nextKey,
      nextValue,
      frame.origin,
    );
    setSaving(false);
    if (!result.ok) {
      setSaveError(result.reason ?? 'write');
      void syncDocument();
      return false;
    }
    notifyDomStorageWrite();
    // The entry identity moved — re-keying the tab remounts this editor
    // under the new key, which re-fetches through the read path.
    leaveWriteLanding(domStorageEntryTabId(storeKey, area, nextKey), 'success');
    onRenamed?.(nextKey);
    return true;
  }, [
    doc,
    savable,
    keyDraft,
    valueDraft,
    frame,
    area,
    entryKey,
    storeKey,
    fetchDocument,
    syncDocument,
    onRenamed,
    inspectedTabId,
  ]);

  useEffect(() => {
    registerSave?.(handleSave);
    return () => registerSave?.(null);
  }, [registerSave, handleSave]);

  // Preview parses what's on screen — the draft while editing — so it
  // never shows stale content; non-JSON values just disable it.
  const previewValue = useMemo<unknown>(() => {
    if (doc === null) return undefined;
    try {
      return JSON.parse(sourceText) as unknown;
    } catch {
      return undefined;
    }
  }, [doc, sourceText]);
  const canPreview = previewValue !== undefined;
  const effectiveMode: ViewMode = mode === 'preview' && canPreview ? 'preview' : 'source';
  // Language keys off the CANONICAL value, not the draft — mid-edit
  // invalid JSON must not flip Monaco's language per keystroke.
  const language = useMemo(() => {
    if (doc === null) return 'plaintext';
    try {
      JSON.parse(doc.value);
      return 'json';
    } catch {
      return 'plaintext';
    }
  }, [doc]);

  // Merge commit: the merged text becomes the value draft — the editor
  // stays dirty and Save commits it to the browser. Dismissing keeps
  // the note quiet until the browser diverges again.
  const handleResolveReview = useCallback(
    (text: string) => {
      setValueDraft(text);
      setSaveError(null);
      dismissConflict('value');
      message.success(t('panel.storage.doc.dom.mergeToast'));
    },
    [dismissConflict, message, t],
  );

  const errorNote = saveError === null ? null : t(SAVE_FAILURE_NOTES[saveError]);
  const awayNote = t('panel.storage.doc.awayNote', { origin: storeKeyParts(storeKey).origin });
  const crumbTitle = `${domStorageAreaName(area)} › ${entryKey}`;

  return (
    <div className="dt-storagedoc">
      <div className="dt-storagedoc-toolbar">
        {/* View modes live LEFT with the document identity; the action
            cluster (Save/Refresh/Reveal) stays right — different
            domains, different sides. */}
        <span className="dt-storagedoc-modes" role="tablist" aria-label={t('panel.storage.doc.dom.modeAria')}>
          <button
            type="button"
            className="dt-storagedoc-mode"
            role="tab"
            aria-selected={effectiveMode === 'preview'}
            data-active={effectiveMode === 'preview'}
            disabled={!canPreview}
            title={canPreview ? t('panel.storage.doc.dom.previewTitle') : t('panel.storage.doc.dom.previewNeedsJson')}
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
            title={t('panel.storage.doc.dom.sourceTitle')}
            onClick={() => setMode('source')}
          >
            {t('panel.storage.doc.source')}
          </button>
        </span>
        {doc !== null && effectiveMode === 'source' && (
          <FormatModeToggle
            mode={sourceView.mode}
            formattable={sourceView.formattable}
            onModeChange={sourceView.onModeChange}
          />
        )}
        <span className="dt-storagedoc-crumb" title={crumbTitle}>
          {domStorageAreaName(area)} › <span className="dt-storagedoc-crumb-key">{entryKey}</span>
        </span>
        <span className="dt-storagedoc-toolbar-spacer" />
        {doc !== null && (
          <StorageDocSaveButton
            savable={savable}
            saving={saving}
            dirty={dirty}
            saveHint={t('panel.storage.doc.dom.saveHint')}
            blockedHint={doc.away === true ? awayNote : t('panel.storage.doc.dom.blockedHint')}
            isActiveDocument={isActiveDocument}
            onSave={() => void saved.ask(handleSave)}
          />
        )}
        {dirty ? (
          <ArmedIconButton
            icon={<RefreshIcon />}
            title={t('panel.storage.doc.dom.refreshTitle')}
            confirmTitle={t('panel.storage.doc.refreshConfirm')}
            ariaLabel={t('panel.storage.doc.dom.refreshAria')}
            onConfirm={reread.ask}
          />
        ) : (
          <button
            type="button"
            className="dt-storage-action"
            data-hover-name={t('panel.storage.doc.dom.refreshTitle')}
            aria-label={t('panel.storage.doc.dom.refreshAria')}
            onClick={reread.ask}
          >
            <RefreshIcon />
          </button>
        )}
        <button
          type="button"
          className="dt-storagedoc-reveal"
          title={t('panel.storage.doc.dom.revealTitle', { area: domStorageAreaName(area) })}
          onClick={() => onRevealInStorage(area)}
        >
          {t('panel.storage.doc.reveal')}
        </button>
      </div>
      <WorkingLine active={reread.asked || saved.asked} landing={saved.landing} />
      {doc !== null && (
        <div className="dt-storagedoc-key-row">
          <span className="dt-storagedoc-key-label">{t('panel.storage.doc.dom.keyLabel')}</span>
          <input
            type="text"
            className="dt-storage-cell-input"
            aria-label={t('panel.storage.doc.dom.keyAria')}
            value={keyText}
            onChange={(e) => {
              setKeyDraft(e.target.value);
              setSaveError(null);
            }}
          />
        </div>
      )}
      {valueConflict !== null && (
        <div className="dt-storagedoc-note dt-storagedoc-note--conflict">
          {t('panel.storage.doc.dom.conflictNote')}
          <ConflictDiffChip
            theirs={clipConflictValue(t, valueConflict.theirs)}
            base={clipConflictValue(t, valueConflict.base)}
            local={clipConflictValue(t, sourceText)}
            onTakeTheirs={() => setValueDraft(null)}
            onKeepMine={() => dismissConflict('value')}
          />
          <button type="button" className="dt-storagedoc-note-action" onClick={() => setReviewOpen(true)}>
            {t('panel.storage.doc.openMergeView')}
          </button>
        </div>
      )}
      {reviewOpen && valueConflict !== null && (
        <Suspense fallback={null}>
          <EntityConflictDialog
            open
            savedText={valueConflict.theirs}
            mineText={sourceText}
            baseText={valueConflict.base}
            language={language}
            onResolveText={handleResolveReview}
            onClose={() => setReviewOpen(false)}
          />
        </Suspense>
      )}
      {doc?.away === true && <div className="dt-storagedoc-note">{awayNote}</div>}
      {doc?.gone === true && doc.away !== true && (
        <div className="dt-storagedoc-note">
          {t('panel.storage.doc.dom.goneNote')}
          <button
            type="button"
            className="dt-storagedoc-note-action"
            onClick={() => {
              setKeyDraft(null);
              setValueDraft(null);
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
          <strong>{t('panel.storage.doc.dom.unavailableTitle')}</strong>
          <span className="dt-empty-hero-sub">{t('panel.storage.doc.unavailableSub')}</span>
        </div>
      ) : slot === 'too-large' ? (
        <div className="dt-empty-hero">
          <strong>{t('panel.storage.doc.dom.tooLargeTitle')}</strong>
          <span className="dt-empty-hero-sub">{t('panel.storage.doc.dom.tooLargeSub')}</span>
        </div>
      ) : effectiveMode === 'preview' ? (
        <div className="dt-storagedoc-preview" aria-label={t('panel.storage.doc.dom.previewAria')}>
          <JsonTree value={previewValue} defaultExpandedDepth={2} />
        </div>
      ) : (
        <div className="dt-storagedoc-source">
          <Suspense fallback={<Skeleton />}>
            <CodeViewer
              value={sourceView.editorValue}
              language={language}
              readOnly={false}
              onChange={sourceView.onEditorChange}
            />
          </Suspense>
        </div>
      )}
    </div>
  );
}
