/**
 * Rule Matcher — single source of truth for the question
 * "does a URL match this rule?".
 *
 * This module is platform-agnostic. Both the browser extension and the
 * desktop app's proxy/rule engine should use these primitives so a rule
 * authored in either UI has identical matching semantics everywhere.
 *
 * Layers:
 *
 *   1. `formatUrlPattern(raw)` — normalizes user-entered patterns (e.g.
 *      'example.com' → '*://example.com/*') into canonical Chrome MV3
 *      `urlFilter` form. Matches chrome.declarativeNetRequest semantics.
 *
 *   2. `compilePatternToRegexSource(pattern)` — turns a urlFilter into a
 *      plain regex source string suitable for `new RegExp(src, 'i')`. The
 *      resulting regex is anchored at start only (prefix match), matching
 *      Chrome's urlFilter semantics.
 *
 *   3. `matchRuleUrl(url, rule)` — THE decision. The rule's URL conditions
 *      combine the way Chrome combines them: one of its url-filter /
 *      url-regex values must match, AND one of its request-domains
 *      (subdomains included), AND none of its exclude-request-domains.
 *      Returns the pattern that admitted the URL, for annotation;
 *      `doesUrlMatchRule` is its boolean form.
 *
 *   4. `compilePageRequestGate(rule, kind, pageUrl)` — the same decision, with
 *      the rule's other request conditions, as plain data a page script can
 *      carry; `compilePageReplyGate(rule)` is its twin for the reply.
 *
 * Note: none of this depends on the Chrome APIs. All inputs are raw
 * strings and typed rule objects. Perfect-fit for core.
 */

import type { Rule, RuleCondition } from '../types';
import { applyDomainValueCleanup, validateDomainValues } from './condition-validation';
import { registrableDomain } from './registrable-domain';

// ── Types ────────────────────────────────────────────────────────

export type MatchPatternKind = 'url-filter' | 'url-regex';

export interface MatchPattern {
  /** The url-filter or the regex source, as authored. */
  pattern: string;
  kind: MatchPatternKind;
}

/** The part of a rule its URL decision reads. */
export type RuleUrlConditions = Pick<Rule, 'conditions'>;

// ── Pattern normalization ────────────────────────────────────────

/**
 * Convert a user-entered domain/URL pattern into the canonical MV3
 * declarativeNetRequest urlFilter string. This is the single
 * normalization function — both DNR rule construction and in-memory
 * matching use it so they stay in sync.
 *
 * Supported inputs:
 *   "example.com"             → "*://example.com/*"
 *   "*.example.com"           → "*://*.example.com/*"
 *   "example.com/api"         → "*://example.com/api"
 *   "example.com/api/*"       → "*://example.com/api/*"
 *   "localhost:3000"          → "*://localhost:3000/*"
 *   "192.168.1.1:8080"        → "*://192.168.1.1:8080/*"
 *   "https://example.com/*"   → "https://example.com/*"
 *   "*"                       → "*"
 */
export function formatUrlPattern(domain: string): string {
  let urlFilter = domain.trim();

  if (urlFilter === '*') return '*';

  if (urlFilter.includes('://')) {
    const protocolEnd = urlFilter.indexOf('://') + 3;
    const afterProtocol = urlFilter.substring(protocolEnd);
    if (!afterProtocol.includes('/')) {
      urlFilter = `${urlFilter}/*`;
    }
    return urlFilter;
  }

  urlFilter = `*://${urlFilter}`;
  const protocolEnd = urlFilter.indexOf('://') + 3;
  const afterProtocol = urlFilter.substring(protocolEnd);
  if (!afterProtocol.includes('/')) {
    urlFilter = `${urlFilter}/*`;
  }

  return urlFilter;
}

// ── Pattern → regex source ───────────────────────────────────────

/** A urlFilter in the one form every compiler builds from: lowercase, scheme
 *  filled in, IDN host in punycode, default ports dropped. */
export interface NormalizedUrlFilter {
  urlFilter: string;
  /** True → matches from the start of the URL; false → a path fragment that
   *  matches anywhere in it. Either way the end is open. */
  anchored: boolean;
}

/**
 * Normalize an authored urlFilter pattern for compilation. Returns `null`
 * for the match-all `'*'` sentinel.
 */
export function normalizeUrlFilter(pattern: string): NormalizedUrlFilter | null {
  const trimmed = pattern.trim().toLowerCase();
  if (trimmed === '*') return null;

  // Chrome's urlFilter is a SUBSTRING match unless anchored. A pattern
  // starting with '/' is a path fragment ('/api/echo') — the domain
  // normalization below would mint '*:///api/echo', which no URL
  // contains, so the wire plane (raw urlFilter → DNR) would match while
  // every projection built on this normalization denied it. Keep path
  // fragments as the unanchored substring Chrome matches.
  if (trimmed.startsWith('/')) return { urlFilter: trimmed, anchored: false };

  let urlFilter = formatUrlPattern(trimmed);

  // IDN normalization — if pattern contains non-ASCII, parse it as a
  // URL and re-emit the normalized hostname.
  try {
    // biome-ignore lint/suspicious/noControlCharactersInRegex: intentional — detecting non-ASCII for IDN normalization
    if (/[^\x00-\x7F]/.test(urlFilter)) {
      const patternUrl = new URL(urlFilter.replace('*://', 'http://'));
      urlFilter = formatUrlPattern(patternUrl.hostname.toLowerCase());
    }
  } catch {
    // Pattern is not a valid URL — fall through with original.
  }

  // Normalize default ports (match the normalization applied to URLs
  // being tested, so a pattern with :80 still matches a URL stripped of :80).
  urlFilter = urlFilter.replace(/:80\//, '/').replace(/:443\//, '/');

  return { urlFilter, anchored: true };
}

/**
 * Compile a urlFilter pattern into a regex source string (no flags)
 * whose semantics match Chrome's declarativeNetRequest urlFilter:
 *
 *   - `*` wildcards become `.*`
 *   - Special regex characters are escaped
 *   - Anchored at start only (`^`) — urlFilter is a prefix match, not
 *     a full match: '*://example.com/api' matches
 *     'https://example.com/api/v2/users'
 *   - Case-insensitive matching is the caller's responsibility via the
 *     'i' flag on `new RegExp(src, 'i')`
 *
 * Returns `null` for the match-all `'*'` sentinel — callers should
 * treat null as "matches every URL".
 */
export function compilePatternToRegexSource(pattern: string): string | null {
  const normalized = normalizeUrlFilter(pattern);
  if (normalized === null) return null;
  // Escape regex specials, then expand `*` to `.*`.
  const regexSource = normalized.urlFilter.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*');
  return normalized.anchored ? `^${regexSource}` : regexSource;
}

// ── Rule conditions → URL parts ──────────────────────────────────

function conditionValues(rule: RuleUrlConditions, type: RuleCondition['type']): string[] {
  return rule.conditions
    .filter((c) => c.type === type)
    .flatMap((c) => c.values.map((v) => v.trim()))
    .filter(Boolean);
}

/** The rule's url-filter and url-regex values. Only part of the URL decision —
 *  to ask whether a URL matches, use {@link matchRuleUrl}. */
export function getRuleUrlPatterns(rule: RuleUrlConditions): MatchPattern[] {
  return [
    ...conditionValues(rule, 'url-filter').map((pattern): MatchPattern => ({ pattern, kind: 'url-filter' })),
    ...conditionValues(rule, 'url-regex').map((pattern): MatchPattern => ({ pattern, kind: 'url-regex' })),
  ];
}

/** Domain values in the form that reaches Chrome — the resolver's own cleanup,
 *  so a raw rule and its resolved form take the same URLs. */
function domainValues(rule: RuleUrlConditions, type: 'request-domains' | 'exclude-request-domains'): string[] {
  const conditions = rule.conditions.map((c) =>
    c.type === type ? applyDomainValueCleanup(c, validateDomainValues(c)) : c,
  );
  return conditionValues({ conditions }, type);
}

/** The rule's request-domains, cleaned. Only part of the URL decision. */
export function getRuleRequestDomains(rule: RuleUrlConditions): string[] {
  return domainValues(rule, 'request-domains');
}

/**
 * True when the rule says which URLs it takes. A rule that does not matches
 * nothing here; callers that read "no URL conditions" as "every URL" check
 * this first, with {@link isUrlDomainExcluded} for the excluded domains.
 */
export function hasUrlScope(rule: RuleUrlConditions): boolean {
  return getRuleUrlPatterns(rule).length > 0 || getRuleRequestDomains(rule).length > 0;
}

// ── The URL decision ─────────────────────────────────────────────

/** The host of a cleaned domain value, IDN in punycode, or `null` for a value
 *  that is no bare host even then (it carries a path). */
export function plainDomainHost(domain: string): string | null {
  const normalized = normalizeUrlFilter(domain);
  if (normalized === null || !normalized.anchored) return null;
  return /^\*:\/\/([^/*:?]+)\/\*$/.exec(normalized.urlFilter)?.[1] ?? null;
}

/** A domain value as a start-anchored regex source: the host and every
 *  subdomain, on any port. A value that is no bare host matches as the
 *  urlFilter it reads as. */
function domainRegexSource(domain: string): string {
  const host = plainDomainHost(domain);
  if (host === null) return compilePatternToRegexSource(formatUrlPattern(domain)) ?? '^';
  return `^[^:/?#]+://(?:[^/?#]*[.@])?${host.replace(/[.+?^${}()|[\]\\]/g, '\\$&')}(?::\\d*)?(?:[/?#]|$)`;
}

interface UrlAlternative {
  /** The url-filter or url-regex as authored, or the cleaned domain. */
  readonly pattern: string;
  readonly source: string;
  readonly regex: RegExp;
}

/**
 * Compile a rule's URL conditions into alternatives — a URL matches the rule
 * when it matches any one. The domain conditions sit inside every alternative
 * as lookaheads, with any `extraGates` of the caller's. A regex that does not
 * compile admits nothing.
 */
function compileAlternatives(rule: RuleUrlConditions, extraGates = ''): readonly UrlAlternative[] {
  const patterns = getRuleUrlPatterns(rule);
  const domains = getRuleRequestDomains(rule);
  const excluded = domainValues(rule, 'exclude-request-domains');
  const anyOf = (values: string[]): string => values.map(domainRegexSource).join('|');
  const excludedGate = excluded.length > 0 ? `(?!${anyOf(excluded)})` : '';
  const domainGate = patterns.length > 0 && domains.length > 0 ? `(?=${anyOf(domains)})` : '';
  const gates = extraGates + excludedGate + domainGate;

  const sources = patterns.length
    ? patterns.map(({ pattern, kind }) => {
        const source = kind === 'url-regex' ? pattern : (compilePatternToRegexSource(pattern) ?? '.*');
        return { pattern, source: gates ? `^${gates}[\\s\\S]*?(?:${source})` : source };
      })
    : domains.map((pattern) => ({ pattern, source: `${gates && `^${gates}`}${domainRegexSource(pattern)}` }));

  return sources.flatMap(({ pattern, source }): UrlAlternative[] => {
    try {
      return [{ pattern, source, regex: new RegExp(source, 'i') }];
    } catch {
      return [];
    }
  });
}

/** Keyed by the conditions array: an edited or re-resolved rule carries a new
 *  one. Requests are matched against every rule, so compiling once matters. */
const alternativesByConditions = new WeakMap<readonly RuleCondition[], readonly UrlAlternative[]>();

function alternativesOf(rule: RuleUrlConditions): readonly UrlAlternative[] {
  let alternatives = alternativesByConditions.get(rule.conditions);
  if (!alternatives) {
    alternatives = compileAlternatives(rule);
    alternativesByConditions.set(rule.conditions, alternatives);
  }
  return alternatives;
}

/**
 * The pattern that admits `url` to the rule — the url-filter or url-regex, or
 * the domain of a rule that has no other URL condition — or `null` when the
 * rule does not take the URL. A rule with no URL conditions takes none (see
 * {@link hasUrlScope}). The URL is expected to be normalized already
 * (lowercase host, no fragment, default ports removed).
 */
export function matchRuleUrl(url: string, rule: RuleUrlConditions): string | null {
  return alternativesOf(rule).find((alternative) => alternative.regex.test(url))?.pattern ?? null;
}

/** Whether the rule's URL conditions take `url` (see {@link matchRuleUrl}). */
export function doesUrlMatchRule(url: string, rule: RuleUrlConditions): boolean {
  return matchRuleUrl(url, rule) !== null;
}

/** Whether one of the rule's exclude-request-domains covers `url`. Already part
 *  of {@link matchRuleUrl}; for rules without a URL scope of their own. */
export function isUrlDomainExcluded(url: string, rule: RuleUrlConditions): boolean {
  return domainValues(rule, 'exclude-request-domains').some((d) => new RegExp(domainRegexSource(d), 'i').test(url));
}

// ── Method matching ──────────────────────────────────────────────

/**
 * Test an HTTP method against a rule's `request-methods` /
 * `exclude-request-methods` conditions. Mirrors Chrome DNR semantics:
 * a rule with no method condition matches every method; comparison is
 * case-insensitive. Conditions AND together — an include list the
 * method is absent from, or an exclude list it appears in, rejects.
 */
export function doesMethodMatchRule(method: string, rule: Rule): boolean {
  const m = method.trim().toLowerCase();
  if (!m) return true;
  for (const c of rule.conditions) {
    if (c.type === 'request-methods') {
      if (!c.values.some((v) => v.trim().toLowerCase() === m)) return false;
    } else if (c.type === 'exclude-request-methods') {
      if (c.values.some((v) => v.trim().toLowerCase() === m)) return false;
    }
  }
  return true;
}

// ── Resource-type matching ───────────────────────────────────────

/**
 * Resource-type vocabulary map: the model's names → Chrome DNR names.
 * Single source of truth — both DNR rule compilation and attribution
 * matching use it so a resource-type condition gates identically on
 * the wire and in the fire ledger.
 */
export const MODEL_TO_DNR_RESOURCE_TYPE: Record<string, string> = {
  page: 'main_frame',
  xhr: 'xmlhttprequest',
  script: 'script',
  stylesheet: 'stylesheet',
  image: 'image',
  font: 'font',
  media: 'media',
  websocket: 'websocket',
  other: 'other',
};

/**
 * Test an observed request's resource type (Chrome DNR/webRequest vocab,
 * e.g. 'xmlhttprequest', 'image') against a rule's `resource-types` /
 * `exclude-resource-types` conditions (model vocab, e.g. 'xhr', 'image').
 * No resource-type condition → matches every type. Values already in DNR
 * vocab pass through unmapped.
 */
export function doesResourceTypeMatchRule(resourceType: string, rule: Rule): boolean {
  const toDnr = (v: string): string => {
    const trimmed = v.trim();
    return MODEL_TO_DNR_RESOURCE_TYPE[trimmed] ?? trimmed;
  };
  for (const c of rule.conditions) {
    if (c.type === 'resource-types') {
      if (!c.values.some((v) => toDnr(v) === resourceType)) return false;
    } else if (c.type === 'exclude-resource-types') {
      if (c.values.some((v) => toDnr(v) === resourceType)) return false;
    }
  }
  return true;
}

// ── Initiator-domain matching ────────────────────────────────────

/**
 * Test a hostname against a DNR-style domain list: a domain matches the
 * host itself and every subdomain (`openheaders.com` matches both
 * `openheaders.com` and `app.openheaders.com`). Mirrors Chrome's
 * `initiatorDomains` / `excludedInitiatorDomains` semantics.
 */
export function doesHostMatchDomains(host: string, domains: string[]): boolean {
  const h = host.toLowerCase();
  for (const d of domains) {
    const domain = d.trim().toLowerCase();
    if (!domain) continue;
    if (h === domain || h.endsWith(`.${domain}`)) return true;
  }
  return false;
}

/**
 * Test a request's initiator hostname against a rule's
 * `initiator-domains` / `exclude-initiator-domains` conditions. Same
 * subdomain semantics as {@link doesHostMatchDomains}. No initiator
 * condition → matches every initiator.
 */
export function doesInitiatorMatchRule(initiatorHost: string, rule: Rule): boolean {
  for (const c of rule.conditions) {
    if (c.type === 'initiator-domains') {
      if (!doesHostMatchDomains(initiatorHost, c.values)) return false;
    } else if (c.type === 'exclude-initiator-domains') {
      if (doesHostMatchDomains(initiatorHost, c.values)) return false;
    }
  }
  return true;
}

// ── Domain-type matching ─────────────────────────────────────────

/** The rule's domain-type as a lookahead over the request URL, for requests
 *  `initiatorUrl` makes: first party is that URL's own site. `''` = the rule
 *  has no domain-type. */
function partyGate(rule: RuleUrlConditions, initiatorUrl: string): string {
  const [party] = conditionValues(rule, 'domain-type');
  if (!party) return '';
  const site = registrableDomain(initiatorUrl);
  // An initiator with no site of its own is nobody's first party.
  const ownSite = site === null ? '[]' : domainRegexSource(site);
  return party === 'firstParty' ? `(?=${ownSite})` : `(?!${ownSite})`;
}

/** Test a request against a rule's `domain-type` condition: whether the URL is
 *  on the initiator's own site (its registrable domain). */
export function doesDomainTypeMatchRule(url: string, initiatorUrl: string, rule: RuleUrlConditions): boolean {
  return new RegExp(`^${partyGate(rule, initiatorUrl)}`, 'i').test(url);
}

// ── Response-header matching ─────────────────────────────────────

/**
 * True when the rule carries a configured `response-header` /
 * `exclude-response-header` condition — a gate Chrome judges only when
 * the response arrives, so a request-start observation cannot prove the
 * rule acted. Rows without a header name are unconfigured and ship no
 * DNR field, so they don't gate.
 */
export function isResponseGatedRule(rule: Rule): boolean {
  return rule.conditions.some(
    (c) => (c.type === 'response-header' || c.type === 'exclude-response-header') && (c.headerName ?? '').trim() !== '',
  );
}

/**
 * Test observed response headers against a rule's `response-header` /
 * `exclude-response-header` conditions, mirroring Chrome DNR semantics:
 *
 *   - Header names compare case-insensitively; a condition with values
 *     matches when ANY item of the header matches ANY value pattern (the
 *     whole item, case-insensitive, `*` = any run, `?` = at most one
 *     character, `\` escapes). A header's items are its comma-separated
 *     parts, over every instance of it ({@link headerItemSource}). No
 *     values = presence alone matches.
 *   - Multiple `response-header` rows OR together (Chrome's
 *     `responseHeaders[]` array matches on any entry); any matching
 *     `exclude-response-header` row rejects.
 *   - No configured response-header conditions → matches every response.
 */
export function doesResponseHeaderMatchRule(headers: readonly { name: string; value: string }[], rule: Rule): boolean {
  let hasInclude = false;
  let includeMatched = false;
  for (const c of rule.conditions) {
    if (c.type !== 'response-header' && c.type !== 'exclude-response-header') continue;
    const name = (c.headerName ?? '').trim();
    if (!name) continue;
    const matched = headerConditionMatches(headers, name, c.values);
    if (c.type === 'response-header') {
      hasInclude = true;
      if (matched) includeMatched = true;
    } else if (matched) {
      return false;
    }
  }
  return hasInclude ? includeMatched : true;
}

function headerConditionMatches(
  headers: readonly { name: string; value: string }[],
  headerName: string,
  values: string[],
): boolean {
  const target = headerName.toLowerCase();
  const instances = headers.filter((h) => h.name.toLowerCase() === target);
  if (instances.length === 0) return false;
  const patterns = headerValueRegexSources(values).map((source) => new RegExp(source, 'i'));
  if (patterns.length === 0) return true;
  const itemSource = headerItemSource(target);
  const itemsOf = (value: string): string[] =>
    itemSource === null ? [value] : (value.match(new RegExp(itemSource, 'g')) ?? ['']).map((item) => item.trim());
  return instances.some((h) => itemsOf(h.value).some((item) => patterns.some((p) => p.test(item))));
}

/** Headers whose value has commas of its own: Chrome never splits them. */
const WHOLE_VALUE_HEADERS: ReadonlySet<string> = new Set([
  'date',
  'expires',
  'last-modified',
  'location',
  'proxy-authenticate',
  'retry-after',
  'set-cookie',
  'strict-transport-security',
  'www-authenticate',
]);

/** A regex source for one item of the header's value — what stands between
 *  commas, a quoted string kept whole — or `null` when the value is one item. */
function headerItemSource(headerName: string): string | null {
  return WHOLE_VALUE_HEADERS.has(headerName.toLowerCase()) ? null : '(?:[^,"]|"(?:\\\\.|[^"\\\\])*"?)+';
}

function headerValueRegexSources(values: string[]): string[] {
  return values
    .map((v) => v.trim())
    .filter(Boolean)
    .map(headerValueRegexSource);
}

function headerValueRegexSource(pattern: string): string {
  let source = '';
  for (let i = 0; i < pattern.length; i++) {
    const ch = pattern[i];
    if (ch === '\\' && i + 1 < pattern.length) {
      source += escapeRegexChar(pattern[i + 1]);
      i++;
    } else if (ch === '*') {
      source += '.*';
    } else if (ch === '?') {
      source += '.?';
    } else {
      source += escapeRegexChar(ch);
    }
  }
  return `^${source}$`;
}

function escapeRegexChar(ch: string): string {
  return /[.*+?^${}()|[\]\\]/.test(ch) ? `\\${ch}` : ch;
}

// ── GraphQL body gate ────────────────────────────────────────────

/**
 * The GraphQL-filter surface of a body-touching action — structurally
 * satisfied by both `RequestBodyAction` and `ResponseAction`, so every
 * enforcement plane (CDP `Fetch` reaction, proxy MITM path) judges the
 * gate through this one function.
 */
export interface GraphqlBodyGate {
  readonly resourceType?: 'rest' | 'graphql';
  readonly graphqlFilter?: { readonly key: string; readonly operator: 'Equals' | 'Contains'; readonly value: string };
}

/**
 * True unless a GraphQL filter is active and the request body fails it.
 *
 * `bodyText === undefined` means the observing plane could not read the
 * body (too large for its inline bound, or absent) — the gate then sees
 * no body and a filtered rule does NOT fire, the same documented bound
 * on every plane.
 */
export function doesGraphqlBodyGatePass(action: GraphqlBodyGate, bodyText: string | undefined): boolean {
  if (action.resourceType !== 'graphql' || !action.graphqlFilter?.key) return true;
  const filter = action.graphqlFilter;
  const bodyStr = bodyText ?? '';
  if (bodyStr.length === 0) return false;
  try {
    const parsed: unknown = JSON.parse(bodyStr);
    if (parsed == null || typeof parsed !== 'object') return false;
    const value = (parsed as Record<string, unknown>)[filter.key];
    if (typeof value !== 'string') return false;
    return filter.operator === 'Contains' ? value.includes(filter.value) : value === filter.value;
  } catch {
    return false;
  }
}

// ── Page scripts ─────────────────────────────────────────────────

/** Which requests a page script stands in front of, in Chrome's vocabulary:
 *  fetch, XHR and event streams are one resource type, sockets another. */
export type PageRequestKind = 'xmlhttprequest' | 'websocket';

/** What a page script is handed to tell the rule's requests from others. Plain
 *  data: it is serialized into the page. */
export interface PageRequestGate {
  /** Case-insensitive; any one matching the absolute URL takes it. */
  regexSources: string[];
  /** Upper-case; absent = every method. */
  methods?: string[];
  excludedMethods?: string[];
}

/**
 * A rule's request conditions as a page script's gate, or `null` when the rule
 * takes no request of that kind from a page. `pageUrl` is the page the script
 * runs in; a rule with a domain-type means nothing without one. Initiator
 * domains are not here: they decide whether the script is installed at all.
 */
export function compilePageRequestGate(rule: Rule, kind: PageRequestKind, pageUrl?: string): PageRequestGate | null {
  if (!doesResourceTypeMatchRule(kind, rule)) return null;
  const hasParty = conditionValues(rule, 'domain-type').length > 0;
  if (hasParty && pageUrl === undefined) return null;
  const alternatives = hasParty ? compileAlternatives(rule, partyGate(rule, pageUrl ?? '')) : alternativesOf(rule);
  if (alternatives.length === 0) return null;

  const methods = conditionValues(rule, 'request-methods').map((m) => m.toUpperCase());
  const excludedMethods = conditionValues(rule, 'exclude-request-methods').map((m) => m.toUpperCase());
  const gate: PageRequestGate = { regexSources: alternatives.map((alternative) => alternative.source) };
  if (kind === 'websocket') {
    // A socket has no method: Chrome leaves it out of any rule that names some.
    return methods.length > 0 ? null : gate;
  }
  if (methods.length > 0) gate.methods = methods;
  if (excludedMethods.length > 0) gate.excludedMethods = excludedMethods;
  return gate;
}

/** One header a reply must (or must not) carry. No sources = any value. */
export interface PageHeaderTest {
  name: string;
  /** Case-insensitive, over one whole item; any one matching is enough. */
  valueSources: string[];
  /** Regex source of one item of the value; absent = the value is one item. */
  itemSource?: string;
}

/** A rule's response-header conditions as a page script's gate on the reply. */
export interface PageReplyGate {
  /** Any one is enough; empty = none is asked for. */
  include: PageHeaderTest[];
  /** Any one rejects. */
  exclude: PageHeaderTest[];
}

/** The page-script twin of {@link doesResponseHeaderMatchRule}, or `null` when
 *  the rule asks nothing of the reply. */
export function compilePageReplyGate(rule: Rule): PageReplyGate | null {
  if (!isResponseGatedRule(rule)) return null;
  const tests = (type: RuleCondition['type']): PageHeaderTest[] =>
    rule.conditions
      .filter((c) => c.type === type && (c.headerName ?? '').trim() !== '')
      .map((c) => {
        const name = (c.headerName ?? '').trim();
        return {
          name,
          valueSources: headerValueRegexSources(c.values),
          itemSource: headerItemSource(name) ?? undefined,
        };
      });
  return { include: tests('response-header'), exclude: tests('exclude-response-header') };
}
