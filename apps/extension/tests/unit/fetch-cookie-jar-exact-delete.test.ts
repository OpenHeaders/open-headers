/**
 * A delete takes one cookie. Where the browser's own remove deletes
 * every cookie of the name its address would be sent (Chromium's), the
 * SW expires the cookie by a write under its own key instead — through
 * `https` whatever the cookie — and answers what the jar holds after it.
 */

import type * as BrowserApiModule from '@utils/browser-api';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@utils/browser-api', async (importOriginal) => {
  const actual = await importOriginal<typeof BrowserApiModule>();
  return { ...actual, isChrome: true };
});

import { clearCookiesForSite, removeCookieForUrl } from '@/background/modules/net/fetch-cookie-jar';

type Spy = ReturnType<typeof vi.fn>;
const getAllSpy = (): Spy => chrome.cookies.getAll as unknown as Spy;
const setSpy = (): Spy => chrome.cookies.set as unknown as Spy;
const removeSpy = (): Spy => chrome.cookies.remove as unknown as Spy;

type GetAllCallback = (cookies: chrome.cookies.Cookie[]) => void;

function jarCookie(overrides: Partial<chrome.cookies.Cookie> = {}): chrome.cookies.Cookie {
  return {
    name: 'sid',
    value: 'abc',
    domain: 'app.openheaders.io',
    path: '/',
    secure: false,
    httpOnly: false,
    hostOnly: true,
    session: true,
    sameSite: 'lax',
    storeId: '0',
    ...overrides,
  };
}

/** What the jar lists after the write, whatever is asked. */
function leaveInJar(cookies: chrome.cookies.Cookie[]): void {
  getAllSpy().mockImplementation((_details: chrome.cookies.GetAllDetails, callback?: GetAllCallback) =>
    callback?.(cookies),
  );
}

function writes(): chrome.cookies.SetDetails[] {
  return setSpy().mock.calls.map(([details]) => details as chrome.cookies.SetDetails);
}

beforeEach(() => {
  getAllSpy().mockReset();
  leaveInJar([]);
  setSpy().mockReset();
  setSpy().mockImplementation(
    (_details: chrome.cookies.SetDetails, callback?: (cookie: chrome.cookies.Cookie | null) => void) =>
      callback?.(null),
  );
  removeSpy().mockClear();
});

describe('a delete where the browser’s remove takes every match', () => {
  it('expires a plain host-only cookie under its own key through https, and never calls remove', async () => {
    const res = await removeCookieForUrl({
      name: 'sid',
      domain: 'app.openheaders.io',
      path: '/account',
      secure: false,
    });

    expect(removeSpy()).not.toHaveBeenCalled();
    expect(writes()).toEqual([
      {
        url: 'https://app.openheaders.io/account',
        name: 'sid',
        value: '',
        path: '/account',
        secure: false,
        expirationDate: 1,
      },
    ]);
    expect(res).toEqual({ ok: true });
  });

  it('keeps the Domain of a domain cookie, its Secure and its store', async () => {
    await removeCookieForUrl({ name: 'sid', domain: '.openheaders.io', path: '/', secure: true, storeId: '1' });

    expect(writes()).toEqual([
      {
        url: 'https://openheaders.io/',
        name: 'sid',
        value: '',
        path: '/',
        secure: true,
        domain: '.openheaders.io',
        expirationDate: 1,
        storeId: '1',
      },
    ]);
  });

  it('is judged by the jar read after the write: the cookie still there is not deleted', async () => {
    leaveInJar([jarCookie()]);

    expect(await removeCookieForUrl({ name: 'sid', domain: 'app.openheaders.io', path: '/', secure: false })).toEqual({
      ok: false,
    });
    expect(getAllSpy().mock.calls.map(([details]) => details)).toEqual([
      { url: 'https://app.openheaders.io/', name: 'sid' },
    ]);
  });

  it('is deleted when only other cookies of its name are left — the host’s domain cookie, the parent’s, another path’s', async () => {
    leaveInJar([
      jarCookie({ domain: '.app.openheaders.io', hostOnly: false }),
      jarCookie({ domain: '.openheaders.io', hostOnly: false }),
      jarCookie({ path: '/account' }),
    ]);

    expect(await removeCookieForUrl({ name: 'sid', domain: 'app.openheaders.io', path: '/', secure: false })).toEqual({
      ok: true,
    });
  });

  it('is not said deleted when the jar cannot be read afterwards', async () => {
    getAllSpy().mockImplementation(() => {
      throw new Error('gone');
    });

    expect(await removeCookieForUrl({ name: 'sid', domain: 'app.openheaders.io', path: '/', secure: false })).toEqual({
      ok: false,
    });
  });

  it('a key that names its partition by the site alone is removed as before — the browser picks which', async () => {
    await removeCookieForUrl({
      name: 'sid',
      domain: 'app.openheaders.io',
      path: '/',
      secure: true,
      partitionKey: 'https://openheaders.io',
    });

    expect(setSpy()).not.toHaveBeenCalled();
    expect(removeSpy()).toHaveBeenCalledTimes(1);
  });
});

describe('a clear where the browser’s remove takes every match', () => {
  it('expires each cookie of the site under its own key, two of one name among them', async () => {
    const own = jarCookie();
    const parents = jarCookie({ domain: '.openheaders.io', hostOnly: false, secure: true });
    let cleared = false;
    getAllSpy().mockImplementation((_details: chrome.cookies.GetAllDetails, callback?: GetAllCallback) =>
      callback?.(cleared ? [] : [own, parents]),
    );
    setSpy().mockImplementation(
      (_details: chrome.cookies.SetDetails, callback?: (cookie: chrome.cookies.Cookie | null) => void) => {
        cleared = true;
        callback?.(null);
      },
    );

    expect(await clearCookiesForSite('https://app.openheaders.io/')).toEqual({ ok: true });
    expect(removeSpy()).not.toHaveBeenCalled();
    expect(writes().map((details) => [details.url, details.domain, details.secure])).toEqual([
      ['https://app.openheaders.io/', undefined, false],
      ['https://openheaders.io/', '.openheaders.io', true],
    ]);
  });
});
