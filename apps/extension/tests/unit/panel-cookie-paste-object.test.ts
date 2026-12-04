import { type LiteralEntry, readLiteral } from '@openheaders/ui/panel/data/cookies/cookie-paste-literal';
import {
  COOKIE_STORE_RULES,
  isCookieObject,
  PLAIN_COOKIE_RULES,
  readCookieObject,
} from '@openheaders/ui/panel/data/cookies/cookie-paste-object';
import { describe, expect, it } from 'vitest';

const NOW = Date.UTC(2026, 10, 20, 17, 0, 0);
const NOW_SEC = NOW / 1000;

function entries(code: string): LiteralEntry[] {
  const value = readLiteral(code, 0)?.value;
  if (value?.kind !== 'object') throw new Error(`not an object: ${code}`);
  return value.entries;
}

function plain(code: string) {
  return readCookieObject(entries(code), PLAIN_COOKIE_RULES, NOW);
}

function stored(code: string) {
  return readCookieObject(entries(code), COOKIE_STORE_RULES, NOW);
}

describe('isCookieObject', () => {
  it('is a cookie when it names one and gives its value, whatever the key casing', () => {
    expect(isCookieObject(entries("{ name: 'sid', value: 'abc' }"))).toBe(true);
    expect(isCookieObject(entries('{ "Name": "sid", "Value": "abc", "Path": "/" }'))).toBe(true);
  });

  it('is not one for a map of names to values', () => {
    expect(isCookieObject(entries("{ sid: 'abc', theme: 'dark' }"))).toBe(false);
    expect(isCookieObject(entries("{ name: 'abc', theme: 'dark' }"))).toBe(false);
  });
});

describe('readCookieObject — an object that states only what it holds', () => {
  it('reads a name and a value alone as just that — not a whole cookie at its defaults', () => {
    expect(plain("{ name: 'sid', value: 'abc==' }")).toEqual({ name: 'sid', value: 'abc==', ignored: [] });
    expect(plain('{"name":"sid","value":"abc","storeId":"0","partitioned":true}')).toEqual({
      name: 'sid',
      value: 'abc',
      ignored: ['"partitioned":true'],
    });
  });

  it('states the whole cookie as soon as it says anything of an attribute, even its default', () => {
    expect(plain("{ name: 'sid', value: 'abc', session: true }")?.stated).toEqual({});
    expect(plain("{ name: 'sid', value: 'abc', secure: false }")?.stated).toEqual({ secure: false });
    expect(plain("{ name: 'sid', value: 'abc', expires: Date.now() }")?.stated).toEqual({});
  });

  it('carries every attribute it gives', () => {
    expect(
      plain(
        '{"domain":".openheaders.io","expirationDate":1924992000.5,"hostOnly":false,"httpOnly":true,"name":"sid","path":"/account","sameSite":"lax","secure":true,"session":false,"storeId":"0","value":"abc"}',
      ),
    ).toEqual({
      name: 'sid',
      value: 'abc',
      stated: {
        domain: '.openheaders.io',
        path: '/account',
        httpOnly: true,
        secure: true,
        sameSite: 'lax',
        expirationDate: 1924992000,
      },
      ignored: [],
    });
  });

  it('keeps a named domain host-only when the object says so', () => {
    expect(plain('{"name":"sid","value":"x","domain":"app.openheaders.io","hostOnly":true}')?.stated).toEqual({
      domain: 'app.openheaders.io',
      hostOnly: true,
    });
  });

  it('reads no domain where it is null — the form names the host', () => {
    expect(plain("{domain: null, expires: null, name: 'sid', path: '/', value: 'abc'}")?.stated).toEqual({ path: '/' });
  });

  it('reads the SameSite words of every writer, and leaves out the one that says unset', () => {
    const sameSite = (word: string) => plain(`{ name: 'a', value: '1', sameSite: '${word}' }`)?.stated?.sameSite;
    expect(sameSite('no_restriction')).toBe('no_restriction');
    expect(sameSite('None')).toBe('no_restriction');
    expect(sameSite('Lax')).toBe('lax');
    expect(sameSite('STRICT')).toBe('strict');
    expect(sameSite('unspecified')).toBeUndefined();
    expect(plain("{ name: 'a', value: '1', sameSite: 'unspecified' }")?.ignored).toEqual([]);
  });

  it('reads a numeric value as its text', () => {
    expect(plain("{ name: 'count', value: 3 }")?.value).toBe('3');
  });

  it('takes the host and the path from the address a cookie is set for, host-only', () => {
    expect(plain('{ url: "https://openheaders.io/account", name: "sid", value: "x" }')?.stated).toEqual({
      domain: 'openheaders.io',
      hostOnly: true,
      path: '/account',
    });
  });

  it('lets a domain and a path the object gives stand over the address', () => {
    expect(
      plain(
        '{ url: "https://app.openheaders.io/account", domain: ".openheaders.io", path: "/", name: "a", value: "1" }',
      )?.stated,
    ).toEqual({ domain: '.openheaders.io', path: '/' });
  });

  it('is null without a name and a value written out', () => {
    expect(plain("{ value: 'abc' }")).toBeNull();
    expect(plain("{ name: 'sid' }")).toBeNull();
    expect(plain("{ name: '', value: 'abc' }")).toBeNull();
    expect(plain("{ name: token, value: 'abc' }")).toBeNull();
    expect(plain("{ name: 'sid', value: token }")).toBeNull();
    expect(plain("{ name: 'sid', value: null }")).toBeNull();
  });
});

describe('readCookieObject — when the cookie ends', () => {
  const at = (code: string) => plain(code)?.stated?.expirationDate;

  it('reads seconds, and milliseconds by their size', () => {
    expect(at("{ name: 'a', value: '1', expires: 1924992000 }")).toBe(1924992000);
    expect(at("{ name: 'a', value: '1', expires: 1924992000123 }")).toBe(1924992000);
    expect(at("{ name: 'a', value: '1', expirationDate: 1924992000.75 }")).toBe(1924992000);
  });

  it('reads zero, less and null as a session', () => {
    expect(at("{ name: 'a', value: '1', expires: -1 }")).toBeUndefined();
    expect(at("{ name: 'a', value: '1', expires: 0 }")).toBeUndefined();
    expect(at("{ name: 'a', value: '1', expires: null }")).toBeUndefined();
    expect(at("{ name: 'a', value: '1' }")).toBeUndefined();
  });

  it('reads a date written as text', () => {
    expect(at('{ "name": "a", "value": "1", "expires": "2031-12-18T12:00:00.000Z" }')).toBe(
      Date.UTC(2031, 11, 18, 12) / 1000,
    );
    expect(at('{ "name": "a", "value": "1", "expires": "Thu, 18 Dec 2031 12:00:00 GMT" }')).toBe(
      Date.UTC(2031, 11, 18, 12) / 1000,
    );
  });

  it('counts a max age from now, over any date beside it', () => {
    expect(at("{ name: 'a', value: '1', maxAge: 3600, expires: 1 }")).toBe(NOW_SEC + 3600);
  });

  it('lets a session flag stand over a date', () => {
    expect(at('{ "name": "a", "value": "1", "session": true, "expirationDate": 1924992000 }')).toBeUndefined();
  });

  it('hands back an expiry it could not read, as written, and leaves the cookie a session', () => {
    const pasted = plain("{ name: 'a', value: '1', expires: Date.now() + 864e5 }");
    expect(pasted?.stated?.expirationDate).toBeUndefined();
    expect(pasted?.ignored).toEqual(['expires: Date.now() + 864e5']);
    expect(plain("{ name: 'a', value: '1', expires: 'soon' }")?.ignored).toEqual(["expires: 'soon'"]);
    expect(plain("{ name: 'a', value: '1', maxAge: ttl }")?.ignored).toEqual(['maxAge: ttl']);
  });
});

describe('readCookieObject — what it leaves unapplied', () => {
  it('hands back what the form has no control for, as written', () => {
    expect(
      plain("{ name: 'a', value: '1', partitioned: true, priority: 'High', partitionKey: { topLevelSite: 'x' } }")
        ?.ignored,
    ).toEqual(['partitioned: true', "partitionKey: { topLevelSite: 'x' }", "priority: 'High'"]);
  });

  it('hands back an attribute written in a way it could not read', () => {
    expect(
      plain("{ name: 'a', value: '1', domain: host, path: 3, secure: 'yes', sameSite: 'sometimes', url: 'nowhere' }")
        ?.ignored,
    ).toEqual(['domain: host', 'path: 3', "url: 'nowhere'", "secure: 'yes'", "sameSite: 'sometimes'"]);
  });

  it('drops the keys that say nothing about the cookie to set', () => {
    expect(
      plain('{"name":"a","value":"1","storeId":"0","id":7,"size":2,"partitioned":false,"hostOnly":false}')?.ignored,
    ).toEqual([]);
  });
});

describe('readCookieObject — cookieStore.set', () => {
  it('sets a path of /, SameSite Strict and Secure where the object says nothing', () => {
    expect(stored("{ name: 'sid', value: 'abc' }")?.stated).toEqual({ path: '/', sameSite: 'strict', secure: true });
  });

  it('reads its expiry in milliseconds whatever its size', () => {
    expect(stored("{ name: 'a', value: '1', expires: 1924992000000 }")?.stated?.expirationDate).toBe(1924992000);
    expect(stored("{ name: 'a', value: '1', expires: 60000 }")?.stated?.expirationDate).toBe(60);
    expect(stored("{ name: 'a', value: '1', expires: 0 }")?.stated?.expirationDate).toBe(0);
  });

  it('takes what the object gives over its defaults, and stays Secure whatever it says', () => {
    expect(
      stored("{ name: 'a', value: '1', path: '/account', sameSite: 'none', domain: 'openheaders.io', secure: false }")
        ?.stated,
    ).toEqual({ domain: 'openheaders.io', path: '/account', sameSite: 'no_restriction', secure: true });
  });
});
