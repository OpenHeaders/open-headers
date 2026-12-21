/**
 * A listed request changed by hand, and whether the page that made the
 * first one can send it.
 *
 * It is sent as "Send again" sends a request: by the page's own code, through
 * the one fixed function, so the same walls hold. The page can read what that
 * function is given, so a header the browser writes by itself — the cookie
 * among them — is never handed over, whatever was typed. What a page's own
 * `fetch` would refuse outright is refused here, before the page is asked:
 * an address that is not a web address, one that carries a name and a
 * password, a method a page may not use, a header that is not one.
 *
 * Cookies go to another site only where the first request carried them, and
 * only to the site the first request went to. The cache mode is the first
 * request's: it is no part of what is changed by hand.
 *
 * A `{{reference}}` typed into it is filled in by the host before it is
 * judged, as a Send fills one (`edited-request-texts.ts` says in which
 * texts), so the walls above hold for what the values made of it.
 */

import {
  isLeftToTheBrowser,
  MAX_HELD_BODY_BYTES,
  type SendAgainAnswer,
  type SendAgainHostRefusal,
  type SendAgainRefusal,
  type SendAgainRequest,
  type SendAgainVerdict,
  sendAgainBodyBytes,
} from './send-again';
import type { InspectorOverrideBody } from './types';

export interface EditedRequest {
  readonly url: string;
  readonly method: string;
  readonly headers: readonly (readonly [name: string, value: string])[];
  /** A text, or bytes in base64; `null` for none. */
  readonly body: InspectorOverrideBody | null;
}

/** The request a row would be sent again as, handed to the editor that changes it by hand. */
export type RequestToEditAnswer =
  | { readonly ok: true; readonly request: SendAgainRequest }
  | { readonly ok: false; readonly reason: SendAgainRefusal | SendAgainHostRefusal };

/**
 * How the send of a changed request went. One that was sent says the address
 * it went to, its references filled in: the request it made is listed under
 * that address. So does one the page's own `fetch` failed on: a request that
 * `fetch` made before it failed is listed under the address too. One its
 * references kept from being sent — a secret manager handed no value over, a
 * one-time code was used already — carries the line a Send says it in.
 */
export type SendEditedAnswer =
  | { readonly ok: true; readonly status: number; readonly url: string }
  | Extract<SendAgainAnswer, { ok: false }>
  | { readonly ok: false; readonly reason: 'page-refused'; readonly url: string }
  | { readonly ok: false; readonly reason: 'references-refused'; readonly message: string };

/** What a method and a header's name are made of. */
const TOKEN = /^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/;

/** The methods a page's `fetch` refuses. */
const REFUSED_METHODS: ReadonlySet<string> = new Set(['CONNECT', 'TRACE', 'TRACK']);

/** What a header's value may not hold. */
const NOT_IN_A_VALUE = /[\r\n\0]/;

function webAddress(url: string): URL | undefined {
  let address: URL;
  try {
    address = new URL(url);
  } catch {
    return undefined;
  }
  const web = address.protocol === 'http:' || address.protocol === 'https:';
  return web && address.username === '' && address.password === '' ? address : undefined;
}

function sameSite(address: URL, firstUrl: string): boolean {
  return webAddress(firstUrl)?.origin === address.origin;
}

function isBody(value: unknown): value is InspectorOverrideBody {
  if (typeof value !== 'object' || value === null) return false;
  const { content, encoding } = value as { content?: unknown; encoding?: unknown };
  return typeof content === 'string' && (encoding === '' || encoding === 'base64');
}

function isHeader(value: unknown): value is readonly [string, string] {
  return Array.isArray(value) && value.length === 2 && typeof value[0] === 'string' && typeof value[1] === 'string';
}

/** An edited request as an ask carries it, read as a stranger's word; `undefined` where it is not one. */
export function readEditedRequest(value: unknown): EditedRequest | undefined {
  if (typeof value !== 'object' || value === null) return undefined;
  const { url, method, headers, body } = value as Record<string, unknown>;
  if (typeof url !== 'string' || typeof method !== 'string' || !Array.isArray(headers)) return undefined;
  if (!headers.every(isHeader)) return undefined;
  if (body !== null && body !== undefined && !isBody(body)) return undefined;
  return {
    url,
    method,
    headers: headers.map(([name, headerValue]): readonly [string, string] => [name, headerValue]),
    body: body ? { content: body.content, encoding: body.encoding } : null,
  };
}

/**
 * `first` is the request the row would be sent again as: it says whether
 * the first request carried cookies, and to which site.
 */
export function judgeEditedRequest(edited: EditedRequest, first: SendAgainRequest): SendAgainVerdict {
  const refuse: SendAgainVerdict = { kind: 'refuse', reason: 'edit-not-sendable' };
  const address = webAddress(edited.url);
  const method = edited.method.toUpperCase();
  if (!address || !TOKEN.test(method) || REFUSED_METHODS.has(method)) return refuse;

  const headers: (readonly [string, string])[] = [];
  for (const [name, value] of edited.headers) {
    if (!TOKEN.test(name) || NOT_IN_A_VALUE.test(value)) return refuse;
    if (isLeftToTheBrowser(name.toLowerCase())) continue;
    headers.push([name, value]);
  }

  // A GET or a HEAD carries no body: a page's `fetch` refuses one that does.
  const safeMethod = method === 'GET' || method === 'HEAD';
  const body = safeMethod ? null : edited.body;
  if (body !== null && sendAgainBodyBytes(body) > MAX_HELD_BODY_BYTES) return refuse;

  return {
    kind: 'send',
    safeMethod,
    request: {
      url: address.href,
      method,
      headers,
      body,
      credentials: sameSite(address, first.url) ? first.credentials : 'same-origin',
      ...(first.cache !== undefined ? { cache: first.cache } : {}),
    },
  };
}
