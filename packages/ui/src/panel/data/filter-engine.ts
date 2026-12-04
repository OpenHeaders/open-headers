import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import { currentHarEntry, lifecycleTransferredBytes } from './inspector-row-projection';
import { countRequestCookies, countSetCookies } from './network-columns';
import { isSiblingHost, type PageSite, readPageSite } from './page-site';
import { classifyRequestState } from './request-state';
import { buildNeedleMatcher, type TextMatchConfig, type TextMatcher } from './text-match';

/**
 * Toolbar-level coarse filters — mirrors the "More filters" menu
 * conventions. `hide*` filters exclude matching rows; `only*` filters
 * restrict the list to matching rows only. Multiple filters compose
 * via AND (a row must pass every active filter).
 */
export interface FilterConfig extends TextMatchConfig {
  /** Hide `data:` / `blob:` URLs (usually inline images, fonts). */
  hideDataUrls: boolean;
  /** Hide `chrome-extension://` / `moz-extension://` / etc. URLs. */
  hideExtensionUrls: boolean;
  /** Show ONLY requests to another host under `pageOrigin`'s registrable domain. */
  onlySubdomain: boolean;
  /** Show ONLY requests to a different origin from `pageOrigin`. */
  onlyThirdParty: boolean;
  /** Show ONLY requests the host reported as blocked. */
  onlyBlockedRequests: boolean;
  /** Show ONLY service-worker exchanges — worker-issued (⚙) or SW-served rows. */
  onlySwRequests: boolean;
  /** Show ONLY requests that carried cookies — the Cookies column's count. */
  onlySendsCookies: boolean;
  /** Show ONLY requests whose response set cookies — the Set Cookies column's count. */
  onlySetsCookies: boolean;
  /** Show ONLY rows an Open Headers rule verifiably applied to. */
  onlyRuleApplied: boolean;
  /** Inspected-window origin — the baseline `onlySubdomain` and `onlyThirdParty` compare against. */
  pageOrigin: string | null;
}

export const DEFAULT_FILTER_CONFIG: FilterConfig = {
  matchCase: false,
  wholeWord: false,
  regexMode: false,
  hideDataUrls: false,
  hideExtensionUrls: false,
  onlySubdomain: false,
  onlyThirdParty: false,
  onlyBlockedRequests: false,
  onlySwRequests: false,
  onlySendsCookies: false,
  onlySetsCookies: false,
  onlyRuleApplied: false,
  pageOrigin: null,
};

const EXTENSION_URL_RE = /^(chrome|moz|edge|safari-web)-extension:\/\//i;

function isExtensionUrl(url: string): boolean {
  return EXTENSION_URL_RE.test(url);
}

export type PropertyFilterKey =
  | 'domain'
  | 'status-code'
  | 'method'
  | 'mime-type'
  | 'has-response-header'
  | 'larger-than'
  | 'is';

const PROPERTY_KEYS = new Set<string>([
  'domain',
  'status-code',
  'method',
  'mime-type',
  'has-response-header',
  'larger-than',
  'is',
]);

export type FilterToken =
  | { type: 'text'; value: string; negated: boolean; match: TextMatcher }
  | { type: 'property'; key: PropertyFilterKey; value: string; negated: boolean }
  | { type: 'regex'; pattern: RegExp | null; error?: string };

function tokenizeInput(input: string): string[] {
  const tokens: string[] = [];
  let current = '';
  let inQuote = false;
  let quoteChar = '';

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (inQuote) {
      if (ch === quoteChar) {
        inQuote = false;
      } else {
        current += ch;
      }
    } else if (ch === '"' || ch === "'") {
      inQuote = true;
      quoteChar = ch;
    } else if (ch === ' ' || ch === '\t') {
      if (current) {
        tokens.push(current);
        current = '';
      }
    } else {
      current += ch;
    }
  }
  if (current) tokens.push(current);
  return tokens;
}

function parseSize(value: string): number {
  const match = value.match(/^(\d+(?:\.\d+)?)\s*(k|m|kb|mb)?$/i);
  if (!match) return Number.NaN;
  const num = Number.parseFloat(match[1]);
  const suffix = (match[2] ?? '').toLowerCase();
  if (suffix === 'k' || suffix === 'kb') return num * 1024;
  if (suffix === 'm' || suffix === 'mb') return num * 1024 * 1024;
  return num;
}

export function parseFilter(input: string, config: FilterConfig): FilterToken[] {
  const trimmed = input.trim();
  if (!trimmed) return [];

  if (config.regexMode) {
    const flags = config.matchCase ? '' : 'i';
    try {
      return [{ type: 'regex', pattern: new RegExp(trimmed, flags) }];
    } catch {
      return [{ type: 'regex', pattern: null, error: 'Invalid regular expression' }];
    }
  }

  const raw = tokenizeInput(trimmed);
  const tokens: FilterToken[] = [];

  for (const segment of raw) {
    let negated = false;
    let s = segment;

    if (s.startsWith('-') && s.length > 1) {
      negated = true;
      s = s.slice(1);
    }

    const colonIdx = s.indexOf(':');
    if (colonIdx > 0) {
      const key = s.slice(0, colonIdx).toLowerCase();
      const value = s.slice(colonIdx + 1);
      if (PROPERTY_KEYS.has(key) && value) {
        tokens.push({ type: 'property', key: key as PropertyFilterKey, value, negated });
        continue;
      }
    }

    tokens.push({ type: 'text', value: s, negated, match: buildNeedleMatcher(s, config) });
  }

  return tokens;
}

export function hasFilterError(tokens: FilterToken[]): boolean {
  return tokens.some((t) => t.type === 'regex' && t.pattern === null);
}

function transferredBytes(lc: RequestLifecycle): number {
  const t = lifecycleTransferredBytes(lc);
  if (t != null) return t;
  const cs = currentHarEntry(lc)?.response?.content?.size;
  if (typeof cs === 'number' && cs >= 0) return cs;
  return 0;
}

function isFromCache(lc: RequestLifecycle): boolean {
  if (lc.statusCode === 304) return true;
  if (lc.fromCache === true) return true;
  const har = currentHarEntry(lc);
  if (!har) return false;
  return har._fromCache === 'disk' || har._fromCache === 'memory' || har._servedFromCache === true;
}

function matchProperty(lc: RequestLifecycle, key: PropertyFilterKey, value: string): boolean {
  switch (key) {
    case 'domain': {
      try {
        const hostname = new URL(lc.url).hostname.toLowerCase();
        return hostname.includes(value.toLowerCase());
      } catch {
        return false;
      }
    }
    case 'status-code': {
      if (lc.statusCode == null) return false;
      return String(lc.statusCode) === value;
    }
    case 'method':
      return lc.method.toLowerCase() === value.toLowerCase();
    case 'mime-type': {
      const mime = (currentHarEntry(lc)?.response?.content?.mimeType ?? '').toLowerCase();
      return mime.includes(value.toLowerCase());
    }
    case 'has-response-header': {
      const headers = currentHarEntry(lc)?.response?.headers;
      if (!headers) return false;
      const target = value.toLowerCase();
      return headers.some((h) => h.name.toLowerCase() === target);
    }
    case 'larger-than': {
      const threshold = parseSize(value);
      if (Number.isNaN(threshold)) return false;
      return transferredBytes(lc) > threshold;
    }
    case 'is': {
      if (value.toLowerCase() === 'from-cache') return isFromCache(lc);
      return false;
    }
  }
}

function matchToken(lc: RequestLifecycle, token: FilterToken): boolean {
  switch (token.type) {
    case 'text': {
      const result = token.match(lc.url);
      return token.negated ? !result : result;
    }
    case 'property': {
      const result = matchProperty(lc, token.key, token.value);
      return token.negated ? !result : result;
    }
    case 'regex': {
      if (!token.pattern) return true;
      return token.pattern.test(lc.url);
    }
  }
}

export function matchesUrlFilter(lc: RequestLifecycle, tokens: readonly FilterToken[]): boolean {
  for (const token of tokens) {
    if (!matchToken(lc, token)) return false;
  }
  return true;
}

function isDataOrBlobUrl(url: string): boolean {
  return url.startsWith('data:') || url.startsWith('blob:');
}

/**
 * Strict first-party check — returns true only when we're *sure* the
 * URL shares the page's origin. Unparseable URLs return false (we
 * can't assert same-origin), which keeps defensive "don't silently
 * hide unparseable rows" behavior in the `onlyThirdParty` branch.
 */
function isFirstParty(url: string, pageOrigin: string): boolean {
  try {
    return new URL(url).origin === pageOrigin;
  } catch {
    return false;
  }
}

/**
 * A subdomain request — sent to another host that shares the page's
 * registrable domain (`api.openheaders.com` from `app.openheaders.com`,
 * the apex from a subdomain). The page's own host is not one, and an
 * unparseable URL never is.
 */
function isSubdomainRequest(url: string, pageOrigin: string): boolean {
  if (pageSite?.origin !== pageOrigin) pageSite = readPageSite(pageOrigin);
  let host: string;
  try {
    host = new URL(url).hostname;
  } catch {
    return false;
  }
  return isSiblingHost(host, pageSite);
}

/** The page's side of the subdomain check, kept for the last origin
 *  asked about — the row filter asks once per row. */
let pageSite: PageSite | undefined;

/**
 * A service-worker exchange, from either side of the worker: a row the
 * worker itself issued (the ⚙ family — both capture planes stamp
 * `issuedByWorker` on their mints), or a page row whose response was
 * served by the worker's `respondWith` (the host HAR's verdict — the
 * same fact the Size column's "(ServiceWorker)" state reads).
 */
function isServiceWorkerExchange(lc: RequestLifecycle): boolean {
  if (lc.issuedByWorker !== undefined) return true;
  return currentHarEntry(lc)?.response?._fetchedViaServiceWorker === true;
}

/**
 * Coarse row filters applied before the URL-filter token pass. Kept
 * separate so the URL filter stays purely about URL/header/method
 * token semantics and toolbar toggles stay an obvious pre-filter.
 *
 * `onlyRuleApplied` is NOT decided here — rule fires live beside the
 * lifecycle on the row, so the row-level bridge (`matchesPanelFilters`)
 * owns that flag.
 */
export function passesRowFilters(lc: RequestLifecycle, config: FilterConfig): boolean {
  if (config.hideDataUrls && isDataOrBlobUrl(lc.url)) return false;
  if (config.hideExtensionUrls && isExtensionUrl(lc.url)) return false;
  if (config.onlySubdomain && config.pageOrigin != null && !isSubdomainRequest(lc.url, config.pageOrigin)) return false;
  if (config.onlyThirdParty && config.pageOrigin != null && isFirstParty(lc.url, config.pageOrigin)) return false;
  if (config.onlyBlockedRequests) {
    const s = classifyRequestState(lc);
    if (s.kind !== 'blocked' && s.kind !== 'failed') return false;
  }
  if (config.onlySwRequests && !isServiceWorkerExchange(lc)) return false;
  if (config.onlySendsCookies && countRequestCookies(lc) === 0) return false;
  if (config.onlySetsCookies && countSetCookies(lc) === 0) return false;
  return true;
}
