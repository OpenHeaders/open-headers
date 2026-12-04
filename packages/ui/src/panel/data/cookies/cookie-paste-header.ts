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
 */

import { parseSetCookieLine } from './cookie-enrich';
import type { CookieRow } from './cookie-model';
import type { PastedCookie } from './cookie-paste-model';

const HEADER_PREFIX = /^(set-cookie|cookie)\s*[:\t]\s*/i;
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

function readLine(line: string, now: number): PastedCookie[] {
  const prefix = HEADER_PREFIX.exec(line);
  const header = prefix?.[1].toLowerCase();
  const parts = splitParts(prefix ? line.slice(prefix[0].length) : line);
  if (parts.length === 0 || readPair(parts[0]) === null) return [];

  const rest = parts.slice(1);
  const isSetCookie =
    header === 'set-cookie' ||
    (header === undefined && rest.length > 0 && rest.every((part) => KNOWN_ATTRIBUTES.has(attributeName(part))));
  if (!isSetCookie) return readCookieParts(parts);

  const cookie = readSetCookieParts(parts, now);
  return cookie === null ? [] : [cookie];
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

/** The cookies of each line that holds any, line by line. */
export function readCookieHeaderLines(text: string, now: number = Date.now()): PastedCookie[][] {
  return text
    .split(/\r?\n/)
    .map((line) => readLine(line.trim(), now))
    .filter((cookies) => cookies.length > 0);
}

/**
 * Every cookie the header text holds — empty when none could be read,
 * one for a `Set-Cookie` line or a single pair, several for a `Cookie`
 * header or a run of lines.
 */
export function readCookieHeaders(text: string, now: number = Date.now()): PastedCookie[] {
  return readCookieHeaderLines(text, now).flat();
}
