/**
 * CookieEditorTab — one browser-jar cookie opened as a full editor-tab
 * document. The canonical is the live jar row, re-fetched one-shot
 * through the site-jar plane and matched by identity (name · domain ·
 * path · partition); the body is the shared cookie attribute grid, so
 * the document and the quick-edit popover can never drift on field
 * vocabulary or `{{var}}` template semantics.
 *
 * Dirty derives from form-vs-canonical equality across ALL fields. A
 * Save that keeps the cookie's jar identity is a plain overwrite-in-
 * place; an identity change (name / domain / path / host-only flip) is
 * a move, the one every cookie form makes (`cookie-move`): a different
 * cookie already at the new identity rejects with an inline note, never
 * a silent overwrite, the new cookie is written, the old one alone is
 * deleted — and the committed move re-keys the tab via
 * `onRekeyed`. Hosts without a jar write path render the document
 * read-only. Refresh while dirty arms first — a confirm discards the
 * drafts, never silently.
 *
 * A tab can carry a popover's form (`tab.handOff`), so moving a form
 * into a tab loses nothing. On a cookie's tab it is the edit popover's
 * unsaved fields, laid over the jar's once the document is read. A
 * DRAFT tab (`tab.cookieKey === null`) is a new cookie no jar holds
 * yet: the form is the whole document, it reads no cookie of its own
 * and follows none, and its first Save writes the cookie and re-keys
 * the tab to it. The jar it would join is read, and followed as a
 * cookie's document follows its cookie, for one thing: a cookie already
 * at its place is replaced by that Save, and the draft says so before
 * it, as the Add form does.
 *
 * A sentence that names a cookie the jar holds ends in a link to that
 * cookie's row in Storage, as the form's does (`CookieGoToLink`).
 */

import type { MessageKey } from '@openheaders/i18n';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { RefreshIcon } from '@openheaders/ui/shared/icons';
import { leaveWriteLanding, useAskedRead, useAskedWrite, WorkingLine } from '@openheaders/ui/shared/working-line';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type CookieEditFormValues,
  editFormsEqual,
  emptyEditForm,
  formToEdit,
  isEditFormValid,
  jarCookieToEditForm,
  jarCookieToKey,
  jarKeysSameCookie,
  mergeEditFormWithCanonical,
} from '../../data/cookies/cookie-edit';
import { cookieReadUrl } from '../../data/cookies/cookie-hosts';
import {
  cookieJarEngine,
  fetchSiteJarCookiesOnce,
  isCookieJarWritable,
  type JarCookieKey,
  type JarCookiePlace,
  type SiteJarCookie,
  subscribeCookieJar,
  writeJarCookie,
} from '../../data/cookies/cookie-jar-cache';
import { cookieSaveUrl, heldCookieAtPlace, keepsCookiePlace, placeCookie } from '../../data/cookies/cookie-move';
import { type CookieWriteBlock, checkCookieWrite } from '../../data/cookies/cookie-write-check';
import { useJoinedSiteJar } from '../../data/cookies/use-cookie-jar';
import { type CookieInspectorTab, cookieTabId } from '../../data/inspector-tab';
import { useDocumentReads } from '../../data/storage/use-document-reads';
import { useDocumentSync } from '../../data/storage/use-document-sync';
import { CookieEditFields, useCookieFieldResolution } from '../detail/cookies/CookieEditFields';
import { CookieGoToLink } from '../detail/cookies/CookieGoToLink';
import { useCookieConflictTier } from '../detail/cookies/useCookieConflictTier';
import { ArmedIconButton } from './ArmedIconButton';
import { StorageDocSaveButton } from './StorageDocSaveButton';

interface CookieDocument {
  /** The jar's row — `null` for a draft, which no jar holds yet. */
  jar: SiteJarCookie | null;
  canonical: CookieEditFormValues;
  /** The canonical vanished under a dirty form — the drafts stay
   *  visible with an honest note instead of blanking (a clean form
   *  re-seeds to the unavailable state instead). */
  gone?: boolean;
}

type DocumentSlot = 'loading' | 'unavailable' | CookieDocument;

type SaveFailureKind = 'collision' | 'write' | 'remove';

/** A Save that did not go through, and the jar's cookies its sentence names. */
interface SaveFailure {
  kind: SaveFailureKind;
  cookies: readonly JarCookiePlace[];
}

const NO_COOKIES: readonly JarCookiePlace[] = [];

const SAVE_FAILURE_NOTES: Record<SaveFailureKind, MessageKey> = {
  collision: 'panel.storage.doc.cookie.saveFailed.collision',
  write: 'panel.storage.doc.cookie.saveFailed.write',
  remove: 'panel.storage.doc.cookie.saveFailed.remove',
};

interface CookieEditorTabProps {
  tab: CookieInspectorTab;
  onRevealInStorage: () => void;
  /** Mirrors the derived dirty state up into the tab (pill dot, close guard). */
  onDirtyChange?: (dirty: boolean) => void;
  /** A committed identity change — the parent re-keys the tab (id,
   *  label, cookieKey) so re-opens and row highlights keep matching. */
  onRekeyed?: (newKey: JarCookieKey) => void;
  /** Registers this tab's save action for the close guard's "Save
   *  changes" path; called with `null` on unmount. Resolves whether the
   *  save committed. */
  registerSave?: (save: (() => Promise<boolean>) | null) => void;
  /** Whether this document is the focused group's active tab — gates
   *  the Save keyboard chord when a split shows two documents. */
  isActiveDocument?: boolean;
}

export function CookieEditorTab({
  tab,
  onRevealInStorage,
  onDirtyChange,
  onRekeyed,
  registerSave,
  isActiveDocument,
}: CookieEditorTabProps) {
  const t = useT();
  const [slot, setSlot] = useState<DocumentSlot>('loading');
  const [values, setValues] = useState<CookieEditFormValues>(emptyEditForm);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<SaveFailure | null>(null);
  // The browser's own word on a refused write, where it gave one.
  const [refusal, setRefusal] = useState<string | null>(null);
  // The jar the document was last read from — a cookie is held against
  // it. A draft reads none: its Save holds the cookie against the jar it
  // reads before it writes, and says here why it did not write.
  const [jar, setJar] = useState<readonly SiteJarCookie[] | null>(null);
  const [saveBlock, setSaveBlock] = useState<CookieWriteBlock | null>(null);
  const reads = useDocumentReads();

  const { cookieKey, handOff } = tab;
  const isDraft = cookieKey === null;
  // A cookie saved to a host the tab was not opened from is read
  // through its own host — the scope's jar does not hold it.
  const scopeUrl = cookieKey === null ? tab.scopeUrl : cookieReadUrl(cookieKey, tab.scopeUrl);
  const writable = isCookieJarWritable();
  // The hand-off the form was last seeded from: a re-read the person
  // asks for shows the jar, and a new hand-off is laid over once.
  const seededHandOff = useRef<CookieEditFormValues | undefined>(undefined);

  const doc = typeof slot === 'object' ? slot : null;

  // Conflict tier — shared with the quick-edit popover. Suppressed while
  // the document is gone (the whole-document note supersedes per-field
  // chips).
  const clearSaveError = useCallback(() => setSaveError(null), []);
  const conflictTier = useCookieConflictTier({
    enabled: doc !== null && !isDraft && doc.gone !== true && writable,
    values,
    setValues,
    canonical: doc?.canonical ?? null,
    onMergeApplied: clearSaveError,
  });
  const seedConflicts = conflictTier.seed;

  const fetchDocument = useCallback(async () => {
    if (cookieKey === null) {
      // A draft: the handed-over form is the document.
      reads.supersede();
      const form = handOff ?? emptyEditForm();
      setSlot({ jar: null, canonical: form });
      setValues(form);
      setSaveError(null);
      return;
    }
    const lands = reads.own();
    setSlot('loading');
    const site = await fetchSiteJarCookiesOnce(scopeUrl);
    if (!lands()) return;
    setJar(site);
    const held = site?.find((c) => jarKeysSameCookie(jarCookieToKey(c), cookieKey)) ?? null;
    if (held === null) {
      setSlot('unavailable');
    } else {
      const canonical = jarCookieToEditForm(held);
      setSlot({ jar: held, canonical });
      // An edit popover's unsaved fields ride in over the jar's, once.
      setValues(handOff !== undefined && seededHandOff.current !== handOff ? handOff : canonical);
      seededHandOff.current = handOff;
      seedConflicts(canonical);
    }
    setSaveError(null);
  }, [scopeUrl, cookieKey, handOff, seedConflicts, reads]);

  useEffect(() => {
    void fetchDocument();
  }, [fetchDocument]);

  // The toolbar's re-read, pressed: answered with the document's working
  // line while it is out. The mount's read and a save's own say nothing.
  const reread = useAskedRead(fetchDocument);
  // A Save, pressed: the same line, landing on how the write went. A
  // Save that gives the cookie a new identity re-keys the tab — the
  // document mounted under that identity lands the line this one left.
  const saved = useAskedWrite(cookieKey === null ? undefined : cookieTabId(cookieKey));

  const { fields, anyUnresolved, resolvedForm } = useCookieFieldResolution(values);
  // A draft is unsaved for as long as it is a draft.
  const dirty = doc !== null && (isDraft || !editFormsEqual(values, doc.canonical));

  // Latest-state mirrors for the silent sync path — it lands after an
  // await and must merge against the CURRENT document + form, not the
  // ones captured when the fetch started.
  const docRef = useRef(doc);
  docRef.current = doc;
  const valuesRef = useRef(values);
  valuesRef.current = values;

  // Live canonical catch-up: on a jar notify or a poll tick, re-read
  // the jar and fold the fresh canonical into the open form — clean
  // fields silently adopt it, touched fields keep their drafts. Never
  // flips the document back to loading.
  const syncDocument = useCallback(async () => {
    if (docRef.current === null || cookieKey === null) return;
    const lands = reads.catchUp();
    if (lands === null) return;
    const site = await fetchSiteJarCookiesOnce(scopeUrl);
    if (!lands()) return;
    const current = docRef.current;
    if (current === null || site === null) return;
    const jar = site.find((c) => jarKeysSameCookie(jarCookieToKey(c), cookieKey)) ?? null;
    const form = valuesRef.current;
    if (jar === null) {
      // Deleted under the document: a clean form re-seeds to the honest
      // empty state; a dirty form keeps the drafts with a note.
      if (editFormsEqual(form, current.canonical)) setSlot('unavailable');
      else if (current.gone !== true) setSlot({ ...current, gone: true });
      return;
    }
    const next = jarCookieToEditForm(jar);
    if (current.gone !== true && editFormsEqual(next, current.canonical)) return;
    setValues(mergeEditFormWithCanonical(current.canonical, form, next));
    setSlot({ jar, canonical: next });
  }, [scopeUrl, cookieKey, reads]);

  const runSync = useCallback(() => {
    void syncDocument();
  }, [syncDocument]);

  useDocumentSync({
    enabled: doc !== null && !isDraft && !saving,
    sync: runSync,
    subscribe: subscribeCookieJar,
  });
  // Validity runs on the RESOLVED form — a `{{var}}` resolving to '' in
  // Name / Domain must block like a literal empty would. The prefix/
  // Secure constraints block the same way, with the reason shown inline.
  const heldKey = doc?.jar == null ? null : jarCookieToKey(doc.jar);
  const writeUrl = cookieSaveUrl(resolvedForm, heldKey, scopeUrl, tab.scopeUrl);
  const writeCheck = checkCookieWrite(t, resolvedForm, { engine: cookieJarEngine(), jar, scopeUrl: writeUrl });
  const constraint = writeCheck.blocks[0] ?? null;
  const savable = dirty && writable && !anyUnresolved && isEditFormValid(resolvedForm) && constraint === null;
  // A draft at a place a cookie already holds replaces it — said before
  // the Save, held against the jar the draft would join.
  const joinsJar = isDraft && writable && resolvedForm.domain.trim() !== '';
  const joinedJar = useJoinedSiteJar(joinsJar ? writeUrl : undefined);
  const replaced = joinsJar ? heldCookieAtPlace(resolvedForm, joinedJar) : null;

  useEffect(() => {
    onDirtyChange?.(dirty);
  }, [dirty, onDirtyChange]);

  const set = useCallback(<K extends keyof CookieEditFormValues>(key: K, val: CookieEditFormValues[K]): void => {
    setValues((prev) => ({ ...prev, [key]: val }));
    setSaveError(null);
    setSaveBlock(null);
  }, []);

  const handleSave = useCallback(async (): Promise<boolean> => {
    if (doc === null || !savable) return false;
    const oldKey = doc.jar === null ? null : jarCookieToKey(doc.jar);
    setSaving(true);
    setRefusal(null);
    setSaveBlock(null);
    if (oldKey !== null && keepsCookiePlace(resolvedForm, oldKey)) {
      // Same identity — the jar overwrites the cookie in place.
      const written = await writeJarCookie(formToEdit(resolvedForm, writeUrl));
      setSaving(false);
      if (written.cookie === null) {
        setRefusal(written.error ?? null);
        setSaveError({ kind: 'write', cookies: NO_COOKIES });
        return false;
      }
      // Commit-then-refetch through the read path — the document becomes
      // the jar's truth again (the section's poll picks it up). A form a
      // popover handed over is spent: the tab sheds it.
      if (handOff !== undefined && onRekeyed !== undefined) onRekeyed(oldKey);
      else await fetchDocument();
      return true;
    }
    // A new identity — a draft's first, or a move.
    const placing = await placeCookie({
      form: resolvedForm,
      from: oldKey,
      writeUrl,
      check: (site) =>
        checkCookieWrite(t, resolvedForm, { engine: cookieJarEngine(), jar: site, scopeUrl: writeUrl }).blocks[0],
    });
    setSaving(false);
    switch (placing.kind) {
      case 'collision':
        setSaveError({ kind: 'collision', cookies: [placing.cookie] });
        return false;
      case 'held':
        setSaveBlock(placing.block);
        return false;
      case 'refused':
        setRefusal(placing.error ?? null);
        setSaveError({ kind: 'write', cookies: NO_COOKIES });
        return false;
      case 'left-behind':
        setSaveError({ kind: 'remove', cookies: oldKey === null ? [placing.cookie] : [placing.cookie, oldKey] });
        return false;
      case 'placed': {
        if (oldKey !== null && !placing.moved) {
          // The jar landed the write on the original identity after all —
          // a plain overwrite, no move to commit.
          await fetchDocument();
          return true;
        }
        // The draft is a cookie now, or the cookie's identity moved —
        // re-keying the tab remounts this editor under the new key, which
        // re-fetches through the read path.
        const newKey = jarCookieToKey(placing.cookie);
        leaveWriteLanding(cookieTabId(newKey), 'success');
        onRekeyed?.(newKey);
        return true;
      }
    }
  }, [doc, savable, resolvedForm, writeUrl, handOff, fetchDocument, onRekeyed, t]);

  useEffect(() => {
    registerSave?.(handleSave);
    return () => registerSave?.(null);
  }, [registerSave, handleSave]);

  const errorNote =
    saveError === null
      ? null
      : [t(SAVE_FAILURE_NOTES[saveError.kind]), saveError.kind === 'write' ? refusal : null]
          .filter(Boolean)
          .join(' — ');
  const crumbPlace = cookieKey === null ? '' : `${cookieKey.domain}${cookieKey.path} › `;
  const crumbName = cookieKey === null ? tab.label : cookieKey.name;

  return (
    <div className="dt-storagedoc">
      <div className="dt-storagedoc-toolbar">
        <span className="dt-storagedoc-crumb" title={`${crumbPlace}${crumbName}`}>
          {t('panel.storage.nav.cookies')} › {crumbPlace}
          <span className="dt-storagedoc-crumb-key">{crumbName}</span>
        </span>
        <span className="dt-storagedoc-toolbar-spacer" />
        {doc !== null && writable && (
          <StorageDocSaveButton
            savable={savable}
            saving={saving}
            dirty={dirty}
            saveHint={isDraft ? t('panel.storage.add.cookieTitle') : t('panel.storage.doc.cookie.saveHint')}
            blockedHint={t('panel.storage.doc.cookie.blockedHint')}
            isActiveDocument={isActiveDocument}
            onSave={() => void saved.ask(handleSave)}
          />
        )}
        {/* A draft has no cookie to read again or to point at in Storage. */}
        {isDraft ? null : dirty ? (
          <ArmedIconButton
            icon={<RefreshIcon />}
            title={t('panel.storage.doc.cookie.refreshTitle')}
            confirmTitle={t('panel.storage.doc.refreshConfirm')}
            ariaLabel={t('panel.storage.doc.cookie.refreshAria')}
            onConfirm={reread.ask}
          />
        ) : (
          <button
            type="button"
            className="dt-storage-action"
            data-hover-name={t('panel.storage.doc.cookie.refreshTitle')}
            aria-label={t('panel.storage.doc.cookie.refreshAria')}
            onClick={reread.ask}
          >
            <RefreshIcon />
          </button>
        )}
        {!isDraft && (
          <button
            type="button"
            className="dt-storagedoc-reveal"
            title={t('panel.storage.doc.cookie.revealTitle')}
            onClick={() => onRevealInStorage()}
          >
            {t('panel.storage.doc.reveal')}
          </button>
        )}
      </div>
      <WorkingLine active={reread.asked || saved.asked} landing={saved.landing} />
      {conflictTier.banner}
      {conflictTier.dialog}
      {doc !== null && !writable && (
        <div className="dt-storagedoc-note">{t('panel.storage.doc.cookie.readOnlyNote')}</div>
      )}
      {doc?.gone === true && (
        <div className="dt-storagedoc-note">
          {t('panel.storage.doc.cookie.goneNote')}
          <button type="button" className="dt-storagedoc-note-action" onClick={() => setSlot('unavailable')}>
            {t('panel.storage.doc.discardEdits')}
          </button>
        </div>
      )}
      {saveError !== null && (
        <div className="dt-storagedoc-note dt-storagedoc-note--error" role="alert">
          {errorNote}
          <CookieGoToLink cookies={saveError.cookies} jarUrl={writeUrl} />
        </div>
      )}
      {saveBlock !== null && (
        <div className="dt-storagedoc-note dt-storagedoc-note--error" role="alert">
          {saveBlock.reason}
          <CookieGoToLink cookies={saveBlock.cookies} jarUrl={writeUrl} />
        </div>
      )}
      {doc !== null && writable && constraint !== null && (
        <div className="dt-storagedoc-note dt-storagedoc-note--error">
          {constraint.reason}
          <CookieGoToLink cookies={constraint.cookies} jarUrl={scopeUrl} />
        </div>
      )}
      {doc !== null &&
        writable &&
        constraint === null &&
        writeCheck.notes.map((note) => (
          <div key={note} className="dt-storagedoc-note">
            {note}
          </div>
        ))}
      {replaced !== null && constraint === null && (
        <div className="dt-storagedoc-note">
          {t('panel.inspector.cookies.edit.replacesNote')}
          <CookieGoToLink cookies={[replaced]} jarUrl={writeUrl} />
        </div>
      )}
      {slot === 'loading' ? (
        <div className="dt-empty">{t('panel.storage.empty.loading')}</div>
      ) : slot === 'unavailable' ? (
        <div className="dt-empty-hero">
          <strong>{t('panel.storage.doc.cookie.unavailableTitle')}</strong>
          <span className="dt-empty-hero-sub">{t('panel.storage.doc.cookie.unavailableSub')}</span>
        </div>
      ) : (
        <div className="dt-storagedoc-cookieform dt-scrollbar">
          <CookieEditFields
            values={values}
            fields={fields}
            set={set}
            busy={saving}
            readOnly={!writable}
            affixes={conflictTier.affixes}
          />
        </div>
      )}
    </div>
  );
}
