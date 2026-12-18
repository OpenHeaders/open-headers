/**
 * Compile debug-tier rules into CDP `Fetch.enable` URL patterns (Phase D).
 *
 * Pure and host-neutral in spirit, but typed against the oracle
 * {@link CdpFetchPattern} — so it lives in the host, not `@openheaders/rule-engine`
 * (which depends only on `@openheaders/core` and cannot reference oracle
 * types). The host is the meeting point of core, rule-engine, and oracle.
 *
 * Only {@link isDebugTierRule} rules contribute patterns; the standard-tier
 * rules ride DNR / page-context injection unchanged.
 *
 * Coarse pre-filter, not the authoritative match: a `urlPattern` narrows
 * which requests pause; the paused-request handler re-checks the rule's full
 * conditions (domains, methods, resource-types) before acting. So a pattern
 * may be broader than the rule but never narrower — a request that does not
 * pause gets no rule at all, since injection stands down for these rules on
 * an in-scope tab. `url-regex` has no CDP `Fetch` equivalent, so a rule whose
 * URL conditions are a regex alone, or none at all, emits a match-all `*`.
 */

import type { Rule } from '@openheaders/core/types';
import type { UrlFilterParts } from '@openheaders/core/utils';
import {
  getRuleRequestDomains,
  getRuleUrlPatterns,
  hostOf,
  isDebugTierRule,
  parseUrlFilter,
  urlFilterOf,
} from '@openheaders/core/utils';
import type { CdpFetchPattern } from '@openheaders/oracle/correlator-cdp';

const MATCH_ALL = '*';

/**
 * The CDP `Fetch.enable` patterns for the debug-tier rules among `rules`.
 * De-duplicated by `urlPattern` (multiple rules / domains often coincide).
 * Callers pass already-effective rules; the debug-tier filter is applied
 * here so "which rules contribute Fetch patterns" stays in one place.
 */
export function compileFetchPatterns(rules: readonly Rule[]): CdpFetchPattern[] {
  const byPattern = new Map<string, CdpFetchPattern>();
  for (const rule of rules) {
    if (!isDebugTierRule(rule)) continue;
    for (const urlPattern of urlPatternsFor(rule)) byPattern.set(urlPattern, { urlPattern });
  }
  return [...byPattern.values()];
}

/** A rule's domains and URL patterns must both match, so either set alone
 *  covers it. Domains come first: `/api` pauses every site, its domain one. */
function urlPatternsFor(rule: Rule): string[] {
  const domains = getRuleRequestDomains(rule);
  if (domains.length > 0) return domains.flatMap(domainUrlPatterns);
  const patterns = getRuleUrlPatterns(rule);
  const globbable = patterns.length > 0 && patterns.every((p) => p.kind === 'url-filter');
  return globbable ? patterns.flatMap((p) => cdpUrlPatterns(p.pattern)) : [MATCH_ALL];
}

/** The host itself, behind credentials, and every subdomain — any port. */
function domainUrlPatterns(domain: string): string[] {
  const host = hostOf(domain);
  return host === null ? [] : atHost(`${host}*`);
}

function atHost(glob: string): string[] {
  return [`*://${glob}`, `*://*@${glob}`, `*://*.${glob}`];
}

/** Scheme and host a pattern's text may begin with, then the rest. Past a `*`
 *  or a `^` the text may sit in the path, so the host ends there. */
const HOST_AND_REST = /^((?:[^*^/?]*:\/\/)?[^*^/?]*)(.*)$/;

/**
 * A URL Pattern → the CDP `Fetch` `urlPattern`s that between them pause every
 * request the rule matcher accepts. The two grammars differ in these ways:
 *
 *   - CDP matches the WHOLE address, so an open start or end is a `*`.
 *   - CDP takes each stretch of text at its first place past a wildcard and
 *     never tries a later one. Its `?` (one character or none) between two
 *     texts therefore loses addresses: `/?1/` after a `*` stops at the first
 *     `/` of `://`. So `*` is the only wildcard given: there the first place
 *     is always right.
 *   - CDP is case-sensitive and the matcher is not. The browser lowercases
 *     scheme and host; a run of letters anywhere else becomes `*`. Text that
 *     may stand in the host or after it takes one pattern for each.
 *   - A separator is one character or the address's end: again `*`.
 *   - A literal `?` / `\` is escaped, being a CDP metacharacter.
 */
function cdpUrlPatterns(pattern: string): string[] {
  const { start, text } = parseUrlFilter(urlFilterOf(pattern).toLowerCase());
  if (text === '') return [MATCH_ALL];
  return patternsFrom(start, text).map((each) => each.replace(/\*{2,}/g, '*'));
}

function patternsFrom(start: UrlFilterParts['start'], text: string): string[] {
  const [, host = '', rest = ''] = HOST_AND_REST.exec(text) ?? [];
  const inHost = `${escapeCdp(host)}${anyCase(rest)}*`;
  if (start === 'address') return [inHost];
  if (start === 'host') return atHost(inHost);
  return /[a-z]/.test(host) ? [`*${inHost}`, `*://*/*${anyCase(text)}*`] : [`*${inHost}`];
}

function anyCase(text: string): string {
  return escapeCdp(text).replace(/[a-z^]+/g, '*');
}

function escapeCdp(literal: string): string {
  return literal.replace(/[\\?]/g, '\\$&');
}
