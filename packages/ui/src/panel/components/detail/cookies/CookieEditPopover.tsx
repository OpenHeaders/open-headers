/**
 * Add / edit popover for a single jar cookie — anchored to the trigger
 * (the row's Edit pencil, or the toolbar's "Add cookie"), mirroring the
 * inline rule-edit popover the Headers tab uses rather than a centered
 * modal.
 *
 * Edits a flat {@link CookieEditFormValues} held in local state; `isDirty`
 * derives from a structural compare against the canonical snapshot the
 * popover opened with (never an imperative flag), so Save stays disabled
 * until something changed (edit) or the form is first valid (add).
 * HttpOnly is the headline capability — page JS can't set it, the
 * extension's cookies permission can.
 *
 * Edit mode with a {@link CookieEditPopoverDocument} binding is LIVE:
 * the canonical tracks the jar while the popover is open (clean fields
 * silently adopt external changes, touched fields keep their drafts)
 * and genuine both-sides divergence surfaces through the same conflict
 * tier the editor-tab document uses — chips, banner, merge review. The
 * footer's "Open in new tab" link escalates to that full document.
 *
 * An edit that changes the cookie's place — its name, domain, path or
 * host-only — MOVES the cookie, as the document does (`cookie-move`): a
 * different cookie already there is never written over, the new one is
 * written, and the one the form opened on is deleted alone. What went
 * wrong is said in the form, which stays open.
 *
 * The link MOVES the form into a tab: on a host whose tabs take a
 * hand-off it carries what was typed — an edit's unsaved fields laid
 * over the cookie's document (`onOpenWithEdits`), a new cookie's form as
 * a draft document its first Save writes (`onOpenDraft`) — and the
 * popover's own form ends there. A host without the hand-off keeps the
 * edit link for a clean form only, and draws none on Add.
 *
 * Name, Value, Domain and Path accept `{{var}}` templates, resolved
 * ONCE at Save into the concrete strings the jar stores (static — later
 * variable changes never rewrite the jar; a Cookie override rule is the
 * dynamic path). Save is resolve-gated per field with a live preview of
 * what will be written. Expires / SameSite / flags are date, enum and
 * boolean controls — nothing to template.
 *
 * Add mode leads with a paste row: a `Set-Cookie` or `Cookie` header,
 * or the code that writes, prints or sends a cookie, pasted there
 * fills the fields (see {@link CookiePasteField}); text holding several
 * cookies turns the form into a checklist saved as one batch, on hosts
 * that pass `batch` (see {@link useCookiePasteBatch}). One pasted name
 * and value is held against the jar as each of a batch's is: a name the
 * page is already sent fills the form as THAT cookie with the new value.
 *
 * A new cookie whose name, domain and path a cookie already holds
 * REPLACES that cookie, as a cookie a page sets does. The form says so
 * before the Save, held against the jar the cookie would join.
 *
 * A sentence that names a cookie the jar holds — the one a Save
 * replaces, the Secure one that holds a write back, the one at the place
 * a move asks for, the two a move left — ends in a link to that
 * cookie's row in Storage ({@link CookieGoToLink}). The form stays as it
 * is beside its button; one whose button is a row of the list the link
 * scrolls (`inRevealedList`) is put away instead, kept as any close
 * keeps it.
 *
 * Every sentence on what Save does — why it waits, what the browser
 * will change, what it replaces, why a write did not go through — is
 * drawn in the form's foot, over the buttons and outside what scrolls,
 * as the cookie's document draws them beside its own Save: a form
 * taller than its room never has one under its fold.
 *
 * A form that holds changes is KEPT when the popover closes — a click
 * outside must not cost what was typed. The popover hides it instead of
 * destroying it, so opening it again shows the form as it was left
 * (fields, paste marks, checklist); a Save or the footer's Discard
 * starts the next form from the canonical. A clean form is destroyed on
 * close as before.
 *
 * A row's pencil lives in the row's hover actions: the wrapper says when
 * the form is open, so the row keeps those actions under it — a press
 * inside the form takes the hover and the focus off the row.
 *
 * The form stays where it opened. It hangs from the PLACE its button had
 * as it opened (`usePopoverHeldPlace`), not from the button: a list
 * scrolled under an open form leaves the form, what was typed and Save
 * where they were, as the rule quick editor stays over its list. A
 * window resize moves the place with the button while the button is in
 * sight.
 *
 * The form is never outside the page. Where its button is too near the
 * page's edge for the form to hang whole from it, the form stands moved
 * sideways just enough to be inside (`usePopoverInsideShift`), as the
 * rule quick editor is kept, and its arrow stays on its button.
 */

import { SaveOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { useT } from '@openheaders/ui/context/LocaleContext';
import { useUiTheme } from '@openheaders/ui/context/ui-theme';
import { ShortcutHintTitle } from '@openheaders/ui/components/ShortcutKbd';
import ConflictDiffChip from '@openheaders/ui/shared/awareness/ConflictDiffChip';
import { useSaveShortcut } from '@openheaders/ui/shared/hooks/dom/useSaveShortcut';
import { useInfoPopoverContainer } from '@openheaders/ui/shared/info-popover';
import { Button, Popover, Tooltip } from 'antd';
import type { TooltipRef } from 'antd/es/tooltip';
import {
  type CSSProperties,
  type ReactNode,
  type RefCallback,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { usePopoverHeldPlace, usePopoverInsideShift, usePopoverViewportFit } from '@openheaders/ui/shared/popover';
import {
  type CookieConflictField,
  type CookieEditFormValues,
  editFormConflictProjection,
  editFormsEqual,
  formToEdit,
  isEditFormValid,
  jarCookieToEditForm,
  jarCookieToKey,
  jarKeysSameCookie,
  mergeEditFormWithCanonical,
} from '../../../data/cookies/cookie-edit';
import {
  type CookieWriteResult,
  cookieJarEngine,
  fetchSiteJarCookiesOnce,
  type JarCookieEdit,
  type JarCookieKey,
  type JarCookiePlace,
  type SiteJarCookie,
  subscribeCookieJar,
} from '../../../data/cookies/cookie-jar-cache';
import { cookieSaveUrl, heldCookieAtPlace, keepsCookiePlace, placeCookie } from '../../../data/cookies/cookie-move';
import {
  type CookiePasteFill,
  fillChangedNothing,
  fillFromPaste,
  pasteFillState,
  stackPasteFill,
  undoFill,
  undoFillField,
} from '../../../data/cookies/cookie-paste';
import type { PastedCookie } from '../../../data/cookies/cookie-paste-model';
import { checkCookieWrite } from '../../../data/cookies/cookie-write-check';
import { useJoinedSiteJar, useSiteJarOnce } from '../../../data/cookies/use-cookie-jar';
import { useDocumentSync } from '../../../data/storage/use-document-sync';
import { CookieEditFields, useCookieFieldResolution } from './CookieEditFields';
import { CookieGoToLink } from './CookieGoToLink';
import { CookiePasteField } from './CookiePasteField';
import { type CookiePasteBatchHost, useCookiePasteBatch } from './useCookiePasteBatch';
import { useCookieConflictTier } from './useCookieConflictTier';

/** Live-document binding for edit mode — identifies the jar row the
 *  popover edits so the form can sync against it while open, and (via
 *  `onOpen`) escalate to the full editor-tab document. */
export interface CookieEditPopoverDocument {
  /** The inspected scope's URL — the jar is read through it. */
  scopeUrl: string;
  /** The cookie's jar identity at popover open. */
  cookieKey: JarCookieKey;
  /** Open the cookie as an editor-tab document (footer link). */
  onOpen?: () => void;
  /** The same, carrying the form's unsaved fields into the tab — a host
   *  whose tabs take a hand-off. Without it the link waits for a clean
   *  form: the document opens from the browser jar. */
  onOpenWithEdits?: (form: CookieEditFormValues) => void;
}

interface FormBodyProps {
  mode: 'add' | 'edit';
  canonical: CookieEditFormValues;
  /** Whether the popover shows the form — a kept form stays mounted
   *  while it is closed. */
  open: boolean;
  busy: boolean;
  /** Viewport-fit cap (the room on the trigger's side); the fields scroll inside it, over the foot. */
  maxHeight?: number;
  /** Told the form's own box as it is drawn and as it goes. */
  rootRef: RefCallback<HTMLDivElement>;
  /** Set when the edit opens on the LIVE jar value and the clicked row
   *  captured a different one — renders the Request Rules-style "value
   *  changed" tag in the title row, with this text as its tooltip (e.g.
   *  "This response set: …" while newer traffic re-set the cookie). */
  valueNote?: string;
  document?: CookieEditPopoverDocument;
  /** Add mode: move the form into a draft document tab (footer link). */
  onOpenDraft?: (form: CookieEditFormValues) => void;
  batch?: CookiePasteBatchHost;
  /** See {@link Props.inRevealedList}. */
  inRevealedList: boolean;
  onCancel: () => void;
  /** The host's write of one cookie; resolves how the write went. */
  submit: (edit: JarCookieEdit) => Promise<CookieWriteResult>;
  /** Run a Save — the form's cookie, or a pasted batch — under the
   *  popover's busy / close-on-success. */
  onRunSave: (save: () => Promise<boolean>) => void;
  /** Mirrors up whether the form holds changes — the popover keeps such
   *  a form when it closes. */
  onHeldChange: (held: boolean) => void;
  /** Throw the form's changes away: the next form starts from the canonical. */
  onDiscard: () => void;
}

const NO_FIELDS: ReadonlySet<CookieConflictField> = new Set();
const NO_COOKIES: readonly JarCookiePlace[] = [];

/** Why a Save did not go through, and the jar's cookies the reason names. */
interface SaveRefusal {
  reason: string;
  cookies: readonly JarCookiePlace[];
}

// Mounted fresh for each form — on open, and again after a Save or a
// Discard — so its local state seeds from the current canonical without
// an effect. A form that holds changes outlives a close.
function CookieEditFormBody({
  mode,
  canonical: openCanonical,
  open,
  busy,
  maxHeight,
  rootRef,
  valueNote,
  document: binding,
  onOpenDraft,
  batch,
  inRevealedList,
  onCancel,
  submit,
  onRunSave,
  onHeldChange,
  onDiscard,
}: FormBodyProps) {
  const t = useT();
  const { saveAccent } = useUiTheme();
  const [values, setValues] = useState<CookieEditFormValues>(openCanonical);
  // Live canonical — advances while the popover is open (jar sync);
  // dirty always compares against the CURRENT jar truth, so a form the
  // catch-up realigned reads clean again.
  const [canonical, setCanonical] = useState<CookieEditFormValues>(openCanonical);
  // The cookie vanished from the jar under the open form — an honest
  // note replaces the chips; Save still writes the drafts back.
  const [gone, setGone] = useState(false);

  const live = binding !== undefined && mode === 'edit';

  const conflictTier = useCookieConflictTier({
    enabled: live && !gone,
    values,
    setValues,
    canonical,
  });
  const seedConflicts = conflictTier.seed;
  // Seed once from the open-time canonical — the body mounts fresh for
  // each form, so mount IS the form's first open.
  useEffect(() => {
    if (live) seedConflicts(openCanonical);
    // biome-ignore lint/correctness/useExhaustiveDependencies: seed only from the open-time canonical, once per mount
  }, []);

  // Latest-state mirrors for the sync path — it lands after an await
  // and must merge against the CURRENT canonical + form.
  const canonicalRef = useRef(canonical);
  canonicalRef.current = canonical;
  const valuesRef = useRef(values);
  valuesRef.current = values;
  const syncTokenRef = useRef(0);

  // Live canonical catch-up while the popover is open — same free-tier
  // merge as the editor-tab document: clean fields silently adopt the
  // jar's new value, touched fields keep their drafts (the conflict
  // tier surfaces genuine both-sides divergence).
  const syncFromJar = useCallback(async () => {
    if (binding === undefined) return;
    const token = ++syncTokenRef.current;
    const site = await fetchSiteJarCookiesOnce(binding.scopeUrl);
    if (token !== syncTokenRef.current || site === null) return;
    const jar = site.find((c) => jarKeysSameCookie(jarCookieToKey(c), binding.cookieKey)) ?? null;
    if (jar === null) {
      setGone(true);
      return;
    }
    setGone(false);
    const next = jarCookieToEditForm(jar);
    const current = canonicalRef.current;
    if (editFormsEqual(next, current)) return;
    setValues(mergeEditFormWithCanonical(current, valuesRef.current, next));
    setCanonical(next);
  }, [binding]);

  const runSync = useCallback(() => {
    void syncFromJar();
  }, [syncFromJar]);

  useDocumentSync({
    enabled: live && !busy,
    sync: runSync,
    subscribe: subscribeCookieJar,
  });

  const set = <K extends keyof CookieEditFormValues>(key: K, val: CookieEditFormValues[K]): void => {
    setValues((prev) => ({ ...prev, [key]: val }));
  };

  const { fields, anyUnresolved, resolvedForm } = useCookieFieldResolution(values);

  const dirty = !editFormsEqual(values, canonical);
  // The address the form's jar is read through. The jar around the write
  // is read once as the form opens: a Secure cookie a plain one may not
  // shadow is found in it.
  const scopeUrl = binding?.scopeUrl ?? batch?.scopeUrl;
  const jar = useSiteJarOnce(scopeUrl);
  // The cookie an edit opened on, and whether its Save leaves that
  // cookie's place: such a Save is a move, written through the address
  // the jar it would join is read through.
  const editedKey = live ? binding.cookieKey : null;
  const moving = editedKey !== null && !keepsCookiePlace(resolvedForm, editedKey);
  const writeUrl = live ? cookieSaveUrl(resolvedForm, editedKey, binding.scopeUrl, binding.scopeUrl) : scopeUrl;

  // Validity runs on the RESOLVED form — a `{{var}}` resolving to '' in
  // Name / Domain must block like a literal empty would. Same for what
  // the browser would refuse: the form blocks with the reason inline
  // instead of relaying a refusal that names none.
  const writeCheck = checkCookieWrite(t, resolvedForm, { engine: cookieJarEngine(), jar, scopeUrl: writeUrl });
  const constraint = writeCheck.blocks[0] ?? null;
  const valid = isEditFormValid(resolvedForm) && constraint === null;
  // A gone cookie is savable even when clean — Save re-creates it.
  const canSaveOne = valid && !anyUnresolved && (mode === 'add' || dirty || gone);

  // A pasted batch replaces the single-cookie Save: Name and Value stand
  // down (their drafts gate nothing), the remaining fields are what new
  // cookies take — so only THEIR templates must resolve.
  const pasteBatch = useCookiePasteBatch({
    host: mode === 'add' ? batch : undefined,
    shared: resolvedForm,
    disabled: busy,
  });
  const listing = pasteBatch.total !== null;

  // A new cookie at a place a cookie already holds replaces it — said
  // before the Save. The jar is the one the cookie would join: the
  // scope's, or its own host's once Domain names another site. A kept
  // form reads nothing while it is closed.
  const joinsJar = mode === 'add' && open && !listing && scopeUrl !== undefined && resolvedForm.domain.trim() !== '';
  const joinedUrl = joinsJar ? cookieSaveUrl(resolvedForm, null, scopeUrl, scopeUrl) : undefined;
  const joinedJar = useJoinedSiteJar(joinedUrl);
  const replaced = joinsJar ? heldCookieAtPlace(resolvedForm, joinedJar) : null;
  // A link's jump lights a row of the list this form's button is a row
  // of, under where the form stands: the form is put away, kept as any
  // close keeps a form that holds changes.
  const putAway = inRevealedList ? onCancel : undefined;

  // The last single-cookie paste, tracked FIELD BY FIELD against the
  // form as it is now: a paste replaces everything it states, but the
  // user may want only part of it. A field still holding the pasted
  // value carries a mark after its (i); where the paste REPLACED
  // something the mark is the conflict chip instead, whose popover sets
  // the previous value beside the pasted one — use the previous, or keep
  // the pasted (which settles that field back to the plain mark).
  // Editing or settling one field leaves the rest standing.
  const [pasteFill, setPasteFill] = useState<CookiePasteFill | null>(null);
  const [keptFields, setKeptFields] = useState<ReadonlySet<CookieConflictField>>(NO_FIELDS);
  const fillNow = pasteFill !== null && !listing ? pasteFillState(pasteFill, values) : null;
  const activeFill = fillNow?.live ? pasteFill : null;
  // One pasted cookie fills the form. A name and value alone are held
  // against the jar the page is sent, read as they are pasted — as a
  // pasted list's is — so the fill lands after an await, on the form and
  // the standing fill as they are by then. A later paste overtakes it.
  const activeFillRef = useRef(activeFill);
  activeFillRef.current = activeFill;
  const pasteTokenRef = useRef(0);
  const fillFromPasted = (pasted: PastedCookie): void => {
    const token = ++pasteTokenRef.current;
    const land = (site: readonly SiteJarCookie[]): void => {
      const standing = activeFillRef.current;
      const fill = fillFromPaste(valuesRef.current, pasted, site);
      // The same text pasted again changes nothing — the standing
      // fill (and its way back) stays as it is.
      if (fillChangedNothing(fill) && standing !== null) return;
      setValues(fill.after);
      setPasteFill(standing !== null ? stackPasteFill(fill, standing) : fill);
      setKeptFields(NO_FIELDS);
    };
    if (pasted.stated !== undefined || scopeUrl === undefined) {
      land([]);
      return;
    }
    void fetchSiteJarCookiesOnce(scopeUrl).then((site) => {
      if (token === pasteTokenRef.current) land(site ?? []);
    });
  };
  const listPasted = (cookies: readonly PastedCookie[] | null): void => {
    pasteTokenRef.current++;
    pasteBatch.list(cookies);
  };
  const filledAffixes: Partial<Record<CookieConflictField, ReactNode>> = {};
  if (activeFill !== null && fillNow !== null) {
    const filledLabel = t('panel.inspector.cookies.edit.paste.filledMark');
    const chipLabels = {
      trigger: t('panel.inspector.cookies.edit.paste.chip.trigger'),
      title: t('panel.inspector.cookies.edit.paste.chip.title'),
      theirs: t('panel.inspector.cookies.edit.paste.chip.previous'),
      local: t('panel.inspector.cookies.edit.paste.chip.pasted'),
      keepMine: t('panel.inspector.cookies.edit.paste.chip.keep'),
      takeTheirs: t('panel.inspector.cookies.edit.paste.chip.usePrevious'),
    };
    const previous = editFormConflictProjection(t, activeFill.before);
    const current = editFormConflictProjection(t, values);
    for (const field of fillNow.held) {
      if (!fillNow.restorable.includes(field) || keptFields.has(field)) {
        filledAffixes[field] = (
          <ThunderboltOutlined className="dt-cookie-edit-filled-mark" title={filledLabel} aria-label={filledLabel} />
        );
        continue;
      }
      filledAffixes[field] = (
        // The conflict tier's guard — inside a toggle's <label> a plain
        // click would forward to the Switch and flip it.
        // biome-ignore lint/a11y/useKeyWithClickEvents: click guard keeps toggle labels from flipping their Switch
        // biome-ignore lint/a11y/noStaticElementInteractions: click guard keeps toggle labels from flipping their Switch
        <span
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
          }}
        >
          <ConflictDiffChip
            theirs={previous[field]}
            local={current[field]}
            labels={chipLabels}
            onTakeTheirs={() => setValues(undoFillField(values, activeFill, field))}
            onKeepMine={() => setKeptFields((kept) => new Set(kept).add(field))}
            style={{ marginLeft: 4 }}
          />
        </span>
      );
    }
  }

  const canSave = listing
    ? pasteBatch.savable > 0 && !fields.domain.unresolved && !fields.path.unresolved
    : canSaveOne;
  // A write that did not go through, held with the form it was refused
  // for and the address its jar was read through: the note stands until
  // the form changes.
  const [refusal, setRefusal] = useState<{
    form: CookieEditFormValues;
    said: SaveRefusal;
    jarUrl: string | undefined;
  } | null>(null);
  /** Write the form's cookie — in place, or moved — and answer why it
   *  did not go through, `null` when it did. */
  const saveOne = async (): Promise<SaveRefusal | null> => {
    const refused = (error: string | undefined): SaveRefusal => ({
      reason: [t('panel.inspector.cookies.edit.paste.list.failed'), error].filter(Boolean).join(' — '),
      cookies: NO_COOKIES,
    });
    if (!moving || writeUrl === undefined) {
      const result = await submit(formToEdit(resolvedForm, writeUrl));
      return result.cookie !== null ? null : refused(result.error);
    }
    const placing = await placeCookie({
      form: resolvedForm,
      from: editedKey,
      writeUrl,
      check: (site) =>
        checkCookieWrite(t, resolvedForm, { engine: cookieJarEngine(), jar: site, scopeUrl: writeUrl }).blocks[0],
      write: submit,
    });
    switch (placing.kind) {
      case 'placed':
        return null;
      case 'collision':
        return { reason: t('panel.storage.doc.cookie.saveFailed.collision'), cookies: [placing.cookie] };
      case 'held':
        return placing.block;
      case 'refused':
        return refused(placing.error);
      case 'left-behind':
        return {
          reason: t('panel.storage.doc.cookie.saveFailed.remove'),
          cookies: editedKey === null ? [placing.cookie] : [placing.cookie, editedKey],
        };
    }
  };
  const runSave = (): void => {
    if (listing) {
      onRunSave(pasteBatch.save);
      return;
    }
    const written = values;
    onRunSave(async () => {
      const said = await saveOne();
      if (said !== null) setRefusal({ form: written, said, jarUrl: writeUrl });
      return said === null;
    });
  };
  const refusalNote = refusal !== null && refusal.form === values && !listing ? refusal : null;
  const saveText = listing
    ? `${t('panel.inspector.cookies.edit.save')} (${pasteBatch.savable})`
    : t('panel.inspector.cookies.edit.save');

  // What a click outside must not cost: fields changed by hand or by a
  // paste, or a pasted checklist.
  const holdsChanges = dirty || listing;
  useEffect(() => {
    onHeldChange(holdsChanges);
  }, [holdsChanges, onHeldChange]);

  // Cmd/Ctrl+S while the popover is open — a kept form stays mounted
  // closed, so the claim follows `open`: it outranks the surfaces
  // beneath it only while it is shown.
  const { saveLabel, handleSaveRef } = useSaveShortcut(open);
  handleSaveRef.current = canSave && !busy ? runSave : null;

  // The footer link: what it opens, and whether the form as it stands
  // can go along. A pasted checklist is several cookies — not one document.
  const openClean = mode === 'edit' ? binding?.onOpen : undefined;
  const openWithForm = mode === 'edit' ? binding?.onOpenWithEdits : listing ? undefined : onOpenDraft;
  const carriesForm = openWithForm !== undefined && (mode === 'add' || dirty);
  const hasOpenLink = openClean !== undefined || openWithForm !== undefined;
  const openHeld = dirty && !carriesForm;
  // The tab owns the form from here: the popover's ends, kept or not.
  const openInTab = (): void => {
    if (carriesForm) openWithForm(values);
    else openClean?.();
    onDiscard();
    onCancel();
  };

  return (
    <div ref={rootRef} className="dt-cookie-edit-popover" style={maxHeight != null ? { maxHeight } : undefined}>
      <div className="dt-cookie-edit-scroll dt-scrollbar">
        <div className="dt-cookie-edit-popover-title">
          {mode === 'add' ? t('panel.inspector.cookies.cta.addCookie') : t('panel.inspector.cookies.edit.editTitle')}
          {valueNote && (
            <span className="dt-exec-badge dt-exec-badge--rule-modified" title={valueNote}>
              {t('panel.inspector.cookies.edit.valueChanged')}
            </span>
          )}
        </div>
        {conflictTier.banner}
        {conflictTier.dialog}
        {mode === 'add' && (
          <CookiePasteField
            fill={activeFill}
            onPasted={fillFromPasted}
            onUndo={() => {
              if (activeFill !== null) setValues(undoFill(values, activeFill));
              setPasteFill(null);
            }}
            disabled={busy}
            listed={pasteBatch.total}
            onList={batch !== undefined ? listPasted : undefined}
          />
        )}
        {pasteBatch.node}
        <CookieEditFields
          values={values}
          fields={fields}
          set={set}
          busy={busy}
          affixes={mode === 'add' ? filledAffixes : conflictTier.affixes}
          omitIdentity={listing}
        />
      </div>

      <div className="dt-cookie-edit-foot">
        {gone && <div className="dt-cookie-edit-note">{t('panel.inspector.cookies.edit.goneNote')}</div>}
        {pasteBatch.notes}
        {!listing && constraint !== null && (
          <div className="dt-cookie-edit-note">
            {constraint.reason}
            <CookieGoToLink cookies={constraint.cookies} jarUrl={scopeUrl} onShown={putAway} />
          </div>
        )}
        {!listing &&
          constraint === null &&
          writeCheck.notes.map((note) => (
            <div key={note} className="dt-cookie-edit-note">
              {note}
            </div>
          ))}
        {replaced !== null && constraint === null && (
          <div className="dt-cookie-edit-note">
            {t('panel.inspector.cookies.edit.replacesNote')}
            <CookieGoToLink cookies={[replaced]} jarUrl={joinedUrl} />
          </div>
        )}
        {refusalNote !== null && (
          <div className="dt-cookie-edit-note" role="alert">
            {refusalNote.said.reason}
            <CookieGoToLink cookies={refusalNote.said.cookies} jarUrl={refusalNote.jarUrl} onShown={putAway} />
          </div>
        )}

        <div className="dt-cookie-edit-actions">
          {hasOpenLink && (
            <span
              className="dt-cookie-edit-open"
              title={
                openHeld
                  ? t('panel.inspector.cookies.edit.openDirtyTitle')
                  : t('panel.inspector.cookies.edit.openTitle')
              }
            >
              <Button type="link" size="small" disabled={busy || openHeld} onClick={openInTab}>
                {t('panel.inspector.cookies.edit.openInTab')} →
              </Button>
            </span>
          )}
          {holdsChanges && (
            <Button type="link" size="small" className="dt-cookie-edit-discard" disabled={busy} onClick={onDiscard}>
              {t('panel.inspector.cookies.edit.discard')}
            </Button>
          )}
          <Tooltip
            title={<ShortcutHintTitle label={saveLabel}>{saveText}</ShortcutHintTitle>}
            placement="bottomRight"
            zIndex={1090}
          >
            <Button
              size="small"
              type="primary"
              icon={<SaveOutlined />}
              onClick={runSave}
              disabled={!canSave}
              loading={busy}
              style={{ fontSize: 11, ...(canSave ? { background: saveAccent, borderColor: saveAccent } : {}) }}
            >
              {saveText}
            </Button>
          </Tooltip>
        </div>
      </div>
    </div>
  );
}

interface Props {
  mode: 'add' | 'edit';
  canonical: CookieEditFormValues;
  /** See {@link FormBodyProps.valueNote}. */
  valueNote?: string;
  /** Edit-mode live binding — jar sync + conflict tier + the footer's
   *  "Open in new tab" escalation. */
  document?: CookieEditPopoverDocument;
  /** Add-mode batch tier — a paste holding several cookies becomes a
   *  checklist written through this. Without it such a paste is refused. */
  batch?: CookiePasteBatchHost;
  /** Add-mode hand-off — the footer's "Open in new tab" moves the form
   *  into a draft document tab. Without it Add draws no link. */
  onOpenDraft?: (form: CookieEditFormValues) => void;
  /** Persists the edit; resolves how the write went — the popover closes
   *  on a cookie written, and says why on one refused. */
  onSubmit: (edit: JarCookieEdit) => Promise<CookieWriteResult>;
  /** The form's button is a row of the list a sentence's link scrolls
   *  to its cookie: the link puts the form away, kept, where it would
   *  stand over the row it shows and the list's "Highlighted" chip. */
  inRevealedList?: boolean;
  placement?: 'bottomRight' | 'bottomLeft' | 'leftTop';
  children: ReactNode;
}

export function CookieEditPopover({
  mode,
  canonical,
  valueNote,
  document,
  batch,
  onOpenDraft,
  onSubmit,
  inRevealedList = false,
  placement = 'bottomRight',
  children,
}: Props) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  // A form that holds changes outlives a close; a Save or a Discard
  // ends it, and the next one mounts fresh from the canonical.
  const [held, setHeld] = useState(false);
  const [formId, setFormId] = useState(0);
  const startFreshForm = useCallback(() => setFormId((id) => id + 1), []);
  // Portal into the inspector pane root (like View) so the root's
  // `overflow: hidden` clips the form and its footer covers any graze —
  // instead of floating in `<body>` where nothing contains it.
  const resolveContainer = useInfoPopoverContainer();
  // The form hangs from the place its button had as it opened: an anchor
  // drawn there, in the form's own container and outside the button's
  // list, so the list scrolls under an open form.
  const controlRef = useRef<HTMLSpanElement | null>(null);
  const { place, take } = usePopoverHeldPlace({ controlRef, open, paneOf: resolveContainer });
  // Height-aware like the View / toolbar menus: measure the room around the
  // anchor on open and cap the form to it, so the popover stays pinned to
  // where it opened and shrinks + scrolls inside instead of overflowing.
  // `autoAdjustOverflow={false}` keeps antd from sliding it off its anchor;
  // the hook's `flip` handles the one adjustment a form this tall needs — a
  // bottom-row trigger leaves no usable room below, so the popover opens
  // ABOVE the pencil (top* twin placement) capped to the room up there.
  const {
    triggerRef: anchorRef,
    onOpenChange: onFitOpenChange,
    maxHeight,
    flipUp,
  } = usePopoverViewportFit<HTMLSpanElement>({
    flip: true,
  });
  // The room is measured once the anchor stands at its place — as the
  // form opens, and again when a resize moved the place.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a moved place is measured again
  useLayoutEffect(() => {
    onFitOpenChange(open);
  }, [open, place, onFitOpenChange]);
  const effectivePlacement = flipUp
    ? placement === 'bottomLeft'
      ? 'topLeft'
      : placement === 'bottomRight'
        ? 'topRight'
        : placement
    : placement;
  // A top-placed popup is aligned by gluing its BOTTOM edge to the
  // anchor, using the popup's height at align time — but the library's
  // own realign (window resize) runs before React commits the
  // re-measured `maxHeight` and the moved place, so a flipped popup
  // would land one resize behind. Re-align explicitly AFTER both are in
  // the DOM.
  const popoverRef = useRef<TooltipRef | null>(null);
  // The form inside the page: its anchor is drawn moved by the shift, and
  // its arrow is moved back by as much (`--dt-cookie-edit-shift`).
  const [formBox, setFormBox] = useState<HTMLDivElement | null>(null);
  const shift = usePopoverInsideShift({
    place,
    open,
    hungBy: effectivePlacement.endsWith('Right') ? 'right' : effectivePlacement.endsWith('Left') ? 'left' : null,
    popoverRef,
    content: formBox,
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: a moved place is aligned to again
  useEffect(() => {
    if (open) popoverRef.current?.forceAlign();
  }, [open, maxHeight, effectivePlacement, place, shift]);

  const changeOpen = (next: boolean): void => {
    if (busy) return;
    if (next) take();
    setOpen(next);
  };
  // The popover hears a press on the button as a press outside the form
  // and closes it before the click lands: the click answers the state
  // the button was pressed in.
  const openAtPress = useRef<boolean | null>(null);
  const toggle = (): void => {
    const was = openAtPress.current ?? open;
    openAtPress.current = null;
    changeOpen(!was);
  };

  const runSave = (write: () => Promise<boolean>): void => {
    setBusy(true);
    void write().then((ok) => {
      setBusy(false);
      if (!ok) return;
      setOpen(false);
      startFreshForm();
    });
  };
  return (
    <>
      {/* The button is the host's own: the wrapper hears its click, and Escape while it holds the focus. */}
      {/* biome-ignore lint/a11y/noStaticElementInteractions: hears the wrapped button's own events */}
      <span
        ref={controlRef}
        className="dt-cookie-edit-trigger"
        data-open={open || undefined}
        onPointerDown={() => {
          openAtPress.current = open;
        }}
        onPointerLeave={() => {
          openAtPress.current = null;
        }}
        onClick={toggle}
        onKeyDown={(e) => {
          if (e.key === 'Escape' && open) changeOpen(false);
        }}
      >
        {children}
      </span>
      {place !== null &&
        createPortal(
          <Popover
            ref={popoverRef}
            open={open}
            onOpenChange={changeOpen}
            trigger="click"
            placement={effectivePlacement}
            autoAdjustOverflow={false}
            destroyOnHidden={!held}
            // A kept form is still told what changes while it is closed — that
            // it is no longer shown, and that its Save started the next form.
            fresh
            classNames={{ root: 'dt-cookie-edit-overlay' }}
            styles={{ root: { '--dt-cookie-edit-shift': `${shift}px` } as CSSProperties }}
            getPopupContainer={() => place.container}
            // Content must be non-empty even while closed — antd refuses to open
            // a popover whose content is falsy, so a `open ? … : null` here would
            // never open on the first click. `destroyOnHidden` keeps it lazy:
            // the body only mounts (and re-seeds from `canonical`) once shown,
            // and a closed form is destroyed unless it holds changes.
            content={
              <CookieEditFormBody
                key={formId}
                mode={mode}
                canonical={canonical}
                open={open}
                busy={busy}
                maxHeight={maxHeight}
                rootRef={setFormBox}
                valueNote={valueNote}
                document={document}
                onOpenDraft={onOpenDraft}
                batch={batch}
                inRevealedList={inRevealedList}
                onCancel={() => setOpen(false)}
                submit={onSubmit}
                onRunSave={runSave}
                onHeldChange={setHeld}
                onDiscard={startFreshForm}
              />
            }
          >
            <span
              ref={anchorRef}
              className="dt-cookie-edit-anchor"
              style={{
                position: place.inPane ? 'absolute' : 'fixed',
                left: place.left + shift,
                top: place.top,
                width: place.width,
                height: place.height,
              }}
            />
          </Popover>,
          place.container,
        )}
    </>
  );
}
