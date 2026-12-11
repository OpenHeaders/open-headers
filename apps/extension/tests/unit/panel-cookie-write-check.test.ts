import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import {
  type CookieEditFormValues,
  emptyEditForm,
  predictedJarKey,
} from '@openheaders/ui/panel/data/cookies/cookie-edit';
import { cookieListingOrigin, cookieReadUrl } from '@openheaders/ui/panel/data/cookies/cookie-hosts';
import { checkCookieWrite } from '@openheaders/ui/panel/data/cookies/cookie-write-check';
import type { JarCookie } from '@openheaders/ui/panel/host-cookie-jar';
import { describe, expect, it } from 'vitest';

const t = getTranslator(DEFAULT_LOCALE);
const NOW = Date.UTC(2026, 11, 10);
const NOW_SECONDS = Math.floor(NOW / 1000);

const base: CookieEditFormValues = {
  ...emptyEditForm({ domain: 'openheaders.io', secure: true }),
  name: 'sid',
  value: 'abc',
};

/** The sentences of the form's blocks, the first reason first. */
function blocks(form: CookieEditFormValues, jar?: readonly JarCookie[]): readonly string[] {
  return checkCookieWrite(t, form, { engine: 'chromium', now: NOW, jar }).blocks.map((block) => block.reason);
}

function notes(form: CookieEditFormValues): readonly string[] {
  return checkCookieWrite(t, form, { engine: 'chromium', now: NOW }).notes;
}

function makeJarCookie(over: Partial<JarCookie> = {}): JarCookie {
  return {
    name: 'sid',
    value: 'held',
    domain: '.openheaders.io',
    path: '/',
    hostOnly: false,
    httpOnly: false,
    secure: true,
    session: true,
    ...over,
  };
}

describe('checkCookieWrite — what the browser refuses', () => {
  it('passes a plain cookie', () => {
    expect(checkCookieWrite(t, base, { engine: 'chromium', now: NOW })).toEqual({ blocks: [], notes: [] });
  });

  it('refuses a name that holds "=", ";" or a control character', () => {
    expect(blocks({ ...base, name: 'a=b' })[0]).toMatch(/name/);
    expect(blocks({ ...base, name: 'a;b' })[0]).toMatch(/name/);
    expect(blocks({ ...base, name: 'a\nb' })[0]).toMatch(/name/);
  });

  it('refuses a value that holds ";" or a line break, or is padded with spaces', () => {
    expect(blocks({ ...base, value: 'a;b' })[0]).toMatch(/value can’t hold/);
    expect(blocks({ ...base, value: 'a\r\nb' })[0]).toMatch(/value can’t hold/);
    expect(blocks({ ...base, value: ' abc' })[0]).toMatch(/start or end with a space/);
    expect(blocks({ ...base, value: 'abc ' })[0]).toMatch(/start or end with a space/);
    expect(blocks({ ...base, value: 'John Doe' })).toEqual([]);
  });

  it('refuses a name and value over 4096 bytes together, counted in bytes', () => {
    expect(blocks({ ...base, value: 'x'.repeat(4093) })).toEqual([]);
    expect(blocks({ ...base, value: 'x'.repeat(4094) })[0]).toMatch(/4096 bytes/);
    expect(blocks({ ...base, value: 'é'.repeat(2047) })[0]).toMatch(/4096 bytes/);
  });

  it('refuses a path that does not start with "/"', () => {
    expect(blocks({ ...base, path: 'api' })[0]).toMatch(/Path must start/);
    expect(blocks({ ...base, path: '/a;b' })[0]).toMatch(/Path must start/);
    expect(blocks({ ...base, path: '/api' })).toEqual([]);
  });

  it('refuses a domain that is more than a host name', () => {
    expect(blocks({ ...base, domain: 'openheaders.io:8080' })[0]).toMatch(/host name alone/);
    expect(blocks({ ...base, domain: 'https://openheaders.io' })[0]).toMatch(/host name alone/);
    expect(blocks({ ...base, domain: 'openheaders.io/app' })[0]).toMatch(/host name alone/);
    expect(blocks({ ...base, domain: '.openheaders.io' })).toEqual([]);
    expect(blocks({ ...base, domain: '[::1]' })).toEqual([]);
  });

  it('holds __Host- to Secure, no Domain attribute and path /, whatever its casing', () => {
    const host = { ...base, name: '__Host-sid', hostOnly: true, path: '/', secure: true };
    expect(blocks(host)).toEqual([]);
    expect(blocks({ ...host, secure: false })[0]).toMatch(/Secure/);
    expect(blocks({ ...host, hostOnly: false })[0]).toMatch(/Domain/);
    expect(blocks({ ...host, path: '/api' })[0]).toMatch(/path/);
    expect(blocks({ ...host, name: '__host-sid', path: '/api' })[0]).toMatch(/path/);
  });

  it('lets __Host- name an IP address as its domain', () => {
    const host = { ...base, name: '__Host-sid', domain: '127.0.0.1', hostOnly: false, path: '/', secure: true };
    expect(blocks(host)).toEqual([]);
  });

  it('holds __Secure- to Secure', () => {
    expect(blocks({ ...base, name: '__Secure-sid' })).toEqual([]);
    expect(blocks({ ...base, name: '__Secure-sid', secure: false })[0]).toMatch(/Secure/);
  });

  it('holds __Http- and __Host-Http- to Secure and HttpOnly on a Chromium jar alone', () => {
    const http = { ...base, name: '__Http-sid' };
    expect(blocks(http)[0]).toMatch(/__Http- cookies must have the Secure and HttpOnly/);
    expect(blocks({ ...http, httpOnly: true })).toEqual([]);
    expect(blocks({ ...base, name: '__Host-Http-sid', httpOnly: true, path: '/api' })[0]).toMatch(/path/);
    expect(blocks({ ...base, name: '__Host-Http-sid' })[0]).toMatch(/__Host-Http- cookies/);
    expect(checkCookieWrite(t, http, { now: NOW }).blocks).toEqual([]);
  });

  it('holds SameSite=None and a partitioned cookie to Secure', () => {
    const none = { ...base, sameSite: 'no_restriction' as const };
    expect(blocks(none)).toEqual([]);
    expect(blocks({ ...none, secure: false })[0]).toMatch(/Secure/);
    expect(blocks({ ...base, secure: false, partitionKey: 'https://openheaders.io' })[0]).toMatch(/partitioned/);
  });

  it('refuses an expiry already past — the browser would store nothing', () => {
    expect(blocks({ ...base, session: false, expirationDate: NOW_SECONDS - 1 })[0]).toMatch(/already past/);
    expect(blocks({ ...base, session: false, expirationDate: NOW_SECONDS + 60 })).toEqual([]);
    expect(blocks({ ...base, session: true, expirationDate: NOW_SECONDS - 1 })).toEqual([]);
  });

  it('refuses a plain cookie under a Secure one of its name', () => {
    const plain = { ...base, secure: false, domain: 'app.openheaders.io' };
    expect(blocks(plain, [makeJarCookie()])[0]).toMatch(/Secure cookie named “sid”/);
    expect(blocks({ ...plain, secure: true }, [makeJarCookie()])).toEqual([]);
    expect(blocks(plain, [makeJarCookie({ secure: false })])).toEqual([]);
    expect(blocks(plain, [makeJarCookie({ name: 'other' })])).toEqual([]);
    expect(blocks(plain, [makeJarCookie({ domain: '.openheaders.com' })])).toEqual([]);
    expect(blocks(plain, [makeJarCookie({ path: '/admin' })])).toEqual([]);
    expect(blocks({ ...plain, path: '/admin/users' }, [makeJarCookie({ path: '/admin' })])[0]).toMatch(/Secure cookie/);
  });

  it('names the Secure cookies that hold the write, every one of them, and none for a rule of the form alone', () => {
    const plain = { ...base, secure: false, domain: 'app.openheaders.io' };
    const site = makeJarCookie();
    const host = makeJarCookie({ domain: 'app.openheaders.io', hostOnly: true });
    const jar = [site, makeJarCookie({ name: 'other' }), host, makeJarCookie({ secure: false, path: '/api' })];
    const [held] = checkCookieWrite(t, plain, { engine: 'chromium', now: NOW, jar }).blocks;
    expect(held.reason).toMatch(/Secure cookie named “sid”/);
    expect(held.cookies).toEqual([site, host]);

    const [prefix] = checkCookieWrite(t, { ...base, name: '__Secure-sid', secure: false }, { now: NOW, jar }).blocks;
    expect(prefix.cookies).toEqual([]);
  });

  it('holds that plain cookie only where its jar is read through plain http', () => {
    const plain = { ...base, secure: false, domain: 'app.openheaders.io' };
    const jar = [makeJarCookie()];
    const through = (scopeUrl: string): readonly string[] =>
      checkCookieWrite(t, plain, { engine: 'chromium', now: NOW, jar, scopeUrl }).blocks.map((block) => block.reason);
    // From an https page the write replaces the Secure cookie, as the page's own script would.
    expect(through('https://app.openheaders.io/home')).toEqual([]);
    expect(through('http://app.openheaders.io/home')[0]).toMatch(/Secure cookie named “sid”/);
    expect(through('not an address')[0]).toMatch(/Secure cookie named “sid”/);
  });

  it('holds no plain cookie under a Secure one where the jar is not known to be Chromium', () => {
    const plain = { ...base, secure: false, domain: 'app.openheaders.io' };
    expect(checkCookieWrite(t, plain, { now: NOW, jar: [makeJarCookie()] }).blocks).toEqual([]);
  });

  it('lets a loopback host write a plain cookie beside a Secure one', () => {
    const plain = { ...base, secure: false, domain: '127.0.0.1' };
    expect(blocks(plain, [makeJarCookie({ domain: '127.0.0.1', hostOnly: true })])).toEqual([]);
  });
});

describe('checkCookieWrite — what the browser stores differently', () => {
  it('notes a cookie an IP address or a one-label host keeps host-only', () => {
    expect(notes({ ...base, domain: '127.0.0.1', hostOnly: false })[0]).toMatch(/“127.0.0.1” host-only/);
    expect(notes({ ...base, domain: 'localhost', hostOnly: false })[0]).toMatch(/“localhost” host-only/);
    expect(notes({ ...base, domain: '127.0.0.1', hostOnly: true })).toEqual([]);
    expect(notes({ ...base, hostOnly: false })).toEqual([]);
  });

  it('notes an expiry past 400 days', () => {
    const day = 24 * 60 * 60;
    expect(notes({ ...base, session: false, expirationDate: NOW_SECONDS + 401 * day })[0]).toMatch(/400 days/);
    expect(notes({ ...base, session: false, expirationDate: NOW_SECONDS + 399 * day })).toEqual([]);
  });

  it('says nothing of either where the jar is not known to be Chromium', () => {
    const form = { ...base, domain: '127.0.0.1', hostOnly: false };
    expect(checkCookieWrite(t, form, { now: NOW }).notes).toEqual([]);
  });
});

describe('where a written cookie is read and listed', () => {
  const roster = [
    {
      key: 'app.openheaders.io',
      label: 'app.openheaders.io',
      url: 'https://app.openheaders.io/home',
      relation: 'page',
    },
  ] as const;

  it('predicts an IP address cookie host-only whatever the form says', () => {
    expect(predictedJarKey({ ...base, domain: '127.0.0.1', hostOnly: false }).domain).toBe('127.0.0.1');
    expect(predictedJarKey({ ...base, hostOnly: false }).domain).toBe('.openheaders.io');
  });

  it('predicts a one-label host’s cookie host-only where the jar is Chromium’s, and under no other engine', () => {
    const form = { ...base, domain: 'localhost', hostOnly: false };
    expect(predictedJarKey(form, 'chromium').domain).toBe('localhost');
    expect(predictedJarKey({ ...form, domain: '.localhost' }, 'chromium').domain).toBe('localhost');
    expect(predictedJarKey(form).domain).toBe('.localhost');
    // A name under it has a domain above it to share a cookie with.
    expect(predictedJarKey({ ...form, domain: 'app.localhost' }, 'chromium').domain).toBe('.app.localhost');
    expect(predictedJarKey({ ...base, hostOnly: false }, 'chromium').domain).toBe('.openheaders.io');
  });

  it('lists a cookie through a host whose jar holds it, else through its own host', () => {
    expect(cookieListingOrigin({ domain: '.openheaders.io', secure: true, hostOnly: false }, roster)).toBe(
      'https://app.openheaders.io',
    );
    expect(cookieListingOrigin({ domain: 'openheaders.io', secure: true, hostOnly: true }, roster)).toBe(
      'https://openheaders.io',
    );
    expect(cookieListingOrigin({ domain: 'localhost', secure: false, hostOnly: true }, roster)).toBe(
      'http://localhost',
    );
  });

  it('reads a cookie through the scope while its jar holds the cookie, else through its own host', () => {
    const scope = 'https://app.openheaders.io/home';
    expect(cookieReadUrl({ domain: 'app.openheaders.io', secure: true }, scope)).toBe(scope);
    expect(cookieReadUrl({ domain: 'api.openheaders.com', secure: true }, scope)).toBe('https://api.openheaders.com/');
  });
});
