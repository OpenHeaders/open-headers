/**
 * A cookie at a place it does not hold yet. A cookie's place in the jar
 * is its name, domain, path, partition and store; a form that changes
 * one of them asks for the cookie somewhere else — a move of a cookie
 * the jar holds, or the first Save of one no jar holds yet.
 *
 * One sequence for every form that can ask: a move never writes over a
 * DIFFERENT cookie already at the new place; the cookie is held against
 * the jar it is about to join; the new one is written first, so a refused
 * write leaves the original untouched; and the cookie it leaves is then
 * deleted — that one alone, by the writer's own exact delete.
 *
 * A cookie no jar holds yet REPLACES the one already at its place, as a
 * cookie a page sets does — and its form says so before the Save
 * ({@link replacesHeldCookie}).
 */

import {
  type CookieEditFormValues,
  cookieAtPlace,
  formToEdit,
  jarCookieToKey,
  jarKeysSameCookie,
  predictedJarKey,
} from './cookie-edit';
import { cookieReadUrl } from './cookie-hosts';
import {
  type CookieWriteResult,
  cookieJarEngine,
  fetchSiteJarCookiesOnce,
  type JarCookie,
  type JarCookieEdit,
  type JarCookieKey,
  removeJarCookie,
  type SiteJarCookie,
  writeJarCookie,
} from './cookie-jar-cache';

/** Whether a Save of the form lands on the cookie it edits. */
export function keepsCookiePlace(form: CookieEditFormValues, held: JarCookieKey | null): boolean {
  return held !== null && jarKeysSameCookie(predictedJarKey(form, cookieJarEngine()), held);
}

/**
 * The address a Save of the form writes through: the one its cookie is
 * read through while the cookie keeps its place, else the one the jar it
 * would join is read through.
 */
export function cookieSaveUrl(
  form: CookieEditFormValues,
  held: JarCookieKey | null,
  heldUrl: string,
  scopeUrl: string,
): string {
  if (keepsCookiePlace(form, held)) return heldUrl;
  return cookieReadUrl(predictedJarKey(form, cookieJarEngine()), scopeUrl);
}

/**
 * The cookie a new cookie's Save would replace: the one its jar already
 * holds at that place — what its form says before the Save, and can
 * point at. `null` until the jar is read, and where the place is free.
 */
export function heldCookieAtPlace(
  form: CookieEditFormValues,
  jar: readonly SiteJarCookie[] | null,
): SiteJarCookie | null {
  if (jar === null) return null;
  return cookieAtPlace(jar, predictedJarKey(form, cookieJarEngine())) ?? null;
}

/** Whether a new cookie's Save would replace a cookie its jar already holds. */
export function replacesHeldCookie(form: CookieEditFormValues, jar: readonly SiteJarCookie[] | null): boolean {
  return heldCookieAtPlace(form, jar) !== null;
}

export interface CookiePlacement {
  /** The form, its `{{var}}` templates resolved. */
  form: CookieEditFormValues;
  /** The cookie the form edits — deleted once the new one is written.
   *  `null` for a cookie no jar holds yet. */
  from: JarCookieKey | null;
  /** The address the write goes through and the jar it joins is read through. */
  writeUrl: string;
  /** Why the browser would refuse the cookie, held against the jar it is
   *  about to join — nothing when it would not. */
  check: (jar: readonly SiteJarCookie[]) => string | undefined;
  /** The host's own write, where what follows a write rides on it. */
  write?: (edit: JarCookieEdit) => Promise<CookieWriteResult>;
}

export type CookiePlacing =
  /** The cookie is at its place; `moved` says a cookie was left and deleted. */
  | { kind: 'placed'; cookie: JarCookie; moved: boolean }
  /** A move onto a different cookie's place — nothing was written. */
  | { kind: 'collision' }
  /** The browser would refuse the write — nothing was written. */
  | { kind: 'held'; reason: string }
  /** The jar could not be read, or the browser refused the write. */
  | { kind: 'refused'; error?: string }
  /** Written, but the cookie it left could not be deleted — both exist. */
  | { kind: 'left-behind'; cookie: JarCookie };

export async function placeCookie({
  form,
  from,
  writeUrl,
  check,
  write = writeJarCookie,
}: CookiePlacement): Promise<CookiePlacing> {
  const predicted = predictedJarKey(form, cookieJarEngine());
  const jar = await fetchSiteJarCookiesOnce(writeUrl);
  if (jar === null) return { kind: 'refused' };
  if (from !== null && cookieAtPlace(jar, predicted) !== undefined) return { kind: 'collision' };
  const reason = check(jar);
  if (reason !== undefined) return { kind: 'held', reason };

  const written = await write(formToEdit(form, writeUrl));
  if (written.cookie === null) return { kind: 'refused', ...(written.error ? { error: written.error } : {}) };
  // The jar may keep the cookie where it was whatever the form says (a
  // host it holds host-only): nothing moved, nothing to delete.
  if (from === null || jarKeysSameCookie(jarCookieToKey(written.cookie), from)) {
    return { kind: 'placed', cookie: written.cookie, moved: false };
  }
  if (!(await removeJarCookie(from))) return { kind: 'left-behind', cookie: written.cookie };
  return { kind: 'placed', cookie: written.cookie, moved: true };
}
