/**
 * Pure projections from CDP shapes into `InspectorHarEntry` fragments.
 *
 * The stateful {@link CdpHarBuilder} owns cross-event accumulation; this
 * module owns the per-fragment shape conversions it composes — request /
 * response sections, header records → HAR header arrays, cookie parsing,
 * the wall-clock `startedDateTime`, and the timing base-conversion. No
 * state, no chrome; every function is total and table-testable.
 */

import type { InspectorHarEntry, InspectorRawTiming } from '@openheaders/core/types';
import { base64ByteLength, decodeBase64Bytes, encodeBase64Bytes } from '@openheaders/core/utils';

import type { CdpInitiator, CdpRequestParams, CdpResourceTiming, CdpResponseParams } from './events';

/** A resolved HAR `timings` object (every leg present; `-1` = not applicable). */
export type HarTimings = NonNullable<InspectorHarEntry['timings']>;
type HarRequest = NonNullable<InspectorHarEntry['request']>;
type HarResponse = NonNullable<InspectorHarEntry['response']>;

/** CDP `wallTime` (UNIX seconds, fractional) → HAR ISO-8601 `startedDateTime`. */
export function wallTimeToIso(wallTimeSec: number): string {
  return new Date(wallTimeSec * 1000).toISOString();
}

/**
 * Project a CDP `Network.Initiator` into the HAR `_initiator` shape Chrome's
 * exporter writes: `type`, plus `url` / `lineNumber` / `stack` when present.
 * The top-level `columnNumber` is dropped (Chrome omits it from the export,
 * keeping it only inside the call-frame `stack`). `null` when there is no
 * initiator, matching Chrome's always-present `_initiator` field.
 */
export function cdpInitiatorToHar(initiator: CdpInitiator | undefined): InspectorHarEntry['_initiator'] {
  if (initiator === undefined) return null;
  return {
    type: initiator.type,
    ...(initiator.url !== undefined ? { url: initiator.url } : {}),
    ...(initiator.lineNumber !== undefined ? { lineNumber: initiator.lineNumber } : {}),
    ...(initiator.stack !== undefined ? { stack: initiator.stack } : {}),
  };
}

/**
 * Project a CDP header record into the HAR `[{name, value}]` array.
 * CDP joins duplicate headers with `\n`; we split them back out so each
 * physical header is one entry (Set-Cookie especially relies on this).
 */
export function headerRecordToHar(
  headers: Readonly<Record<string, string>> | undefined,
): Array<{ name: string; value: string }> {
  if (!headers) return [];
  const out: Array<{ name: string; value: string }> = [];
  for (const [name, raw] of Object.entries(headers)) {
    for (const value of raw.split('\n')) out.push({ name, value });
  }
  return out;
}

/** Case-insensitive single-header lookup over a CDP header record. */
function findHeader(headers: Readonly<Record<string, string>> | undefined, target: string): string | undefined {
  if (!headers) return undefined;
  const lower = target.toLowerCase();
  for (const [name, value] of Object.entries(headers)) {
    if (name.toLowerCase() === lower) return value;
  }
  return undefined;
}

/** Request `Cookie: a=1; b=2` → HAR request cookies, or `undefined` if absent. */
export function parseRequestCookies(
  headers: Readonly<Record<string, string>> | undefined,
): Array<{ name: string; value: string }> | undefined {
  const cookie = findHeader(headers, 'Cookie');
  if (cookie === undefined) return undefined;
  const out: Array<{ name: string; value: string }> = [];
  for (const pair of cookie.split(';')) {
    const eq = pair.indexOf('=');
    if (eq < 0) continue;
    const name = pair.slice(0, eq).trim();
    if (name === '') continue;
    out.push({ name, value: pair.slice(eq + 1).trim() });
  }
  return out.length > 0 ? out : undefined;
}

/**
 * Response `Set-Cookie` → HAR response cookies, or `undefined` if absent.
 * Multiple Set-Cookie headers are `\n`-joined by CDP; each line is one
 * cookie whose name/value is its first `name=value` pair.
 */
export function parseResponseCookies(
  headers: Readonly<Record<string, string>> | undefined,
): Array<{ name: string; value: string }> | undefined {
  const setCookie = findHeader(headers, 'Set-Cookie');
  if (setCookie === undefined) return undefined;
  const out: Array<{ name: string; value: string }> = [];
  for (const line of setCookie.split('\n')) {
    const first = line.split(';', 1)[0] ?? '';
    const eq = first.indexOf('=');
    if (eq < 0) continue;
    const name = first.slice(0, eq).trim();
    if (name === '') continue;
    out.push({ name, value: first.slice(eq + 1).trim() });
  }
  return out.length > 0 ? out : undefined;
}

/** Drop a URL's `#fragment`, the part HAR `request.url` never carries. */
export function stripUrlFragment(url: string): string {
  const hash = url.indexOf('#');
  return hash < 0 ? url : url.slice(0, hash);
}

/** Decompose a URL's query into HAR `[{name, value}]`; `[]` on a bare/invalid URL. */
export function queryStringFromUrl(url: string): Array<{ name: string; value: string }> {
  const q = url.indexOf('?');
  if (q < 0) return [];
  const out: Array<{ name: string; value: string }> = [];
  for (const [name, value] of new URLSearchParams(url.slice(q + 1))) {
    out.push({ name, value });
  }
  return out;
}

type HarPostData = NonNullable<HarRequest['postData']>;

/**
 * Build the HAR `request.postData` from the inline CDP request body, or
 * `undefined` when CDP carried none. The mime type is the request's
 * `Content-Type`; a `application/x-www-form-urlencoded` body is also split
 * into `params` so the Payload tab renders the key/value table the
 * heuristic HAR path shows, with the raw text kept as the fallback.
 */
function postDataToHar(
  text: string | undefined,
  headers: Readonly<Record<string, string>> | undefined,
): HarPostData | undefined {
  if (text === undefined) return undefined;
  const mimeType = findHeader(headers, 'Content-Type') ?? '';
  const params = /^application\/x-www-form-urlencoded\b/i.test(mimeType)
    ? Array.from(new URLSearchParams(text), ([name, value]) => ({ name, value }))
    : undefined;
  return { mimeType, text, ...(params !== undefined && params.length > 0 ? { params } : {}) };
}

/**
 * Map a negotiated protocol to the HAR `httpVersion` Chrome's exporter
 * writes: `h2` → `http/2.0`, the `http/2+`/`http/2.0+` variants collapse to
 * `http/2.0+`, everything else (`h3`, `http/1.1`, …) passes through. An
 * absent protocol yields `''`, matching Chrome's empty-string fallback.
 */
export function harHttpVersion(protocol: string | undefined): string {
  const lower = (protocol ?? '').toLowerCase();
  if (lower === 'h2') return 'http/2.0';
  return lower.replace(/^http\/2(\.0)?\+/, 'http/2.0+');
}

/**
 * Build the HAR `request` section from a CDP request descriptor. Field
 * order mirrors Chrome's exporter exactly. `httpVersion` is the negotiated
 * protocol (carried on the response, so threaded in by the builder).
 * `headersOverride`, when supplied, is the on-the-wire header set from
 * `requestWillBeSentExtraInfo` — it supersedes the cooked `request.headers`
 * wholesale for both the header array and the parsed request cookies
 * (method / url / query string stay from the request).
 */
export function cdpRequestToHar(
  request: CdpRequestParams,
  httpVersion: string | undefined,
  headersOverride?: Readonly<Record<string, string>>,
): HarRequest {
  const headers = headersOverride ?? request.headers;
  const postData = postDataToHar(request.postData, headers);
  const url = stripUrlFragment(request.url);
  return {
    method: request.method,
    url,
    httpVersion: harHttpVersion(httpVersion),
    headers: headerRecordToHar(headers),
    queryString: queryStringFromUrl(url),
    cookies: parseRequestCookies(headers) ?? [],
    // CDP never reports the raw request header byte block, so `headersSize`
    // stays at the HAR "unavailable" sentinel. `bodySize` is the UTF-8 byte
    // length of the posted body, or `0` when there is none — the one size
    // field recoverable from the inline `postData`.
    headersSize: -1,
    bodySize: requestBodySize(request.postData),
    ...(postData !== undefined ? { postData } : {}),
  };
}

/** UTF-8 byte length of an inline request body, or `0` when absent. */
function requestBodySize(postData: string | undefined): number {
  return postData === undefined ? 0 : new TextEncoder().encode(postData).length;
}

/**
 * The inline request body's bytes in base64 where its text is not those
 * bytes, else `undefined` — HAR-internal `_ohRequestBodyBase64`. The protocol
 * writes a body that is not UTF-8 as one character a byte, so such a text is
 * longer as UTF-8 than the bytes it stands for; a text of the bytes' own
 * length is the bytes, and nothing more is kept. A part the browser left out
 * leaves the body unknown.
 */
export function cdpRequestBodyBase64(request: CdpRequestParams): string | undefined {
  const parts = request.postDataEntries;
  if (parts === undefined || parts.length === 0) return undefined;
  const held: string[] = [];
  let length = 0;
  for (const part of parts) {
    if (part.bytes === undefined) return undefined;
    held.push(part.bytes);
    length += base64ByteLength(part.bytes);
  }
  if (request.postData !== undefined && length === requestBodySize(request.postData)) return undefined;
  if (held.length === 1) return held[0];
  // Parts end in their own padding: they are joined as bytes, never as text.
  const bytes = new Uint8Array(length);
  let at = 0;
  for (const part of held) {
    const decoded = decodeBase64Bytes(part);
    if (decoded === null) return undefined;
    bytes.set(decoded, at);
    at += decoded.length;
  }
  return encodeBase64Bytes(bytes);
}

/**
 * Decoded-body size for HAR `content.size`, in bytes.
 *
 * The streamed `dataReceived` sum is authoritative when the body actually
 * crossed the network — it is the *decoded* length, so a compressed
 * response reports its uncompressed size correctly. But media and
 * cache-served resources (a `<video>` range fetch, a disk-cache hit) never
 * stream chunks, leaving the sum at 0 even though the resource has real
 * bytes; for those we fall back to the `Content-Length` header, which is
 * what the browser's own panel shows as the resource size. We only fall
 * back when nothing streamed, so a genuinely-empty body stays 0 and a
 * compressed body keeps its decoded sum over the (smaller) encoded length.
 */
function decodedContentSize(
  contentSize: number | undefined,
  headers: Readonly<Record<string, string>> | undefined,
): number {
  if (contentSize !== undefined && contentSize > 0) return contentSize;
  const raw = findHeader(headers, 'Content-Length');
  if (raw === undefined) return contentSize ?? 0;
  const parsed = Number.parseInt(raw, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : (contentSize ?? 0);
}

/**
 * Build the HAR `response` section from a CDP response descriptor.
 * `transferSize` (wire bytes) and `contentSize` (decoded body bytes,
 * summed from `dataReceived`) are supplied separately because the final
 * hop learns them on/after `loadingFinished`, once the body has streamed.
 * `error`, when supplied, is the net-stack code from a terminal
 * `loadingFailed` (`net::ERR_*`) — HAR `_error`, which external tools read
 * to distinguish an aborted/blocked hop from a clean one.
 * `headersOverride`, when supplied, is the on-the-wire header set from
 * `responseReceivedExtraInfo` — it supersedes the cooked `response.headers`
 * wholesale for both the header array and the parsed `Set-Cookie` cookies
 * (status / protocol / mime type stay from the response).
 */
export function cdpResponseToHar(
  response: CdpResponseParams,
  transferSize?: number,
  contentSize?: number,
  error?: string,
  headersOverride?: Readonly<Record<string, string>>,
): HarResponse {
  const headers = headersOverride ?? response.headers;
  return {
    status: response.status,
    statusText: response.statusText,
    httpVersion: harHttpVersion(response.protocol),
    headers: headerRecordToHar(headers),
    cookies: parseResponseCookies(headers) ?? [],
    // `x-unknown` is Chrome's mime fallback when none was resolved (a
    // blocked/aborted request never learns one).
    content: { size: decodedContentSize(contentSize, headers), mimeType: response.mimeType || 'x-unknown' },
    // The redirect target, always present on a Chrome export: the `Location`
    // header for a redirect hop, `''` otherwise.
    redirectURL: findHeader(headers, 'Location') || '',
    // CDP never reports the raw header/body byte lengths the HAR spec wants
    // here; `-1` is the HAR "unavailable" sentinel external tools expect.
    headersSize: -1,
    bodySize: -1,
    ...(transferSize !== undefined ? { _transferSize: transferSize } : {}),
    // Chrome's exporter always emits `_error` — the net-stack code on a
    // terminal `loadingFailed`, or `null` on a clean response.
    _error: error ?? null,
    _fetchedViaServiceWorker: Boolean(response.fromServiceWorker),
  };
}

const offset = (value: number | undefined): number => (value === undefined ? -1 : value);

/** Smallest non-negative value, or `-1` when none is measured. */
function leastNonNegative(values: readonly number[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (const v of values) if (v >= 0 && v < best) best = v;
  return best === Number.POSITIVE_INFINITY ? -1 : best;
}

/**
 * Convert CDP `Network.ResourceTiming` legs into a HAR `timings` object —
 * a faithful port of Chrome's exporter (`models/har/Log.ts buildTimings`),
 * leg-for-leg. Matching the host's normalization (not a naive per-leg
 * subtraction) is what makes the export byte-identical: each leg is
 * re-anchored to a connection-stage boundary, never the raw offset.
 *
 * The classic failure mode is mixing time bases: ResourceTiming offsets are
 * ms relative to the monotonic `requestTime`, while the request's start is a
 * separate `wallTime`. We never cross those bases — every leg is computed
 * from offsets within the same `requestTime` frame, `receiveHeadersEnd` is
 * the headers-received offset (Chrome's `responseReceivedTime - requestTime`),
 * and `totalMs` is the end offset (`endTime - requestTime`).
 *
 *   blocked  queue + earliest real activity offset (proxy can raise the floor)
 *   dns      blockedStart..dnsEnd
 *   ssl      sslStart..sslEnd (subset of connect; `-1` unless sslEnd > 0)
 *   connect  min(dnsEnd, blockedStart)..connectEnd (TLS + DNS included, host-exact)
 *   send     max(connectEnd, dnsEnd, blockedStart)..sendEnd (folds the post-
 *            connect stall into send, the way the host does)
 *   wait     highestTime..receiveHeadersEnd (server think time)
 *   receive  totalMs - receiveHeadersEnd (body download); `-1` until total known
 *
 * `-1` legs are the HAR convention for "not applicable" (e.g. a reused
 * connection skips dns/connect/ssl) and keep the waterfall from inventing
 * phantom phases.
 *
 *   _blocked_queueing  startTime - issueTime: the gap between the request
 *                      being issued and the network start (`issuedSec` →
 *                      `requestTime`). Always present; `-1` when not measured.
 *   _blocked_proxy     proxyStart..proxyEnd, only when a proxy leg occurred.
 */
export function cdpTimingToHar(timing: CdpResourceTiming, totalMs?: number, issuedSec?: number): HarTimings {
  // queue: requestTime - issueTime; `-1` when not measurably queued.
  const queued =
    issuedSec !== undefined && timing.requestTime > issuedSec ? (timing.requestTime - issuedSec) * 1000 : -1;

  // `blocked` folds the queue + the earliest connection-stage offset, then a
  // proxy leg can raise the floor — `Log.ts:280-299`.
  const blockedStart = leastNonNegative([
    offset(timing.dnsStart),
    offset(timing.connectStart),
    offset(timing.sendStart),
  ]);
  let blocked = queued;
  if (blockedStart >= 0) blocked += blockedStart;
  const proxyStart = offset(timing.proxyStart);
  const proxyEnd = offset(timing.proxyEnd);
  const blockedProxy = proxyEnd >= 0 ? proxyEnd - proxyStart : undefined;
  if (blockedProxy !== undefined && blockedProxy > blocked) blocked = blockedProxy;

  // dns spans from `blockedStart`, not its raw start — `Log.ts:301-303`.
  const dnsEnd = offset(timing.dnsEnd) >= 0 ? offset(timing.dnsEnd) : -1;
  const dnsLegStart = offset(timing.dnsEnd) >= 0 ? blockedStart : 0;
  const dns = dnsEnd - dnsLegStart;

  // ssl is "not applicable" unless sslEnd > 0 — `Log.ts:306-308`.
  const sslEnd = offset(timing.sslEnd) > 0 ? offset(timing.sslEnd) : -1;
  const sslStart = offset(timing.sslEnd) > 0 ? offset(timing.sslStart) : 0;
  const ssl = sslEnd - sslStart;

  // connect spans from the earliest of (dnsEnd, blockedStart) — `Log.ts:310-312`.
  const connectEnd = offset(timing.connectEnd) >= 0 ? offset(timing.connectEnd) : -1;
  const connectLegStart = offset(timing.connectEnd) >= 0 ? leastNonNegative([dnsEnd, blockedStart]) : 0;
  const connect = connectEnd - connectLegStart;

  // send starts at the latest connection-stage end, folding any post-connect
  // stall into send; never negative (legacy) — `Log.ts:314-321`.
  const sendEnd = offset(timing.sendEnd) >= 0 ? offset(timing.sendEnd) : 0;
  const sendLegStart = offset(timing.sendEnd) >= 0 ? Math.max(connectEnd, dnsEnd, blockedStart) : 0;
  const send = Math.max(0, sendEnd - sendLegStart);

  // wait runs from the highest connection-stage end to the headers-received
  // instant; receive is the residual to the end. The host derives both as
  // deltas off `requestTime` — `responseReceivedTime = requestTime +
  // receiveHeadersEnd/1000`, then `waitEnd = (responseReceivedTime -
  // requestTime) * 1000` (`NetworkRequest.set timing` + `Log.ts:338-344`).
  // We reproduce that exact round-trip so the trailing float digits match the
  // host byte-for-byte, rather than using the raw `receiveHeadersEnd` offset.
  const highestTime = Math.max(sendEnd, connectEnd, sslEnd, dnsEnd, blockedStart, 0);
  const receiveHeadersEnd = offset(timing.receiveHeadersEnd);
  const waitEnd =
    receiveHeadersEnd >= 0 ? (timing.requestTime + receiveHeadersEnd / 1000 - timing.requestTime) * 1000 : -1;
  const wait = waitEnd >= 0 ? waitEnd - highestTime : 0;
  const receive = totalMs !== undefined && waitEnd >= 0 ? Math.max(0, totalMs - waitEnd) : -1;

  // No rounding: the host emits raw IEEE-754 leg values (e.g. `0.5560000427`),
  // so rounding to µs here would diverge from a 1-to-1 HAR diff.
  return {
    blocked,
    dns,
    ssl,
    connect,
    send,
    wait,
    receive,
    _blocked_queueing: queued < 0 ? -1 : queued,
    ...(blockedProxy !== undefined ? { _blocked_proxy: blockedProxy } : {}),
    _workerStart: offset(timing.workerStart),
    _workerReady: offset(timing.workerReady),
    _workerFetchStart: offset(timing.workerFetchStart),
    _workerRespondWithSettled: offset(timing.workerRespondWithSettled),
  };
}

/**
 * HAR `time` — the sum of the positive timing legs, Chrome's exporter
 * formula (`Log.ts`). `ssl` is excluded (it is contained within `connect`);
 * negative ("not applicable") legs contribute nothing. Because `blocked`
 * carries the pre-network queue, this spans issue → end, matching Chrome.
 */
export function harTimeFromTimings(timings: HarTimings): number {
  let total = 0;
  for (const leg of [timings.blocked, timings.dns, timings.connect, timings.send, timings.wait, timings.receive]) {
    total += Math.max(leg ?? -1, 0);
  }
  return total;
}

/**
 * Timings for a request that failed before any response (a blocked
 * status-0 beacon). Chrome's exporter takes the no-response branch:
 * everything is attributed to `blocked` (= end − issue), every other leg is
 * `-1`/`0`, and no connection-stage or worker legs are present.
 */
export function cdpBlockedTimings(blockedMs: number): HarTimings {
  return {
    blocked: blockedMs,
    dns: -1,
    ssl: -1,
    connect: -1,
    send: 0,
    wait: 0,
    receive: 0,
    _blocked_queueing: -1,
  };
}

/** Total request span in ms: terminal monotonic timestamp minus the timing base. */
export function totalTimeMs(timing: CdpResourceTiming | undefined, finishedSec: number): number | undefined {
  if (timing === undefined) return undefined;
  return Math.max(0, (finishedSec - timing.requestTime) * 1000);
}

/** A recorded (≥ 0) offset survives the raw projection; `-1`/absent drops. */
const recorded = (v: number | undefined): v is number => v !== undefined && v >= 0;

/**
 * Project the raw `Network.ResourceTiming` legs (plus the surrounding
 * event instants) into the entry's `_rawTiming` block — the unfolded
 * originals the timing ladder decomposes tab-exactly, carried alongside
 * the exporter-dialect `timings`. Recorded offsets pass through
 * verbatim; an absent leg (`-1`) is omitted rather than forwarded — the
 * block rides every `har-attached` update, so it carries only what was
 * measured. The instants added around the offsets: the issue time
 * (queueing start), the headers-received event time (the wait
 * boundary's clamp source) and the terminal time (the receive end),
 * each absent until known.
 */
export function cdpRawTiming(
  timing: CdpResourceTiming,
  issuedSec: number,
  responseReceivedSec?: number,
  endSec?: number,
): InspectorRawTiming {
  return {
    issuedSec,
    requestTimeSec: timing.requestTime,
    ...(recorded(timing.proxyStart) ? { proxyStart: timing.proxyStart } : {}),
    ...(recorded(timing.proxyEnd) ? { proxyEnd: timing.proxyEnd } : {}),
    ...(recorded(timing.dnsStart) ? { dnsStart: timing.dnsStart } : {}),
    ...(recorded(timing.dnsEnd) ? { dnsEnd: timing.dnsEnd } : {}),
    ...(recorded(timing.connectStart) ? { connectStart: timing.connectStart } : {}),
    ...(recorded(timing.connectEnd) ? { connectEnd: timing.connectEnd } : {}),
    ...(recorded(timing.sslStart) ? { sslStart: timing.sslStart } : {}),
    ...(recorded(timing.sslEnd) ? { sslEnd: timing.sslEnd } : {}),
    ...(recorded(timing.sendStart) ? { sendStart: timing.sendStart } : {}),
    ...(recorded(timing.sendEnd) ? { sendEnd: timing.sendEnd } : {}),
    ...(recorded(timing.receiveHeadersStart) ? { receiveHeadersStart: timing.receiveHeadersStart } : {}),
    ...(recorded(timing.receiveHeadersEnd) ? { receiveHeadersEnd: timing.receiveHeadersEnd } : {}),
    ...(recorded(timing.workerStart) ? { workerStart: timing.workerStart } : {}),
    ...(recorded(timing.workerReady) ? { workerReady: timing.workerReady } : {}),
    ...(recorded(timing.workerFetchStart) ? { workerFetchStart: timing.workerFetchStart } : {}),
    ...(recorded(timing.workerRespondWithSettled) ? { workerRespondWithSettled: timing.workerRespondWithSettled } : {}),
    ...(responseReceivedSec !== undefined ? { responseReceivedSec } : {}),
    ...(endSec !== undefined ? { endSec } : {}),
  };
}
