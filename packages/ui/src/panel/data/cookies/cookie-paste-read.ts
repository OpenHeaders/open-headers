/**
 * Reading whatever was pasted into the Add cookie form — pure; the one
 * door the form reads a paste through.
 *
 * A text is ONE kind of thing and is read as that kind alone, the most
 * telling first: code that writes a cookie, then what a console prints,
 * then header text. Nothing is ever run.
 *
 * What a reader made is then held to one rule before it reaches the
 * form: a cookie's name holds no whitespace, quote or bracket. A name
 * that does means the text was not what the reader took it for, so the
 * whole line or statement it came from is refused — its other values
 * are no more to be trusted — and counted as not read.
 */

import { readCookieHeaderLines } from './cookie-paste-header';
import type { PasteGroups, PasteReading } from './cookie-paste-model';
import { readPrintedCookies } from './cookie-paste-printed';
import { readCookieStatements } from './cookie-paste-statements';

const NOT_A_NAME = /[\s"'`“”‘’()[\]{}]/;

function readGroups(text: string, now: number): PasteGroups {
  return (
    readCookieStatements(text, now) ??
    readPrintedCookies(text, now) ?? { groups: readCookieHeaderLines(text, now), unread: 0 }
  );
}

export function readCookiePaste(text: string, now: number = Date.now()): PasteReading {
  const { groups, unread } = readGroups(text, now);
  const read = groups.filter((group) => group.every((cookie) => !NOT_A_NAME.test(cookie.name)));
  return { cookies: read.flat(), unread: unread + groups.length - read.length };
}
