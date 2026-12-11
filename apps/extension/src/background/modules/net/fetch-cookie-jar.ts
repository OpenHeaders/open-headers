/**
 * SW-side cookie-jar read + write path for the DevTools panel's Cookies tab.
 *
 * `chrome.cookies` is not exposed to the panel page — only background
 * contexts hold that API. The panel sends `fetchCookieJarForUrl` /
 * `setCookieForUrl` / `removeCookieForUrl` over the bridge; this module
 * answers.
 *
 * The read path returns the cookies the browser jar would consider
 * sending on a request to `url`, plus their full attribute set (Domain,
 * Path, Expires, HttpOnly, Secure, SameSite, Partition, …) which the HAR
 * `request.cookies` shape doesn't carry.
 *
 * The write path lets the panel add / edit / delete cookies the page's
 * own JS can't reach — HttpOnly is the point: `document.cookie` can't set
 * it, the extension's `cookies` permission can. `chrome.cookies.set`
 * needs a request URL it has host permission for, so we rebuild one from
 * the cookie's own domain and path (a host-only domain drops its leading
 * dot). That address is also what the browser judges a write by: one
 * from plain `http` may not replace a Secure cookie of its name, one
 * from `https` may. So a write goes through the scheme of the page it
 * is made for; a delete is held to no such rule, and its address
 * follows the cookie's own Secure.
 *
 * Every read failure returns `{ cookies: null }`; every write failure
 * returns a null cookie / `ok: false` — the renderer treats those as
 * "no jar write available" and surfaces the error without a half-applied
 * edit. A failed `set` also carries the browser's rejection reason
 * (`error`) so the panel's toast can say WHY, not just that it failed.
 *
 * Partitioned cookies. A read that names no partition key answers the
 * unpartitioned cookies alone, so a read told the page's site asks a
 * second time for the ones kept under it. A cookie's key is two facts —
 * the site, and whether the cookie is kept for a frame under another
 * site — and both travel with it: a write or a delete that names both
 * touches exactly that cookie.
 */

import type { JarCookieEditWire, JarCookieKeyWire, JarCookieWire, SiteJarCookieWire } from '@openheaders/core/bridge';
import { cookies as cookiesApi } from '@utils/browser-api';
import { logger } from '@utils/logger';

export interface FetchCookieJarResult {
  cookies: ReadonlyArray<JarCookieWire> | null;
}

export interface FetchSiteCookieJarResult {
  cookies: ReadonlyArray<SiteJarCookieWire> | null;
}

export interface SetCookieResult {
  cookie: JarCookieWire | null;
  /** The browser's rejection reason — set only when the write failed. */
  error?: string;
}

export interface RemoveCookieResult {
  ok: boolean;
}

function normalizeSameSite(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  // chrome.cookies reports `no_restriction` | `lax` | `strict` | `unspecified`.
  // Pass through as-is — the renderer maps to its chip / display vocabulary.
  return raw;
}

type WirePartition = Pick<JarCookieWire, 'partitionKey' | 'partitionCrossSite'>;

/**
 * A cookie's partition key as the wire carries it. Browsers differ: one
 * says the site and whether another site sits in between, one the site
 * alone, one nothing — each fact is carried only where it was said.
 */
function wirePartition(key: chrome.cookies.CookiePartitionKey | undefined): WirePartition {
  const site = key?.topLevelSite;
  if (typeof site !== 'string' || site === '') return {};
  const crossSite = key?.hasCrossSiteAncestor;
  return { partitionKey: site, ...(typeof crossSite === 'boolean' ? { partitionCrossSite: crossSite } : {}) };
}

/** The browser's key for a wire partition: the whole key when both facts
 *  are there, the site alone otherwise — the browser then fills the
 *  second from the URL the call names. */
function toPartitionKey(partition: WirePartition): chrome.cookies.CookiePartitionKey | undefined {
  if (!partition.partitionKey) return undefined;
  return {
    topLevelSite: partition.partitionKey,
    ...(partition.partitionCrossSite !== undefined ? { hasCrossSiteAncestor: partition.partitionCrossSite } : {}),
  };
}

function normalizeCookie(c: chrome.cookies.Cookie): JarCookieWire {
  return {
    name: c.name,
    value: c.value,
    domain: c.domain,
    path: c.path,
    ...(c.expirationDate != null ? { expirationDate: c.expirationDate } : {}),
    hostOnly: !!c.hostOnly,
    httpOnly: !!c.httpOnly,
    secure: !!c.secure,
    ...(c.sameSite ? { sameSite: normalizeSameSite(c.sameSite) } : {}),
    session: !!c.session,
    ...wirePartition(c.partitionKey),
    ...(c.storeId ? { storeId: c.storeId } : {}),
  };
}

/**
 * `chrome.cookies.set`/`remove` need a request URL they hold host
 * permission for. Rebuild one from the cookie's own attributes: host is
 * the domain with any leading dot stripped (a domain cookie's
 * `.example.com` isn't a valid URL host), path is the cookie path. The
 * scheme is the caller's to say.
 */
function reconstructCookieUrl(domain: string, path: string, https: boolean): string {
  const host = domain.replace(/^\./, '');
  return `${https ? 'https' : 'http'}://${host}${path || '/'}`;
}

/**
 * Whether a cookie is written through `https`. A Secure cookie always
 * is: no other address may set one. A cookie that is not goes through
 * the scheme of the page it is written for — what that page's own
 * script would be judged by.
 */
function writesThroughHttps(cookie: Pick<JarCookieEditWire, 'secure' | 'pageOrigin'>): boolean {
  return cookie.secure || cookie.pageOrigin?.startsWith('https://') === true;
}

function getAllCookies(details: chrome.cookies.GetAllDetails): Promise<chrome.cookies.Cookie[] | null> {
  const api = cookiesApi;
  if (!api) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      api.getAll(details, (raw) => resolve(raw ?? []));
    } catch (e) {
      logger.info('CookieJarFetch', `getAll threw: ${(e as Error).message}`);
      resolve(null);
    }
  });
}

/**
 * One query's cookies: the unpartitioned ones and, when the page's site
 * is named, the partitioned ones kept under it — whichever frame of the
 * page they are kept for. `null` when a read failed.
 */
async function readJar(
  details: chrome.cookies.GetAllDetails,
  partitionSite: string | undefined,
): Promise<chrome.cookies.Cookie[] | null> {
  if (!partitionSite) return getAllCookies(details);
  const [unpartitioned, partitioned] = await Promise.all([
    getAllCookies(details),
    getAllCookies({ ...details, partitionKey: { topLevelSite: partitionSite } }),
  ]);
  return unpartitioned === null || partitioned === null ? null : [...unpartitioned, ...partitioned];
}

/**
 * @param partitionSite the site of the page the cookies are read for —
 *   its partitioned cookies are answered beside the unpartitioned ones
 */
export async function fetchCookieJarForUrl(url: string, partitionSite?: string): Promise<FetchCookieJarResult> {
  if (!cookiesApi) {
    logger.info('CookieJarFetch', 'cookies API unavailable');
    return { cookies: null };
  }
  if (!url) return { cookies: null };

  const raw = await readJar({ url }, partitionSite);
  if (raw === null) return { cookies: null };
  try {
    return { cookies: raw.map(normalizeCookie) };
  } catch (e) {
    logger.info('CookieJarFetch', `normalise threw: ${(e as Error).message}`);
    return { cookies: null };
  }
}

function cookieIdentity(c: chrome.cookies.Cookie): string {
  const { partitionKey = '', partitionCrossSite } = wirePartition(c.partitionKey);
  return `${c.name}|${c.domain}|${c.path}|${c.storeId ?? ''}|${partitionKey}|${partitionCrossSite ?? ''}`;
}

/**
 * The site-wide jar for a URL — the browser's Application-panel view.
 * `getAll({ domain: host })` covers cookies scoped to the host or its
 * subdomains, `getAll({ url })` adds the sendable set (parent-domain
 * cookies only appear there); the union is deduped by identity and each
 * row stamped `sendable` by membership in the URL set — the browser's
 * own attach verdict, never re-derived here. Told the page's site, both
 * sets hold its partitioned cookies too.
 */
export async function fetchCookieJarForSite(url: string, partitionSite?: string): Promise<FetchSiteCookieJarResult> {
  if (!url) return { cookies: null };
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return { cookies: null };
  }

  const [byDomain, byUrl] = await Promise.all([
    readJar({ domain: host }, partitionSite),
    readJar({ url }, partitionSite),
  ]);
  if (byDomain === null || byUrl === null) return { cookies: null };

  const sendableKeys = new Set(byUrl.map(cookieIdentity));
  const seen = new Set<string>();
  const cookies: SiteJarCookieWire[] = [];
  try {
    for (const raw of [...byDomain, ...byUrl]) {
      const key = cookieIdentity(raw);
      if (seen.has(key)) continue;
      seen.add(key);
      cookies.push({ ...normalizeCookie(raw), sendable: sendableKeys.has(key) });
    }
  } catch (e) {
    logger.info('CookieJarFetch', `site normalise threw: ${(e as Error).message}`);
    return { cookies: null };
  }
  return { cookies };
}

/**
 * Delete every cookie of the URL's site-wide jar (the same set
 * {@link fetchCookieJarForSite} enumerates). `ok` is `false` when the
 * enumeration failed or any single remove did — a partial clear is
 * surfaced, never silently absorbed.
 */
export async function clearCookiesForSite(url: string, partitionSite?: string): Promise<{ ok: boolean }> {
  const { cookies } = await fetchCookieJarForSite(url, partitionSite);
  if (cookies === null) return { ok: false };
  const results = await Promise.all(
    cookies.map((c) =>
      removeCookieForUrl({
        name: c.name,
        domain: c.domain,
        path: c.path,
        secure: c.secure,
        ...(c.partitionKey ? { partitionKey: c.partitionKey } : {}),
        ...(c.partitionCrossSite !== undefined ? { partitionCrossSite: c.partitionCrossSite } : {}),
        ...(c.storeId ? { storeId: c.storeId } : {}),
      }),
    ),
  );
  return { ok: results.every((r) => r.ok) };
}

export async function setCookieForUrl(cookie: JarCookieEditWire): Promise<SetCookieResult> {
  const api = cookiesApi;
  if (!api) {
    logger.info('CookieJarWrite', 'cookies API unavailable');
    return { cookie: null };
  }
  if (!cookie?.name || !cookie.domain) return { cookie: null };

  const partitionKey = toPartitionKey(cookie);
  const details: chrome.cookies.SetDetails = {
    url: reconstructCookieUrl(cookie.domain, cookie.path, writesThroughHttps(cookie)),
    name: cookie.name,
    value: cookie.value,
    path: cookie.path,
    secure: cookie.secure,
    httpOnly: cookie.httpOnly,
    // A host-only cookie is expressed by omitting Domain — the browser
    // pins it to the URL host. A domain cookie carries Domain explicitly.
    ...(cookie.hostOnly ? {} : { domain: cookie.domain }),
    ...(cookie.sameSite && cookie.sameSite !== 'unspecified'
      ? { sameSite: cookie.sameSite as chrome.cookies.SameSiteStatus }
      : {}),
    // No expirationDate ⇒ session cookie, mirroring chrome.cookies.set.
    ...(cookie.expirationDate != null ? { expirationDate: cookie.expirationDate } : {}),
    ...(partitionKey ? { partitionKey } : {}),
    ...(cookie.storeId ? { storeId: cookie.storeId } : {}),
  };

  return await new Promise<SetCookieResult>((resolve) => {
    try {
      api.set(details, (c, error) => {
        if (c) resolve({ cookie: normalizeCookie(c) });
        else resolve({ cookie: null, ...(error ? { error } : {}) });
      });
    } catch (e) {
      logger.info('CookieJarWrite', `set threw: ${(e as Error).message}`);
      resolve({ cookie: null, error: (e as Error).message });
    }
  });
}

export async function removeCookieForUrl(key: JarCookieKeyWire): Promise<RemoveCookieResult> {
  const api = cookiesApi;
  if (!api) {
    logger.info('CookieJarWrite', 'cookies API unavailable');
    return { ok: false };
  }
  if (!key?.name || !key.domain) return { ok: false };

  const partitionKey = toPartitionKey(key);
  if (partitionKey?.hasCrossSiteAncestor !== undefined) return expirePartitionedCookie(key, partitionKey);

  const details: chrome.cookies.CookieDetails = {
    url: reconstructCookieUrl(key.domain, key.path, key.secure),
    name: key.name,
    ...(partitionKey ? { partitionKey } : {}),
    ...(key.storeId ? { storeId: key.storeId } : {}),
  };

  return await new Promise<RemoveCookieResult>((resolve) => {
    try {
      api.remove(details, (removed) => {
        // A browser that answers null for a cookie that was not there
        // reads as not removed; one that answers the details either way
        // reads as removed.
        resolve({ ok: !!removed });
      });
    } catch (e) {
      logger.info('CookieJarWrite', `remove threw: ${(e as Error).message}`);
      resolve({ ok: false });
    }
  });
}

/**
 * Delete ONE partitioned cookie, named by its whole key. `cookies.remove`
 * is not exact here — under a key it also deletes the unpartitioned
 * cookie of the same name — so the cookie is expired by a write under
 * its own key, which touches nothing else. The answer is what the jar
 * holds afterwards, never the write's own.
 */
async function expirePartitionedCookie(
  key: JarCookieKeyWire,
  partitionKey: chrome.cookies.CookiePartitionKey,
): Promise<RemoveCookieResult> {
  const api = cookiesApi;
  if (!api) return { ok: false };
  const url = reconstructCookieUrl(key.domain, key.path, key.secure);
  const store = key.storeId ? { storeId: key.storeId } : {};
  const details: chrome.cookies.SetDetails = {
    url,
    name: key.name,
    value: '',
    path: key.path,
    secure: key.secure,
    // A domain cookie is stored dotted; without Domain the write would
    // land on a host-only cookie beside it.
    ...(key.domain.startsWith('.') ? { domain: key.domain } : {}),
    expirationDate: 1,
    partitionKey,
    ...store,
  };

  const written = await new Promise<boolean>((resolve) => {
    try {
      api.set(details, () => resolve(true));
    } catch (e) {
      logger.info('CookieJarWrite', `expiring set threw: ${(e as Error).message}`);
      resolve(false);
    }
  });
  if (!written) return { ok: false };

  const left = await getAllCookies({ url, name: key.name, partitionKey, ...store });
  return { ok: left?.some((c) => c.domain === key.domain && c.path === key.path) === false };
}
