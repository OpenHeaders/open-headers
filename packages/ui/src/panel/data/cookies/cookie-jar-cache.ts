/**
 * In-memory cache for jar lookups, plus the host-installation seam.
 *
 * The Cookies tab needs cookie attributes (Domain, Path, Expires,
 * HttpOnly, Secure, SameSite, Partition) that the HAR `request.cookies`
 * array doesn't carry — HAR is only name+value for request cookies.
 * Chrome's DevTools cookies tab joins against the browser's cookie jar;
 * we replicate that.
 *
 * Lifecycle per URL:
 *
 *   1. View asks `getJarCookiesForUrl(url)` for the first time.
 *   2. Cache returns `null` immediately and kicks off the lookup in
 *      the background (entry → `pending`).
 *   3. When the lookup settles, the entry transitions to `resolved` and
 *      every subscribed listener is notified — the view re-renders and
 *      `getJarCookiesForUrl` now returns the array (or `null` if the
 *      lookup failed or no fetcher is installed).
 *
 * Mirrors `source-map-cache.ts` deliberately so hosts have one shape to
 * follow for "renderer asks for platform-specific data" capabilities.
 *
 * **Host-installed fetcher.** The panel page runs under `default-src
 * 'self'` CSP and doesn't have `chrome.cookies` reachable from the
 * renderer anyway. Hosts wire their own fetch path via
 * `setCookieJarFetcher` — for the browser extension that's an SW-side
 * bridge RPC that calls `chrome.cookies.getAll({ url })`. Hosts that
 * don't install one get null lookups silently (the view falls back to
 * the sparse HAR data).
 */

import { cookiePartitionIdentity } from './cookie-partition';

/**
 * Cross-browser jar cookie shape — a superset of the fields the four
 * supported MV3 APIs report. Stays decoupled from `chrome.cookies.Cookie`
 * so the desktop host (no chrome.cookies) can implement it without a
 * type-only dependency on the extension namespace.
 */
export interface JarCookie {
  name: string;
  value: string;
  domain: string;
  path: string;
  /** Unix seconds. `undefined` ⇒ session cookie. */
  expirationDate?: number;
  hostOnly: boolean;
  httpOnly: boolean;
  secure: boolean;
  /** `no_restriction` | `lax` | `strict` | `unspecified`. */
  sameSite?: string;
  session: boolean;
  /** Top-level site for partitioned cookies (CHIPS). */
  partitionKey?: string;
  /** The partition key's second fact — see `cookie-partition`. */
  partitionCrossSite?: boolean;
  storeId?: string;
}

export type CookieJarFetcher = (url: string) => Promise<readonly JarCookie[] | null>;

/**
 * One cookie of a SITE-scoped lookup — the browser's Application-panel
 * view (every cookie scoped to the URL's host or its subdomains, plus
 * the sendable set). `sendable` is the browser's own attach verdict for
 * the queried URL, so the Storage tool window can badge rows the page
 * never actually receives.
 */
export interface SiteJarCookie extends JarCookie {
  sendable: boolean;
}

export type SiteCookieJarFetcher = (url: string) => Promise<readonly SiteJarCookie[] | null>;

/**
 * Editable cookie fields the Cookies tab sends when adding or updating a
 * cookie. `session` is derived (no `expirationDate` ⇒ session) and the
 * writer honours `hostOnly` by dropping the Domain attribute, so neither
 * is a separate input.
 *
 * `pageOrigin` is the origin of the address the cookie's jar is read
 * through — the page it is written for. The writer sends a cookie that
 * is not Secure through that page's scheme.
 */
export interface JarCookieEdit {
  name: string;
  value: string;
  domain: string;
  path: string;
  expirationDate?: number;
  hostOnly: boolean;
  httpOnly: boolean;
  secure: boolean;
  sameSite?: string;
  partitionKey?: string;
  partitionCrossSite?: boolean;
  storeId?: string;
  pageOrigin?: string;
}

/** Identity fields the writer needs to delete a single jar cookie. */
export interface JarCookieKey {
  name: string;
  domain: string;
  path: string;
  secure: boolean;
  partitionKey?: string;
  partitionCrossSite?: boolean;
  storeId?: string;
}

/**
 * Outcome of a jar write: the resulting cookie, or `null` with the
 * browser's rejection reason when it carried one — the edit surfaces
 * append it to their failure message so a rejected save says WHY.
 */
export interface CookieWriteResult {
  cookie: JarCookie | null;
  error?: string;
}

/**
 * Host-installed write path, paired with {@link CookieJarFetcher}. The
 * extension wires an SW-side bridge RPC that calls `chrome.cookies.set` /
 * `chrome.cookies.remove`. `set` resolves the write outcome (a `null`
 * cookie on failure, with the browser's reason when available);
 * `remove` resolves whether a cookie was deleted.
 */
/** The engine behind a jar, where a host knows it — the rules only that
 *  engine applies to a write are checked against it alone. */
export type CookieJarEngine = 'chromium';

export interface CookieJarWriter {
  /** The engine of the jar this writer writes to. A host that cannot
   *  say (a jar reached through a relay) leaves it out. */
  engine?: CookieJarEngine;
  set(edit: JarCookieEdit): Promise<CookieWriteResult>;
  remove(key: JarCookieKey): Promise<boolean>;
  /** Delete every cookie of the URL's site-wide jar — the Cookies
   *  section's "Clear all". Optional: hosts without a bulk path simply
   *  don't surface the gesture. */
  clearSite?(url: string): Promise<boolean>;
}

let installedFetcher: CookieJarFetcher | null = null;
let installedSiteFetcher: SiteCookieJarFetcher | null = null;
let installedWriter: CookieJarWriter | null = null;

// ── Edited-this-session registry ────────────────────────────────────
// Cookies the user added/edited from the panel this session. Keyed by
// identity (name + domain + path) so the enrichment can show the live
// jar value (not the request-carried one) and flag the row. Session-only
// — cleared on a host swap, never persisted.
const editedKeys = new Set<string>();

export function cookieEditKey(name: string, domain: string, path: string): string {
  return `${name}\0${domain}\0${path}`;
}

/** What names a jar cookie's row — a cookie holds it, and so does its key. */
export type JarCookiePlace = Pick<JarCookie, 'name' | 'domain' | 'path' | 'partitionKey' | 'partitionCrossSite'>;

/** Full row identity of a jar cookie — the edit key plus the partition,
 *  since one name+domain+path can exist unpartitioned AND under each
 *  partition key. */
export function jarCookieRowKey(c: JarCookiePlace): string {
  return `${cookieEditKey(c.name, c.domain, c.path)}|${cookiePartitionIdentity(c)}`;
}

export function markCookieEdited(name: string, domain: string, path: string): void {
  editedKeys.add(cookieEditKey(name, domain, path));
}

export function getEditedCookieKeys(): ReadonlySet<string> {
  return editedKeys;
}

export function setCookieJarFetcher(fn: CookieJarFetcher | null): void {
  installedFetcher = fn;
  // Invalidate everything on re-install so a host swap doesn't return
  // stale entries.
  cache.clear();
  siteCache.clear();
  siteEpoch++;
  editedKeys.clear();
  notify();
}

export function setSiteCookieJarFetcher(fn: SiteCookieJarFetcher | null): void {
  installedSiteFetcher = fn;
  siteCache.clear();
  siteEpoch++;
  notify();
}

export function setCookieJarWriter(fn: CookieJarWriter | null): void {
  installedWriter = fn;
}

/** Whether a host has wired a write path — the tab hides edit affordances
 *  when it hasn't (e.g. a host with read-only jar access). */
export function isCookieJarWritable(): boolean {
  return installedWriter !== null;
}

/** The engine of the jar writes go to — `undefined` where the host did
 *  not say. */
export function cookieJarEngine(): CookieJarEngine | undefined {
  return installedWriter?.engine;
}

/** Whether a host has wired a fetch path at all — jar-backed views render
 *  their "unavailable on this host" state instead of loading forever
 *  when it hasn't. */
export function isCookieJarReadable(): boolean {
  return installedFetcher !== null;
}

/** Whether a host has wired the bulk clear path — the Cookies section
 *  hides its "Clear all" gesture when it hasn't. */
export function isCookieJarSiteClearable(): boolean {
  return installedWriter?.clearSite != null;
}

/**
 * Delete every cookie of the URL's site-wide jar, then invalidate every
 * cached lookup. Returns whether the whole clear succeeded.
 */
export async function clearSiteJarCookies(url: string): Promise<boolean> {
  const clearSite = installedWriter?.clearSite;
  if (!clearSite) return false;
  let ok = false;
  try {
    ok = await clearSite(url);
  } catch {
    ok = false;
  }
  invalidateJarCache();
  return ok;
}

/**
 * Add or update a jar cookie, then invalidate every cached lookup so the
 * next read reflects the write. Resolves the write outcome — a `null`
 * cookie when no writer is installed or the write failed, with the
 * browser's rejection reason when the writer carried one.
 */
export async function writeJarCookie(edit: JarCookieEdit): Promise<CookieWriteResult> {
  if (!installedWriter) return { cookie: null };
  let result: CookieWriteResult;
  try {
    result = await installedWriter.set(edit);
  } catch (e) {
    result = { cookie: null, error: e instanceof Error ? e.message : String(e) };
  }
  if (result.cookie) markCookieEdited(result.cookie.name, result.cookie.domain, result.cookie.path);
  // A cookie write can affect any URL's jar (domain cookies fan out to
  // subdomains), so clear the whole cache rather than guess a key.
  invalidateJarCache();
  return result;
}

/** Several writes, in order — a pasted batch. One outcome per edit. */
export async function writeJarCookies(edits: readonly JarCookieEdit[]): Promise<CookieWriteResult[]> {
  const results: CookieWriteResult[] = [];
  for (const edit of edits) results.push(await writeJarCookie(edit));
  return results;
}

/**
 * Delete a jar cookie, then invalidate every cached lookup. Returns
 * whether a cookie was removed.
 */
export async function removeJarCookie(key: JarCookieKey): Promise<boolean> {
  if (!installedWriter) return false;
  let ok = false;
  try {
    ok = await installedWriter.remove(key);
  } catch {
    ok = false;
  }
  invalidateJarCache();
  return ok;
}

type CacheEntry =
  | { kind: 'pending'; promise: Promise<readonly JarCookie[] | null> }
  | { kind: 'resolved'; cookies: readonly JarCookie[] | null };

const cache = new Map<string, CacheEntry>();
// Settled site lookups; a failed one is held as `null`.
const siteCache = new Map<string, readonly SiteJarCookie[] | null>();
// Site lookups being re-read as a set — each URL's read, held until it
// lands — and the count of invalidations so far: a set read that an
// invalidation overtook is thrown away.
const siteLoads = new Map<string, Promise<void>>();
let siteEpoch = 0;
const listeners = new Set<() => void>();

function notify(): void {
  for (const l of listeners) {
    try {
      l();
    } catch {
      // A listener crashing must not stop others.
    }
  }
}

async function fetchInternal(url: string): Promise<readonly JarCookie[] | null> {
  if (!installedFetcher) return null;
  try {
    return await installedFetcher(url);
  } catch {
    return null;
  }
}

/**
 * Synchronous accessor. Returns the cached jar cookies when present;
 * returns `null` (and silently triggers a fetch) otherwise. Subscribers
 * are notified when the pending fetch completes.
 *
 * Keying on the full URL is intentional — host / path / scheme all
 * affect which cookies the jar reports, and the result is small enough
 * that per-URL caching is cheap.
 */
export function getJarCookiesForUrl(url: string): readonly JarCookie[] | null {
  if (!url) return null;
  const entry = cache.get(url);
  if (entry) {
    return entry.kind === 'resolved' ? entry.cookies : null;
  }
  const promise = fetchInternal(url);
  cache.set(url, { kind: 'pending', promise });
  promise.then((cookies) => {
    cache.set(url, { kind: 'resolved', cookies });
    notify();
  });
  return null;
}

/**
 * Fallback-aware site fetch: hosts that only wired the URL fetcher keep
 * a working (sendable-only) Cookies section — every row of a URL lookup
 * is sendable by definition, so the degrade is honest, never a lie.
 */
async function fetchSiteInternal(url: string): Promise<readonly SiteJarCookie[] | null> {
  if (installedSiteFetcher) {
    try {
      return await installedSiteFetcher(url);
    } catch {
      return null;
    }
  }
  const sendableOnly = await fetchInternal(url);
  return sendableOnly === null ? null : sendableOnly.map((c) => ({ ...c, sendable: true }));
}

/**
 * The cached site lookup of a URL — the Storage tool window's Cookies
 * section — or `null` when none has settled. Never starts one: the
 * section loads its hosts' lookups as a set ({@link loadSiteJars}), in a
 * cache of their own (a site lookup is a different query over the same
 * jar).
 */
export function peekSiteJarCookies(url: string): readonly SiteJarCookie[] | null {
  return siteCache.get(url) ?? null;
}

/** Whether a URL's site lookup has settled (a failed one has, as `null`). */
export function hasSiteJarLookup(url: string): boolean {
  return siteCache.has(url);
}

/**
 * Read several site lookups as ONE set: every URL not already being
 * read is fetched, the cache takes them all together, and listeners
 * hear once. What the cache held stays readable meanwhile — a re-read
 * never blanks a list. A set that an invalidation overtook is dropped
 * (it may predate the write that invalidated), and listeners still
 * hear, so the reader asks again.
 *
 * Settles once every URL named has been read — the ones this call
 * started and the ones already out — and never rejects: a failed
 * lookup lands as `null`.
 */
export function loadSiteJars(urls: readonly string[]): Promise<void> {
  const named = urls.filter((url) => url !== '');
  const due = named.filter((url) => !siteLoads.has(url));
  if (due.length > 0) {
    const epoch = siteEpoch;
    const landed = Promise.all(due.map(fetchSiteInternal)).then((jars) => {
      for (const url of due) siteLoads.delete(url);
      if (epoch === siteEpoch) {
        due.forEach((url, i) => {
          siteCache.set(url, jars[i]);
        });
      }
      notify();
    });
    for (const url of due) siteLoads.set(url, landed);
  }
  return Promise.all(named.map((url) => siteLoads.get(url))).then(() => undefined);
}

/**
 * One-shot site-jar fetch for document editors — goes straight to the
 * installed fetcher, bypassing the cache, so a canonical re-read always
 * reflects the live jar (the cached lookup may be mid-invalidation).
 * Never touches the polled caches.
 */
export function fetchSiteJarCookiesOnce(url: string): Promise<readonly SiteJarCookie[] | null> {
  if (!url) return Promise.resolve(null);
  return fetchSiteInternal(url);
}

/** Module-singleton subscribe API — re-renders on completed lookups. */
export function subscribeCookieJar(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Invalidate a single URL (or everything when omitted). Hosts call this
 * when `cookies.onChanged` fires so the next read picks up the new
 * jar state instead of a stale snapshot.
 */
export function invalidateJarCache(url?: string): void {
  siteEpoch++;
  if (url) {
    cache.delete(url);
    siteCache.delete(url);
  } else {
    cache.clear();
    siteCache.clear();
  }
  notify();
}

// ── Test hooks ──────────────────────────────────────────────────────

export function __resetCookieJarCacheForTests(): void {
  cache.clear();
  siteCache.clear();
  siteLoads.clear();
  siteEpoch = 0;
  listeners.clear();
  editedKeys.clear();
  installedFetcher = null;
  installedSiteFetcher = null;
  installedWriter = null;
}

export function __seedCookieJarForTests(url: string, cookies: readonly JarCookie[] | null): void {
  cache.set(url, { kind: 'resolved', cookies });
}

export function __seedSiteCookieJarForTests(url: string, cookies: readonly SiteJarCookie[] | null): void {
  siteCache.set(url, cookies);
}
