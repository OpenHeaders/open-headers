/**
 * Partitioned cookies in the SW-side jar path. A read that names no
 * partition key answers the unpartitioned cookies alone, so a read told
 * the page's site asks again for the ones kept under it; a cookie's key
 * is two facts and both travel; a cookie named by its whole key is
 * deleted by an expiring write and judged by the jar read after it.
 */

import { beforeEach, describe, expect, it, type vi } from 'vitest';
import { cookieJarHandlers } from '@/background/modules/message-handler/handlers/cookie-jar';
import {
  clearCookiesForSite,
  fetchCookieJarForSite,
  fetchCookieJarForUrl,
  removeCookieForUrl,
  setCookieForUrl,
} from '@/background/modules/net/fetch-cookie-jar';
import type { MessageHandlerContext } from '@/types/browser';

type Spy = ReturnType<typeof vi.fn>;
const getAllSpy = (): Spy => chrome.cookies.getAll as unknown as Spy;
const setSpy = (): Spy => chrome.cookies.set as unknown as Spy;
const removeSpy = (): Spy => chrome.cookies.remove as unknown as Spy;
const getPartitionKeySpy = (): Spy => chrome.cookies.getPartitionKey as unknown as Spy;

const PAGE_SITE = 'https://openheaders.io';
const HOST_URL = 'https://embed.openheaders.io/';

function jarCookie(overrides: Partial<chrome.cookies.Cookie> = {}): chrome.cookies.Cookie {
  return {
    name: 'sid',
    value: 'abc',
    domain: 'embed.openheaders.io',
    path: '/',
    secure: true,
    httpOnly: false,
    hostOnly: true,
    session: true,
    sameSite: 'no_restriction',
    storeId: '0',
    ...overrides,
  };
}

function partitioned(crossSite: boolean | undefined, overrides: Partial<chrome.cookies.Cookie> = {}) {
  return jarCookie({
    partitionKey: { topLevelSite: PAGE_SITE, ...(crossSite === undefined ? {} : { hasCrossSiteAncestor: crossSite }) },
    ...overrides,
  });
}

type GetAllCallback = (cookies: chrome.cookies.Cookie[]) => void;

/** The jar as the browser answers it: a query with no key holds the
 *  unpartitioned cookies alone, a keyed one the partitioned ones alone. */
function stubJar(unpartitioned: chrome.cookies.Cookie[], kept: chrome.cookies.Cookie[]): void {
  getAllSpy().mockImplementation((details: chrome.cookies.GetAllDetails, callback?: GetAllCallback) => {
    callback?.(details.partitionKey === undefined ? unpartitioned : kept);
  });
}

function readDetails(): chrome.cookies.GetAllDetails[] {
  return getAllSpy().mock.calls.map(([details]) => details as chrome.cookies.GetAllDetails);
}

const CTX = {} as MessageHandlerContext;

function callHandler<T>(type: string, message: Record<string, unknown>): Promise<T> {
  return new Promise<T>((resolve) => {
    cookieJarHandlers[type]({
      message: { ...message, type },
      sender: {},
      respond: (payload: unknown) => resolve(payload as T),
      ctx: CTX,
    });
  });
}

beforeEach(() => {
  getAllSpy().mockReset();
  getAllSpy().mockImplementation((_details: chrome.cookies.GetAllDetails, callback?: GetAllCallback) => callback?.([]));
  setSpy().mockClear();
  removeSpy().mockReset();
  removeSpy().mockImplementation(
    (details: chrome.cookies.CookieDetails, callback?: (removed: chrome.cookies.CookieDetails | null) => void) =>
      callback?.(details),
  );
  getPartitionKeySpy().mockReset();
  getPartitionKeySpy().mockResolvedValue({ partitionKey: {} });
});

describe('a read told the page’s site', () => {
  it('asks once with no key and once under the site, and answers both sets', async () => {
    stubJar([jarCookie()], [partitioned(true, { name: 'kept' })]);

    const { cookies } = await fetchCookieJarForUrl(HOST_URL, PAGE_SITE);

    expect(readDetails()).toEqual([{ url: HOST_URL }, { url: HOST_URL, partitionKey: { topLevelSite: PAGE_SITE } }]);
    expect(cookies?.map((c) => c.name)).toEqual(['sid', 'kept']);
  });

  it('names no key when it is told no site — the read it has always made', async () => {
    stubJar([jarCookie()], [partitioned(true, { name: 'kept' })]);

    const { cookies } = await fetchCookieJarForUrl(HOST_URL);

    expect(readDetails()).toEqual([{ url: HOST_URL }]);
    expect(cookies?.map((c) => c.name)).toEqual(['sid']);
  });

  it('carries both facts of a key, and the second only where the browser said it', async () => {
    stubJar(
      [jarCookie()],
      [
        partitioned(true, { name: 'framed' }),
        partitioned(false, { name: 'own' }),
        partitioned(undefined, { name: 'site-only' }),
      ],
    );

    const { cookies } = await fetchCookieJarForUrl(HOST_URL, PAGE_SITE);
    const byName = new Map(cookies?.map((c) => [c.name, c]));

    expect(byName.get('sid')).not.toHaveProperty('partitionKey');
    expect(byName.get('sid')).not.toHaveProperty('partitionCrossSite');
    expect(byName.get('framed')).toMatchObject({ partitionKey: PAGE_SITE, partitionCrossSite: true });
    expect(byName.get('own')).toMatchObject({ partitionKey: PAGE_SITE, partitionCrossSite: false });
    expect(byName.get('site-only')?.partitionKey).toBe(PAGE_SITE);
    expect(byName.get('site-only')).not.toHaveProperty('partitionCrossSite');
  });

  it('fails as a whole when the partitioned read does', async () => {
    getAllSpy().mockImplementation((details: chrome.cookies.GetAllDetails, callback?: GetAllCallback) => {
      if (details.partitionKey !== undefined) throw new Error('gone');
      callback?.([jarCookie()]);
    });

    expect(await fetchCookieJarForUrl(HOST_URL, PAGE_SITE)).toEqual({ cookies: null });
  });

  it('lists a host’s site jar with the partitioned cookies in both of its sets', async () => {
    const twin = partitioned(true);
    stubJar([jarCookie()], [twin]);

    const { cookies } = await fetchCookieJarForSite(HOST_URL, PAGE_SITE);

    expect(readDetails()).toEqual(
      expect.arrayContaining([
        { domain: 'embed.openheaders.io' },
        { domain: 'embed.openheaders.io', partitionKey: { topLevelSite: PAGE_SITE } },
        { url: HOST_URL },
        { url: HOST_URL, partitionKey: { topLevelSite: PAGE_SITE } },
      ]),
    );
    expect(readDetails()).toHaveLength(4);
    // One name, domain and path, kept twice: each is its own row.
    expect(cookies).toHaveLength(2);
    expect(cookies?.map((c) => c.partitionKey)).toEqual([undefined, PAGE_SITE]);
    expect(cookies?.every((c) => c.sendable)).toBe(true);
  });

  it('keeps two cookies apart that differ only in whether another site sits in between', async () => {
    stubJar([], [partitioned(true), partitioned(false)]);

    const { cookies } = await fetchCookieJarForSite(HOST_URL, PAGE_SITE);

    expect(cookies?.map((c) => c.partitionCrossSite)).toEqual([true, false]);
  });
});

describe('a cookie named by its whole key', () => {
  const wholeKey = { topLevelSite: PAGE_SITE, hasCrossSiteAncestor: true };
  const key = {
    name: 'sid',
    domain: 'embed.openheaders.io',
    path: '/',
    secure: true,
    partitionKey: PAGE_SITE,
    partitionCrossSite: true,
    storeId: '0',
  };

  it('is deleted by a write that expires it under that key, never by a remove', async () => {
    const res = await removeCookieForUrl(key);

    expect(removeSpy()).not.toHaveBeenCalled();
    expect(setSpy()).toHaveBeenCalledTimes(1);
    expect(setSpy().mock.calls[0][0]).toEqual({
      url: HOST_URL,
      name: 'sid',
      value: '',
      path: '/',
      secure: true,
      expirationDate: 1,
      partitionKey: wholeKey,
      storeId: '0',
    });
    expect(res).toEqual({ ok: true });
  });

  it('keeps the Domain of a domain cookie in the expiring write', async () => {
    await removeCookieForUrl({ ...key, domain: '.openheaders.io' });

    const details = setSpy().mock.calls[0][0] as chrome.cookies.SetDetails;
    expect(details.url).toBe('https://openheaders.io/');
    expect(details.domain).toBe('.openheaders.io');
  });

  it('carries a key that says no other site sits in between', async () => {
    await removeCookieForUrl({ ...key, partitionCrossSite: false });

    const details = setSpy().mock.calls[0][0] as chrome.cookies.SetDetails;
    expect(details.partitionKey).toEqual({ topLevelSite: PAGE_SITE, hasCrossSiteAncestor: false });
  });

  it('is judged by the jar read after the write, under the same key', async () => {
    stubJar([jarCookie()], [partitioned(true)]);

    expect(await removeCookieForUrl(key)).toEqual({ ok: false });
    expect(readDetails()).toEqual([{ url: HOST_URL, name: 'sid', partitionKey: wholeKey, storeId: '0' }]);
  });

  it('is gone when only a cookie of the same name on another path is left', async () => {
    stubJar([], [partitioned(true, { path: '/account' })]);

    expect(await removeCookieForUrl(key)).toEqual({ ok: true });
  });

  it('is not said gone when the jar cannot be read afterwards', async () => {
    getAllSpy().mockImplementation(() => {
      throw new Error('gone');
    });

    expect(await removeCookieForUrl(key)).toEqual({ ok: false });
  });

  it('is written under that key by an edit', async () => {
    await setCookieForUrl({
      name: 'sid',
      value: 'next',
      domain: 'embed.openheaders.io',
      path: '/',
      hostOnly: true,
      httpOnly: false,
      secure: true,
      partitionKey: PAGE_SITE,
      partitionCrossSite: false,
    });

    const details = setSpy().mock.calls[0][0] as chrome.cookies.SetDetails;
    expect(details.partitionKey).toEqual({ topLevelSite: PAGE_SITE, hasCrossSiteAncestor: false });
  });
});

describe('a cookie named by its site alone', () => {
  it('is removed as before — the browser picks which', async () => {
    const res = await removeCookieForUrl({
      name: 'sid',
      domain: 'embed.openheaders.io',
      path: '/',
      secure: true,
      partitionKey: PAGE_SITE,
    });

    expect(setSpy()).not.toHaveBeenCalled();
    expect(removeSpy().mock.calls[0][0]).toEqual({
      url: HOST_URL,
      name: 'sid',
      partitionKey: { topLevelSite: PAGE_SITE },
    });
    expect(res).toEqual({ ok: true });
  });
});

describe('clearing a host told the page’s site', () => {
  it('removes each unpartitioned cookie with no key and expires each partitioned one under its own', async () => {
    let cleared = false;
    getAllSpy().mockImplementation((details: chrome.cookies.GetAllDetails, callback?: GetAllCallback) => {
      if (details.partitionKey === undefined) callback?.([jarCookie()]);
      else callback?.(cleared ? [] : [partitioned(true), partitioned(false)]);
    });
    setSpy().mockImplementation(
      (_details: chrome.cookies.SetDetails, callback?: (c: chrome.cookies.Cookie | null) => void) => {
        cleared = true;
        callback?.(null);
      },
    );

    const { ok } = await clearCookiesForSite(HOST_URL, PAGE_SITE);

    expect(ok).toBe(true);
    expect(removeSpy().mock.calls.map(([details]) => details)).toEqual([{ url: HOST_URL, name: 'sid', storeId: '0' }]);
    expect(setSpy().mock.calls.map(([details]) => (details as chrome.cookies.SetDetails).partitionKey)).toEqual([
      { topLevelSite: PAGE_SITE, hasCrossSiteAncestor: true },
      { topLevelSite: PAGE_SITE, hasCrossSiteAncestor: false },
    ]);
  });

  it('fails when a partitioned cookie is still in the jar afterwards', async () => {
    stubJar([], [partitioned(true)]);

    expect(await clearCookiesForSite(HOST_URL, PAGE_SITE)).toEqual({ ok: false });
  });
});

describe('the page’s site of a call', () => {
  const answerSite = (): void => {
    getPartitionKeySpy().mockResolvedValue({ partitionKey: { topLevelSite: PAGE_SITE, hasCrossSiteAncestor: false } });
  };

  it('is asked of the browser for the tab the call names — its main frame', async () => {
    answerSite();
    stubJar([jarCookie()], [partitioned(true, { name: 'kept' })]);

    const res = await callHandler<{ cookies: { name: string }[] }>('fetchCookieJarForUrl', { url: HOST_URL, tabId: 7 });

    expect(getPartitionKeySpy()).toHaveBeenCalledWith({ tabId: 7, frameId: 0 });
    expect(res.cookies.map((c) => c.name)).toEqual(['sid', 'kept']);
  });

  it('is never asked for a call that names no tab, which reads the unpartitioned cookies alone', async () => {
    answerSite();
    stubJar([jarCookie()], [partitioned(true, { name: 'kept' })]);

    const res = await callHandler<{ cookies: { name: string }[] }>('fetchCookieJarForSite', { url: HOST_URL });

    expect(getPartitionKeySpy()).not.toHaveBeenCalled();
    expect(readDetails().every((details) => details.partitionKey === undefined)).toBe(true);
    expect(res.cookies.map((c) => c.name)).toEqual(['sid']);
  });

  it('is none where the browser does not say — every read and clear runs as before', async () => {
    stubJar([jarCookie()], [partitioned(true, { name: 'kept' })]);

    const read = await callHandler<{ cookies: { name: string }[] }>('fetchCookieJarForSite', {
      url: HOST_URL,
      tabId: 7,
    });
    expect(read.cookies.map((c) => c.name)).toEqual(['sid']);

    expect(await callHandler('clearCookiesForSite', { url: HOST_URL, tabId: 7 })).toEqual({ ok: true });
    expect(readDetails().every((details) => details.partitionKey === undefined)).toBe(true);
    expect(setSpy()).not.toHaveBeenCalled();
  });

  it('reaches the clear, which empties the host’s partitioned cookies too', async () => {
    answerSite();
    let cleared = false;
    getAllSpy().mockImplementation((details: chrome.cookies.GetAllDetails, callback?: GetAllCallback) => {
      callback?.(details.partitionKey === undefined || cleared ? [] : [partitioned(true)]);
    });
    setSpy().mockImplementation(
      (_details: chrome.cookies.SetDetails, callback?: (c: chrome.cookies.Cookie | null) => void) => {
        cleared = true;
        callback?.(null);
      },
    );

    expect(await callHandler('clearCookiesForSite', { url: HOST_URL, tabId: 7 })).toEqual({ ok: true });
    expect(setSpy()).toHaveBeenCalledTimes(1);
  });

  it('a remove that says no other site sits in between keeps that fact', async () => {
    await callHandler('removeCookieForUrl', {
      name: 'sid',
      domain: 'embed.openheaders.io',
      path: '/',
      secure: true,
      partitionKey: PAGE_SITE,
      partitionCrossSite: false,
    });

    const details = setSpy().mock.calls[0][0] as chrome.cookies.SetDetails;
    expect(details.partitionKey).toEqual({ topLevelSite: PAGE_SITE, hasCrossSiteAncestor: false });
    expect(removeSpy()).not.toHaveBeenCalled();
  });
});
