import type { InspectorHarEntry } from '@openheaders/core/types';
import { enrichCookies, parseSetCookieLine } from '@openheaders/ui/panel/data/cookies/cookie-enrich';
import { parseCookieExpires } from '@openheaders/ui/panel/data/cookies/cookie-expires';
import { cookieEditKey } from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import type { JarCookie } from '@openheaders/ui/panel/host-cookie-jar';
import { describe, expect, it } from 'vitest';

const NOW = Date.UTC(2026, 11, 10);
const NOW_SECONDS = Math.floor(NOW / 1000);

function utc(year: number, month: number, day: number, hour = 0, minute = 0, second = 0): number {
  return Math.floor(Date.UTC(year, month - 1, day, hour, minute, second) / 1000);
}

describe('parseCookieExpires — the date as a browser reads it', () => {
  it('reads the usual shapes of an Expires date', () => {
    expect(parseCookieExpires('Mon, 04 Jan 2027 18:00:00 GMT')).toBe(utc(2027, 1, 4, 18));
    expect(parseCookieExpires('Sat, 15-Apr-17 21:01:22 GMT')).toBe(utc(2017, 4, 15, 21, 1, 22));
    expect(parseCookieExpires('Thu, 18 Dec 2013 12:00:00 UTC')).toBe(utc(2013, 12, 18, 12));
    expect(parseCookieExpires('January 4 2027 18:00:00')).toBe(utc(2027, 1, 4, 18));
  });

  it('takes every date as UTC, whatever zone it names', () => {
    expect(parseCookieExpires('Mon, 04 Jan 2027 18:00:00 PST')).toBe(utc(2027, 1, 4, 18));
  });

  it('reads a two-digit year as 19xx from 70 and 20xx below', () => {
    expect(parseCookieExpires('01 Jan 70 00:00:00')).toBe(0);
    expect(parseCookieExpires('01 Jan 69 00:00:00')).toBe(utc(2069, 1, 1));
  });

  it('gives no date where a part is missing or the date does not exist', () => {
    expect(parseCookieExpires('2027-01-04T18:00:00Z')).toBeUndefined();
    expect(parseCookieExpires('04 Jan 2027')).toBeUndefined();
    expect(parseCookieExpires('30 Feb 2027 10:00:00')).toBeUndefined();
    expect(parseCookieExpires('04 Jan 2027 25:00:00')).toBeUndefined();
    expect(parseCookieExpires('soon')).toBeUndefined();
  });
});

describe('parseSetCookieLine — Max-Age and Expires as a browser takes them', () => {
  it('lets Max-Age win wherever it stands beside Expires', () => {
    const past = 'Expires=Wed, 01 Jan 2020 00:00:00 GMT';
    expect(parseSetCookieLine(`s=1; ${past}; Max-Age=120`, NOW)?.expirationDate).toBe(NOW_SECONDS + 120);
    expect(parseSetCookieLine(`s=1; Max-Age=120; ${past}`, NOW)?.expirationDate).toBe(NOW_SECONDS + 120);
  });

  it('takes a Max-Age that is no whole number as no Max-Age at all', () => {
    const line = (maxAge: string) => parseSetCookieLine(`s=1; Max-Age=${maxAge}; Expires=04 Jan 2027 18:00:00`, NOW);
    expect(line('1e3')?.expirationDate).toBe(utc(2027, 1, 4, 18));
    expect(line('')?.expirationDate).toBe(utc(2027, 1, 4, 18));
    expect(line('12.5')?.maxAge).toBeUndefined();
    expect(line('-1')?.expirationDate).toBe(NOW_SECONDS - 1);
  });

  it('keeps a cookie whose only expiry cannot be read a session cookie', () => {
    const row = parseSetCookieLine('s=1; Expires=2027-01-04T18:00:00Z', NOW);
    expect(row?.expirationDate).toBeUndefined();
    expect(row?.session).toBe(true);
    expect(parseSetCookieLine('s=1; Max-Age=abc', NOW)?.session).toBe(true);
  });
});

describe('enrichCookies — a cookie saved from the panel beside a request made before it', () => {
  const har = { request: { cookies: [] }, response: { headers: [] } } as unknown as InspectorHarEntry;
  const added: JarCookie = {
    name: 'added',
    value: '1',
    domain: 'openheaders.io',
    path: '/',
    hostOnly: true,
    httpOnly: false,
    secure: true,
    session: true,
  };
  const other: JarCookie = { ...added, name: 'other' };
  const url = 'https://openheaders.io/';

  it('lists it with "Show filtered-out request cookies" off, and no other jar cookie', () => {
    const { request } = enrichCookies({
      url,
      har,
      jar: [added, other],
      showFilteredOut: false,
      editedKeys: new Set([cookieEditKey(added.name, added.domain, added.path)]),
      now: NOW,
    });
    expect(request.map((row) => row.name)).toEqual(['added']);
    expect(request[0]).toMatchObject({ attribution: 'filtered-out', edited: true });
  });

  it('lists nothing the request did not carry where nothing was saved from the panel', () => {
    const { request } = enrichCookies({ url, har, jar: [added, other], showFilteredOut: false, now: NOW });
    expect(request).toEqual([]);
  });
});
