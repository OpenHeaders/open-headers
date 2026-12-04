/**
 * Reading whatever was pasted into the Add cookie form — pure; the one
 * door the form reads a paste through.
 *
 * A text is ONE kind of thing and is read as that kind alone, the most
 * telling first. What it is told by first is whether it is a DOCUMENT —
 * one value written out from its first character to its last, as a
 * saved file or a copied object is — or running text:
 *
 *  - a document is the cookies it lists, else a cookie header it
 *    carries, else what a console prints for a value. It is never a
 *    command or a statement, whatever its strings say;
 *  - running text is a cookie file, code that writes a cookie, a
 *    request copied as a command, a cookie header carried in code,
 *    what a console prints, and last header text.
 *
 * Nothing is ever run.
 *
 * What a reader made is then held to two rules before it reaches the
 * form.
 *
 * A cookie's name holds no whitespace, quote or bracket. A name that
 * does means the text was not what the reader took it for, so the whole
 * line or statement it came from is refused — its other values are no
 * more to be trusted — and counted as not read.
 *
 * The same cookie stated twice is one cookie. A document that records
 * many requests repeats what each of them sent; a cookie that differs
 * in anything it states is another cookie and is kept.
 */

import { readCookieArchive } from './cookie-paste-archive';
import { readCookieHeaderBlock } from './cookie-paste-block';
import { readCookieCommand } from './cookie-paste-command';
import { readCookieFile } from './cookie-paste-file';
import { readCookieHeaderCode } from './cookie-paste-header-code';
import { type Literal, readWholeValue } from './cookie-paste-literal';
import type { PastedCookie, PasteGroups, PasteReading } from './cookie-paste-model';
import { readPrintedCookies } from './cookie-paste-printed';
import { readCookieStatements } from './cookie-paste-statements';

const NOT_A_NAME = /[\s"'`“”‘’()[\]{}]/;
const NOTHING: PasteGroups = { groups: [], unread: 0 };

function readDocument(document: Literal, text: string, now: number): PasteGroups {
  return (
    readCookieArchive(document, now) ?? readCookieHeaderCode(text, now) ?? readPrintedCookies(text, now) ?? NOTHING
  );
}

function readRunningText(text: string, now: number): PasteGroups {
  return (
    readCookieFile(text) ??
    readCookieStatements(text, now) ??
    readCookieCommand(text, now) ??
    readCookieHeaderCode(text, now) ??
    readPrintedCookies(text, now) ?? { groups: readCookieHeaderBlock(text, now), unread: 0 }
  );
}

/** Everything a pasted cookie states, as one text — two cookies with
 *  the same one are the same cookie. */
function statement(cookie: PastedCookie): string {
  const { name, value, stated } = cookie;
  const attributes =
    stated === undefined
      ? null
      : [
          stated.domain,
          stated.hostOnly,
          stated.path,
          stated.expirationDate,
          stated.httpOnly,
          stated.secure,
          stated.sameSite,
        ];
  return JSON.stringify([name, value, attributes]);
}

function withoutRepeats(cookies: readonly PastedCookie[]): PastedCookie[] {
  const seen = new Set<string>();
  return cookies.filter((cookie) => {
    const stated = statement(cookie);
    if (seen.has(stated)) return false;
    seen.add(stated);
    return true;
  });
}

export function readCookiePaste(text: string, now: number = Date.now()): PasteReading {
  const document = readWholeValue(text);
  const { groups, unread } = document === null ? readRunningText(text, now) : readDocument(document, text, now);
  const read = groups.filter((group) => group.every((cookie) => !NOT_A_NAME.test(cookie.name)));
  return { cookies: withoutRepeats(read.flat()), unread: unread + groups.length - read.length };
}
