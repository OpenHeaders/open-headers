/**
 * The request-body rule a listed request would meet if it were made again,
 * and the body that rule would send in its place — what the Payload tab
 * sets beside the request's own body before the rule has fired on it.
 *
 * A fixed body is known now: the rule's text with its variables resolved,
 * as it is resolved before the rule reaches a page. A body a script works
 * out exists only once a request runs it.
 *
 * Built on the future-matches projection, so it carries the same "would".
 * The rule's GraphQL filter is judged against the body this request sent.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { RequestBodyRule } from '@openheaders/core/types';
import { doesGraphqlBodyGatePass } from '@openheaders/core/utils';
import type { VariableResolver } from '@openheaders/core/variables';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { useMemo } from 'react';
import { type FutureMatch, useFutureMatches } from './future-matches';
import { currentHarEntry, type InspectorRowWithFires } from './inspector-row-projection';
import { findRuleCollectionId } from './rule-create/rule-collection';
import type { RulesByUid } from './rule-create/use-rules-lookup';

export type PendingRequestBody = { kind: 'fixed'; content: string } | { kind: 'script' };

export interface PendingRequestBodyOverride {
  rule: RequestBodyRule;
  body: PendingRequestBody;
}

/**
 * A request-body rule acts on a request that can carry a body: never a GET
 * or a HEAD, a socket's handshake or a preflight.
 */
export function canMeetRequestBodyRule(lifecycle: RequestLifecycle): boolean {
  const method = lifecycle.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD') return false;
  const resourceType = lifecycle.resourceType.toLowerCase();
  return resourceType !== 'websocket' && resourceType !== 'preflight' && lifecycle.statusCode !== 101;
}

/** The first request-body rule among the matches whose GraphQL filter admits the body the request sent. */
export function pendingRequestBodyRule(
  matches: readonly FutureMatch[],
  requestBody: string | undefined,
): RequestBodyRule | null {
  for (const { rule } of matches) {
    if (rule.type !== 'request-body') continue;
    if (!doesGraphqlBodyGatePass(rule.action, requestBody)) continue;
    return rule;
  }
  return null;
}

export function pendingRequestBody(
  rule: RequestBodyRule,
  resolver: Pick<VariableResolver, 'resolveTemplate'>,
  collectionId: string | undefined,
): PendingRequestBody {
  if (rule.action.bodyType === 'dynamic') return { kind: 'script' };
  return {
    kind: 'fixed',
    content: resolver.resolveTemplate(rule.action.requestBody, collectionId ? { collectionId } : undefined).result,
  };
}

/** Reactive for the shown row; `null` for no row, and where no live request-body rule would meet it. */
export function usePendingRequestBodyOverride(
  row: InspectorRowWithFires | null,
  rulesByUid: RulesByUid,
): PendingRequestBodyOverride | null {
  const matches = useFutureMatches(row, rulesByUid);
  const resolver = useVariableResolver();
  const { localCollections } = useRules();
  return useMemo(() => {
    if (!row || !canMeetRequestBodyRule(row.lifecycle)) return null;
    const rule = pendingRequestBodyRule(matches, currentHarEntry(row.lifecycle)?.request?.postData?.text);
    if (!rule) return null;
    return { rule, body: pendingRequestBody(rule, resolver, findRuleCollectionId(rule, localCollections)) };
  }, [row, matches, resolver, localCollections]);
}
