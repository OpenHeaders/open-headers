import type { PastedCookie } from '@openheaders/ui/panel/data/cookies/cookie-paste-model';
import { readCookieStatements } from '@openheaders/ui/panel/data/cookies/cookie-paste-statements';
import { describe, expect, it } from 'vitest';

const NOW = Date.UTC(2026, 10, 20, 17, 0, 0);
// biome-ignore lint/suspicious/noTemplateCurlyInString: pasted code that interpolates, read as text
const INTERPOLATING = '`sid=${token}; path=/`';

function read(code: string) {
  const reading = readCookieStatements(code, NOW);
  if (reading === null) throw new Error(`no statement found in: ${code}`);
  return reading;
}

function readOne(code: string): PastedCookie {
  const { groups, unread } = read(code);
  expect(unread).toBe(0);
  expect(groups).toHaveLength(1);
  expect(groups[0]).toHaveLength(1);
  return groups[0][0];
}

function names(code: string): string[] {
  return read(code).groups.map(([cookie]) => cookie.name);
}

describe('readCookieStatements — an assignment to document.cookie', () => {
  it('reads its text as one cookie and the attributes it states', () => {
    const pasted = readOne('document.cookie = "theme=dark; path=/account; max-age=3600; SameSite=Lax"');
    expect(pasted.name).toBe('theme');
    expect(pasted.value).toBe('dark');
    expect(pasted.stated).toMatchObject({ path: '/account', sameSite: 'lax', expirationDate: NOW / 1000 + 3600 });
    expect(pasted.ignored).toEqual([]);
  });

  it('states the whole cookie even for a lone pair', () => {
    expect(readOne('document.cookie = "a=1"').stated).toBeDefined();
  });

  it('never reads a second pair as a second cookie — the browser drops it, so it is left unapplied', () => {
    const pasted = readOne('document.cookie = "a=1; b=2"');
    expect(pasted).toMatchObject({ name: 'a', value: '1', ignored: ['b=2'] });
  });

  it('reads it in any quote, with or without spaces or a semicolon, and behind any object', () => {
    expect(readOne("document.cookie='a=1';").name).toBe('a');
    expect(readOne('document.cookie = `a=1; Secure`').stated?.secure).toBe(true);
    expect(readOne('document.cookie = “a=1; path=/”').stated?.path).toBe('/');
    expect(readOne('window.document.cookie="a=1;path=/;secure"').stated).toMatchObject({ path: '/', secure: true });
    expect(readOne('frame.contentWindow.document . cookie = "a=1"').name).toBe('a');
    expect(readOne('document.cookie += "a=1"').name).toBe('a');
    expect(readOne('javascript:void(document.cookie="a=1")').name).toBe('a');
  });

  it('undoes the escapes of the string and keeps the value as the cookie holds it', () => {
    expect(readOne('document.cookie = "prefs={\\"t\\":1}; path=/"').value).toBe('{"t":1}');
    expect(readOne('document.cookie = "tz=Europe%2FMadrid"').value).toBe('Europe%2FMadrid');
    expect(readOne('document.cookie = "a\\u003d1"').name).toBe('a');
  });

  it('joins string literals a + joins', () => {
    expect(readOne('document.cookie = "a=1" +\n  "; path=/account"').stated?.path).toBe('/account');
  });

  it('reads an expiry date and its comma', () => {
    const pasted = readOne('document.cookie = "a=1; expires=Thu, 18 Dec 2031 12:00:00 UTC; path=/" // dev only');
    expect(pasted.stated?.expirationDate).toBe(Date.UTC(2031, 11, 18, 12) / 1000);
    expect(pasted.stated?.path).toBe('/');
  });

  it('reads the idiom that deletes a cookie as a cookie already past', () => {
    const pasted = readOne('document.cookie = "a=; expires=Thu, 01 Jan 1970 00:00:00 GMT"');
    expect(pasted.value).toBe('');
    expect(pasted.stated?.expirationDate).toBe(0);
  });

  it('counts a cookie that is not written out as not read, never half-read', () => {
    expect(read('document.cookie = "a=" + encodeURIComponent(token) + "; path=/"')).toEqual({ groups: [], unread: 1 });
    expect(read(`document.cookie = ${INTERPOLATING}`)).toEqual({ groups: [], unread: 1 });
    expect(read('document.cookie = token')).toEqual({ groups: [], unread: 1 });
    expect(read('document.cookie = ["a=1"]')).toEqual({ groups: [], unread: 1 });
    expect(read('document.cookie = "never closed')).toEqual({ groups: [], unread: 1 });
    expect(read('document.cookie =')).toEqual({ groups: [], unread: 1 });
  });

  it('counts a text that names no cookie as not read', () => {
    expect(read('document.cookie = "x"')).toEqual({ groups: [], unread: 1 });
    expect(read('document.cookie = ""')).toEqual({ groups: [], unread: 1 });
    expect(read('document.cookie = "=value"')).toEqual({ groups: [], unread: 1 });
    expect(read('document.cookie = "a=1\\nb=2"')).toEqual({ groups: [], unread: 1 });
  });
});

describe('readCookieStatements — cookieStore.set', () => {
  it('reads a name and a value as the cookie the call sets: path /, SameSite Strict, Secure', () => {
    expect(readOne('await cookieStore.set("sid", "abc123")')).toEqual({
      name: 'sid',
      value: 'abc123',
      stated: { path: '/', sameSite: 'strict', secure: true },
      ignored: [],
    });
  });

  it('reads an object, its expiry in milliseconds', () => {
    const pasted = readOne(
      "window.cookieStore.set({ name: 'sid', value: 'abc123', expires: 1924992000000, sameSite: 'lax', domain: 'openheaders.io' });",
    );
    expect(pasted.stated).toEqual({
      domain: 'openheaders.io',
      path: '/',
      sameSite: 'lax',
      secure: true,
      expirationDate: 1924992000,
    });
  });

  it('hands back an expiry written as code and a partition, and still reads the cookie', () => {
    const pasted = readOne(
      "cookieStore.set({ name: 'sid', value: 'abc', expires: Date.now() + 864e5, partitioned: true })",
    );
    expect(pasted.name).toBe('sid');
    expect(pasted.stated?.expirationDate).toBeUndefined();
    expect(pasted.ignored).toEqual(['partitioned: true', 'expires: Date.now() + 864e5']);
  });

  it('counts a call whose name or value is not written out as not read', () => {
    expect(read('cookieStore.set({ name, value })')).toEqual({ groups: [], unread: 1 });
    expect(read('cookieStore.set(name, "abc")')).toEqual({ groups: [], unread: 1 });
    expect(read('cookieStore.set("sid")')).toEqual({ groups: [], unread: 1 });
    expect(read('cookieStore.set(options)')).toEqual({ groups: [], unread: 1 });
    expect(read('cookieStore.set("sid", "abc"')).toEqual({ groups: [], unread: 1 });
  });
});

describe("readCookieStatements — an extension's cookies.set", () => {
  it('reads the cookie from its details, its expiry in seconds and its host from the address', () => {
    const pasted = readOne(
      'chrome.cookies.set({ url: "https://openheaders.io/account", name: "sid", value: "a=b", expirationDate: 1924992000 })',
    );
    expect(pasted).toEqual({
      name: 'sid',
      value: 'a=b',
      stated: { domain: 'openheaders.io', hostOnly: true, path: '/account', expirationDate: 1924992000 },
      ignored: [],
    });
  });

  it('reads the other namespace, and passes over a callback', () => {
    const pasted = readOne(
      'browser.cookies.set({ url: "https://openheaders.io", name: "sid", value: "x", sameSite: "no_restriction", secure: true }, () => {})',
    );
    expect(pasted.stated).toMatchObject({ sameSite: 'no_restriction', secure: true, hostOnly: true });
  });

  it('counts details that are not written out as not read', () => {
    expect(read('chrome.cookies.set(details)')).toEqual({ groups: [], unread: 1 });
    expect(read('chrome.cookies.set({ url, name: "sid", value })')).toEqual({ groups: [], unread: 1 });
  });
});

describe('readCookieStatements — a text of several things', () => {
  it('reads every statement, on one line or on several', () => {
    expect(names('document.cookie = "a=1"; document.cookie = "b=2; path=/";')).toEqual(['a', 'b']);
    expect(names('document.cookie = "a=1; path=/"\ndocument.cookie = "b=2; path=/"')).toEqual(['a', 'b']);
    expect(
      names('document.cookie = "a=1"\ncookieStore.set("b", "2")\nchrome.cookies.set({ name: "c", value: "3" })'),
    ).toEqual(['a', 'b', 'c']);
  });

  it('reads the statements it can and counts the ones it cannot', () => {
    const reading = read('document.cookie = token\ndocument.cookie = "b=2"\ncookieStore.set(name, value)');
    expect(reading.groups.map(([cookie]) => cookie.name)).toEqual(['b']);
    expect(reading.unread).toBe(2);
  });

  it('does not count the result a console echoed beneath an assignment', () => {
    expect(names('document.cookie = "a=1; path=/"\n\'a=1; path=/\'')).toEqual(['a']);
  });

  it('passes over comments, other code and a statement inside a string', () => {
    expect(names('// document.cookie = "old=1"\ndocument.cookie = "a=1"')).toEqual(['a']);
    expect(names('/* document.cookie = "old=1" */ document.cookie = "a=1"')).toEqual(['a']);
    expect(names('console.log("document.cookie = \'x=1\'");\ndocument.cookie = "a=1"')).toEqual(['a']);
    expect(names('const ttl = 60;\nfetch("https://openheaders.io/");\ndocument.cookie = "a=1";')).toEqual(['a']);
  });

  it('is null for a text that holds no statement that writes a cookie', () => {
    expect(readCookieStatements('', NOW)).toBeNull();
    expect(readCookieStatements('sid=abc123; theme=dark', NOW)).toBeNull();
    expect(readCookieStatements('console.log(document.cookie)', NOW)).toBeNull();
    expect(readCookieStatements('if (document.cookie == "a=1") {}', NOW)).toBeNull();
    expect(readCookieStatements('document.cookie === "a=1"', NOW)).toBeNull();
    expect(readCookieStatements('const jar = document.cookie.split("; ")', NOW)).toBeNull();
    expect(readCookieStatements('mydocument.cookie = "a=1"', NOW)).toBeNull();
    expect(readCookieStatements('cookieStore.get("sid")', NOW)).toBeNull();
    expect(readCookieStatements('Cookies.set("sid", "abc")', NOW)).toBeNull();
    expect(readCookieStatements('// document.cookie = "a=1"', NOW)).toBeNull();
  });
});
