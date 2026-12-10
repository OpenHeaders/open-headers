/**
 * Reading the date a `Set-Cookie` line gives its `Expires` — pure, and
 * read the way a browser reads it, which is not the way a general date
 * reader does: the text is cut into tokens at almost any punctuation,
 * and four of them are looked for in whatever order they come —
 *
 *   a month     a word that starts with a month's first three letters
 *   a time      `hh:mm:ss`
 *   a day       the first number of one or two digits
 *   a year      the next number of up to five digits
 *
 * Every other token is passed over: the weekday, and the zone — the
 * date is always taken as UTC, whatever zone it names. A two-digit year
 * is 19xx from 70 and 20xx below. A text that lacks one of the four, or
 * names a date that does not exist, gives no date at all, and the
 * cookie is then a session cookie.
 */

const DELIMITERS = /[\t !"#$%&'()*+,\-./;<=>?@[\\\]^_`{|}~]+/;
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const DIGITS = /^\d+$/;

interface Clock {
  hour: number;
  minute: number;
  second: number;
}

function readClock(token: string): Clock | undefined {
  const parts = token.split(':');
  if (parts.length !== 3 || !parts.every((part) => DIGITS.test(part))) return undefined;
  const [hour, minute, second] = parts.map(Number);
  return { hour, minute, second };
}

function fullYear(year: number): number {
  if (year >= 70 && year <= 99) return year + 1900;
  return year <= 69 ? year + 2000 : year;
}

/** The date in Unix seconds — `undefined` when the text gives none. */
export function parseCookieExpires(text: string): number | undefined {
  let month: number | undefined;
  let clock: Clock | undefined;
  let day: number | undefined;
  let year: number | undefined;

  for (const token of text.split(DELIMITERS)) {
    if (token === '') continue;
    if (!/^\d/.test(token)) {
      if (month === undefined) {
        const word = token.toLowerCase();
        const found = MONTHS.findIndex((name) => word.startsWith(name));
        if (found !== -1) month = found;
      }
    } else if (token.includes(':')) {
      clock ??= readClock(token);
    } else if (day === undefined && token.length <= 2) {
      if (DIGITS.test(token)) day = Number(token);
    } else if (year === undefined && token.length <= 5) {
      if (DIGITS.test(token)) year = Number(token);
    }
  }
  if (month === undefined || clock === undefined || day === undefined || year === undefined) return undefined;
  if (clock.hour > 23 || clock.minute > 59 || clock.second > 59 || day < 1) return undefined;

  const date = new Date(Date.UTC(fullYear(year), month, day, clock.hour, clock.minute, clock.second));
  // A day its month does not have rolls into the next one — no such date.
  if (date.getUTCMonth() !== month || date.getUTCDate() !== day) return undefined;
  return Math.floor(date.getTime() / 1000);
}
