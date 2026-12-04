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

/** How a host relates to the page: the page's own, one of its frames',
 *  another host of the page's site, or another site altogether. */
export type CookieHostRelation = 'page' | 'frame' | 'site' | 'other';

export interface CookieHost {
  host: string;
  /** The URL the host's jar is read, explained and written through. */
  url: string;
  relation: CookieHostRelation;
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

const byHost = (a: CookieHost, b: CookieHost): number => a.host.localeCompare(b.host);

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
  const page: CookieHost = { host: pageUrl.hostname, url: mainFrame.url, relation: 'page' };
  const hosts = new Map<string, CookieHost>([[page.host, page]]);

  for (const frame of frames) {
    const host = httpUrl(frame.url)?.hostname;
    if (host !== undefined && !hosts.has(host)) hosts.set(host, { host, url: frame.url, relation: 'frame' });
  }
  for (const origin of origins) {
    const parsed = httpUrl(origin);
    if (parsed === null) continue;
    const held = hosts.get(parsed.hostname);
    if (held === undefined) {
      const relation = isSiblingHost(parsed.hostname, site) ? 'site' : 'other';
      hosts.set(parsed.hostname, { host: parsed.hostname, url: `${parsed.origin}/`, relation });
    } else if (
      held.relation !== 'page' &&
      held.relation !== 'frame' &&
      held.url.startsWith('http:') &&
      parsed.protocol === 'https:'
    ) {
      hosts.set(held.host, { ...held, url: `${parsed.origin}/` });
    }
  }

  const rest = [...hosts.values()].filter((entry) => entry !== page);
  const group = (relation: CookieHostRelation): CookieHost[] =>
    rest.filter((entry) => entry.relation === relation).sort(byHost);
  return [page, ...group('frame'), ...group('site'), ...group('other')];
}
