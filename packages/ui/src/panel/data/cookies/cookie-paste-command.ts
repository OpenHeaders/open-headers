/**
 * Reading a request copied as a COMMAND — pure, and never run: the
 * command's words are read for the cookies it would send.
 *
 * Two commands carry cookies. `curl` names them in a header (`-H`,
 * `--header`) or as cookie data (`-b`, `--cookie`); every other flag,
 * the address and the other headers are not cookies and are passed
 * over. A PowerShell copy builds each cookie as an object,
 * `System.Net.Cookie("name", "value", …)`.
 *
 * Both state what a request SENDS — names and values, as a `Cookie`
 * header does — so neither says anything of a cookie's attributes.
 */

import { cookieHeaderName, readCookieHeader } from './cookie-paste-header';
import type { PastedCookie, PasteGroups } from './cookie-paste-model';
import { readShellWords } from './cookie-paste-shell';

/** The program's word: `curl`, by any path, with or without `.exe`. */
const CURL = /(?:^|[\\/])curl(?:\.exe)?$/i;
/** Where a `curl` command starts: at the head of a line or after what
 *  chains two commands, past a prompt, the words that wrap a command
 *  and the variables set for it — never in the middle of a sentence. */
const CURL_START =
  /(^|[\n;|&(])[ \t]*(?:[$%>#][ \t]+)?(?:(?:sudo|time|command|exec|env|[A-Za-z_]\w*=\S*)[ \t]+)*(?:[^\s'"]*[\\/])?curl(?:\.exe)?(?=\s|$)/i;
const HEADER_FLAG = /^(?:--header|-H)$/;
const COOKIE_FLAG = /^(?:--cookie|-b)$/;
/** A short flag with its value written against it. */
const ATTACHED = /^-([Hb])(.+)$/;
const COOKIE_OBJECT = /System\.Net\.Cookie\s*\(/gi;

/** The cookies a header argument holds — none unless it is a cookie header. */
function readHeaderArgument(header: string, now: number): PastedCookie[][] {
  const colon = header.indexOf(':');
  const name = colon === -1 ? null : cookieHeaderName(header.slice(0, colon));
  return name === null ? [] : readCookieHeader(name, header.slice(colon + 1).trim(), now);
}

/** The cookies a `curl` command sends. `null` when the words hold no
 *  such command. Cookie data that is no `name=value` names a file,
 *  which cannot be read from here. */
function readCurl(words: readonly string[], now: number): PasteGroups | null {
  const start = words.findIndex((word) => CURL.test(word));
  if (start === -1) return null;

  const groups: PastedCookie[][] = [];
  let unread = 0;
  const take = (flag: 'header' | 'cookie', value: string | undefined): void => {
    if (value === undefined) return;
    if (flag === 'header') groups.push(...readHeaderArgument(value, now));
    else if (value.includes('=')) groups.push(...readCookieHeader('cookie', value, now));
    else unread++;
  };
  for (let i = start + 1; i < words.length; i++) {
    const word = words[i];
    const attached = ATTACHED.exec(word);
    if (attached !== null) take(attached[1] === 'H' ? 'header' : 'cookie', attached[2]);
    else if (HEADER_FLAG.test(word)) take('header', words[++i]);
    else if (COOKIE_FLAG.test(word)) take('cookie', words[++i]);
  }
  return { groups, unread };
}

/** The PowerShell string that opens at `at` — a backtick escapes inside
 *  `"…"`, a doubled quote stands for one — and the index past it. */
function readPowerShellString(text: string, at: number): { value: string; end: number } | null {
  const quote = text[at];
  if (quote !== '"' && quote !== "'") return null;
  let value = '';
  let i = at + 1;
  while (i < text.length) {
    const char = text[i];
    if (char === quote && text[i + 1] === quote) {
      value += quote;
      i += 2;
    } else if (char === quote) {
      return { value, end: i + 1 };
    } else if (char === '`' && quote === '"' && i + 1 < text.length) {
      value += text[i + 1];
      i += 2;
    } else {
      value += char;
      i++;
    }
  }
  return null;
}

/** The first two arguments of a call, read from just past its `(` —
 *  `null` unless both are written out as strings. */
function readNameAndValue(text: string, at: number): PastedCookie | null {
  const strings: string[] = [];
  let i = at;
  while (strings.length < 2) {
    while (/\s/.test(text[i] ?? '')) i++;
    const string = readPowerShellString(text, i);
    if (string === null) return null;
    strings.push(string.value);
    i = string.end;
    while (/\s/.test(text[i] ?? '')) i++;
    if (text[i] === ',') i++;
    else if (text[i] !== ')') return null;
  }
  const [name, value] = strings;
  return name.trim() === '' ? null : { name: name.trim(), value, ignored: [] };
}

/** The cookies a PowerShell copy builds as objects. `null` when the
 *  text builds none. */
function readCookieObjects(text: string): PasteGroups | null {
  const groups: PastedCookie[][] = [];
  let unread = 0;
  let found = false;
  for (const call of text.matchAll(COOKIE_OBJECT)) {
    found = true;
    const cookie = readNameAndValue(text, call.index + call[0].length);
    if (cookie === null) unread++;
    else groups.push([cookie]);
  }
  return found ? { groups, unread } : null;
}

/**
 * The cookies a copied command sends, one group per header or object.
 * `null` when the text is no such command — it is not this kind of
 * text.
 */
export function readCookieCommand(text: string, now: number = Date.now()): PasteGroups | null {
  const objects = readCookieObjects(text);
  const start = CURL_START.exec(text);
  const curl = start === null ? null : readCurl(readShellWords(text.slice(start.index + start[1].length)), now);
  if (objects === null || curl === null) return objects ?? curl;
  return { groups: [...curl.groups, ...objects.groups], unread: curl.unread + objects.unread };
}
