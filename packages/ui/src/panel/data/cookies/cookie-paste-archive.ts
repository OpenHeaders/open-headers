/**
 * Reading the cookies LISTED in a saved document — pure. A browser-
 * automation state, a HAR and a single entry of one are JSON documents
 * that keep cookies in lists under a `cookies` key, at the top or deep
 * inside:
 *
 *   { "cookies": [ { "name": …, "value": …, "domain": … } ], "origins": [] }
 *   { "log": { "entries": [ { "request": { "cookies": [ … ] }, … } ] } }
 *
 * Only what stands under that key is read. Such a document holds other
 * lists of names and values — its headers, its query, a page's stored
 * items — and none of those is a cookie.
 *
 * A list read here says more than the headers beside it: a HAR gives a
 * request's cookies with their attributes, where its `Cookie` header
 * gives names and values alone. So a document with such lists is read
 * as its lists, and its headers are left unread.
 */

import type { Literal } from './cookie-paste-literal';
import type { PastedCookie, PasteGroups } from './cookie-paste-model';
import { isCookieObject, PLAIN_COOKIE_RULES, readCookieObject } from './cookie-paste-object';

/** Every cookie of every `cookies` list in the value, in the order the
 *  document gives them. */
function collect(value: Literal, now: number, into: PasteGroups): void {
  if (value.kind === 'array') {
    for (const item of value.items) collect(item, now, into);
    return;
  }
  if (value.kind !== 'object') return;
  for (const entry of value.entries) {
    if (entry.key.toLowerCase() !== 'cookies' || entry.value.kind !== 'array') {
      collect(entry.value, now, into);
      continue;
    }
    for (const item of entry.value.items) {
      if (item.kind !== 'object' || !isCookieObject(item.entries)) continue;
      const cookie: PastedCookie | null = readCookieObject(item.entries, PLAIN_COOKIE_RULES, now);
      if (cookie === null) into.unread++;
      else into.groups.push([cookie]);
    }
  }
}

/**
 * The cookies a document lists, each a group of its own. `null` when it
 * lists none — it is not this kind of document.
 */
export function readCookieArchive(document: Literal, now: number = Date.now()): PasteGroups | null {
  const listed: PasteGroups = { groups: [], unread: 0 };
  collect(document, now, listed);
  return listed.groups.length === 0 && listed.unread === 0 ? null : listed;
}
