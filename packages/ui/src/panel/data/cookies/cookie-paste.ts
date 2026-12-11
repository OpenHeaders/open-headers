/**
 * What a pasted cookie does to the Add cookie form — pure; what looks
 * at the jar ({@link planPastedCookie} and the two built on it) is
 * handed it. Reading the pasted text is `cookie-paste-read`.
 */

import {
  applyConflictFieldFromCanonical,
  COOKIE_CONFLICT_FIELDS,
  type CookieConflictField,
  type CookieEditFormValues,
  cookieAtPlace,
  jarCookieToEditForm,
  mergeEditFormWithCanonical,
  normalizeSameSite,
  predictedJarKey,
} from './cookie-edit';
import type { CookieJarEngine, SiteJarCookie } from './cookie-jar-cache';
import type { PastedCookie, StatedCookie } from './cookie-paste-model';

/** The domain a paste names, as the form writes one — empty when it
 *  names none. */
function statedDomain(stated: StatedCookie): string {
  return (stated.domain ?? '').trim().replace(/^\./, '');
}

/**
 * The form after a paste. The paste overwrites exactly what it states:
 * a `Set-Cookie` line, a statement or an object states the whole
 * cookie, so an attribute it leaves out lands on its spec default
 * (session, flags off) — except Domain, where "left out" means
 * host-only on the host the form already names. A bare pair states a
 * name and a value and nothing else.
 */
export function applyPastedCookie(form: CookieEditFormValues, pasted: PastedCookie): CookieEditFormValues {
  const { stated } = pasted;
  if (stated === undefined) return { ...form, name: pasted.name, value: pasted.value };

  const domain = statedDomain(stated);
  const next: CookieEditFormValues = {
    ...form,
    name: pasted.name,
    value: pasted.value,
    domain: domain === '' ? form.domain : domain,
    hostOnly: domain === '' || stated.hostOnly === true,
    path: stated.path?.trim() || '/',
    httpOnly: stated.httpOnly === true,
    secure: stated.secure === true,
    sameSite: normalizeSameSite(stated.sameSite),
    session: stated.expirationDate === undefined,
  };
  if (stated.expirationDate === undefined) delete next.expirationDate;
  else next.expirationDate = stated.expirationDate;
  return next;
}

/** The jar cookie a `Cookie` header's value for this name came from —
 *  the browser sends the most specific first (longest path, then
 *  host-only), and a repeated name kept its first value. */
function heldCookie(name: string, jar: readonly SiteJarCookie[]): SiteJarCookie | undefined {
  return jar
    .filter((c) => c.sendable && c.name === name)
    .sort((a, b) => b.path.length - a.path.length || Number(b.hostOnly) - Number(a.hostOnly))[0];
}

export interface PastedCookiePlan {
  /** What Save writes for this cookie. */
  form: CookieEditFormValues;
  /** The form is a cookie the jar already holds, with the pasted value. */
  adopted: boolean;
}

/**
 * What one pasted cookie asks for, held against the jar its page is
 * sent — the one rule for a paste of one cookie and for each of many.
 *
 * A bare pair carries a name and a value only. A name the jar already
 * holds keeps that cookie's identity and attributes and takes just the
 * new value — writing it under `form`'s attributes instead would add a
 * second cookie of the same name beside the first. A name the jar
 * doesn't hold is a new cookie under `form`. A paste that states the
 * whole cookie is written as stated.
 */
export function planPastedCookie(
  form: CookieEditFormValues,
  pasted: PastedCookie,
  jar: readonly SiteJarCookie[],
): PastedCookiePlan {
  const held = pasted.stated === undefined ? heldCookie(pasted.name, jar) : undefined;
  return held !== undefined
    ? { form: { ...jarCookieToEditForm(held), value: pasted.value }, adopted: true }
    : { form: applyPastedCookie(form, pasted), adopted: false };
}

/** One paste's fill of the form — everything the form shows about it. */
export interface CookiePasteFill {
  /** The form as it stood — what Undo restores. */
  before: CookieEditFormValues;
  after: CookieEditFormValues;
  /** The fields the paste decided, which the form marks as filled: Name
   *  and Value for a bare pair, every field for a paste that states the
   *  whole cookie — bar Domain where it named none (the form's host
   *  stands) — and for a pair that named a cookie the jar holds. */
  fields: readonly CookieConflictField[];
  /** The paste stated the whole cookie, not a name and a value alone. */
  whole: boolean;
  /** A pair named a cookie the jar holds: the rest of the form is that
   *  cookie's. */
  adopted: boolean;
  ignored: readonly string[];
  /** The filled expiry is already past — the browser drops it on arrival. */
  expired: boolean;
}

export function fillFromPaste(
  form: CookieEditFormValues,
  pasted: PastedCookie,
  jar: readonly SiteJarCookie[],
  now: number = Date.now(),
): CookiePasteFill {
  const { form: after, adopted } = planPastedCookie(form, pasted, jar);
  const { stated } = pasted;
  return {
    before: form,
    after,
    fields:
      stated !== undefined
        ? COOKIE_CONFLICT_FIELDS.filter((field) => field !== 'domain' || statedDomain(stated) !== '')
        : adopted
          ? COOKIE_CONFLICT_FIELDS
          : ['name', 'value'],
    whole: stated !== undefined,
    adopted,
    ignored: pasted.ignored,
    expired: isEditFormExpired(after, now),
  };
}

function sameField(a: CookieEditFormValues, b: CookieEditFormValues, field: CookieConflictField): boolean {
  if (field !== 'expires') return a[field] === b[field];
  return a.session === b.session && (a.session || a.expirationDate === b.expirationDate);
}

/** Whether the form held something at this field worth offering back —
 *  a blank text field has nothing to return to. */
function hadValue(form: CookieEditFormValues, field: CookieConflictField): boolean {
  return field === 'name' || field === 'value' || field === 'domain' || field === 'path' ? form[field] !== '' : true;
}

export interface CookiePasteFillState {
  /** Fields still holding exactly what the paste put there. */
  held: readonly CookieConflictField[];
  /** Held fields where the paste replaced a value — each can be taken
   *  back on its own. */
  restorable: readonly CookieConflictField[];
  /** Something the paste changed is still in the form. Once every such
   *  field was edited or taken back, the fill is over. */
  live: boolean;
}

/**
 * Where a fill stands against the form as it is NOW. A paste replaces
 * everything it states, but the user may want only part of it: each
 * field is tracked on its own, so editing or undoing one leaves the
 * others — and their way back — standing.
 */
export function pasteFillState(fill: CookiePasteFill, form: CookieEditFormValues): CookiePasteFillState {
  const changed = (field: CookieConflictField) => !sameField(fill.before, fill.after, field);
  const held = fill.fields.filter((field) => sameField(form, fill.after, field));
  return {
    held,
    restorable: held.filter((field) => changed(field) && hadValue(fill.before, field)),
    live: held.some(changed),
  };
}

/** Whether the paste left the form exactly as it was. */
export function fillChangedNothing(fill: CookiePasteFill): boolean {
  return fill.fields.every((field) => sameField(fill.before, fill.after, field));
}

/** One field back to what it held before the paste. */
export function undoFillField(
  form: CookieEditFormValues,
  fill: CookiePasteFill,
  field: CookieConflictField,
): CookieEditFormValues {
  return applyConflictFieldFromCanonical(form, field, fill.before);
}

/** Every field still holding the pasted value back to what it held
 *  before — a field edited since the paste keeps the edit. */
export function undoFill(form: CookieEditFormValues, fill: CookiePasteFill): CookieEditFormValues {
  return mergeEditFormWithCanonical(fill.after, form, fill.before);
}

/**
 * A paste landing on a fill that still stands. The way back stays the
 * form as it was last left BY HAND — not the earlier paste's result —
 * and the fields that earlier paste still holds keep their marks.
 */
export function stackPasteFill(next: CookiePasteFill, standing: CookiePasteFill): CookiePasteFill {
  const { held } = pasteFillState(standing, next.before);
  return {
    ...next,
    before: undoFill(next.before, standing),
    fields: COOKIE_CONFLICT_FIELDS.filter((field) => next.fields.includes(field) || held.includes(field)),
  };
}

export interface PastePlanRow {
  pasted: PastedCookie;
  /** What Save writes for this cookie. */
  form: CookieEditFormValues;
  /** The write lands on a cookie the jar already holds. */
  replaces: boolean;
}

/**
 * What saving a pasted batch writes, one row per cookie — each planned
 * as one pasted cookie is ({@link planPastedCookie}), a new one under
 * `shared`. `engine` is the jar's, where the host says it: where a
 * write lands follows it.
 */
export function planPastedCookies(
  cookies: readonly PastedCookie[],
  shared: CookieEditFormValues,
  jar: readonly SiteJarCookie[],
  engine?: CookieJarEngine,
): PastePlanRow[] {
  return cookies.map((pasted) => {
    const { form } = planPastedCookie(shared, pasted, jar);
    return { pasted, form, replaces: cookieAtPlace(jar, predictedJarKey(form, engine)) !== undefined };
  });
}

/** Whether Save would write a cookie the browser drops on arrival. */
export function isEditFormExpired(form: CookieEditFormValues, now: number = Date.now()): boolean {
  return !form.session && form.expirationDate !== undefined && form.expirationDate * 1000 <= now;
}
