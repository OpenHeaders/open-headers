/**
 * The hosts whose cookies concern the inspected page — its own, its
 * frames', and every host a request of its reached. Cookies belong to
 * hosts, not to frames, so this roster (and not the frame list the
 * other Storage sections are scoped by) is what the Cookies section
 * chooses from. Pure.
 *
 * A request reaches every host of its redirect chain: each hop was
 * sent that host's cookies and may have set some, so each hop counts,
 * not the final URL alone. A WebSocket handshake carries cookies as an
 * HTTP request to the same host does.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { StorageScope } from '../../host-storage-inspector';
import { isSiblingHost, readPageSite } from '../page-site';
import type { ScopeEntry } from '../scope-selection';
import type { JarCookie } from './cookie-jar-cache';

/** One host of the roster — its `key` and its `label` are both the host
 *  name. */
export interface CookieHost extends ScopeEntry {
  /** The URL the host's jar is read, explained and written through. */
  url: string;
}

function cookieHost(host: string, url: string, relation: CookieHost['relation']): CookieHost {
  return { key: host, label: host, url, relation };
}

type FrameScope = Pick<StorageScope, 'origin' | 'url' | 'isMainFrame'>;
type RequestChain = Pick<RequestLifecycle, 'url' | 'redirectHops'>;

/** Every URL a request was sent to: each redirect hop, then where it ended. */
export function* requestChainUrls(requests: Iterable<RequestChain>): Generator<string> {
  for (const request of requests) {
    for (const hop of request.redirectHops) yield hop.sourceUrl;
    yield request.url;
  }
}

const COOKIE_ORIGIN_RE = /^(?:https?|wss?):\/\/[^/?#]+/i;

/**
 * The distinct origins cookies travel to in a list of request URLs, in
 * first-seen order — http(s) as is, a WebSocket address as the http(s)
 * origin its handshake is sent to. A URL is parsed once per distinct
 * origin, never once per request: the list is re-read as requests
 * stream in.
 */
export function requestOrigins(urls: Iterable<string>): string[] {
  const prefixes = new Set<string>();
  const origins = new Set<string>();
  for (const url of urls) {
    const prefix = COOKIE_ORIGIN_RE.exec(url)?.[0];
    if (prefix === undefined || prefixes.has(prefix)) continue;
    prefixes.add(prefix);
    try {
      origins.add(new URL(prefix.replace(/^ws/i, 'http')).origin);
    } catch {
      // Not an origin a jar can be read through.
    }
  }
  return [...origins];
}

function httpUrl(url: string): URL | null {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:' ? parsed : null;
  } catch {
    return null;
  }
}

/** The origin of the URL a host's jar is read through — how a jump
 *  into the Cookies section names that host. */
export function jarUrlOrigin(url: string): string | null {
  return httpUrl(url)?.origin ?? null;
}

/** Whether a jar is read through `https` — a cookie that is not Secure
 *  is written through its jar's own scheme. */
export function isHttpsJarUrl(url: string | undefined): boolean {
  return url !== undefined && httpUrl(url)?.protocol === 'https:';
}

type PlacedCookie = Pick<JarCookie, 'domain' | 'secure'> & { hostOnly?: boolean };

/**
 * Whether a host's jar holds a cookie: the cookie is the host's own or
 * a subdomain's, or a domain cookie of one of its parents. A host-only
 * cookie of a parent is in no jar but its own — and where a cookie does
 * not say, the jar's own mark does: a domain cookie is stored dotted.
 */
function hostHoldsCookie(host: string, cookie: PlacedCookie): boolean {
  const cookieHost = cookie.domain.replace(/^\./, '');
  if (cookieHost === host || cookieHost.endsWith(`.${host}`)) return true;
  const hostOnly = cookie.hostOnly ?? !cookie.domain.startsWith('.');
  return !hostOnly && host.endsWith(`.${cookieHost}`);
}

function cookieOwnOrigin(cookie: PlacedCookie): string {
  return `${cookie.secure ? 'https' : 'http'}://${cookie.domain.replace(/^\./, '')}`;
}

/**
 * The origin that lists a cookie in the Cookies section: the first host
 * of the roster whose jar holds it, else the cookie's own host — a
 * cookie written to a host the page never reached is listed through
 * that host.
 */
export function cookieListingOrigin(cookie: PlacedCookie, roster: readonly CookieHost[]): string {
  const holder = roster.find((entry) => hostHoldsCookie(entry.key, cookie));
  return (holder === undefined ? null : jarUrlOrigin(holder.url)) ?? cookieOwnOrigin(cookie);
}

/**
 * The URL a cookie's document reads the jar through: the scope it was
 * opened from while that host's jar holds the cookie, else the cookie's
 * own host.
 */
export function cookieReadUrl(cookie: PlacedCookie, scopeUrl: string): string {
  const scopeHost = httpUrl(scopeUrl)?.hostname;
  return scopeHost !== undefined && hostHoldsCookie(scopeHost, cookie) ? scopeUrl : `${cookieOwnOrigin(cookie)}/`;
}

const byHost = (a: CookieHost, b: CookieHost): number => a.key.localeCompare(b.key);

/**
 * The page's cookie hosts: the page first, then its frames, then the
 * other hosts of its site, then other sites — each group by name, so
 * the order holds still while requests arrive. A host is listed once,
 * under its closest relation, whatever ports and schemes it was reached
 * on; one reached over both http and https is read through https, the
 * address every one of its cookies is sent to. A page with no http(s)
 * address has no cookie hosts.
 */
export function cookieHostRoster(frames: readonly FrameScope[], origins: readonly string[]): CookieHost[] {
  const mainFrame = frames.find((frame) => frame.isMainFrame) ?? frames[0];
  const pageUrl = mainFrame === undefined ? null : httpUrl(mainFrame.url);
  if (mainFrame === undefined || pageUrl === null) return [];

  const site = readPageSite(pageUrl.origin);
  const page = cookieHost(pageUrl.hostname, mainFrame.url, 'page');
  const hosts = new Map<string, CookieHost>([[page.key, page]]);

  for (const frame of frames) {
    const host = httpUrl(frame.url)?.hostname;
    if (host !== undefined && !hosts.has(host)) hosts.set(host, cookieHost(host, frame.url, 'frame'));
  }
  for (const origin of origins) {
    const parsed = httpUrl(origin);
    if (parsed === null) continue;
    const held = hosts.get(parsed.hostname);
    if (held === undefined) {
      const relation = isSiblingHost(parsed.hostname, site) ? 'site' : 'other';
      hosts.set(parsed.hostname, cookieHost(parsed.hostname, `${parsed.origin}/`, relation));
    } else if (
      held.relation !== 'page' &&
      held.relation !== 'frame' &&
      held.url.startsWith('http:') &&
      parsed.protocol === 'https:'
    ) {
      hosts.set(held.key, { ...held, url: `${parsed.origin}/` });
    }
  }

  const rest = [...hosts.values()].filter((entry) => entry !== page);
  const group = (relation: CookieHost['relation']): CookieHost[] =>
    rest.filter((entry) => entry.relation === relation).sort(byHost);
  return [page, ...group('frame'), ...group('site'), ...group('other')];
}
