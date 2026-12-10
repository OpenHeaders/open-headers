/**
 * Where the body a listed request was sent with is, and the answer of the
 * host that is asked for one its record does not hold.
 *
 * A record keeps a body only where its request event carried it. The debugger
 * leaves out a long one, a Blob and a form with a file, and says only that
 * there is one: that body stays with the debugger that watched the request,
 * for as long as it is on the tab and the tab keeps its page. The capture with
 * no feed keeps no body at all, and cannot say whether a request had one.
 *
 * A request with no answer yet has no entry in the record: where its body is
 * is read from its row.
 */

import type { InspectorHarEntry } from '../types/har-source';
import type { InspectorOverrideBody, RequestLifecycle } from './types';
import { builtByDebugger, requestBeforeItsAnswer, type SentRequest } from './unanswered-request';

/**
 * Where the body of one hop's request is:
 *
 *   - `recorded`      — the record holds it;
 *   - `with-debugger` — its request event said there is one and left it out;
 *   - `never-kept`    — the capture that built the record keeps no body, and
 *                       the method is one that may carry one;
 *   - `none`          — the record knows of none.
 */
export type SentBodyStanding = 'recorded' | 'with-debugger' | 'never-kept' | 'none';

export function sentBodyStanding(entry: InspectorHarEntry | null | undefined): SentBodyStanding {
  const request = entry?.request;
  if (!entry || !request) return 'none';
  if (request.postData?.text) return 'recorded';
  if (entry._ohRequestHasBody === true) return 'with-debugger';
  if (entry._ohEntrySource !== 'webrequest-partial') return 'none';
  const method = request.method.toUpperCase();
  return method === 'GET' || method === 'HEAD' ? 'none' : 'never-kept';
}

function declaredBytes(request: SentRequest | undefined): number | undefined {
  const declared = request?.headers.find((header) => header.name.toLowerCase() === 'content-length')?.value;
  return declared !== undefined && /^\d+$/.test(declared) ? Number(declared) : undefined;
}

/** The length the wire declared for one hop's request body; `undefined` where its headers declare none. */
export function declaredSentBodyBytes(entry: InspectorHarEntry): number | undefined {
  return declaredBytes(entry.request);
}

/**
 * Where the body of a request with no answer yet is, read from its row. The
 * debugger's row says there is one by the length the wire declared, and it is
 * with the debugger; the row of the capture with no feed cannot say, as its
 * entry cannot later. Never `recorded`: a row holds no body. A body a rule
 * rewrote on the way out is told by its entry alone.
 */
export function unansweredBodyStanding(lifecycle: RequestLifecycle): SentBodyStanding {
  const request = requestBeforeItsAnswer(lifecycle);
  if (!request || lifecycle.requestOverride !== undefined) return 'none';
  if (builtByDebugger(lifecycle)) return (declaredBytes(request) ?? 0) > 0 ? 'with-debugger' : 'none';
  const method = request.method.toUpperCase();
  return method === 'GET' || method === 'HEAD' ? 'none' : 'never-kept';
}

/** The length the wire declared for the body of a request with no answer yet; `undefined` where it declared none. */
export function declaredUnansweredBodyBytes(lifecycle: RequestLifecycle): number | undefined {
  return declaredBytes(requestBeforeItsAnswer(lifecycle));
}

export type SentBodyRefusal =
  /** The host has no way to read one, or is not ready. */
  | 'unavailable'
  | 'unknown-request'
  /** Nothing holds the body: the debugger that watched the request has left the tab, or the tab its page. */
  | 'not-kept'
  /** Larger than a body is shown; `bytes` is the length the wire declared, where it declared one. */
  | 'too-large';

export type SentBodyAnswer =
  | { readonly ok: true; readonly body: InspectorOverrideBody }
  | { readonly ok: false; readonly reason: SentBodyRefusal; readonly bytes?: number };
