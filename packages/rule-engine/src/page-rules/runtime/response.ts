/**
 * Hands the page another reply: synthetic (`mock`, nothing is sent) or the real
 * one rewritten (`network`). The body is the rule's own, or what the person's
 * `buildResponse()` / `modifyResponse()` makes.
 */

import { doesGraphqlBodyGatePass } from '@openheaders/core/utils/graphql-body-gate';
import type { PageScriptFunction, ResponsePageRule } from '../types';
import { isHidden, replyMatches } from './gates';
import type { HeaderPair, ReplySide } from './reports';
import {
  bodyText,
  type FetchArgs,
  type PageRequest,
  type PageTools,
  type ReplyHead,
  type RequestActions,
  requestIn,
  requestWithBody,
  takesNoBody,
  textOf,
} from './request-actions';
import { bodyMadeBy, parsedOrNull } from './scripts';

/** They describe the real bytes, not the body put in their place. */
const FRAMING_HEADERS = ['content-encoding', 'content-length', 'transfer-encoding'];

/** A `Response` of these may have no body at all. */
const BODILESS_STATUSES = [204, 205, 304];

/** What a person's `modifyResponse()` is told of the request. */
interface Sent {
  requestHeaders: object;
  requestData: unknown;
}

function headerPairs(headers: Headers): HeaderPair[] {
  return [...headers].map(([name, value]) => ({ name, value }));
}

function sideOf({ status, statusText, headers }: ReplyHead, content: string): ReplySide {
  return { statusCode: status, statusText, headers: headerPairs(headers), body: { content, encoding: '' } };
}

function responseOf(head: ReplyHead, body: string): Response {
  return new Response(BODILESS_STATUSES.includes(head.status) ? null : body, head);
}

function sentBy(args: FetchArgs, requestText: string): Sent {
  const request = requestIn(args);
  const headers = args[1]?.headers ?? request?.headers ?? {};
  return {
    requestHeaders: headers instanceof Headers ? Object.fromEntries(headers.entries()) : headers,
    requestData: args[1]?.body || requestText || null,
  };
}

export function responseActions(rule: ResponsePageRule, { reports, scripts, hold }: PageTools): RequestActions {
  const { uid, reply: replyGate } = rule;
  const fire = (url: string): void => reports.fire(uid, url, 'response');

  /** The person's function of a scripted rule; `false` where it did not come to be, and the rule stands down. */
  const scriptFunction = (): PageScriptFunction | undefined | false =>
    rule.script === undefined ? undefined : (scripts.functionOf(rule) ?? false);

  const takesBody = (text: string): boolean => !rule.filter || doesGraphqlBodyGatePass(rule.filter, text);

  /** Whether the real reply is one the rule replaces. A rule that asks something
   *  of it acts, and reports, only from here. */
  const replaces = (url: string, headers: Headers): boolean => {
    if (!replyGate) return true;
    if (!replyMatches(replyGate, url, (name) => headers.get(name))) return false;
    fire(url);
    return true;
  };

  const servedHead = (real?: ReplyHead): ReplyHead => {
    const headers = new Headers(real?.headers);
    for (const name of FRAMING_HEADERS) headers.delete(name);
    const contentType = rule.contentType || (real ? '' : 'application/json');
    if (contentType) headers.set('Content-Type', contentType);
    for (const [name, value] of Object.entries(rule.responseHeaders)) headers.set(name, value);
    const status = rule.statusCode || real?.status || 200;
    return { status, statusText: real ? real.statusText : status === 200 ? 'OK' : '', headers };
  };

  /** The mock's body; `undefined` when the person's function threw. */
  const mockBody = (
    build: PageScriptFunction | undefined,
    { method, url }: PageRequest,
    requestBody: string,
  ): string | undefined => (build ? bodyMadeBy(build, { method, url, requestBody }, 'buildResponse') : rule.body);

  /** The body in place of the real one; `undefined` when the person's function threw. */
  const modifiedBody = (
    modify: PageScriptFunction,
    { method, url }: PageRequest,
    sent: Sent,
    { headers }: ReplyHead,
    text: string,
  ): string | undefined => {
    const responseType = headers.get('content-type') ?? '';
    const args = { method, url, response: text, responseType, ...sent, responseJSON: parsedOrNull(text) };
    return bodyMadeBy(modify, args, 'modifyResponse');
  };

  const capture = (
    { url, method }: PageRequest,
    startedAt: number,
    served: [head: ReplyHead, body: string],
    original?: [head: ReplyHead, body: string],
  ): void =>
    reports.captureReply({
      ruleUid: uid,
      url,
      method,
      startedAt,
      served: sideOf(...served),
      ...(original ? { original: sideOf(...original) } : {}),
    });

  const fetchScripted = async (
    modify: PageScriptFunction,
    request: PageRequest,
    sent: Sent,
    startedAt: number,
    real: Response,
  ): Promise<Response> => {
    const text = await real.clone().text();
    const body = modifiedBody(modify, request, sent, real, text);
    if (body === undefined) return real;
    const head = servedHead(real);
    capture(request, startedAt, [head, body], [real, text]);
    return responseOf(head, body);
  };

  const fetchStatic = (body: string, request: PageRequest, startedAt: number, real: Response): Response => {
    const head = servedHead(real);
    // The real body is read off a copy, in its own time: the page is not kept
    // waiting. One that cannot be read leaves the served side alone.
    textOf(real).then(
      (text) => capture(request, startedAt, [head, body], [real, text]),
      () => capture(request, startedAt, [head, body]),
    );
    return responseOf(head, body);
  };

  return {
    fetch(request, args, next) {
      const script = scriptFunction();
      if (script === false) return next(args);

      const answer = (requestText: string): Promise<Response> => {
        if (!takesBody(requestText)) return next(args);
        if (!replyGate) fire(request.url);

        if (rule.source === 'mock') {
          const body = mockBody(script, request, requestText);
          return body === undefined ? next(args) : Promise.resolve(responseOf(servedHead(), body));
        }

        const startedAt = Date.now();
        const sent = sentBy(args, requestText);
        return next(args).then((real) => {
          if (isHidden(real) || !replaces(request.url, real.headers)) return real;
          return script
            ? fetchScripted(script, request, sent, startedAt, real)
            : fetchStatic(rule.body ?? '', request, startedAt, real);
        });
      };

      // Only a rule that reads the request's body waits for it.
      const isBodyAsked = (script || rule.filter) && !takesNoBody(request) && !hold.isLeaving();
      const held = isBodyAsked ? requestWithBody(args) : undefined;
      return held && !held.bodyUsed ? textOf(held).then(answer) : answer(bodyText(args[1]?.body));
    },

    send(request, sentBody, next) {
      const script = scriptFunction();
      const requestText = bodyText(sentBody);
      if (script === false || !takesBody(requestText)) {
        next(sentBody);
        return;
      }
      if (!replyGate) fire(request.url);

      if (rule.source === 'mock') {
        const body = mockBody(script, request, requestText);
        if (body === undefined) next(sentBody);
        else request.mock({ ...servedHead(), text: body });
        return;
      }

      const startedAt = Date.now();
      request.change((real) => {
        if (!replaces(request.url, real.headers)) return undefined;
        const { text } = real;
        const sent = { requestHeaders: {}, requestData: sentBody };
        const body = script ? modifiedBody(script, request, sent, real, text) : (rule.body ?? '');
        if (body === undefined) return undefined;
        const head = servedHead(real);
        capture(request, startedAt, [head, body], [real, text]);
        return { ...head, text: body };
      });
      next(sentBody);
    },
  };
}
