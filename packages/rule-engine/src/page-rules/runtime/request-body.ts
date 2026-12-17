/** Sends another body in place of the page's: the rule's own, or what the
 *  person's `modifyRequestBody()` makes of it. */

import { doesGraphqlBodyGatePass } from '@openheaders/core/utils/graphql-body-gate';
import type { RequestBodyPageRule } from '../types';
import { bodyText, type PageRequest, type PageTools, type RequestActions } from './request-actions';
import { bodyMade, parsedOrNull } from './scripts';

export function requestBodyActions(rule: RequestBodyPageRule, { reports, scripts }: PageTools): RequestActions {
  const acts = (text: string): boolean => !rule.filter || doesGraphqlBodyGatePass(rule.filter, text);

  const capture = ({ url, method }: PageRequest, original: string, sent: string): void =>
    reports.captureRequest({
      ruleUid: rule.uid,
      url,
      method,
      // Not sent yet: now is when it starts.
      startedAt: Date.now(),
      sent: { method, body: { content: sent, encoding: '' } },
      original: { method, body: { content: original, encoding: '' } },
    });

  /** The body to send; `undefined` leaves the page's. */
  const replacement = (request: PageRequest, body: unknown): string | undefined => {
    if (rule.script === undefined) {
      const text = bodyText(body);
      if (!acts(text)) return undefined;
      reports.fire(rule.uid, request.url, 'request-body');
      capture(request, text, rule.body);
      return rule.body;
    }
    // An empty body is still a body to change; none at all is not.
    const modify = body == null ? undefined : scripts.functionOf(rule);
    if (!modify) return undefined;
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    if (!acts(text)) return undefined;
    reports.fire(rule.uid, request.url, 'request-body');
    try {
      const { method, url } = request;
      const sent = bodyMade(modify({ method, url, body: text, bodyAsJson: parsedOrNull(text) }));
      capture(request, text, sent);
      return sent;
    } catch (error) {
      console.error('[Open Headers] modifyRequestBody() error:', error);
      return undefined;
    }
  };

  return {
    fetch(request, args, next) {
      const [input, init] = args;
      const body = init ? replacement(request, init.body) : undefined;
      return next(body === undefined ? args : [input, { ...init, body }]);
    },
    send(request, body, next) {
      next(replacement(request, body) ?? body);
    },
  };
}
