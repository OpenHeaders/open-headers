/**
 * The response rule a listed request would meet if it were made again, and
 * the body that rule would hand the page — what the Response and Preview
 * tabs set beside the request's own body before the rule has fired on it.
 *
 * A fixed body is known now: the rule's text with its variables resolved,
 * as it is resolved before the rule reaches a page. A body a script works
 * out exists only once a request runs it.
 *
 * Built on the future-matches projection, so it carries the same "would":
 * conditions a past capture cannot replay pass through. The rule's GraphQL
 * filter is judged against the body this request sent.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import type { ResponseRule } from '@openheaders/core/types';
import { doesGraphqlBodyGatePass } from '@openheaders/core/utils';
import type { VariableResolver } from '@openheaders/core/variables';
import { useRules } from '@openheaders/ui/shared/hooks/readers/useRules';
import { useVariableResolver } from '@openheaders/ui/shared/hooks/variables/useVariableResolver';
import { useMemo } from 'react';
import { type FutureMatch, useFutureMatches } from './future-matches';
import { currentHarEntry, type InspectorRowWithFires } from './inspector-row-projection';
import type { BodyState } from './response-body-state';
import { findRuleCollectionId } from './rule-create/rule-collection';
import type { RulesByUid } from './rule-create/use-rules-lookup';

export type PendingOverrideBody =
  | {
      kind: 'fixed';
      state: BodyState;
      /** The rule's own content type; empty where it keeps the request's. */
      mime: string;
      size: number;
    }
  | { kind: 'script' };

export interface PendingResponseOverride {
  rule: ResponseRule;
  body: PendingOverrideBody;
}

/** A response rule acts on what a page fetches: never on a socket's handshake or a preflight. */
export function canMeetResponseRule(lifecycle: RequestLifecycle): boolean {
  const resourceType = lifecycle.resourceType.toLowerCase();
  return resourceType !== 'websocket' && resourceType !== 'preflight' && lifecycle.statusCode !== 101;
}

/** The first response rule among the matches whose GraphQL filter admits the body the request sent. */
export function pendingResponseRule(
  matches: readonly FutureMatch[],
  requestBody: string | undefined,
): ResponseRule | null {
  for (const { rule } of matches) {
    if (rule.type !== 'response') continue;
    if (!doesGraphqlBodyGatePass(rule.action, requestBody)) continue;
    return rule;
  }
  return null;
}

export function pendingOverrideBody(
  rule: ResponseRule,
  resolver: Pick<VariableResolver, 'resolveTemplate'>,
  collectionId: string | undefined,
): PendingOverrideBody {
  if (rule.action.bodyType === 'dynamic') return { kind: 'script' };
  const content = resolver.resolveTemplate(
    rule.action.responseBody,
    collectionId ? { collectionId } : undefined,
  ).result;
  return {
    kind: 'fixed',
    state: content === '' ? { kind: 'empty' } : { kind: 'text', content },
    mime: rule.action.contentType || (rule.action.responseSource === 'mock' ? 'application/json' : ''),
    size: new TextEncoder().encode(content).length,
  };
}

/** Reactive for the shown row; `null` for no row, and where no live response rule would meet it. */
export function usePendingResponseOverride(
  row: InspectorRowWithFires | null,
  rulesByUid: RulesByUid,
): PendingResponseOverride | null {
  const matches = useFutureMatches(row, rulesByUid);
  const resolver = useVariableResolver();
  const { localCollections } = useRules();
  return useMemo(() => {
    if (!row || !canMeetResponseRule(row.lifecycle)) return null;
    const rule = pendingResponseRule(matches, currentHarEntry(row.lifecycle)?.request?.postData?.text);
    if (!rule) return null;
    return { rule, body: pendingOverrideBody(rule, resolver, findRuleCollectionId(rule, localCollections)) };
  }, [row, matches, resolver, localCollections]);
}
