/**
 * Reading cookie HEADER text — pure.
 *
 * Two header shapes arrive on the clipboard: a `Set-Cookie` value (ONE
 * cookie plus the attributes it states) and a `Cookie` value (names and
 * values only, usually several). A leading header name decides the
 * shape outright; without one the text is a `Set-Cookie` when every
 * part after the first is a known attribute, a `Cookie` header as soon
 * as one part isn't.
 *
 * Parts split on `;` only — an `Expires` date carries a comma — and a
 * pair splits on its FIRST `=`, so a value may hold more of them.
 * Values pass through verbatim: no percent-decoding, quotes kept.
 *
 * Several `Set-Cookie` values can arrive joined by commas, as a client
 * hands back a header that repeats. A comma parts two cookies only
 * where a name and its `=` follow it, which a date's comma never has.
 */

import { parseSetCookieLine } from './cookie-enrich';
import type { CookieRow } from './cookie-model';
import type { PastedCookie } from './cookie-paste-model';

export type CookieHeaderName = 'cookie' | 'set-cookie';

const HEADER_PREFIX = /^(set-cookie|cookie)\s*[:\t]\s*/i;
/** A name and its `=`, before any `;` or `,`. */
const STARTS_COOKIE = /\s*[^=;,\s][^=;,]*=/y;
const APPLIED_ATTRIBUTES = new Set(['domain', 'path', 'expires', 'max-age', 'secure', 'httponly', 'samesite']);
const KNOWN_ATTRIBUTES = new Set([...APPLIED_ATTRIBUTES, 'partitioned', 'priority']);
const SAME_SITE_VALUES = new Set(['none', 'lax', 'strict']);

function attributeName(part: string): string {
  const eq = part.indexOf('=');
  return (eq >= 0 ? part.slice(0, eq) : part).trim().toLowerCase();
}

function attributeValue(part: string): string {
  const eq = part.indexOf('=');
  return eq >= 0 ? part.slice(eq + 1).trim() : '';
}

function readPair(part: string): { name: string; value: string } | null {
  const eq = part.indexOf('=');
  if (eq <= 0) return null;
  const name = part.slice(0, eq).trim();
  return name === '' ? null : { name, value: part.slice(eq + 1).trim() };
}

function isIgnored(part: string, row: CookieRow): boolean {
  const name = attributeName(part);
  if (!APPLIED_ATTRIBUTES.has(name)) return true;
  if (name === 'expires') return row.expirationDate === undefined;
  if (name === 'max-age') return row.maxAge === undefined;
  if (name === 'samesite') return !SAME_SITE_VALUES.has(attributeValue(part).toLowerCase());
  return false;
}

function splitParts(text: string): string[] {
  return text
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean);
}

function readSetCookieParts(parts: readonly string[], now: number): PastedCookie | null {
  if (parts.length === 0 || readPair(parts[0]) === null) return null;
  const row = parseSetCookieLine(parts.join('; '), now);
  if (row === null) return null;
  return {
    name: row.name,
    value: row.value.trim(),
    stated: row,
    ignored: parts.slice(1).filter((part) => isIgnored(part, row)),
  };
}

/** A `Cookie` header — one name is sent once per matching jar entry,
 *  most specific first, so a repeat keeps its first value. */
function readCookieParts(parts: readonly string[]): PastedCookie[] {
  const cookies: PastedCookie[] = [];
  const seen = new Set<string>();
  for (const part of parts) {
    const pair = readPair(part);
    if (pair === null || seen.has(pair.name)) continue;
    seen.add(pair.name);
    cookies.push({ ...pair, ignored: [] });
  }
  return cookies;
}

/** The header a name is, whatever its casing — `null` for any other. */
export function cookieHeaderName(text: string): CookieHeaderName | null {
  const name = text.trim().toLowerCase();
  return name === 'cookie' || name === 'set-cookie' ? name : null;
}

/** The `Set-Cookie` values a text holds, parted at each comma a new
 *  cookie follows. */
function splitSetCookies(text: string): string[] {
  const values: string[] = [];
  let from = 0;
  for (let comma = text.indexOf(','); comma !== -1; comma = text.indexOf(',', comma + 1)) {
    STARTS_COOKIE.lastIndex = comma + 1;
    if (!STARTS_COOKIE.test(text)) continue;
    values.push(text.slice(from, comma));
    from = comma + 1;
  }
  values.push(text.slice(from));
  return values;
}

/** How many attributes a text states for its cookie — `null` unless it
 *  reads as one cookie alone: a pair, then nothing but known attributes. */
function attributesStated(text: string): number | null {
  const [first, ...rest] = splitParts(text);
  const reads =
    first !== undefined && readPair(first) !== null && rest.every((part) => KNOWN_ATTRIBUTES.has(attributeName(part)));
  return reads ? rest.length : null;
}

function statesAttributes(text: string): boolean {
  return (attributesStated(text) ?? 0) > 0;
}

/** Whether a line with no header name is several `Set-Cookie` values:
 *  each part reads as one cookie alone, and one at least states an
 *  attribute — with none anywhere it is a pair whose value holds a
 *  comma. */
function areSetCookies(values: readonly string[]): boolean {
  return (
    values.length > 1 && values.every((value) => attributesStated(value) !== null) && values.some(statesAttributes)
  );
}

function readSetCookies(values: readonly string[], now: number): PastedCookie[][] {
  return values
    .map((value) => readSetCookieParts(splitParts(value), now))
    .filter((cookie) => cookie !== null)
    .map((cookie) => [cookie]);
}

function readCookieValue(value: string): PastedCookie[][] {
  const parts = splitParts(value);
  return parts.length === 0 || readPair(parts[0]) === null ? [] : [readCookieParts(parts)];
}

/**
 * What the value of a header of that name holds, in the groups it is
 * trusted by: the cookies of a `Cookie` value together, each cookie of
 * a `Set-Cookie` value on its own.
 */
export function readCookieHeader(name: CookieHeaderName, value: string, now: number = Date.now()): PastedCookie[][] {
  return name === 'set-cookie' ? readSetCookies(splitSetCookies(value), now) : readCookieValue(value);
}

function readLine(line: string, now: number): PastedCookie[][] {
  const prefix = HEADER_PREFIX.exec(line);
  const name = prefix === null ? null : cookieHeaderName(prefix[1]);
  if (prefix !== null && name !== null) return readCookieHeader(name, line.slice(prefix[0].length), now);

  const several = splitSetCookies(line);
  if (areSetCookies(several)) return readSetCookies(several, now);
  return statesAttributes(line) ? readSetCookies([line], now) : readCookieValue(line);
}

/**
 * A text that is known to state ONE cookie the way a `Set-Cookie` value
 * does — a part that is no attribute is not a second cookie, it is left
 * unapplied. `null` when it names no cookie: the name is what stands
 * before the first `;`, and an attribute never stands in for it.
 */
export function readSetCookieText(text: string, now: number = Date.now()): PastedCookie | null {
  const [pair = ''] = text.split(';', 1);
  return readPair(pair) === null ? null : readSetCookieParts(splitParts(text), now);
}

/** The cookies of each line that holds any, group by group: a line's
 *  cookies together, or each cookie of a line of several `Set-Cookie`
 *  values on its own. */
export function readCookieHeaderLines(text: string, now: number = Date.now()): PastedCookie[][] {
  return text.split(/\r?\n/).flatMap((line) => readLine(line.trim(), now));
}

/**
 * Every cookie the header text holds — empty when none could be read,
 * one for a `Set-Cookie` line or a single pair, several for a `Cookie`
 * header or a run of lines.
 */
export function readCookieHeaders(text: string, now: number = Date.now()): PastedCookie[] {
  return readCookieHeaderLines(text, now).flat();
}
