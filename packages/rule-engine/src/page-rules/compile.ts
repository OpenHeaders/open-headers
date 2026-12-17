/**
 * Rules → the list a page acts on. Runs in the background; what it returns is
 * plain data ({@link ./types}). Which requests a rule takes is compiled by
 * `@openheaders/core/utils`; a rule with nothing to do in a page has no entry.
 */

import type { HeaderRule, RequestBodyRule, ResponseRule, Rule } from '@openheaders/core/types';
import {
  compilePageReplyGate,
  compilePageRequestGate,
  type GraphqlBodyGate,
  isResponseGatedRule,
  type PageRequestGate,
  type PageRequestKind,
} from '@openheaders/core/utils';
import type { CopiedRule, PageHosts, PageRulesCopy } from './copy';
import {
  type HeaderMergePageRule,
  PAGE_RULES_FORMAT,
  type PageHeaderMerge,
  type PageRule,
  type PageRuleBody,
  type PageRuleList,
} from './types';

/** The longest a page's own request is held. */
const MAX_DELAY_MS = 5000;

/**
 * The gate of a rule that acts BEFORE the request is sent: one that asks
 * something of the reply can never prove itself there, so it has none.
 */
function gateBeforeSend(rule: Rule, kind: PageRequestKind, pageUrl?: string): PageRequestGate | null {
  return isResponseGatedRule(rule) ? null : compilePageRequestGate(rule, kind, pageUrl);
}

/**
 * One rule as a page acts on it, or `null` when it has nothing to do there: not
 * a type that acts in a page, no URL conditions, or conditions no request of a
 * page can meet. `pageUrl` is absent for a list that outlives one page, where a
 * rule about the page itself has no place.
 */
export function compilePageRule(rule: Rule, pageUrl?: string): PageRule | null {
  switch (rule.type) {
    case 'delay': {
      const gate = gateBeforeSend(rule, 'xmlhttprequest', pageUrl);
      const delayMs = Math.max(0, Math.min(rule.action.delayMs, MAX_DELAY_MS));
      return gate && { kind: 'delay', uid: rule.uid, gate, delayMs };
    }
    case 'request-body': {
      const gate = gateBeforeSend(rule, 'xmlhttprequest', pageUrl);
      return gate && { kind: 'request-body', uid: rule.uid, gate, filter: bodyFilter(rule), ...requestBodyOf(rule) };
    }
    case 'response':
      return compileResponse(rule, pageUrl);
    case 'header':
      return compileHeaderMerge(rule, pageUrl);
    case 'ws': {
      const gate = gateBeforeSend(rule, 'websocket', pageUrl);
      const { operation, direction, messageFilter: filter, payload = '', injectTrigger = 'open' } = rule.action;
      return gate && { kind: 'ws', uid: rule.uid, gate, operation, direction, filter, payload, injectTrigger };
    }
    case 'sse': {
      const gate = gateBeforeSend(rule, 'xmlhttprequest', pageUrl);
      const { operation, messageFilter: filter, payload = '', injectTrigger = 'open' } = rule.action;
      const eventName = rule.action.eventName || 'message';
      return gate && { kind: 'sse', uid: rule.uid, gate, operation, eventName, filter, payload, injectTrigger };
    }
    default:
      return null;
  }
}

function bodyFilter(rule: RequestBodyRule | ResponseRule): GraphqlBodyGate | undefined {
  const { resourceType, graphqlFilter } = rule.action;
  return resourceType === 'graphql' && graphqlFilter?.key ? { resourceType, graphqlFilter } : undefined;
}

function requestBodyOf({ action }: RequestBodyRule): PageRuleBody {
  return action.bodyType === 'dynamic' ? { script: action.requestBody } : { body: action.requestBody };
}

/** A rule on the network's reply waits for it, so it may ask something of it; a
 *  mock answers before there is one. */
function compileResponse(rule: ResponseRule, pageUrl?: string): PageRule | null {
  const { responseSource: source, statusCode, contentType, responseHeaders, responseBody, bodyType } = rule.action;
  const gate =
    source === 'network'
      ? compilePageRequestGate(rule, 'xmlhttprequest', pageUrl)
      : gateBeforeSend(rule, 'xmlhttprequest', pageUrl);
  if (gate === null) return null;
  return {
    kind: 'response',
    uid: rule.uid,
    gate,
    source,
    reply: compilePageReplyGate(rule) ?? undefined,
    statusCode: statusCode || 0,
    contentType: contentType || '',
    responseHeaders: responseHeaders || {},
    filter: bodyFilter(rule),
    ...(bodyType === 'dynamic' ? { script: responseBody } : { body: responseBody }),
  };
}

// ── Header merges ────────────────────────────────────────────────

function defaultSeparator(headerName: string): string {
  const lower = headerName.toLowerCase();
  return lower === 'cookie' || lower === 'set-cookie' ? '; ' : ', ';
}

type HeaderMod = NonNullable<HeaderRule['action']['requestHeaders']>[number];

/**
 * The merges among a rule's header operations. One whose template fields did
 * not fully resolve is left out: a `{{…}}` still there is a reference nothing
 * answered, and shipping the literal would put it into the page's headers.
 */
function mergesAmong(mods: readonly HeaderMod[] | undefined): PageHeaderMerge[] {
  return (mods ?? []).flatMap(({ operation, headerName, value, mergeSeparator }) => {
    if (operation !== 'merge' || !headerName?.trim() || !value?.trim()) return [];
    if ([headerName, value, mergeSeparator].some((text) => text?.includes('{{'))) return [];
    return [{ headerName, value, separator: mergeSeparator || defaultSeparator(headerName) }];
  });
}

/** What a header rule merges, or `null` when it merges nothing: its other
 *  operations are the browser's rule engine's alone. */
export function extractHeaderMerges(
  rule: HeaderRule,
): Pick<HeaderMergePageRule, 'requestMerges' | 'responseMerges'> | null {
  const requestMerges = mergesAmong(rule.action.requestHeaders);
  const responseMerges = mergesAmong(rule.action.responseHeaders);
  return requestMerges.length === 0 && responseMerges.length === 0 ? null : { requestMerges, responseMerges };
}

/** A rule that asks something of the reply merges into the reply alone: its
 *  request is gone before the rule can prove itself. */
function compileHeaderMerge(rule: HeaderRule, pageUrl?: string): HeaderMergePageRule | null {
  const merges = extractHeaderMerges(rule);
  const gate = compilePageRequestGate(rule, 'xmlhttprequest', pageUrl);
  if (merges === null || gate === null) return null;
  const reply = compilePageReplyGate(rule) ?? undefined;
  const requestMerges = reply ? [] : merges.requestMerges;
  if (requestMerges.length === 0 && merges.responseMerges.length === 0) return null;
  return { kind: 'header-merge', uid: rule.uid, gate, reply, requestMerges, responseMerges: merges.responseMerges };
}

// ── Block rules ──────────────────────────────────────────────────

function namesInitiators(rule: Rule): boolean {
  return rule.conditions.some(
    (c) => (c.type === 'initiator-domains' || c.type === 'exclude-initiator-domains') && c.values.some((v) => v.trim()),
  );
}

/**
 * The gates of the effective block rules. The browser's rule engine lets a
 * block win over every other rule on a request; what acts in the page acts
 * before that engine, so it is told which requests are a block's and stands
 * down — else a delay holds a request its block will kill, and a mock answers
 * one that was to be blocked.
 *
 * A block a page cannot judge whole is left out (it names initiator domains,
 * asks something of the reply, or has a domain type): the worst case is a rule
 * acting before the browser blocks, never one standing down for a request the
 * block would not have taken.
 */
export function compileBlockGates(rules: readonly Rule[]): PageRequestGate[] {
  return rules.flatMap((rule) => {
    if (rule.type !== 'block' || namesInitiators(rule)) return [];
    return gateBeforeSend(rule, 'xmlhttprequest') ?? [];
  });
}

// ── The list ─────────────────────────────────────────────────────

/** Header merges meet a request before everything else (see {@link PageRuleList.rules}). */
function inListOrder<T>(entries: readonly T[], ruleOf: (entry: T) => PageRule): T[] {
  const standsOutside = (entry: T): boolean => ruleOf(entry).kind === 'header-merge';
  return [...entries.filter((entry) => !standsOutside(entry)), ...entries.filter(standsOutside)];
}

export interface PageRuleListOptions {
  /** The page the list is for; absent for one that outlives a page. */
  pageUrl?: string;
  blocks?: readonly PageRequestGate[];
  debugged?: boolean;
}

export function compilePageRuleList(rules: readonly Rule[], options: PageRuleListOptions = {}): PageRuleList {
  const compiled = rules.flatMap((rule) => compilePageRule(rule, options.pageUrl) ?? []);
  return {
    format: PAGE_RULES_FORMAT,
    rules: inListOrder(compiled, (rule) => rule),
    blocks: [...(options.blocks ?? [])],
    debugged: options.debugged ?? false,
  };
}

/** A rule and the pages it may act in. */
export interface RuleOnPages extends PageHosts {
  rule: Rule;
}

/**
 * What a page starts from before the background has given it its own list. A rule
 * about the request's party is judged against the page's site, so it has no place
 * here and waits for that list.
 */
export function compilePageRulesCopy(
  entries: readonly RuleOnPages[],
  blocks: readonly PageRequestGate[] = [],
): PageRulesCopy {
  const copied = entries.flatMap(({ rule, ...hosts }): CopiedRule[] => {
    const compiled = compilePageRule(rule);
    return compiled === null ? [] : [{ ...hosts, rule: compiled }];
  });
  return { format: PAGE_RULES_FORMAT, rules: inListOrder(copied, ({ rule }) => rule), blocks: [...blocks] };
}
