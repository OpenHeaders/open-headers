/**
 * Reading the code a person runs in a console to WRITE a cookie — pure,
 * and never run: the statements are found in the text and their literal
 * arguments read.
 *
 * Three statements write a cookie: an assignment to `document.cookie`,
 * `cookieStore.set(…)` and an extension's `cookies.set(…)`. Each is
 * read as the browser would take it — an assignment's text is ONE
 * cookie and its attributes, never several cookies — and one whose
 * cookie is not written out (a variable, a call, a template that
 * interpolates) is counted as not read instead of half-read.
 *
 * A text that holds such a statement is read as its statements alone:
 * the comments, the other code and the result a console echoed beneath
 * are not cookies.
 */

import { readSetCookieText } from './cookie-paste-header';
import {
  isQuote,
  type Literal,
  type Read,
  readArguments,
  readLiteral,
  skipBlank,
  skipQuoted,
} from './cookie-paste-literal';
import type { PastedCookie, PasteGroups } from './cookie-paste-model';
import { COOKIE_STORE_RULES, PLAIN_COOKIE_RULES, readCookieObject } from './cookie-paste-object';

interface Statement {
  /** Matches the statement up to where its cookie is written. */
  head: RegExp;
  /** The cookie written from `at` on — `null` when it is not written
   *  out — and where the text goes on. */
  read: (text: string, at: number, now: number) => Read<PastedCookie | null>;
}

/** What every statement that writes a cookie holds — a text without
 *  it holds none, and is not walked to find that out. */
const HOLDS_STATEMENT = /document\s*\.\s*cookie|cookieStore\s*\.\s*set|cookies\s*\.\s*set/;
const WORD_CHAR = /[\w$]/;
const LINE_BREAK = /[\r\n]/;

function readAssignment(text: string, at: number, now: number): Read<PastedCookie | null> {
  const right = readLiteral(text, at);
  if (right === null) return { value: null, end: at };
  const written = right.value.kind === 'string' && !LINE_BREAK.test(right.value.value) ? right.value.value : null;
  return { value: written === null ? null : readSetCookieText(written, now), end: right.end };
}

function readStoreSet(text: string, at: number, now: number): Read<PastedCookie | null> {
  const call = readArguments(text, at);
  if (call === null) return { value: null, end: at };
  const [first, second] = call.value;
  const named = (key: string, value: Literal) => ({ key, value, source: key });
  const entries =
    first?.kind === 'object'
      ? first.entries
      : first !== undefined && second !== undefined
        ? [named('name', first), named('value', second)]
        : null;
  return { value: entries === null ? null : readCookieObject(entries, COOKIE_STORE_RULES, now), end: call.end };
}

function readExtensionSet(text: string, at: number, now: number): Read<PastedCookie | null> {
  const call = readArguments(text, at);
  if (call === null) return { value: null, end: at };
  const [details] = call.value;
  return {
    value: details?.kind === 'object' ? readCookieObject(details.entries, PLAIN_COOKIE_RULES, now) : null,
    end: call.end,
  };
}

const STATEMENTS: readonly Statement[] = [
  { head: /document\s*\.\s*cookie\s*\+?=(?!=)\s*/y, read: readAssignment },
  { head: /cookieStore\s*\.\s*set\s*\(/y, read: readStoreSet },
  { head: /(?:chrome|browser)\s*\.\s*cookies\s*\.\s*set\s*\(/y, read: readExtensionSet },
];

/** The statement whose head starts at `at`, and the index past the head. */
function statementAt(text: string, at: number): Read<Statement> | null {
  for (const statement of STATEMENTS) {
    statement.head.lastIndex = at;
    if (statement.head.test(text)) return { value: statement, end: statement.head.lastIndex };
  }
  return null;
}

/**
 * The cookies the text's statements write, one group per statement.
 * `null` when it holds no statement that writes a cookie — it is not
 * this kind of text.
 */
export function readCookieStatements(text: string, now: number = Date.now()): PasteGroups | null {
  if (!HOLDS_STATEMENT.test(text)) return null;
  const groups: PastedCookie[][] = [];
  let unread = 0;
  let found = false;
  let i = 0;
  while (i < text.length) {
    const blank = skipBlank(text, i);
    if (blank > i) {
      i = blank;
      continue;
    }
    const char = text[i];
    if (isQuote(char)) {
      i = skipQuoted(text, i) ?? i + 1;
      continue;
    }
    if (!WORD_CHAR.test(char)) {
      i++;
      continue;
    }
    const statement = statementAt(text, i);
    if (statement === null) {
      while (i < text.length && WORD_CHAR.test(text[i])) i++;
      continue;
    }
    found = true;
    const written = statement.value.read(text, statement.end, now);
    if (written.value === null) unread++;
    else groups.push([written.value]);
    i = Math.max(written.end, statement.end);
  }
  return found ? { groups, unread } : null;
}
