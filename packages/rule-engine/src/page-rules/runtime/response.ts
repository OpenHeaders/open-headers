/**
 * Hands the page another reply: synthetic (`mock`, nothing is sent) or the real
 * one rewritten (`network`). The body is the rule's own, or what the person's
 * `buildResponse()` / `modifyResponse()` makes.
 */

import { doesGraphqlBodyGatePass } from '@openheaders/core/utils/graphql-body-gate';
import type { PageScriptFunction, ResponsePageRule } from '../types';
import { replyMatches } from './gates';
import type { HeaderPair, ReplySide } from './reports';
import {
  bodyText,
  type FetchArgs,
  type PageRequest,
  type PageTools,
  type RequestActions,
  type XhrBody,
  type XhrRequest,
} from './request-actions';
import { bodyMade, parsedOrNull } from './scripts';

/** They describe the real bytes, not the body put in their place. */
const FRAMING_HEADERS = ['content-encoding', 'content-length', 'transfer-encoding'];

/** How long a mocked XHR takes to answer: its page has set its handlers by then. */
const MOCK_XHR_ANSWER_MS = 10;

function headerPairs(headers: Headers): HeaderPair[] {
  const pairs: HeaderPair[] = [];
  headers.forEach((value, name) => {
    pairs.push({ name, value });
  });
  return pairs;
}

function xhrHeaderPairs(raw: string): HeaderPair[] {
  return raw
    .trim()
    .split(/\r?\n/)
    .flatMap((line) => {
      const colon = line.indexOf(':');
      return colon > 0 ? [{ name: line.slice(0, colon).trim(), value: line.slice(colon + 1).trim() }] : [];
    });
}

/** What a mocked or rewritten XHR says in place of its own. */
function answerAs(xhr: XMLHttpRequest, answer: Partial<Record<keyof XMLHttpRequest, unknown>>): void {
  for (const [name, value] of Object.entries(answer)) {
    Object.defineProperty(xhr, name, { get: () => value, configurable: true });
  }
}

export function responseActions(rule: ResponsePageRule, { reports, scripts }: PageTools): RequestActions {
  const { uid, statusCode, reply: replyGate } = rule;
  const fire = (url: string): void => reports.fire(uid, url, 'response');

  /** The person's function of a scripted rule; `false` where it did not come to be, and the rule stands down. */
  const scriptFunction = (): PageScriptFunction | undefined | false =>
    rule.script === undefined ? undefined : (scripts.functionOf(rule) ?? false);

  const takesBody = (text: string): boolean => !rule.filter || doesGraphqlBodyGatePass(rule.filter, text);

  /** Whether the real reply is one the rule replaces. A rule that asks something
   *  of it acts, and reports, only from here. */
  const replaces = (url: string, header: (name: string) => string | null): boolean => {
    if (!replyGate) return true;
    if (!replyMatches(replyGate, url, header)) return false;
    fire(url);
    return true;
  };

  const servedHeaders = (real?: Headers): Headers => {
    const headers = new Headers(real);
    if (real) for (const name of FRAMING_HEADERS) headers.delete(name);
    const contentType = rule.contentType || (real ? '' : 'application/json');
    if (contentType) headers.set('Content-Type', contentType);
    for (const [name, value] of Object.entries(rule.responseHeaders)) headers.set(name, value);
    return headers;
  };

  /** The mock's body; `undefined` when the person's function threw. */
  const mockBody = (
    build: PageScriptFunction | undefined,
    { method, url }: PageRequest,
    requestBody: string,
  ): string | undefined => {
    if (!build) return rule.body;
    try {
      return bodyMade(build({ method, url, requestBody }));
    } catch (error) {
      console.error('[Open Headers] buildResponse() error:', error);
      return undefined;
    }
  };

  const fetchScripted = async (
    modify: PageScriptFunction,
    { url, method }: PageRequest,
    init: FetchArgs[1],
    startedAt: number,
    real: Response,
  ): Promise<Response> => {
    const text = await real.clone().text();
    try {
      const requestHeaders = init?.headers ?? {};
      const body = bodyMade(
        modify({
          method,
          url,
          response: text,
          responseType: real.headers.get('content-type') ?? '',
          requestHeaders:
            requestHeaders instanceof Headers ? Object.fromEntries(requestHeaders.entries()) : requestHeaders,
          requestData: init?.body || null,
          responseJSON: parsedOrNull(text),
        }),
      );
      const headers = servedHeaders(real.headers);
      const { status, statusText } = real;
      reports.captureReply({
        ruleUid: uid,
        url,
        method,
        startedAt,
        served: sideOf(statusCode || status, statusText, headerPairs(headers), body),
        original: sideOf(status, statusText, headerPairs(real.headers), text),
      });
      return new Response(body, { status: statusCode || status, statusText, headers });
    } catch (error) {
      console.error('[Open Headers] modifyResponse() error:', error);
      return real;
    }
  };

  const fetchStatic = (body: string, { url, method }: PageRequest, startedAt: number, real: Response): Response => {
    const { status, statusText } = real;
    const headers = servedHeaders(real.headers);
    const served = sideOf(statusCode || status, statusText, headerPairs(headers), body);
    const relay = (original?: ReplySide): void =>
      reports.captureReply({ ruleUid: uid, url, method, startedAt, served, ...(original ? { original } : {}) });
    // The real body is read off a copy, in its own time: the page is not kept
    // waiting. One that cannot be read leaves the served side alone.
    try {
      real
        .clone()
        .text()
        .then(
          (text) => relay(sideOf(status, statusText, headerPairs(real.headers), text)),
          () => relay(),
        );
    } catch {
      relay();
    }
    return new Response(body, { status: statusCode || status, statusText, headers });
  };

  /** Never sent: the XHR is made to say it is done. */
  const answerXhr = (xhr: XMLHttpRequest, body: string): void => {
    answerAs(xhr, { status: statusCode || 200, statusText: 'OK', responseText: body, response: body, readyState: 4 });
    setTimeout(() => {
      xhr.onreadystatechange?.call(xhr, new Event('readystatechange'));
      xhr.onload?.call(xhr, new ProgressEvent('load'));
    }, MOCK_XHR_ANSWER_MS);
  };

  /** Puts the rewritten reply in the XHR's own place, and says what both were. */
  const rewriteXhr = (
    { xhr, url, method }: XhrRequest,
    sentBody: XhrBody,
    modify: PageScriptFunction | undefined,
    startedAt: number,
  ): void => {
    const text = xhr.responseText;
    const { status, statusText } = xhr;
    let body: string;
    if (modify) {
      try {
        body = bodyMade(
          modify({
            method,
            url,
            response: text,
            responseType: xhr.getResponseHeader('content-type') ?? '',
            requestHeaders: {},
            requestData: sentBody,
            responseJSON: parsedOrNull(text),
          }),
        );
      } catch (error) {
        console.error('[Open Headers] modifyResponse() error:', error);
        return;
      }
    } else {
      body = rule.body ?? '';
    }
    answerAs(xhr, { responseText: body, response: body, ...(statusCode ? { status: statusCode } : {}) });
    const headers = xhrHeaderPairs(xhr.getAllResponseHeaders() || '');
    reports.captureReply({
      ruleUid: uid,
      url,
      method,
      startedAt,
      served: sideOf(statusCode || status, statusText, headers, body),
      original: sideOf(status, statusText, headers, text),
    });
  };

  return {
    fetch(request, args, next) {
      const script = scriptFunction();
      const requestText = bodyText(args[1]?.body);
      if (script === false || !takesBody(requestText)) return next(args);
      if (!replyGate) fire(request.url);

      if (rule.source === 'mock') {
        const body = mockBody(script, request, requestText);
        if (body === undefined) return next(args);
        return Promise.resolve(new Response(body, { status: statusCode || 200, headers: servedHeaders() }));
      }

      const startedAt = Date.now();
      return next(args).then((real) => {
        if (!replaces(request.url, (name) => real.headers.get(name))) return real;
        return script
          ? fetchScripted(script, request, args[1], startedAt, real)
          : fetchStatic(rule.body ?? '', request, startedAt, real);
      });
    },

    send(request, sentBody, next) {
      const { xhr, url } = request;
      const script = scriptFunction();
      const requestText = bodyText(sentBody);
      if (script === false || !takesBody(requestText)) {
        next(sentBody);
        return;
      }
      if (!replyGate) fire(url);

      if (rule.source === 'mock') {
        const body = mockBody(script, request, requestText);
        if (body === undefined) next(sentBody);
        else answerXhr(xhr, body);
        return;
      }

      // The page's own handlers wait until the reply is rewritten. Header
      // overrides are fetch's alone: an XHR's reply headers cannot be changed.
      const { onload, onreadystatechange } = xhr;
      xhr.onload = null;
      xhr.onreadystatechange = null;
      const startedAt = Date.now();
      xhr.addEventListener(
        'load',
        () => {
          if (replaces(url, (name) => xhr.getResponseHeader(name))) rewriteXhr(request, sentBody, script, startedAt);
          onreadystatechange?.call(xhr, new Event('readystatechange'));
          onload?.call(xhr, new ProgressEvent('load'));
        },
        { once: true },
      );
      next(sentBody);
    },
  };
}

function sideOf(statusCode: number, statusText: string, headers: HeaderPair[], content: string): ReplySide {
  return { statusCode, statusText, headers, body: { content, encoding: '' } };
}
