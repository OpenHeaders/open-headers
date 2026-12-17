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
 * an in-scope tab. A debug-tier rule with a `url-regex` (which CDP `Fetch`
 * has no equivalent for) or no URL condition at all therefore emits a
 * match-all `*`.
 */

import type { Rule } from '@openheaders/core/types';
import { getRuleMatchPatterns, isDebugTierRule, normalizeUrlFilter } from '@openheaders/core/utils';
import type { CdpFetchPattern } from '@openheaders/oracle/correlator-cdp';

const MATCH_ALL: CdpFetchPattern = { urlPattern: '*' };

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
    const matchPatterns = getRuleMatchPatterns(rule);
    const globbable = matchPatterns.length > 0 && matchPatterns.every((mp) => mp.kind === 'url-filter');
    const contributed = globbable
      ? matchPatterns.map((mp) => ({ urlPattern: toCdpUrlPattern(mp.pattern) }))
      : [MATCH_ALL];
    for (const pattern of contributed) byPattern.set(pattern.urlPattern, pattern);
  }
  return [...byPattern.values()];
}

/** Scheme and host of a normalized urlFilter, then the rest. Past a `*` other
 *  than a leading `*.` the text may sit in the path, so the host ends there. */
const ORIGIN_AND_REST = /^([a-z*-]*:\/\/(?:\*\.)?[^/?*]*)(.*)$/;

/**
 * An authored `urlFilter` → a CDP `Fetch` `urlPattern` that pauses every
 * request the rule matcher accepts. The two grammars differ in three ways:
 *
 *   - CDP matches the WHOLE URL, so the open end (and a path fragment's open
 *     start) is spelled out with `*`.
 *   - CDP is case-sensitive and the matcher is not. The browser lowercases
 *     scheme and host; a letter anywhere else becomes `?`, which CDP reads as
 *     any one character or none.
 *   - A literal `?` / `\` is escaped, being a CDP metacharacter.
 */
function toCdpUrlPattern(pattern: string): string {
  const normalized = normalizeUrlFilter(pattern);
  if (normalized === null) return MATCH_ALL.urlPattern;
  const { urlFilter, anchored } = normalized;
  const [, origin, rest] = (anchored && ORIGIN_AND_REST.exec(urlFilter)) || ['', '', urlFilter];
  const glob = escapeCdp(origin) + escapeCdp(rest).replace(/[a-z]/g, '?');
  return `${anchored ? '' : '*'}${glob}*`.replace(/\*{2,}/g, '*');
}

function escapeCdp(literal: string): string {
  return literal.replace(/[\\?]/g, '\\$&');
}
