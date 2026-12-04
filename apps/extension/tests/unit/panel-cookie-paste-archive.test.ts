import { readCookieArchive } from '@openheaders/ui/panel/data/cookies/cookie-paste-archive';
import { readWholeValue } from '@openheaders/ui/panel/data/cookies/cookie-paste-literal';
import { describe, expect, it } from 'vitest';

const NOW = Date.UTC(2026, 10, 20, 17, 0, 0);

function archive(text: string) {
  const document = readWholeValue(text);
  if (document === null) throw new Error(`not a document: ${text.slice(0, 80)}`);
  return readCookieArchive(document, NOW);
}

function read(text: string) {
  const reading = archive(text);
  if (reading === null) throw new Error(`lists no cookie: ${text.slice(0, 80)}`);
  return reading;
}

function names(text: string): string[] {
  return read(text).groups.map(([cookie]) => cookie.name);
}

const SID = {
  name: 'sid',
  value: 'abc123',
  path: '/',
  domain: '.openheaders.io',
  expires: '2031-12-18T12:00:00.000Z',
  httpOnly: true,
  secure: true,
  sameSite: 'Lax',
};
const THEME = { name: 'theme', value: 'dark' };

function harEntry(request: object[], response: object[]) {
  return {
    request: {
      method: 'GET',
      url: 'https://openheaders.io/?q=1',
      headers: [
        { name: 'accept', value: '*/*' },
        { name: 'cookie', value: 'sid=abc123; theme=dark' },
      ],
      queryString: [{ name: 'q', value: '1' }],
      cookies: request,
    },
    response: {
      status: 200,
      headers: [{ name: 'set-cookie', value: 'seen=1; Path=/' }],
      cookies: response,
      content: { mimeType: 'text/html', text: '<a href="/?x=1">x</a>' },
    },
  };
}

describe('readCookieArchive — a saved state', () => {
  const state = JSON.stringify({
    cookies: [
      { ...SID, expires: 1924992000.5 },
      { name: 'theme', value: 'dark', domain: 'app.openheaders.io', path: '/', expires: -1, sameSite: 'None' },
    ],
    origins: [{ origin: 'https://openheaders.io', localStorage: [{ name: 'token', value: 'x' }] }],
  });

  it('reads each cookie of its list as the cookie it states', () => {
    const { groups, unread } = read(state);
    expect(unread).toBe(0);
    expect(groups.map(([cookie]) => cookie.stated)).toEqual([
      {
        domain: '.openheaders.io',
        path: '/',
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        expirationDate: 1924992000,
      },
      { domain: 'app.openheaders.io', path: '/', sameSite: 'no_restriction' },
    ]);
  });

  it('never reads the page’s stored items beside the list as cookies', () => {
    expect(names(state)).toEqual(['sid', 'theme']);
  });

  it('reads it spread over lines, and with unquoted keys', () => {
    expect(names(JSON.stringify(JSON.parse(state), null, 2))).toEqual(['sid', 'theme']);
    expect(names("{ cookies: [{ name: 'sid', value: 'abc' }], origins: [] }")).toEqual(['sid']);
  });
});

describe('readCookieArchive — a HAR', () => {
  it('reads the lists of every entry, request and response, and none of the headers or the query', () => {
    const har = JSON.stringify({
      log: { version: '1.2', entries: [harEntry([SID, THEME], [{ name: 'seen', value: '1', path: '/' }])] },
    });
    expect(names(har)).toEqual(['sid', 'theme', 'seen']);
    expect(read(har).groups[0][0].stated?.expirationDate).toBe(Date.UTC(2031, 11, 18, 12) / 1000);
  });

  it('reads a cookie that gives a name and a value alone as just that', () => {
    const [, [theme]] = read(JSON.stringify(harEntry([SID, THEME], []))).groups;
    expect(theme).toEqual({ name: 'theme', value: 'dark', ignored: [] });
  });

  it('reads a single request copied out of one', () => {
    expect(names(JSON.stringify(harEntry([SID], []).request))).toEqual(['sid']);
  });

  it('gives every cookie of every entry — a repeat is the entry’s, not this reader’s, to drop', () => {
    const har = JSON.stringify({ log: { entries: [harEntry([SID], []), harEntry([SID], [])] } });
    expect(names(har)).toEqual(['sid', 'sid']);
  });

  it('counts a listed cookie whose name or value is not written out as not read', () => {
    const reading = read(
      '{"cookies":[{"name":"sid","value":"abc"},{"name":"","value":"x"},{"name":"t","value":null}]}',
    );
    expect(reading.groups.map(([cookie]) => cookie.name)).toEqual(['sid']);
    expect(reading.unread).toBe(2);
  });
});

describe('readCookieArchive — a document that lists no cookie', () => {
  it('is null where every list is empty — the headers are then the other readers’ to read', () => {
    expect(archive(JSON.stringify({ log: { entries: [harEntry([], [])] } }))).toBeNull();
    expect(archive('{"cookies":[],"origins":[]}')).toBeNull();
  });

  it('is null for a list that is not under the key, and for one that holds no cookie', () => {
    expect(archive('[{"name":"sid","value":"abc"}]')).toBeNull();
    expect(archive('{"headers":[{"name":"accept","value":"*/*"}]}')).toBeNull();
    expect(archive('{"cookies":["sid=abc"]}')).toBeNull();
    expect(archive('{"cookies":{"sid":"abc"}}')).toBeNull();
    expect(archive('{"setCookies":[{"name":"sid","value":"abc"}]}')).toBeNull();
  });
});
