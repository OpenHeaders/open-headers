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
import {
  type AwaitedPageRule,
  type HeaderMergePageRule,
  PAGE_RULES_FORMAT,
  type PageBlock,
  type PageHeaderMerge,
  type PageHosts,
  type PageRule,
  type PageRuleBody,
  type PageRuleList,
  partOf,
} from './types';

/** The longest a page's own request is held. */
const MAX_DELAY_MS = 5000;

/**
 * The gate of a rule that acts BEFORE the request is sent: one that asks
 * something of the reply can never prove itself there, so it has none.
 */
function gateBeforeSend(rule: Rule, kind: PageRequestKind): PageRequestGate | null {
  return isResponseGatedRule(rule) ? null : compilePageRequestGate(rule, kind);
}

/**
 * The pages a rule is for. Its other conditions are about REQUESTS, and say
 * nothing about which pages can make one; what a page sends has its origin as
 * initiator, so the initiator domains alone do.
 */
function pagesOf(rule: Rule): PageHosts {
  const hostsIn = (type: 'initiator-domains' | 'exclude-initiator-domains'): string[] =>
    rule.conditions.flatMap((c) => (c.type === type ? c.values.map((v) => v.trim()).filter(Boolean) : []));
  const initiators = hostsIn('initiator-domains');
  const excludedInitiators = hostsIn('exclude-initiator-domains');
  return {
    ...(initiators.length > 0 ? { initiators } : {}),
    ...(excludedInitiators.length > 0 ? { excludedInitiators } : {}),
  };
}

/**
 * One rule as a page acts on it, the same for every page, or `null` when it has
 * nothing to do in one: not a type that acts in a page, no URL conditions, or
 * conditions no request of a page can meet.
 */
export function compilePageRule(rule: Rule): PageRule | null {
  const base = { uid: rule.uid, ...pagesOf(rule) };
  switch (rule.type) {
    case 'delay': {
      const gate = gateBeforeSend(rule, 'xmlhttprequest');
      const delayMs = Math.max(0, Math.min(rule.action.delayMs, MAX_DELAY_MS));
      return gate && { ...base, kind: 'delay', gate, delayMs };
    }
    case 'request-body': {
      const gate = gateBeforeSend(rule, 'xmlhttprequest');
      return gate && { ...base, kind: 'request-body', gate, filter: bodyFilter(rule), ...requestBodyOf(rule) };
    }
    case 'response': {
      const response = compileResponse(rule);
      return response && { ...base, ...response };
    }
    case 'header': {
      const merge = compileHeaderMerge(rule);
      return merge && { ...base, ...merge };
    }
    case 'ws': {
      const gate = gateBeforeSend(rule, 'websocket');
      const { operation, direction, messageFilter: filter, payload = '', injectTrigger = 'open' } = rule.action;
      return gate && { ...base, kind: 'ws', gate, operation, direction, filter, payload, injectTrigger };
    }
    case 'sse': {
      const gate = gateBeforeSend(rule, 'xmlhttprequest');
      const { operation, messageFilter: filter, payload = '', injectTrigger = 'open' } = rule.action;
      const eventName = rule.action.eventName || 'message';
      return gate && { ...base, kind: 'sse', gate, operation, eventName, filter, payload, injectTrigger };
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
function compileResponse(rule: ResponseRule) {
  const { responseSource: source, statusCode, contentType, responseHeaders, responseBody, bodyType } = rule.action;
  const gate =
    source === 'network' ? compilePageRequestGate(rule, 'xmlhttprequest') : gateBeforeSend(rule, 'xmlhttprequest');
  if (gate === null) return null;
  return {
    kind: 'response' as const,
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
function compileHeaderMerge(rule: HeaderRule) {
  const merges = extractHeaderMerges(rule);
  const gate = compilePageRequestGate(rule, 'xmlhttprequest');
  if (merges === null || gate === null) return null;
  const reply = compilePageReplyGate(rule) ?? undefined;
  const requestMerges = reply ? [] : merges.requestMerges;
  if (requestMerges.length === 0 && merges.responseMerges.length === 0) return null;
  return { kind: 'header-merge' as const, gate, reply, requestMerges, responseMerges: merges.responseMerges };
}

// ── Block rules ──────────────────────────────────────────────────

/**
 * The effective block rules, as a page is told of them. The browser's rule
 * engine lets a block win over every other rule on a request; what acts in the
 * page acts before that engine, so it is told which requests are a block's and
 * stands down — else a delay holds a request its block will kill, and a mock
 * answers one that was to be blocked.
 *
 * A block that asks something of the reply is left out: the worst case is a rule
 * acting before the browser blocks, never one standing down for a request the
 * block would not have taken.
 */
export function compilePageBlocks(rules: readonly Rule[]): PageBlock[] {
  return rules.flatMap((rule) => {
    const gate = rule.type === 'block' ? gateBeforeSend(rule, 'xmlhttprequest') : null;
    return gate ? [{ ...pagesOf(rule), gate }] : [];
  });
}

// ── What may not be on disk ──────────────────────────────────────

const ANY_REQUEST: PageRequestGate = { regexSources: [''] };

/**
 * Of a rule with a value that may not be on disk, what may: which requests it
 * takes. Where its conditions hold such a value (`isGateSecret`), that may not
 * be said either, and it can be any request.
 */
export function compileAwaited(rule: Rule, isGateSecret: boolean): AwaitedPageRule[] {
  const acting = compilePageRule(rule);
  const { gate } = acting ?? compilePageBlocks([rule])[0] ?? {};
  if (!gate) return [];
  const part = acting ? partOf(acting) : 'requests';
  return [isGateSecret ? { part, gate: ANY_REQUEST } : { ...pagesOf(rule), part, gate }];
}

// ── The list ─────────────────────────────────────────────────────

export interface PageRuleListOptions {
  blocks?: readonly PageBlock[];
  awaited?: readonly AwaitedPageRule[];
  debugged?: boolean;
}

/** One list for every page: {@link ./copy.listForHost} leaves out what is not for one. */
export function compilePageRuleList(rules: readonly Rule[], options: PageRuleListOptions = {}): PageRuleList {
  const compiled = rules.flatMap((rule) => compilePageRule(rule) ?? []);
  const isOutside = ({ kind }: PageRule): boolean => kind === 'header-merge';
  return {
    format: PAGE_RULES_FORMAT,
    // A header merge meets a request before everything else (see {@link PageRuleList.rules}).
    rules: [...compiled.filter((rule) => !isOutside(rule)), ...compiled.filter(isOutside)],
    blocks: [...(options.blocks ?? [])],
    awaited: [...(options.awaited ?? [])],
    debugged: options.debugged ?? false,
  };
}
