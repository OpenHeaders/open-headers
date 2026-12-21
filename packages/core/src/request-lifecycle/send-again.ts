/**
 * Whether a listed request can be made again by its page, and with what.
 *
 * A request is made again only as the page's own code made it: a fetch or
 * an XHR, ended or not, with its first address, its method, the body the
 * page produced and the headers the page set. What a browser writes by itself
 * is left to the browser. That is also a wall: the request is sent by a
 * function in the page's own world, where the page can read what the function
 * is given, so a cookie the page's code cannot read is never part of it.
 *
 * Which headers the browser wrote is known in two ways. Some no page may set,
 * or the browser writes on every request: those are named here. The others
 * the capture tells, where it read the request both as it left the page and
 * as it went out on the wire: a header only the wire holds — the
 * `Cache-Control` of a cache mode, the `If-None-Match` of a revalidation —
 * was never the page's. Handed back as the page's own, such a header turns a
 * plain request to another site into one the browser first asks leave for,
 * and a server that answered the first request may refuse that question. A
 * cache mode's headers are handed back as the mode itself, so the browser
 * writes them again.
 *
 * The record holds a request from the moment its answer begins. Before that
 * the request is read from what its row holds from the start: its method, its
 * address, and the headers it went out with once the row holds those. A body
 * is never among them: it is the debugger's to hand back, where a debugger
 * watched the request.
 *
 * Who made the request — the page shown now, a page the tab has left, a
 * frame inside the page, a dedicated worker — is the caller's to settle;
 * this judges the request alone.
 */

import type { InspectorHarEntry } from '../types/har-source';
import type { RuleSnapshot } from '../types/telemetry';
import { base64ByteLength } from '../utils/base64';
import { isTerminalPhase } from './invariants';
import type { InspectorOverrideBody, RequestLifecycle } from './types';
import { builtByDebugger, requestBeforeItsAnswer, type SentRequest } from './unanswered-request';

export type SendAgainRefusal =
  /** Not a fetch or an XHR: a document, an image, a socket, a stream, a preflight. */
  | 'not-page-code'
  /** Not answered yet, and its row does not hold the headers it went out with: it may not have left. */
  | 'in-flight'
  /** The record of an ended request does not hold the request itself. */
  | 'not-kept'
  /** The capture that built the record keeps no request body at all. */
  | 'body-never-held'
  /** The record does not hold, whole, the body the page produced. */
  | 'body-not-kept'
  /** Changed by hand into something a page's own code cannot send. */
  | 'edit-not-sendable';

/**
 * A cache mode the browser writes headers for: `no-cache` asks the server
 * whether what the cache holds still stands, `no-store` goes past the cache.
 */
export type SendAgainCacheMode = 'no-cache' | 'no-store';

export interface SendAgainRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: readonly (readonly [name: string, value: string])[];
  /** A text, or bytes in base64 where the page's body is not text. */
  readonly body: InspectorOverrideBody | null;
  /** Cookies go to another site only where the first request carried them. */
  readonly credentials: 'same-origin' | 'include';
  /**
   * The cache mode the first request went out under, where the headers only
   * its wire holds tell one. Absent for the browser's own default, and where
   * the capture read no wire.
   */
  readonly cache?: SendAgainCacheMode;
}

export type SendAgainVerdict =
  | {
      readonly kind: 'send';
      readonly request: SendAgainRequest;
      /** A GET or a HEAD. Any other method may change something, and is asked about first. */
      readonly safeMethod: boolean;
      /**
       * The record does not hold the body the page produced: the debugger that
       * watched the request does, for as long as it stays on the tab and the tab
       * keeps its page. `request.body` is `null` until the sender has asked for
       * it ({@link withHeldBody}), and this is the length the wire declared.
       */
      readonly heldBodyBytes?: number;
    }
  | { readonly kind: 'refuse'; readonly reason: SendAgainRefusal };

/**
 * The largest body asked of a debugger. The browser hands back one of 18 MB
 * and refuses one of 20 MB, whatever it is made of.
 */
export const MAX_HELD_BODY_BYTES = 16 * 1024 * 1024;

/** Why the host that holds the page did not send a request the record allowed. */
export type SendAgainHostRefusal =
  /** The host has no way to send one, or is not ready. */
  | 'unavailable'
  | 'unknown-request'
  /** Made by nothing the record ties to the tab's page, a frame inside it or a worker of it. */
  | 'not-the-page'
  /** Made under the debugger, which is no longer on the tab: nothing ties the row to the page shown. */
  | 'debugger-off'
  /** The tab has left the page that made it, or the frame inside the page that made it has. */
  | 'page-gone'
  /** The dedicated worker that made it has ended. */
  | 'worker-gone'
  /** It may change something, and the ask did not carry the person's yes. */
  | 'needs-asking'
  /** The page's own `fetch` failed: its policy, the network. */
  | 'page-refused';

export type SendAgainAnswer =
  | { readonly ok: true; readonly status: number }
  | { readonly ok: false; readonly reason: SendAgainRefusal | SendAgainHostRefusal };

/** The types a page's own code makes, in both capture vocabularies. */
const PAGE_CODE_TYPES: ReadonlySet<string> = new Set(['xmlhttprequest', 'xhr', 'fetch']);

/** The request headers a page's fetch may not set: the browser writes them. */
const SET_BY_THE_BROWSER_ALONE: ReadonlySet<string> = new Set([
  'accept-charset',
  'accept-encoding',
  'access-control-request-headers',
  'access-control-request-method',
  'connection',
  'content-length',
  'cookie',
  'cookie2',
  'date',
  'dnt',
  'expect',
  'host',
  'keep-alive',
  'origin',
  'referer',
  'set-cookie',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'via',
]);

/**
 * Not forbidden to a page, yet written by the browser on every request.
 * Handed back as the page's own they would turn a plain request to another
 * site into one that needs a preflight.
 */
const WRITTEN_BY_THE_BROWSER: ReadonlySet<string> = new Set(['user-agent', 'priority']);

/** Whether a request header, named in lower case, is one the browser writes by itself. */
export function isLeftToTheBrowser(lowerName: string): boolean {
  return (
    lowerName.startsWith(':') ||
    lowerName.startsWith('sec-') ||
    lowerName.startsWith('proxy-') ||
    SET_BY_THE_BROWSER_ALONE.has(lowerName) ||
    WRITTEN_BY_THE_BROWSER.has(lowerName)
  );
}

function headerValue(request: SentRequest, lowerName: string): string | undefined {
  return request.headers.find((header) => header.name.toLowerCase() === lowerName)?.value;
}

/** Whether the capture with no feed built the entry: it keeps no request body. */
function keepsNoBody(entry: InspectorHarEntry): boolean {
  return entry._ohEntrySource === 'webrequest-partial';
}

/**
 * Whether the entry's request headers are the wire's own, its
 * `Content-Length` among them. The capture with no feed takes them from the
 * browser's request events, which leave that header out: its headers say
 * nothing about a body.
 */
function listsTheWireLength(entry: InspectorHarEntry): boolean {
  return entry._ohHeaderCapture?.request === 'effective' && !keepsNoBody(entry);
}

/** What a decoder writes in place of bytes that were not text: a text that holds one may not be the body. */
const NOT_TEXT = '\uFFFD';

/**
 * The body the page produced, `null` for none, `undefined` where the record
 * cannot say. A body is taken only where it is known whole — the bytes the
 * record keeps beside a text that is not them, or a text with nothing a
 * decoder wrote in place of bytes, either as long as the wire declared — and
 * "none" only where the headers are the wire's own and declare none. A form's
 * parts may be files, which a record leaves out: its body is taken only where
 * the wire's length is there to hold it against. `entry` is absent for a
 * request with no answer yet: nothing of its body is recorded, and its
 * headers are the wire's own where the debugger built the row.
 */
function pageBody(
  lifecycle: RequestLifecycle,
  entry: InspectorHarEntry | undefined,
  request: SentRequest,
): InspectorOverrideBody | null | undefined {
  const form = /^multipart\//i.test(headerValue(request, 'content-type') ?? '');
  const beforeRule = lifecycle.requestOverride?.original?.body;
  if (beforeRule !== undefined) return !form && beforeRule.encoding === '' ? beforeRule : undefined;
  const declared = headerValue(request, 'content-length');
  const whole = (body: InspectorOverrideBody, length: () => number): InspectorOverrideBody | undefined => {
    if (declared === undefined) return form ? undefined : body;
    return length() === Number(declared) ? body : undefined;
  };
  const bytes = entry?._ohRequestBodyBase64;
  if (bytes !== undefined) return whole({ content: bytes, encoding: 'base64' }, () => base64ByteLength(bytes));
  const text = entry?.request?.postData?.text;
  if (text !== undefined) {
    if (text.includes(NOT_TEXT)) return undefined;
    return whole({ content: text, encoding: '' }, () => new TextEncoder().encode(text).length);
  }
  if (form) return undefined;
  const wireHeaders = entry ? listsTheWireLength(entry) : builtByDebugger(lifecycle);
  const declaresNone = declared === undefined || Number(declared) === 0;
  return wireHeaders && declaresNone && headerValue(request, 'transfer-encoding') === undefined ? null : undefined;
}

/**
 * The length of a body the record does not hold and the debugger that watched
 * the request may: one its request event announced, of a length the wire
 * declared, no larger than a debugger is asked for. Not where a rule rewrote
 * the body on the way out — the wire's length is then the rewritten body's.
 * `entry` is absent for a request with no answer yet: the length the wire
 * declared is then all that says a debugger's request has a body.
 */
function bytesHeldByDebugger(
  lifecycle: RequestLifecycle,
  entry: InspectorHarEntry | undefined,
  request: SentRequest,
): number | undefined {
  const announced = entry ? entry._ohRequestHasBody === true : builtByDebugger(lifecycle);
  if (!announced || lifecycle.requestOverride !== undefined) return undefined;
  const declared = headerValue(request, 'content-length');
  if (declared === undefined) return undefined;
  const bytes = Number(declared);
  return Number.isInteger(bytes) && bytes > 0 && bytes <= MAX_HELD_BODY_BYTES ? bytes : undefined;
}

/**
 * The cache mode a request went out under, read off the headers the browser
 * wrote for it: `Pragma: no-cache` on a request kept from the cache,
 * `Cache-Control: max-age=0` on one the server is asked about. A header of
 * those names the page set itself, or a rule wrote, tells nothing of a mode.
 */
function cacheModeOnTheWire(
  request: SentRequest,
  wireOnly: ReadonlySet<string>,
  ruleWrittenHeaders: ReadonlySet<string>,
): SendAgainCacheMode | undefined {
  const browsers = (lowerName: string): string | undefined =>
    wireOnly.has(lowerName) && !ruleWrittenHeaders.has(lowerName) ? headerValue(request, lowerName) : undefined;
  if (browsers('pragma') === 'no-cache') return 'no-store';
  if (browsers('cache-control') === 'max-age=0') return 'no-cache';
  return undefined;
}

/** The length of a body as it goes out: of its bytes, or of its text in UTF-8. */
export function sendAgainBodyBytes(body: InspectorOverrideBody): number {
  return body.encoding === 'base64' ? base64ByteLength(body.content) : new TextEncoder().encode(body.content).length;
}

/**
 * The request with the body its debugger handed back, or `undefined` where
 * that body is not the length the wire declared: a body is sent only whole.
 */
export function withHeldBody(
  request: SendAgainRequest,
  body: InspectorOverrideBody,
  heldBodyBytes: number,
): SendAgainRequest | undefined {
  return sendAgainBodyBytes(body) === heldBodyBytes ? { ...request, body } : undefined;
}

/** The request headers the rules that fired on one request wrote, in lower case — each rule as it stood when it fired. */
export function requestHeadersWrittenBy(firedRules: Iterable<RuleSnapshot | undefined>): ReadonlySet<string> {
  const names = new Set<string>();
  for (const rule of firedRules) {
    for (const mod of rule?.headerMods ?? []) {
      if (mod.direction === 'request') names.add(mod.headerName.toLowerCase());
    }
  }
  return names;
}

/**
 * `ruleWrittenHeaders` names, in lower case, the request headers the rules
 * that fired on this request wrote: a rule meets the new request too, and
 * writes them again.
 */
export function judgeSendAgain(lifecycle: RequestLifecycle, ruleWrittenHeaders: ReadonlySet<string>): SendAgainVerdict {
  if (!PAGE_CODE_TYPES.has(lifecycle.resourceType) || lifecycle.issuedByWorker !== undefined) {
    return { kind: 'refuse', reason: 'not-page-code' };
  }
  const entry = lifecycle.har[0] ?? undefined;
  const first = entry?.request ? entry : undefined;
  const request: SentRequest | undefined = first?.request ?? requestBeforeItsAnswer(lifecycle);
  if (!request) return { kind: 'refuse', reason: isTerminalPhase(lifecycle.phase) ? 'not-kept' : 'in-flight' };
  // A preflight is the browser's own request, whatever type its capture gave it.
  if (headerValue(request, 'access-control-request-method') !== undefined) {
    return { kind: 'refuse', reason: 'not-page-code' };
  }

  const method = request.method.toUpperCase();
  const safeMethod = method === 'GET' || method === 'HEAD';
  const body = safeMethod ? null : pageBody(lifecycle, first, request);
  const heldBodyBytes = body === undefined ? bytesHeldByDebugger(lifecycle, first, request) : undefined;
  if (body === undefined && heldBodyBytes === undefined) {
    // With no answer yet there is no entry to say what built the record: the row itself does.
    const neverHeld = first ? keepsNoBody(first) : !builtByDebugger(lifecycle);
    return { kind: 'refuse', reason: neverHeld ? 'body-never-held' : 'body-not-kept' };
  }

  // The names go with the reading the request was taken from: the entry's, or the row's own before its answer.
  const wireOnly: ReadonlySet<string> = new Set(
    first ? first._ohWireOnlyRequestHeaders : lifecycle.requestHeadersWireOnly,
  );
  const headers: (readonly [string, string])[] = [];
  for (const header of request.headers) {
    const lowerName = header.name.toLowerCase();
    if (lowerName === '' || isLeftToTheBrowser(lowerName) || wireOnly.has(lowerName)) continue;
    if (ruleWrittenHeaders.has(lowerName)) continue;
    headers.push([header.name, header.value]);
  }
  const cache = cacheModeOnTheWire(request, wireOnly, ruleWrittenHeaders);

  return {
    kind: 'send',
    safeMethod,
    request: {
      url: lifecycle.redirectHops[0]?.sourceUrl ?? lifecycle.url,
      method,
      headers,
      body: body ?? null,
      credentials: headerValue(request, 'cookie') !== undefined ? 'include' : 'same-origin',
      ...(cache !== undefined ? { cache } : {}),
    },
    ...(heldBodyBytes !== undefined ? { heldBodyBytes } : {}),
  };
}
