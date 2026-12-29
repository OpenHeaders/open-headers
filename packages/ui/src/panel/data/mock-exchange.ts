/**
 * An observed call as a mock's route takes it (the mocks plan — the
 * bridges): the call's method, its path as it was observed, and the
 * answer the SERVER gave — its status, its headers, its body where that
 * is text.
 *
 * The server's own answer: where a response rule changed what the page
 * received, the rule's capture holds what the server sent, and that is
 * what a mock repeats. A rule that made the answer up reached no server,
 * and there is nothing of a server's to hand over.
 *
 * Nothing secret is handed over unasked: a header whose name the panel
 * holds for a secret is left out, and counted. The body goes as the
 * section shows it.
 *
 * Not every row is one call and its answer: a preflight a mock answers
 * by itself, a WebSocket and an event stream stay open, a 304 carries no
 * answer of its own, and a call that failed or is still out has none.
 */

import { exchangeRouteRefusal, type MockExchange, observedCallAddress } from '@openheaders/core/mock';
import type { InspectorResponseSnapshot, RequestLifecycle } from '@openheaders/core/request-lifecycle';
import { base64ToBytes } from './base64';
import { isSecretHeaderName } from './headers/secret-header-names';
import { currentHarEntry, currentResponseBody, lifecycleMimeType } from './inspector-row-projection';
import { isEventStream, isTextMime } from './mime';
import { classifyRequestState, isRequestFailed } from './request-state';
import { classifyBodyState } from './response-body-state';

/** Why a row makes no route. */
export type ObservedExchangeRefusal =
  | 'preflight'
  | 'websocket'
  | 'event-stream'
  /** A rule made the answer up: no server was reached. */
  | 'rule-answered'
  /** The call failed, or its answer is not here yet. */
  | 'no-answer'
  | 'not-modified'
  /** The status is none an answer may hold. */
  | 'status'
  /** The address has no path a route written from it would take again. */
  | 'path';

/** What became of the answer's body. */
export type ObservedBody =
  | 'carried'
  /** Not text: left out. */
  | 'not-text'
  /** Nothing kept it, or it is not shown here: left out. */
  | 'not-kept'
  /** Still arriving: carried as far as it had come. */
  | 'so-far';

export interface ObservedExchange {
  exchange: MockExchange;
  /** What a new mock is called until the person writes another name: the call's host. */
  newMockName: string;
  /** How many of the answer's headers were left out for their names. */
  secretHeadersLeftOut: number;
  body: ObservedBody;
}

export type ObservedExchangeResult =
  | { ok: true; observed: ObservedExchange }
  | { ok: false; reason: ObservedExchangeRefusal };

type HeaderPair = { name: string; value: string };

function contentTypeOf(headers: readonly HeaderPair[]): string {
  const value = headers.find((header) => header.name.toLowerCase() === 'content-type')?.value ?? '';
  return value.split(';')[0].trim();
}

function textOfBase64(base64: string): string | null {
  try {
    return new TextDecoder('utf-8', { fatal: false }).decode(base64ToBytes(base64));
  } catch {
    return null;
  }
}

/** A body held as bytes, as text where its type says it is text. */
function bytesAsBody(base64: string, mime: string): { text: string; body: ObservedBody } {
  const text = isTextMime(mime) ? textOfBase64(base64) : null;
  return text === null ? { text: '', body: 'not-text' } : { text, body: 'carried' };
}

/** The body the server sent, from a rule's own capture of it. */
function capturedBody(side: InspectorResponseSnapshot, mime: string): { text: string; body: ObservedBody } {
  if (side.body === undefined) return { text: '', body: 'not-kept' };
  if (side.body.encoding === 'base64') return bytesAsBody(side.body.content, mime);
  return { text: side.body.content, body: 'carried' };
}

/** The body the row holds, where no rule changed it. */
function rowBody(lc: RequestLifecycle, bodyOnDemand: boolean, mime: string): { text: string; body: ObservedBody } {
  const state = classifyBodyState(lc, bodyOnDemand);
  switch (state.kind) {
    case 'text':
      return {
        text: state.content,
        body: currentResponseBody(lc)?.soFar === true && lc.completedAtMs == null ? 'so-far' : 'carried',
      };
    case 'binary':
      return bytesAsBody(state.base64, mime);
    case 'empty':
    case 'not-applicable':
      return { text: '', body: 'carried' };
    case 'loading':
    case 'no-response':
    case 'unavailable':
      return { text: '', body: 'not-kept' };
  }
}

/**
 * The exchange a row hands a mock, or why it hands none.
 *
 * @param bodyOnDemand Whether a body the row does not hold can still be asked for.
 */
export function observedExchange(lc: RequestLifecycle, bodyOnDemand: boolean): ObservedExchangeResult {
  const resourceType = lc.resourceType.toLowerCase();
  if (resourceType === 'preflight') return { ok: false, reason: 'preflight' };
  if (lc.statusCode === 101 || resourceType === 'websocket') return { ok: false, reason: 'websocket' };
  if (isEventStream(lifecycleMimeType(lc)) || resourceType === 'eventsource') {
    return { ok: false, reason: 'event-stream' };
  }

  const override = lc.responseOverride;
  if (override !== undefined && override.original === undefined) return { ok: false, reason: 'rule-answered' };
  const side = override?.original;

  const requestState = classifyRequestState(lc);
  if (
    side === undefined &&
    (requestState.kind === 'blocked' || requestState.kind === 'failed' || isRequestFailed(lc))
  ) {
    return { ok: false, reason: 'no-answer' };
  }
  const status = side?.statusCode ?? lc.statusCode;
  if (status === undefined) return { ok: false, reason: 'no-answer' };
  if (status === 304) return { ok: false, reason: 'not-modified' };

  const address = observedCallAddress(lc.url);
  if (address === null) return { ok: false, reason: 'path' };
  const refusal = exchangeRouteRefusal({ status, address });
  if (refusal !== null) return { ok: false, reason: refusal };

  const sent: readonly HeaderPair[] = side?.headers ?? currentHarEntry(lc)?.response?.headers ?? [];
  const carried = sent.filter((header) => !isSecretHeaderName(header.name));
  const mime = contentTypeOf(sent) || (lifecycleMimeType(lc) ?? '');
  const { text, body } = side !== undefined ? capturedBody(side, mime) : rowBody(lc, bodyOnDemand, mime);
  const statusText = (side?.statusText ?? lc.statusText ?? '').trim();

  return {
    ok: true,
    observed: {
      exchange: {
        name: statusText === '' ? String(status) : `${status} ${statusText}`,
        method: lc.method,
        address,
        status,
        headers: carried.map((header) => ({ key: header.name, value: header.value })),
        body: text,
      },
      newMockName: new URL(lc.url).hostname,
      secretHeadersLeftOut: sent.length - carried.length,
      body,
    },
  };
}
