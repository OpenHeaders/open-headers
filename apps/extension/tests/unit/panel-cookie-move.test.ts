/**
 * A cookie at a place it does not hold yet — the one sequence a cookie's
 * document and a row's Edit share: a move never writes over a different
 * cookie at the new place, the cookie is held against the jar it joins,
 * the new one is written first, and the one it leaves is deleted after.
 * A cookie no jar holds yet replaces the one at its place, and its form
 * can ask which one. A move that is held back names the cookie that
 * holds it.
 */

import {
  type CookieEditFormValues,
  cookieAtPlace,
  emptyEditForm,
  jarCookieToEditForm,
  jarCookieToKey,
} from '@openheaders/ui/panel/data/cookies/cookie-edit';
import {
  __resetCookieJarCacheForTests,
  type CookieWriteResult,
  type JarCookieEdit,
  type JarCookieKey,
  type SiteJarCookie,
  setCookieJarWriter,
  setSiteCookieJarFetcher,
} from '@openheaders/ui/panel/data/cookies/cookie-jar-cache';
import {
  cookieSaveUrl,
  heldCookieAtPlace,
  keepsCookiePlace,
  placeCookie,
} from '@openheaders/ui/panel/data/cookies/cookie-move';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const SCOPE_URL = 'https://app.openheaders.io/account';

function makeJarCookie(over: Partial<SiteJarCookie> = {}): SiteJarCookie {
  return {
    name: 'sid',
    value: 'abc',
    domain: 'app.openheaders.io',
    path: '/',
    hostOnly: true,
    httpOnly: false,
    secure: true,
    sameSite: 'lax',
    session: true,
    sendable: true,
    ...over,
  };
}

const HELD = makeJarCookie();
const HELD_KEY = jarCookieToKey(HELD);
const NO_BLOCK = (): undefined => undefined;

function formOf(over: Partial<CookieEditFormValues>): CookieEditFormValues {
  return { ...jarCookieToEditForm(HELD), ...over };
}

/** The jar as written to: a write stores the cookie its form states. */
function installJar(cookies: readonly SiteJarCookie[] | null, removed = true) {
  const calls: string[] = [];
  const fetcher = vi.fn((_url: string) => Promise.resolve(cookies));
  const set = vi.fn((edit: JarCookieEdit): Promise<CookieWriteResult> => {
    calls.push('write');
    const domain = edit.hostOnly ? edit.domain : `.${edit.domain.replace(/^\./, '')}`;
    return Promise.resolve({ cookie: makeJarCookie({ ...edit, domain, session: true }) });
  });
  const remove = vi.fn((_key: JarCookieKey) => {
    calls.push('delete');
    return Promise.resolve(removed);
  });
  setSiteCookieJarFetcher(fetcher);
  setCookieJarWriter({ set, remove });
  return { calls, fetcher, set, remove };
}

beforeEach(() => {
  __resetCookieJarCacheForTests();
});

afterEach(() => {
  __resetCookieJarCacheForTests();
});

describe('whether a Save keeps the cookie’s place', () => {
  it('does for a new value or flag, and not for a new name, domain, path or host-only', () => {
    expect(keepsCookiePlace(formOf({ value: 'next', httpOnly: true }), HELD_KEY)).toBe(true);
    expect(keepsCookiePlace(formOf({ name: 'sid2' }), HELD_KEY)).toBe(false);
    expect(keepsCookiePlace(formOf({ domain: 'openheaders.io' }), HELD_KEY)).toBe(false);
    expect(keepsCookiePlace(formOf({ path: '/account' }), HELD_KEY)).toBe(false);
    expect(keepsCookiePlace(formOf({ hostOnly: false }), HELD_KEY)).toBe(false);
    // A cookie no jar holds yet has no place to keep.
    expect(keepsCookiePlace(formOf({}), null)).toBe(false);
  });

  it('is written through its own address in place, else through the jar it would join', () => {
    const heldUrl = 'https://app.openheaders.io/held';
    expect(cookieSaveUrl(formOf({ value: 'next' }), HELD_KEY, heldUrl, SCOPE_URL)).toBe(heldUrl);
    // Still in the scope host's jar: the parent's domain cookie.
    expect(cookieSaveUrl(formOf({ domain: 'openheaders.io', hostOnly: false }), HELD_KEY, heldUrl, SCOPE_URL)).toBe(
      SCOPE_URL,
    );
    // Another site's: its own host.
    expect(cookieSaveUrl(formOf({ domain: 'openheaders.com' }), HELD_KEY, heldUrl, SCOPE_URL)).toBe(
      'https://openheaders.com/',
    );
  });
});

describe('a move', () => {
  it('writes the cookie at its new place first, then deletes the one it leaves', async () => {
    const jar = installJar([HELD]);

    const placing = await placeCookie({
      form: formOf({ hostOnly: false }),
      from: HELD_KEY,
      writeUrl: SCOPE_URL,
      check: NO_BLOCK,
    });

    expect(placing).toMatchObject({ kind: 'placed', moved: true, cookie: { domain: '.app.openheaders.io' } });
    expect(jar.calls).toEqual(['write', 'delete']);
    expect(jar.fetcher).toHaveBeenCalledWith(SCOPE_URL);
    expect(jar.set.mock.calls[0][0]).toMatchObject({ hostOnly: false, pageOrigin: 'https://app.openheaders.io' });
    expect(jar.remove).toHaveBeenCalledWith(HELD_KEY);
  });

  it('never writes over a different cookie already at the new place, and names that cookie', async () => {
    const taken = makeJarCookie({ name: 'taken' });
    const jar = installJar([HELD, taken]);

    expect(
      await placeCookie({ form: formOf({ name: 'taken' }), from: HELD_KEY, writeUrl: SCOPE_URL, check: NO_BLOCK }),
    ).toEqual({ kind: 'collision', cookie: taken });
    expect(jar.calls).toEqual([]);
  });

  it('holds the cookie against the jar it is about to join, and writes nothing the browser would refuse', async () => {
    const above = makeJarCookie({ domain: '.openheaders.io', hostOnly: false });
    const jar = installJar([HELD, above]);
    const block = { reason: 'A Secure cookie covers this host', cookies: [above] };
    const check = vi.fn(() => block);

    expect(
      await placeCookie({ form: formOf({ path: '/account' }), from: HELD_KEY, writeUrl: SCOPE_URL, check }),
    ).toEqual({ kind: 'held', block });
    expect(check).toHaveBeenCalledWith([HELD, above]);
    expect(jar.calls).toEqual([]);
  });

  it('writes nothing when the jar cannot be read', async () => {
    const jar = installJar(null);

    expect(
      await placeCookie({ form: formOf({ name: 'sid2' }), from: HELD_KEY, writeUrl: SCOPE_URL, check: NO_BLOCK }),
    ).toEqual({ kind: 'refused' });
    expect(jar.calls).toEqual([]);
  });

  it('leaves the original untouched when the browser refuses the write, and carries its reason', async () => {
    const jar = installJar([HELD]);
    jar.set.mockResolvedValueOnce({ cookie: null, error: 'Failed to parse or set cookie named "sid2".' });

    expect(
      await placeCookie({ form: formOf({ name: 'sid2' }), from: HELD_KEY, writeUrl: SCOPE_URL, check: NO_BLOCK }),
    ).toEqual({ kind: 'refused', error: 'Failed to parse or set cookie named "sid2".' });
    expect(jar.remove).not.toHaveBeenCalled();
  });

  it('deletes nothing when the jar kept the cookie where it was', async () => {
    const jar = installJar([HELD]);
    jar.set.mockResolvedValueOnce({ cookie: makeJarCookie({ value: 'next' }) });

    const placing = await placeCookie({
      form: formOf({ hostOnly: false, value: 'next' }),
      from: HELD_KEY,
      writeUrl: SCOPE_URL,
      check: NO_BLOCK,
    });

    expect(placing).toMatchObject({ kind: 'placed', moved: false });
    expect(jar.remove).not.toHaveBeenCalled();
  });

  it('says both exist when the cookie it left could not be deleted', async () => {
    installJar([HELD], false);

    expect(
      await placeCookie({ form: formOf({ name: 'sid2' }), from: HELD_KEY, writeUrl: SCOPE_URL, check: NO_BLOCK }),
    ).toMatchObject({ kind: 'left-behind', cookie: { name: 'sid2' } });
  });

  it('goes through the host’s own write where one is given', async () => {
    const jar = installJar([HELD]);
    const write = vi.fn(
      (edit: JarCookieEdit): Promise<CookieWriteResult> =>
        Promise.resolve({ cookie: makeJarCookie({ name: edit.name }) }),
    );

    await placeCookie({ form: formOf({ name: 'sid2' }), from: HELD_KEY, writeUrl: SCOPE_URL, check: NO_BLOCK, write });

    expect(write).toHaveBeenCalledTimes(1);
    expect(jar.set).not.toHaveBeenCalled();
    expect(jar.remove).toHaveBeenCalledWith(HELD_KEY);
  });
});

describe('a cookie no jar holds yet', () => {
  it('is written with nothing deleted — over the cookie already at its place too', async () => {
    const jar = installJar([HELD]);

    expect(
      await placeCookie({ form: formOf({ name: 'fresh' }), from: null, writeUrl: SCOPE_URL, check: NO_BLOCK }),
    ).toMatchObject({ kind: 'placed', moved: false, cookie: { name: 'fresh' } });
    expect(jar.calls).toEqual(['write']);

    expect(
      await placeCookie({ form: formOf({ value: 'next' }), from: null, writeUrl: SCOPE_URL, check: NO_BLOCK }),
    ).toMatchObject({ kind: 'placed', moved: false, cookie: { name: 'sid', value: 'next' } });
    expect(jar.calls).toEqual(['write', 'write']);
  });
});

describe('the cookie already at a place', () => {
  // A new cookie's form names no store; a browser's jar names one on every cookie.
  const NEW = { ...emptyEditForm({ domain: 'app.openheaders.io' }), name: 'sid', value: 'next' };
  const STORED = makeJarCookie({ storeId: '0' });

  it('is the one of the same name, domain, path and partition, whatever store it names', () => {
    expect(heldCookieAtPlace(NEW, [HELD])).toBe(HELD);
    expect(heldCookieAtPlace(NEW, [STORED])).toBe(STORED);
    expect(heldCookieAtPlace({ ...NEW, name: 'sid2' }, [STORED])).toBeNull();
    expect(heldCookieAtPlace({ ...NEW, path: '/account' }, [STORED])).toBeNull();
    // The whole domain's cookie is another one than the host's own.
    expect(heldCookieAtPlace({ ...NEW, hostOnly: false }, [STORED])).toBeNull();
    const partitioned = makeJarCookie({ storeId: '0', partitionKey: 'https://openheaders.io' });
    expect(heldCookieAtPlace(NEW, [partitioned])).toBeNull();
  });

  it('is not known before the jar is read', () => {
    expect(heldCookieAtPlace(NEW, null)).toBeNull();
  });

  it('is met by a key that names a store in that store alone', () => {
    const inStore = (storeId: string) => ({ ...jarCookieToKey(HELD), storeId });
    expect(cookieAtPlace([STORED], inStore('0'))).toBe(STORED);
    expect(cookieAtPlace([STORED], inStore('1'))).toBeUndefined();
  });

  it('holds a move as it does where every cookie names its store', async () => {
    const taken = makeJarCookie({ name: 'taken', storeId: '0' });
    const jar = installJar([STORED, taken]);

    expect(
      await placeCookie({
        form: { ...jarCookieToEditForm(STORED), name: 'taken' },
        from: jarCookieToKey(STORED),
        writeUrl: SCOPE_URL,
        check: NO_BLOCK,
      }),
    ).toEqual({ kind: 'collision', cookie: taken });
    expect(jar.calls).toEqual([]);
  });
});
