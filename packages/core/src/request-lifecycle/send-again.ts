/**
 * Whether a listed request can be made again by its page, and with what.
 *
 * A request is made again only as the page's own code made it: a fetch or
 * an XHR that has ended, with its first address, its method, the body the
 * page produced and the headers the page set. What a browser writes by
 * itself is left to the browser. That is also a wall: the request is sent
 * by a function in the page's own world, where the page can read what the
 * function is given, so a cookie the page's code cannot read is never part
 * of it.
 *
 * Who made the request — the page shown now, a page the tab has left, an
 * inner frame — is the caller's to settle; this judges the request alone.
 */

import type { InspectorHarEntry } from '../types/har-source';
import type { RuleSnapshot } from '../types/telemetry';
import { base64ByteLength } from '../utils/base64';
import { isTerminalPhase } from './invariants';
import type { InspectorOverrideBody, RequestLifecycle } from './types';

export type SendAgainRefusal =
  /** Not a fetch or an XHR: a document, an image, a socket, a stream, a preflight. */
  | 'not-page-code'
  | 'in-flight'
  /** The record does not hold the request itself. */
  | 'not-kept'
  /** The capture that built the record keeps no request body at all. */
  | 'body-never-held'
  /** The record does not hold, whole, the body the page produced. */
  | 'body-not-kept';

export interface SendAgainRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: readonly (readonly [name: string, value: string])[];
  /** A text, or bytes in base64 where the page's body is not text. */
  readonly body: InspectorOverrideBody | null;
  /** Cookies go to another site only where the first request carried them. */
  readonly credentials: 'same-origin' | 'include';
}

export type SendAgainVerdict =
  | {
      readonly kind: 'send';
      readonly request: SendAgainRequest;
      /** A GET or a HEAD. Any other method may change something, and is asked about first. */
      readonly safeMethod: boolean;
    }
  | { readonly kind: 'refuse'; readonly reason: SendAgainRefusal };

/** Why the host that holds the page did not send a request the record allowed. */
export type SendAgainHostRefusal =
  /** The host has no way to send one, or is not ready. */
  | 'unavailable'
  | 'unknown-request'
  /** Made by an inner frame, or by nothing the record ties to the tab's own page. */
  | 'not-the-page'
  /** Made under the debugger, which is no longer on the tab: nothing ties the row to the page shown. */
  | 'debugger-off'
  /** The tab has left the page that made it. */
  | 'page-gone'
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

type HarRequest = NonNullable<InspectorHarEntry['request']>;

function isLeftToTheBrowser(lowerName: string): boolean {
  return (
    lowerName.startsWith(':') ||
    lowerName.startsWith('sec-') ||
    lowerName.startsWith('proxy-') ||
    SET_BY_THE_BROWSER_ALONE.has(lowerName) ||
    WRITTEN_BY_THE_BROWSER.has(lowerName)
  );
}

function headerValue(request: HarRequest, lowerName: string): string | undefined {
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
 * the wire's length is there to hold it against.
 */
function pageBody(
  lifecycle: RequestLifecycle,
  entry: InspectorHarEntry,
  request: HarRequest,
): InspectorOverrideBody | null | undefined {
  const form = /^multipart\//i.test(headerValue(request, 'content-type') ?? '');
  const beforeRule = lifecycle.requestOverride?.original?.body;
  if (beforeRule !== undefined) return !form && beforeRule.encoding === '' ? beforeRule : undefined;
  const declared = headerValue(request, 'content-length');
  const whole = (body: InspectorOverrideBody, length: () => number): InspectorOverrideBody | undefined => {
    if (declared === undefined) return form ? undefined : body;
    return length() === Number(declared) ? body : undefined;
  };
  const bytes = entry._ohRequestBodyBase64;
  if (bytes !== undefined) return whole({ content: bytes, encoding: 'base64' }, () => base64ByteLength(bytes));
  const text = request.postData?.text;
  if (text !== undefined) {
    if (text.includes(NOT_TEXT)) return undefined;
    return whole({ content: text, encoding: '' }, () => new TextEncoder().encode(text).length);
  }
  if (form) return undefined;
  const wireHeaders = listsTheWireLength(entry);
  const declaresNone = declared === undefined || Number(declared) === 0;
  return wireHeaders && declaresNone && headerValue(request, 'transfer-encoding') === undefined ? null : undefined;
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
  if (!isTerminalPhase(lifecycle.phase)) return { kind: 'refuse', reason: 'in-flight' };
  const first = lifecycle.har[0];
  const request = first?.request;
  if (!request) return { kind: 'refuse', reason: 'not-kept' };
  // A preflight is the browser's own request, whatever type its capture gave it.
  if (headerValue(request, 'access-control-request-method') !== undefined) {
    return { kind: 'refuse', reason: 'not-page-code' };
  }

  const method = request.method.toUpperCase();
  const safeMethod = method === 'GET' || method === 'HEAD';
  const body = safeMethod ? null : pageBody(lifecycle, first, request);
  if (body === undefined) return { kind: 'refuse', reason: keepsNoBody(first) ? 'body-never-held' : 'body-not-kept' };

  const headers: (readonly [string, string])[] = [];
  for (const header of request.headers) {
    const lowerName = header.name.toLowerCase();
    if (lowerName === '' || isLeftToTheBrowser(lowerName) || ruleWrittenHeaders.has(lowerName)) continue;
    headers.push([header.name, header.value]);
  }

  return {
    kind: 'send',
    safeMethod,
    request: {
      url: lifecycle.redirectHops[0]?.sourceUrl ?? lifecycle.url,
      method,
      headers,
      body,
      credentials: headerValue(request, 'cookie') !== undefined ? 'include' : 'same-origin',
    },
  };
}
