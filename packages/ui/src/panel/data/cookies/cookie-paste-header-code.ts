/**
 * Reading a cookie HEADER AS CODE CARRIES IT — pure, and never run.
 *
 * Code that sends or answers a request names a header and gives its
 * value side by side, and the same few shapes serve every language:
 *
 *   an entry        "cookie": "a=1; b=2"      { Cookie: 'a=1' }
 *   an assignment   "cookie"="a=1; b=2"
 *   two arguments   setHeader("Set-Cookie", "a=1; Path=/")
 *   a record        { "name": "cookie", "value": "a=1; b=2" }
 *
 * So the text is searched for a cookie header's NAME — a string, or the
 * bare word before a colon — and what stands for its value is read as
 * that header: a string, or a list of strings for a header that
 * repeats. A value that is not written out is counted as not read —
 * under a quoted name only: after the bare word, unquoted text is what
 * a header line itself looks like, and that is not code.
 *
 * A name whose neighbour holds no cookie is no header at all (a list of
 * header names, a cookie that happens to be called "cookie"), so it
 * claims nothing and the text is left to the other readers.
 */

import { type CookieHeaderName, cookieHeaderName, readCookieHeader } from './cookie-paste-header';
import { isQuote, type Literal, readLiteral, readString, skipQuoted } from './cookie-paste-literal';
import type { PastedCookie, PasteGroups } from './cookie-paste-model';

/** The bare word a header can be written as, as an object's key. */
const BARE_NAME = /cookie(?![\w$-])/iy;
/** A text that never says the word names no cookie header, and is not
 *  walked to find that out. */
const HOLDS_NAME = /cookie/i;
const WORD_CHAR = /[\w$]/;
/** What can stand between a name and its value, by how the name is written. */
const SEPARATORS = { quoted: ':=,', bare: ':' } as const;
type NameForm = keyof typeof SEPARATORS;
/** The key a record gives its header's value under. */
const RECORD_VALUE_KEY = /\s*(?:(["'])value\1|value)\s*:/iy;

interface Found {
  groups: PastedCookie[][];
  unread: number;
  /** Where the text goes on. */
  end: number;
}

function skipSpace(text: string, at: number): number {
  let i = at;
  while (i < text.length && /\s/.test(text[i])) i++;
  return i;
}

/** The index a value starts at, past the separator that follows a
 *  name — `null` when no separator of that form of name does. */
function valueStart(text: string, at: number, form: NameForm): number | null {
  const separator = skipSpace(text, at);
  const char = text[separator];
  if (char === undefined || !SEPARATORS[form].includes(char)) return null;
  if (char === '=' && text[separator + 1] === '=') return null;
  if (char !== ',') return separator + 1;
  RECORD_VALUE_KEY.lastIndex = separator + 1;
  return RECORD_VALUE_KEY.test(text) ? RECORD_VALUE_KEY.lastIndex : separator + 1;
}

/** The header values a literal gives: itself, or each string of a list
 *  — `null` when it is neither. */
function headerValues(value: Literal): string[] | null {
  if (value.kind === 'string') return [value.value];
  if (value.kind !== 'array') return null;
  return value.items.every((item) => item.kind === 'string') ? value.items.map((item) => item.value) : null;
}

/** The header whose name ends at `at`, read from what stands for its
 *  value — `null` when nothing there makes it a header. */
function readNamedValue(text: string, name: CookieHeaderName, at: number, form: NameForm, now: number): Found | null {
  const start = valueStart(text, at, form);
  const value = start === null ? null : readLiteral(text, start);
  if (value === null) return null;
  const values = headerValues(value.value);
  if (values === null) {
    const notWrittenOut = form === 'quoted' && value.value.kind === 'expression';
    return notWrittenOut ? { groups: [], unread: 1, end: value.end } : null;
  }
  const groups = values.flatMap((one) => readCookieHeader(name, one, now));
  return groups.length === 0 ? null : { groups, unread: 0, end: value.end };
}

/** The header named at `at`, by a string or by the bare word. */
function readHeaderAt(text: string, at: number, now: number): Found | null {
  if (isQuote(text[at])) {
    const quoted = readString(text, at);
    const name = quoted === null ? null : cookieHeaderName(quoted.value);
    return quoted === null || name === null ? null : readNamedValue(text, name, quoted.end, 'quoted', now);
  }
  BARE_NAME.lastIndex = at;
  return BARE_NAME.test(text) ? readNamedValue(text, 'cookie', BARE_NAME.lastIndex, 'bare', now) : null;
}

/**
 * The cookies of every header the code carries, in the groups they are
 * trusted by. `null` when the text carries none — it is not this kind
 * of text.
 */
export function readCookieHeaderCode(text: string, now: number = Date.now()): PasteGroups | null {
  if (!HOLDS_NAME.test(text)) return null;
  const groups: PastedCookie[][] = [];
  let unread = 0;
  let found = false;
  let i = 0;
  while (i < text.length) {
    const char = text[i];
    const startsWord = WORD_CHAR.test(char) && (i === 0 || !/[\w$.-]/.test(text[i - 1]));
    const header = isQuote(char) || startsWord ? readHeaderAt(text, i, now) : null;
    if (header !== null) {
      found = true;
      groups.push(...header.groups);
      unread += header.unread;
      i = header.end;
    } else if (isQuote(char)) {
      i = skipQuoted(text, i) ?? i + 1;
    } else if (WORD_CHAR.test(char)) {
      while (i < text.length && WORD_CHAR.test(text[i])) i++;
    } else {
      i++;
    }
  }
  return found ? { groups, unread } : null;
}
