/**
 * Reading a cookie FILE — pure. The plain-text format command-line
 * clients keep and exchange cookies in, one cookie a line, seven fields
 * parted by tabs:
 *
 *   domain  subdomains  path  secure  expiry  name  value
 *   .openheaders.com  TRUE  /  TRUE  1924992000  session  a81f52ce4b21
 *
 * `subdomains` and `secure` are TRUE or FALSE, `expiry` is Unix seconds
 * with 0 for a session, and a domain written `#HttpOnly_…` marks the
 * cookie HttpOnly. Any other line that starts with `#` is a comment.
 *
 * A line states its whole cookie — the format has a field for every
 * attribute but SameSite, which it cannot say.
 *
 * Tabs do not always survive a copy, so a line parted by other
 * whitespace is read where it still has exactly its seven fields.
 */

import type { PastedCookie, PasteGroups } from './cookie-paste-model';

const HTTP_ONLY_PREFIX = '#HttpOnly_';
const FLAG = /^(?:TRUE|FALSE)$/i;
const SECONDS = /^-?\d+$/;
/** A flag parted from its neighbours — a text without one holds no
 *  line of the format, and is not split to find that out. */
const HOLDS_FLAG = /\s(?:TRUE|FALSE)\s/i;

/** The fields of a line: parted by tabs, the value empty where the last
 *  tab is missing; or parted by any whitespace when that gives seven. */
function splitFields(line: string): string[] | null {
  const tabbed = line.split('\t');
  if (tabbed.length === 6) tabbed.push('');
  if (tabbed.length === 7) return tabbed.map((field) => field.trim());
  const spaced = line.trim().split(/\s+/);
  return spaced.length === 7 ? spaced : null;
}

/** The cookie a line states — `null` when it is no line of the format. */
function readFileLine(line: string): PastedCookie | null {
  const httpOnly = line.startsWith(HTTP_ONLY_PREFIX);
  const fields = splitFields(httpOnly ? line.slice(HTTP_ONLY_PREFIX.length) : line);
  if (fields === null) return null;
  const [domain, subdomains, path, secure, expiry, name, value] = fields;
  if (!FLAG.test(subdomains) || !FLAG.test(secure) || !SECONDS.test(expiry)) return null;
  if (domain === '' || name === '') return null;

  const seconds = Number(expiry);
  return {
    name,
    value,
    stated: {
      domain,
      hostOnly: subdomains.toUpperCase() === 'FALSE',
      path,
      secure: secure.toUpperCase() === 'TRUE',
      httpOnly,
      ...(seconds > 0 ? { expirationDate: seconds } : {}),
    },
    ignored: [],
  };
}

function isComment(line: string): boolean {
  return line.startsWith('#') && !line.startsWith(HTTP_ONLY_PREFIX);
}

/**
 * The cookies a cookie file holds, each a group of its own; a line that
 * is neither a cookie nor a comment is counted as not read. `null` when
 * no line of the text is a cookie of the format — it is not this kind
 * of text.
 */
export function readCookieFile(text: string): PasteGroups | null {
  if (!HOLDS_FLAG.test(text)) return null;
  const groups: PastedCookie[][] = [];
  let unread = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim() === '' ? '' : raw.replace(/^\s+/, '');
    if (line === '' || isComment(line)) continue;
    const cookie = readFileLine(line);
    if (cookie === null) unread++;
    else groups.push([cookie]);
  }
  return groups.length === 0 ? null : { groups, unread };
}
