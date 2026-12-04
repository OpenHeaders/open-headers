/**
 * Reading what a console PRINTS for cookies it was asked for — pure.
 *
 * A console shows a string in quotes, an array with its count in front
 * and an object with unquoted keys, and a copy of its output can carry
 * the line that was typed and the marks beside each line. With those
 * taken off, four shapes hold cookies: the `document.cookie` string, a
 * list of `name=value` strings, an object of names to values, and a
 * cookie object or a list of them — printed, or copied as JSON.
 *
 * A wrapping quote comes off only where the string that opens a line
 * closes it: `sid="abc"` is a cookie whose value is quoted.
 */

import { readCookieHeaderLines } from './cookie-paste-header';
import { type Literal, type LiteralEntry, readLiteral, readString, skipBlank } from './cookie-paste-literal';
import type { PastedCookie, PasteGroups } from './cookie-paste-model';
import { isCookieObject, PLAIN_COOKIE_RULES, readCookieObject } from './cookie-paste-object';

/** The mark a console puts before what was typed and what came back. */
const LINE_MARK = /^[<>]\s+/;
/** The line that asked for the cookies, echoed above the answer. */
const ECHOED_READ = /^(?:\w+\s*\.\s*)?document\s*\.\s*cookie\s*;?$/;
/** The count a console prints before an array. */
const ARRAY_COUNT = /^\(\d+\)\s*/;

function shownLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim().replace(LINE_MARK, ''))
    .filter((line) => line !== '' && !ECHOED_READ.test(line));
}

/** The array or object the whole text is, when it is one as written. */
function readWholeValue(text: string): Literal | null {
  const at = ARRAY_COUNT.exec(text)?.[0].length ?? 0;
  if (text[at] !== '[' && text[at] !== '{') return null;
  const read = readLiteral(text, at);
  if (read === null || read.value.kind === 'expression') return null;
  const end = skipBlank(text, read.end);
  const over = text[end] === ';' ? skipBlank(text, end + 1) : end;
  return over === text.length ? read.value : null;
}

/** The cookies of an object of names to values — `null` unless every
 *  one of its values is a text. An object with a `name` is not such a
 *  map: it is a cookie whose value is missing, never a cookie called
 *  "name". */
function readNameValueMap(entries: readonly LiteralEntry[]): PastedCookie[] | null {
  const cookies: PastedCookie[] = [];
  for (const { key, value } of entries) {
    if (value.kind !== 'string' || key.toLowerCase() === 'name') return null;
    cookies.push({ name: key, value: value.value, ignored: [] });
  }
  return cookies.length === 0 ? null : cookies;
}

function readObject(entries: readonly LiteralEntry[], now: number): PasteGroups {
  const cookies = isCookieObject(entries)
    ? [readCookieObject(entries, PLAIN_COOKIE_RULES, now)]
    : (readNameValueMap(entries) ?? [null]);
  const read = cookies.filter((cookie) => cookie !== null);
  return { groups: read.map((cookie) => [cookie]), unread: cookies.length - read.length };
}

/** One printed thing: an object, or a string of header text. */
function readItem(item: Literal, now: number): PasteGroups {
  if (item.kind === 'object') return readObject(item.entries, now);
  const groups = item.kind === 'string' ? readCookieHeaderLines(item.value, now) : [];
  return { groups, unread: groups.length === 0 ? 1 : 0 };
}

function readValue(value: Literal, now: number): PasteGroups {
  if (value.kind !== 'array') return readItem(value, now);
  const items = value.items.map((item) => readItem(item, now));
  return {
    groups: items.flatMap((item) => item.groups),
    unread: items.reduce((count, item) => count + item.unread, 0),
  };
}

/** The text a line's string holds, when the line is that string alone. */
function unquoteLine(line: string): string | null {
  const string = readString(line, 0);
  if (string === null) return null;
  const rest = line.slice(string.end).trim();
  return rest === '' || rest === ';' ? string.value : null;
}

/**
 * The cookies a console's output holds. `null` when the text is neither
 * a printed array or object nor carries a printed string — it is not
 * this kind of text.
 */
export function readPrintedCookies(text: string, now: number = Date.now()): PasteGroups | null {
  const lines = shownLines(text);
  const value = readWholeValue(lines.join('\n'));
  if (value !== null) return readValue(value, now);

  const unquoted = lines.map(unquoteLine);
  if (unquoted.every((line) => line === null)) return null;
  return { groups: lines.flatMap((line, i) => readCookieHeaderLines(unquoted[i] ?? line, now)), unread: 0 };
}
