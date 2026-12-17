/** Sends another body in place of the page's: the rule's own, or what the
 *  person's `modifyRequestBody()` makes of it. */

import { doesGraphqlBodyGatePass } from '@openheaders/core/utils/graphql-body-gate';
import type { RequestBodyPageRule } from '../types';
import {
  bodyText,
  type FetchArgs,
  type PageRequest,
  type PageTools,
  type RequestActions,
  requestWithBody,
  takesNoBody,
  textOf,
} from './request-actions';
import { bodyMadeBy, parsedOrNull } from './scripts';

/** The same request with another body. Its options would take the referrer back to the page. */
function withBody(request: Request, body: string): Request {
  const { referrer, referrerPolicy } = request;
  return new Request(request, { referrer, referrerPolicy, body });
}

export function requestBodyActions(rule: RequestBodyPageRule, { reports, scripts, hold }: PageTools): RequestActions {
  const acts = (text: string): boolean => !rule.filter || doesGraphqlBodyGatePass(rule.filter, text);
  const fire = ({ url }: PageRequest): void => reports.fire(rule.uid, url, 'request-body');

  const capture = ({ url, method }: PageRequest, original: string, sent: string, startedAt = Date.now()): void =>
    reports.captureRequest({
      ruleUid: rule.uid,
      url,
      method,
      startedAt,
      sent: { method, body: { content: sent, encoding: '' } },
      original: { method, body: { content: original, encoding: '' } },
    });

  /** The body to send; `undefined` leaves the page's. */
  const replacement = (request: PageRequest, body: unknown): string | undefined => {
    if (rule.script === undefined) {
      const text = bodyText(body);
      if (!acts(text)) return undefined;
      fire(request);
      capture(request, text, rule.body);
      return rule.body;
    }
    // An empty body is still a body to change; none at all is not.
    const modify = body == null ? undefined : scripts.functionOf(rule);
    if (!modify) return undefined;
    const text = typeof body === 'string' ? body : JSON.stringify(body);
    if (!acts(text)) return undefined;
    fire(request);
    const { method, url } = request;
    const sent = bodyMadeBy(modify, { method, url, body: text, bodyAsJson: parsedOrNull(text) }, 'modifyRequestBody');
    if (sent !== undefined) capture(request, text, sent);
    return sent;
  };

  const fetchRequest = (
    request: PageRequest,
    args: FetchArgs,
    next: (args: FetchArgs) => Promise<Response>,
  ): Promise<Response> => {
    const isBodyAsked = rule.script !== undefined || rule.filter;
    if (isBodyAsked && hold.isLeaving()) return next(args);
    // The page's own is spent here, as the browser's call would spend it.
    const own = new Request(...args);
    const original = textOf(own);
    if (!isBodyAsked) {
      // Nothing in the body decides: a page on its way out is not kept for it.
      const { body } = rule;
      const startedAt = Date.now();
      fire(request);
      original.then(
        (text) => capture(request, text, body, startedAt),
        () => undefined,
      );
      return next([withBody(own, body)]);
    }
    return original.then((text) => {
      const body = replacement(request, text || own.body ? text : null);
      return next([body === undefined ? own : withBody(own, body)]);
    });
  };

  return {
    fetch(request, args, next) {
      if (takesNoBody(request)) return next(args);
      if (requestWithBody(args)) return fetchRequest(request, args, next);
      const [input, init] = args;
      const body = replacement(request, init?.body);
      return next(body === undefined ? args : [input, { ...init, body }]);
    },
    send(request, body, next) {
      next(takesNoBody(request) ? body : (replacement(request, body) ?? body));
    },
  };
}
