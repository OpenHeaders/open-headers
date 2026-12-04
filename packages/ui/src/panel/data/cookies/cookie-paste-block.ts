/**
 * Reading header text AS IT IS COPIED — pure. A copy of a request's or
 * a response's headers is rarely a cookie header alone: it is a block
 * of every header, a trace with a mark before each line, or a grid that
 * puts a header's name on one line and its value on the next.
 *
 * Once any line names a cookie header the text is such a block, and
 * only what stands under a cookie header's name is read: every other
 * line is another header, a status line or a body, and none of them is
 * a cookie. A text that names no cookie header is cookie text itself
 * and is read line by line.
 */

import {
  type CookieHeaderName,
  cookieHeaderName,
  readCookieHeader,
  readCookieHeaderLines,
} from './cookie-paste-header';
import type { PastedCookie } from './cookie-paste-model';

/** The mark a trace puts before a line it sent or received. */
const LINE_MARK = /^[<>]\s+/;
/** A cookie header's name, alone on its line or with its value after it. */
const NAMED_LINE = /^(set-cookie|cookie)\s*(?:[:\t]\s*(.*))?$/i;

interface BlockLine {
  /** The cookie header the line names, `null` when it names none. */
  name: CookieHeaderName | null;
  /** What follows the name — or the whole line where it names none. */
  value: string;
}

function readBlockLine(raw: string): BlockLine {
  const line = raw.trim().replace(LINE_MARK, '');
  const named = NAMED_LINE.exec(line);
  return named === null
    ? { name: null, value: line }
    : { name: cookieHeaderName(named[1]), value: named[2]?.trim() ?? '' };
}

/**
 * The cookies header text holds, in the groups they are trusted by.
 * A name alone on its line gives it to the next line that holds
 * anything.
 */
export function readCookieHeaderBlock(text: string, now: number = Date.now()): PastedCookie[][] {
  const lines = text.split(/\r?\n/).map(readBlockLine);
  if (lines.every((line) => line.name === null)) return readCookieHeaderLines(text, now);

  const groups: PastedCookie[][] = [];
  let awaiting: CookieHeaderName | null = null;
  for (const { name, value } of lines) {
    if (value === '') {
      awaiting = name ?? awaiting;
      continue;
    }
    const header = name ?? awaiting;
    awaiting = null;
    if (header !== null) groups.push(...readCookieHeader(header, value, now));
  }
  return groups;
}
