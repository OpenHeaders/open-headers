import { beforeEach, describe, expect, it, type vi } from 'vitest';
import { removeCookieForUrl, setCookieForUrl } from '@/background/modules/net/fetch-cookie-jar';

// The handlers reach `chrome.cookies` through `@utils/browser-api`, which
// resolves to the global chrome mock (stubbed in tests/setup.ts). We drive
// the mock's `set`/`remove` spies and assert the URL reconstruction +
// attribute mapping the SW performs.

const setSpy = (): ReturnType<typeof vi.fn> => chrome.cookies.set as unknown as ReturnType<typeof vi.fn>;
const removeSpy = (): ReturnType<typeof vi.fn> => chrome.cookies.remove as unknown as ReturnType<typeof vi.fn>;
const getAllSpy = (): ReturnType<typeof vi.fn> => chrome.cookies.getAll as unknown as ReturnType<typeof vi.fn>;

type GetAllCallback = (cookies: chrome.cookies.Cookie[]) => void;
type SetCallback = (cookie: chrome.cookies.Cookie | null) => void;

/** What the jar lists for a write's address, whatever is asked. */
function listInJar(cookies: chrome.cookies.Cookie[]): void {
  getAllSpy().mockImplementation((_details: chrome.cookies.GetAllDetails, callback?: GetAllCallback) =>
    callback?.(cookies),
  );
}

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

beforeEach(() => {
  setSpy().mockClear();
  removeSpy().mockClear();
  getAllSpy().mockReset();
  listInJar([]);
});

describe('setCookieForUrl', () => {
  it('rebuilds an https URL for a secure domain cookie and keeps the Domain attribute', async () => {
    const res = await setCookieForUrl({
      name: 'sid',
      value: 'abc',
      domain: '.openheaders.io',
      path: '/api',
      hostOnly: false,
      httpOnly: true,
      secure: true,
      sameSite: 'lax',
    });

    const details = setSpy().mock.calls[0][0] as chrome.cookies.SetDetails;
    expect(details.url).toBe('https://openheaders.io/api');
    expect(details.domain).toBe('.openheaders.io');
    expect(details.httpOnly).toBe(true);
    expect(details.sameSite).toBe('lax');
    expect(res.cookie?.name).toBe('sid');
    expect(res.cookie?.httpOnly).toBe(true);
  });

  it('omits Domain for a host-only cookie and uses http when not secure and no page is named', async () => {
    await setCookieForUrl({
      name: 'pref',
      value: '1',
      domain: 'app.openheaders.io',
      path: '/',
      hostOnly: true,
      httpOnly: false,
      secure: false,
    });

    const details = setSpy().mock.calls[0][0] as chrome.cookies.SetDetails;
    expect(details.url).toBe('http://app.openheaders.io/');
    expect(details.domain).toBeUndefined();
  });

  it('writes a cookie that is not Secure through the scheme of the page it is written for', async () => {
    const plain = {
      name: 'pref',
      value: '1',
      domain: 'app.openheaders.io',
      path: '/account',
      hostOnly: true,
      httpOnly: false,
      secure: false,
    };
    await setCookieForUrl({ ...plain, pageOrigin: 'https://app.openheaders.io' });
    await setCookieForUrl({ ...plain, pageOrigin: 'http://app.openheaders.io' });
    await setCookieForUrl({
      ...plain,
      domain: '.openheaders.io',
      hostOnly: false,
      pageOrigin: 'https://app.openheaders.io',
    });

    const [onHttps, onHttp, domainCookie] = setSpy().mock.calls.map((call) => call[0] as chrome.cookies.SetDetails);
    // The cookie's own host and path, the page's scheme — and the cookie stays as the form states it.
    expect(onHttps.url).toBe('https://app.openheaders.io/account');
    expect(onHttps.secure).toBe(false);
    expect(onHttp.url).toBe('http://app.openheaders.io/account');
    expect(domainCookie.url).toBe('https://openheaders.io/account');
    expect('pageOrigin' in onHttps).toBe(false);
  });

  it('writes a Secure cookie through https whatever its page', async () => {
    await setCookieForUrl({
      name: 'sid',
      value: 'abc',
      domain: 'app.openheaders.io',
      path: '/',
      hostOnly: true,
      httpOnly: false,
      secure: true,
      pageOrigin: 'http://app.openheaders.io',
    });

    expect((setSpy().mock.calls[0][0] as chrome.cookies.SetDetails).url).toBe('https://app.openheaders.io/');
  });

  it('drops sameSite=unspecified and omits expirationDate for a session cookie', async () => {
    await setCookieForUrl({
      name: 's',
      value: 'v',
      domain: 'openheaders.io',
      path: '/',
      hostOnly: true,
      httpOnly: false,
      secure: true,
      sameSite: 'unspecified',
    });

    const details = setSpy().mock.calls[0][0] as chrome.cookies.SetDetails;
    expect(details.sameSite).toBeUndefined();
    expect(details.expirationDate).toBeUndefined();
  });

  it('forwards expirationDate and partitionKey when present', async () => {
    await setCookieForUrl({
      name: 'p',
      value: 'v',
      domain: 'openheaders.io',
      path: '/',
      hostOnly: true,
      httpOnly: false,
      secure: true,
      expirationDate: 4102444800,
      partitionKey: 'https://embed.openheaders.io',
    });

    const details = setSpy().mock.calls[0][0] as chrome.cookies.SetDetails;
    expect(details.expirationDate).toBe(4102444800);
    expect(details.partitionKey).toEqual({ topLevelSite: 'https://embed.openheaders.io' });
  });

  it('returns a null cookie when the name or domain is missing', async () => {
    const res = await setCookieForUrl({
      name: '',
      value: 'v',
      domain: 'openheaders.io',
      path: '/',
      hostOnly: true,
      httpOnly: false,
      secure: true,
    });
    expect(res.cookie).toBeNull();
    expect(setSpy()).not.toHaveBeenCalled();
  });

  it('returns a null cookie when chrome.cookies.set resolves null', async () => {
    setSpy().mockImplementationOnce((_d: chrome.cookies.SetDetails, cb?: (c: chrome.cookies.Cookie | null) => void) =>
      cb?.(null),
    );
    const res = await setCookieForUrl({
      name: 'sid',
      value: 'v',
      domain: 'openheaders.io',
      path: '/',
      hostOnly: true,
      httpOnly: false,
      secure: true,
    });
    expect(res.cookie).toBeNull();
    expect(res.error).toBeUndefined();
  });

  it('threads chrome.runtime.lastError into the failed write result (PB2)', async () => {
    const runtime = chrome.runtime as { lastError?: { message?: string } };
    setSpy().mockImplementationOnce((_d: chrome.cookies.SetDetails, cb?: (c: chrome.cookies.Cookie | null) => void) => {
      runtime.lastError = { message: 'Failed to parse or set cookie named "sid".' };
      cb?.(null);
      runtime.lastError = undefined;
    });
    const res = await setCookieForUrl({
      name: 'sid',
      value: 'v',
      domain: 'openheaders.io',
      path: '/',
      hostOnly: true,
      httpOnly: false,
      secure: true,
    });
    expect(res).toEqual({ cookie: null, error: 'Failed to parse or set cookie named "sid".' });
  });
});

describe('the answer of a write', () => {
  const domainEdit = {
    name: 'sid',
    value: 'next',
    domain: '.app.openheaders.io',
    path: '/',
    hostOnly: false,
    httpOnly: false,
    secure: false,
  };

  it('is the browser’s own where that cookie is at the written place — the jar is not read', async () => {
    const res = await setCookieForUrl(domainEdit);

    expect(res.cookie).toMatchObject({ domain: '.app.openheaders.io', hostOnly: false, value: 'next' });
    expect(getAllSpy()).not.toHaveBeenCalled();
  });

  it('is the cookie written, not the older one of its name the browser answers with', async () => {
    const older = jarCookie();
    const written = jarCookie({ domain: '.app.openheaders.io', hostOnly: false, value: 'next' });
    setSpy().mockImplementationOnce((_details: chrome.cookies.SetDetails, callback?: SetCallback) => callback?.(older));
    listInJar([older, written]);

    const res = await setCookieForUrl(domainEdit);

    expect(res.cookie).toMatchObject({ domain: '.app.openheaders.io', hostOnly: false, value: 'next' });
    expect(getAllSpy().mock.calls.map(([details]) => details)).toEqual([
      { url: 'http://app.openheaders.io/', name: 'sid' },
    ]);
  });

  it('is the cookie written, not the one under a longer path', async () => {
    const deeper = jarCookie({ path: '/account' });
    const written = jarCookie({ value: 'next' });
    setSpy().mockImplementationOnce((_details: chrome.cookies.SetDetails, callback?: SetCallback) =>
      callback?.(deeper),
    );
    listInJar([deeper, written]);

    const res = await setCookieForUrl({ ...domainEdit, domain: 'app.openheaders.io', hostOnly: true });

    expect(res.cookie).toMatchObject({ path: '/', value: 'next' });
  });

  it('is the one cookie at the place where the browser kept it host-only whatever the write said', async () => {
    const deeper = jarCookie({ domain: '127.0.0.1', path: '/account' });
    const kept = jarCookie({ domain: '127.0.0.1', value: 'next' });
    setSpy().mockImplementationOnce((_details: chrome.cookies.SetDetails, callback?: SetCallback) =>
      callback?.(deeper),
    );
    listInJar([deeper, kept]);

    const res = await setCookieForUrl({ ...domainEdit, domain: '127.0.0.1' });

    expect(res.cookie).toMatchObject({ domain: '127.0.0.1', path: '/', hostOnly: true, value: 'next' });
  });

  it('stays the browser’s own when the jar lists no cookie at the written place', async () => {
    const older = jarCookie();
    setSpy().mockImplementationOnce((_details: chrome.cookies.SetDetails, callback?: SetCallback) => callback?.(older));

    const res = await setCookieForUrl(domainEdit);

    expect(res.cookie).toMatchObject({ domain: 'app.openheaders.io', hostOnly: true, value: 'abc' });
  });
});

describe('removeCookieForUrl', () => {
  it('rebuilds the URL and forwards the cookie name', async () => {
    const res = await removeCookieForUrl({
      name: 'sid',
      domain: '.openheaders.io',
      path: '/api',
      secure: true,
    });

    const details = removeSpy().mock.calls[0][0] as chrome.cookies.CookieDetails;
    expect(details.url).toBe('https://openheaders.io/api');
    expect(details.name).toBe('sid');
    expect(res.ok).toBe(true);
  });

  it('forwards partitionKey + storeId when present', async () => {
    await removeCookieForUrl({
      name: 'sid',
      domain: 'openheaders.io',
      path: '/',
      secure: false,
      partitionKey: 'https://embed.openheaders.io',
      storeId: '1',
    });

    const details = removeSpy().mock.calls[0][0] as chrome.cookies.CookieDetails;
    // A delete's address follows the cookie's own Secure: through https it would reach a Secure cookie of the name too.
    expect(details.url).toBe('http://openheaders.io/');
    expect(details.partitionKey).toEqual({ topLevelSite: 'https://embed.openheaders.io' });
    expect(details.storeId).toBe('1');
  });

  it('reports ok=false when nothing was removed', async () => {
    removeSpy().mockImplementationOnce(
      (_d: chrome.cookies.CookieDetails, cb?: (d: chrome.cookies.CookieDetails | null) => void) => cb?.(null),
    );
    const res = await removeCookieForUrl({ name: 'sid', domain: 'openheaders.io', path: '/', secure: true });
    expect(res.ok).toBe(false);
  });
});
