/**
 * A cookie stated as an OBJECT — pure. The shape a console call takes
 * (`cookieStore.set({…})`, `chrome.cookies.set({…})`) and the shape a
 * console prints or an export writes for a cookie it holds.
 *
 * The keys are one vocabulary read whoever wrote them; what differs by
 * writer is in {@link CookieObjectRules} — the unit of a numeric
 * `expires`, and what the cookie takes where the object says nothing.
 * A key the form has no use for is dropped; one that states something
 * the form cannot take (a partition, an expiry written as code) is
 * handed back as written.
 */

import type { Literal, LiteralEntry } from './cookie-paste-literal';
import type { PastedCookie, StatedCookie } from './cookie-paste-model';

export interface CookieObjectRules {
  /** The unit a numeric `expires` is written in — `either` tells the
   *  two apart by size, and reads zero or less as a session. */
  expires: 'milliseconds' | 'either';
  /** What the cookie takes where the object leaves it out. */
  defaults: StatedCookie;
  /** What the cookie takes whatever the object says. */
  forced: StatedCookie;
}

/** `cookieStore.set` — a path of `/` and SameSite Strict unless given,
 *  an expiry in milliseconds, and always Secure. */
export const COOKIE_STORE_RULES: CookieObjectRules = {
  expires: 'milliseconds',
  defaults: { path: '/', sameSite: 'strict' },
  forced: { secure: true },
};

/** An object that states only what it holds. */
export const PLAIN_COOKIE_RULES: CookieObjectRules = { expires: 'either', defaults: {}, forced: {} };

/** A numeric `expires` at or past this is milliseconds: as seconds it
 *  is the year 5138, as milliseconds 1973. */
const MILLISECONDS_FROM = 1e11;
/** What each written SameSite is to the form — `null` where the word
 *  says the attribute is left out. */
const SAME_SITE = new Map<string, string | null>([
  ['none', 'no_restriction'],
  ['no_restriction', 'no_restriction'],
  ['lax', 'lax'],
  ['strict', 'strict'],
  ['unspecified', null],
]);
/** Keys that state something the form has no control for. */
const UNAPPLIED_KEYS = ['partitionkey', 'priority'];
/** Keys that state an attribute of the cookie. */
const ATTRIBUTE_KEYS = [
  'domain',
  'hostonly',
  'path',
  'url',
  'httponly',
  'secure',
  'samesite',
  'session',
  'maxage',
  'expirationdate',
  'expires',
];

type Fields = ReadonlyMap<string, LiteralEntry>;

function isSaid(value: Literal | undefined): value is Literal {
  return value !== undefined && value.kind !== 'null';
}

function textOf(value: Literal | undefined): string | undefined {
  if (value?.kind === 'string') return value.value;
  return value?.kind === 'number' ? String(value.value) : undefined;
}

/** Whether an object is a cookie — it names one and gives its value —
 *  and not a map of names to values. */
export function isCookieObject(entries: readonly LiteralEntry[]): boolean {
  const keys = new Set(entries.map((entry) => entry.key.toLowerCase()));
  return keys.has('name') && keys.has('value');
}

function parseUrl(text: string): URL | null {
  try {
    return new URL(text);
  } catch {
    return null;
  }
}

/** When the cookie ends — `at` in Unix seconds, `null` for a session —
 *  or the entry that says so in a way that could not be read. */
function readExpiry(
  fields: Fields,
  rules: CookieObjectRules,
  now: number,
): { at?: number | null; unread?: LiteralEntry } {
  const session = fields.get('session')?.value;
  if (session?.kind === 'boolean' && session.value) return { at: null };

  const maxAge = fields.get('maxage');
  if (isSaid(maxAge?.value)) {
    return maxAge.value.kind === 'number' ? { at: Math.floor(now / 1000) + maxAge.value.value } : { unread: maxAge };
  }
  const date = fields.get('expirationdate');
  if (isSaid(date?.value)) {
    return date.value.kind === 'number' ? { at: Math.floor(date.value.value) } : { unread: date };
  }
  const expires = fields.get('expires');
  if (!isSaid(expires?.value)) return { at: null };
  const { value } = expires;
  if (value.kind === 'string') {
    const parsed = Date.parse(value.value);
    return Number.isFinite(parsed) ? { at: Math.floor(parsed / 1000) } : { unread: expires };
  }
  if (value.kind !== 'number') return { unread: expires };
  if (rules.expires === 'milliseconds' || value.value >= MILLISECONDS_FROM)
    return { at: Math.floor(value.value / 1000) };
  return { at: value.value > 0 ? Math.floor(value.value) : null };
}

/**
 * The cookie an object states. `null` when it does not give a name and
 * a value as written — a cookie whose name or value is a variable is
 * not read at all.
 *
 * An object that says nothing of any attribute, under rules that add
 * none, states a name and a value alone — as a bare `name=value` does
 * — and not a whole cookie whose every attribute is at its default.
 */
export function readCookieObject(
  entries: readonly LiteralEntry[],
  rules: CookieObjectRules,
  now: number = Date.now(),
): PastedCookie | null {
  const fields: Fields = new Map(entries.map((entry) => [entry.key.toLowerCase(), entry]));
  const name = textOf(fields.get('name')?.value)?.trim();
  const value = textOf(fields.get('value')?.value);
  if (name === undefined || name === '' || value === undefined) return null;

  const stated: StatedCookie = { ...rules.defaults };
  const ignored: string[] = [];
  const said = (key: string, take: (value: Literal) => boolean): void => {
    const entry = fields.get(key);
    if (isSaid(entry?.value) && !take(entry.value)) ignored.push(entry.source);
  };

  said('domain', (domain) => {
    if (domain.kind === 'string') stated.domain = domain.value;
    return domain.kind === 'string';
  });
  said('hostonly', (hostOnly) => {
    if (hostOnly.kind === 'boolean' && hostOnly.value) stated.hostOnly = true;
    return hostOnly.kind === 'boolean';
  });
  said('path', (path) => {
    if (path.kind === 'string') stated.path = path.value;
    return path.kind === 'string';
  });
  // The address a cookie is set for names its host, and its path where
  // none is given — and a cookie set by address alone is host-only.
  said('url', (url) => {
    const address = url.kind === 'string' ? parseUrl(url.value) : null;
    if (address === null) return false;
    if (stated.domain === undefined) {
      stated.domain = address.hostname;
      stated.hostOnly = true;
    }
    if (!isSaid(fields.get('path')?.value)) stated.path = address.pathname;
    return true;
  });
  said('httponly', (httpOnly) => {
    if (httpOnly.kind === 'boolean') stated.httpOnly = httpOnly.value;
    return httpOnly.kind === 'boolean';
  });
  said('secure', (secure) => {
    if (secure.kind === 'boolean') stated.secure = secure.value;
    return secure.kind === 'boolean';
  });
  said('samesite', (sameSite) => {
    const word = sameSite.kind === 'string' ? SAME_SITE.get(sameSite.value.toLowerCase()) : undefined;
    if (word === undefined) return false;
    if (word !== null) stated.sameSite = word;
    return true;
  });
  said('partitioned', (partitioned) => partitioned.kind === 'boolean' && !partitioned.value);
  for (const key of UNAPPLIED_KEYS) said(key, () => false);

  const expiry = readExpiry(fields, rules, now);
  if (expiry.unread !== undefined) ignored.push(expiry.unread.source);
  else if (expiry.at != null) stated.expirationDate = expiry.at;

  const whole = { ...stated, ...rules.forced };
  const statesAttributes =
    Object.keys(whole).length > 0 || ATTRIBUTE_KEYS.some((key) => isSaid(fields.get(key)?.value));
  return statesAttributes ? { name, value, stated: whole, ignored } : { name, value, ignored };
}
