/**
 * The wire pipelines below the seam — one round-trip for one hop, on
 * whichever pipeline can carry it faithfully: undici fetch for
 * ordinary hops, undici `request()` for GET/HEAD-with-body and gRPC
 * hops, the hand-rolled prior-knowledge h2 session for every hop of a
 * `'2-prior-knowledge'` send, and the helper-backed HTTP/3 exchange
 * for every hop of a `'3'` send. All four share the deadline, the
 * error classification, and the `HopResponse` surface the policy layer
 * above consumes.
 */

import { STATUS_CODES } from 'node:http';
import { Readable } from 'node:stream';
import type { TransportHeader, TransportRequest } from '@openheaders/oracle/live/request-exec/transport';
import type { Dispatcher } from 'undici';
import { Headers } from 'undici';
import { checkedDialAddress, localSocketRefusal, type SendEgress, writtenHostRefusal } from '../dial-policy';
import type { EgressRefusedError } from '../egress-rule/refusal';
import { h2PriorKnowledgeHop } from '../h2-prior-knowledge';
import { h3Hop as h3HelperHop } from '../h3-helper/h3-hop';
import { classifiedWireError } from './classify-error';
import { buildBody, buildH2Body, buildHeaders, buildRequestBody } from './hop-body';
import {
  type Deadline,
  type H2Leg,
  type H3Leg,
  type HopDial,
  type HopResponse,
  type HopState,
  type NodeFetchFn,
  type NodeRequestFn,
  type NodeRequestInit,
  type NodeRequestResponse,
  timeoutError,
} from './seam';

/** True when the hop's method forbids a fetch() body — the WHATWG rule
 *  for GET/HEAD — while the hop still carries one. Those hops take the
 *  `request()` wire path, which enforces no such rule. */
function bodylessMethodWithBody(hop: HopState): boolean {
  const method = hop.method.toUpperCase();
  return (method === 'GET' || method === 'HEAD') && hop.body.kind !== 'none';
}

/** True when the hop declares a gRPC exchange (`Content-Type:
 *  application/grpc*`). Those hops take the `request()` wire path too —
 *  the only pipeline that exposes HTTP trailers, where gRPC puts its
 *  `grpc-status`/`grpc-message` (probed: undici fetch surfaces no
 *  trailers at all). The trade — `request()` advertises no
 *  Accept-Encoding and applies no transparent decompression — is moot
 *  here: gRPC compresses per message frame, never the HTTP body. */
function grpcHop(hop: HopState): boolean {
  return hop.headers.some(
    (h) => h.key.toLowerCase() === 'content-type' && h.value.toLowerCase().startsWith('application/grpc'),
  );
}

/** A URL's hostname, or `undefined` for a text that is no URL — the
 *  wire refuses that one in its own words. */
function hostnameOf(url: string): string | undefined {
  return URL.canParse(url) ? new URL(url).hostname : undefined;
}

/**
 * What the egress rule refuses of a hop as it is WRITTEN, before any
 * socket: a local socket, a target written as a number, and the host of
 * a proxy the request named. Every hop of all four pipelines passes
 * here, a redirect's and a retry's among them — behind a proxy agent no
 * connector of ours ever sees the target, so the check cannot stand
 * lower. A name is the lookup's to check, at the dial.
 */
function writtenHopRefusal(
  request: TransportRequest,
  hop: HopState,
  egress: SendEgress,
): EgressRefusedError | undefined {
  if (request.unixSocketPath !== undefined) return localSocketRefusal(request.unixSocketPath);
  const target = hostnameOf(hop.url);
  const targetRefusal = target !== undefined ? writtenHostRefusal(egress.rule, target) : undefined;
  if (targetRefusal !== undefined) return targetRefusal;
  if (request.proxyUrl === undefined || !egress.proxyNamedByRequest) return undefined;
  const proxy = hostnameOf(request.proxyUrl);
  return proxy !== undefined ? writtenHostRefusal(egress.rule, proxy) : undefined;
}

/** One wire round-trip for a hop, on whichever pipeline can carry it:
 *  the pinned leg's pipeline for EVERY hop of a `'2-prior-knowledge'`
 *  or `'3'` send (both carry GET/HEAD bodies and native trailers
 *  themselves); otherwise fetch for every ordinary hop, `request()`
 *  for a GET/HEAD hop with a body (fetch refuses to construct those)
 *  and for gRPC hops (fetch exposes no trailers — see
 *  {@link grpcHop}). */
export async function wireHop(
  fetchFn: NodeFetchFn,
  requestFn: NodeRequestFn,
  request: TransportRequest,
  hop: HopState,
  deadline: Deadline,
  dial: HopDial,
): Promise<HopResponse> {
  const { dispatcher, leg, egress } = dial;
  if (egress !== null) {
    const refusal = writtenHopRefusal(request, hop, egress);
    if (refusal !== undefined) throw classifiedWireError(hop.url, refusal, request);
  }
  if (leg !== null) {
    return leg.kind === '3' ? h3Hop(request, hop, deadline, leg, egress) : h2Hop(request, hop, deadline, leg);
  }
  if (bodylessMethodWithBody(hop) || grpcHop(hop)) return requestHop(requestFn, request, hop, deadline, dispatcher);
  return fetchHop(fetchFn, request, hop, deadline, dispatcher);
}

/**
 * One wire round-trip over the prior-knowledge h2 pipeline — a fresh
 * `node:http2` session speaking the h2 preface from its first byte,
 * TLS and cleartext alike (see `h2-prior-knowledge.ts`). Rides the
 * same deadline and error classification as the other wire paths and
 * adapts onto the same hop surface via {@link adaptRequestResponse}
 * (the stream is the body; trailers fill after the capped read).
 */
async function h2Hop(request: TransportRequest, hop: HopState, deadline: Deadline, h2: H2Leg): Promise<HopResponse> {
  const { payload, contentType } = await buildH2Body(hop.body);
  const headers =
    contentType !== undefined && !hop.headers.some((h) => h.key.toLowerCase() === 'content-type')
      ? [...hop.headers, { key: 'content-type', value: contentType }]
      : hop.headers;
  try {
    const response = await h2PriorKnowledgeHop({
      url: hop.url,
      method: hop.method.toUpperCase(),
      headers,
      ...(payload !== undefined ? { payload } : {}),
      connect: h2.connect,
      ...(h2.proxy !== undefined ? { proxy: h2.proxy } : {}),
      ...(deadline ? { signal: deadline.signal } : {}),
      onProtocol: h2.onProtocol,
      ...(h2.onConnection !== undefined ? { onConnection: h2.onConnection } : {}),
    });
    return adaptRequestResponse(hop.url, response);
  } catch (err) {
    if (deadline?.expired()) throw timeoutError(request.timeoutMs);
    throw classifiedWireError(hop.url, err, request);
  }
}

/**
 * One wire round-trip over the HTTP/3 helper pipeline — the framed
 * helper exchange over a QUIC connection the helper pools per trust
 * tuple (a `captureNetwork` hop dials fresh, instrumented — see
 * `h3-helper/h3-hop.ts`). Rides the same deadline and error
 * classification as the other wire paths and adapts onto the same hop
 * surface via {@link adaptRequestResponse} — body and trailers carry
 * the `request()` contract exactly like the h2 pipeline.
 *
 * The helper resolves a name by itself, outside this process, so under
 * an egress rule THIS hop's host is resolved and checked here and the
 * address handed over in the pin's field — per hop, because a redirect
 * changes the host.
 */
async function h3Hop(
  request: TransportRequest,
  hop: HopState,
  deadline: Deadline,
  leg: H3Leg,
  egress: SendEgress | null,
): Promise<HopResponse> {
  const { payload, contentType } = await buildH2Body(hop.body);
  const headers =
    contentType !== undefined && !hop.headers.some((h) => h.key.toLowerCase() === 'content-type')
      ? [...hop.headers, { key: 'content-type', value: contentType }]
      : hop.headers;
  try {
    const connectAddress =
      egress === null
        ? leg.connectAddress
        : await checkedDialAddress(egress.rule, new URL(hop.url).hostname, leg.connectAddress);
    const response = await h3HelperHop({
      url: hop.url,
      method: hop.method.toUpperCase(),
      headers,
      ...(payload !== undefined ? { payload } : {}),
      ...(leg.insecure === true ? { insecure: true } : {}),
      ...(leg.clientCert !== undefined ? { clientCert: leg.clientCert } : {}),
      ...(connectAddress !== undefined ? { connectAddress } : {}),
      ...(leg.cipherSuites !== undefined ? { cipherSuites: leg.cipherSuites } : {}),
      ...(leg.captureNetwork === true ? { captureNetwork: true } : {}),
      client: leg.client,
      ...(deadline ? { signal: deadline.signal } : {}),
      onProtocol: leg.onProtocol,
      ...(leg.onConnection !== undefined ? { onConnection: leg.onConnection } : {}),
    });
    return adaptRequestResponse(hop.url, response);
  } catch (err) {
    if (deadline?.expired()) throw timeoutError(request.timeoutMs);
    throw classifiedWireError(hop.url, err, request);
  }
}

/** One wire round-trip over fetch. Always `redirect: 'manual'` — the
 *  chain is chased (or surfaced) by the caller, never by undici. */
async function fetchHop(
  fetchFn: NodeFetchFn,
  request: TransportRequest,
  hop: HopState,
  deadline: Deadline,
  dispatcher: Dispatcher | undefined,
): Promise<HopResponse> {
  const init: NodeRequestInit = {
    method: hop.method,
    headers: buildHeaders(hop.headers),
    redirect: 'manual',
    // No ambient cookie jar in the main process, so `credentials` has
    // nothing to ride — cookies only travel when the send's opt-in jar
    // attached a header upstream (see `withJarCookie`).
  };
  // The per-request connection policy rides EVERY hop of the chain.
  if (dispatcher !== undefined) init.dispatcher = dispatcher;
  const body = buildBody(hop.body);
  if (body !== undefined) init.body = body;
  if (deadline) init.signal = deadline.signal;
  try {
    return await fetchFn(hop.url, init);
  } catch (err) {
    if (deadline?.expired()) throw timeoutError(request.timeoutMs);
    throw classifiedWireError(hop.url, err, request);
  }
}

/**
 * One wire round-trip over undici `request()` — the pipeline for hops
 * fetch cannot carry faithfully: a GET/HEAD hop with a body (WHATWG
 * fetch refuses to construct one, but HTTP allows it and real APIs use
 * it) and gRPC hops (fetch exposes no HTTP trailers, where gRPC puts
 * its status). Rides the same dispatcher, deadline, and error
 * classification as the fetch path; never follows redirects on its
 * own, matching the fetch path's `redirect: 'manual'`.
 */
async function requestHop(
  requestFn: NodeRequestFn,
  request: TransportRequest,
  hop: HopState,
  deadline: Deadline,
  dispatcher: Dispatcher | undefined,
): Promise<HopResponse> {
  const { body, contentType } = buildRequestBody(hop.body);
  const headers = buildHeaders(hop.headers);
  if (contentType !== undefined && !headers.has('content-type')) headers.set('content-type', contentType);
  try {
    const response = await requestFn(hop.url, {
      method: hop.method.toUpperCase(),
      headers,
      ...(body !== undefined ? { body } : {}),
      ...(dispatcher !== undefined ? { dispatcher } : {}),
      ...(deadline ? { signal: deadline.signal } : {}),
    });
    return adaptRequestResponse(hop.url, response);
  } catch (err) {
    if (deadline?.expired()) throw timeoutError(request.timeoutMs);
    throw classifiedWireError(hop.url, err, request);
  }
}

/** Flatten undici's `Record<string, string | string[]>` field shape to
 *  seam headers, arrays entry-wise. */
function transportHeadersOf(record: Record<string, string | string[] | undefined>): TransportHeader[] {
  const out: TransportHeader[] = [];
  for (const [key, value] of Object.entries(record)) {
    if (value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) out.push({ key, value: v });
    } else {
      out.push({ key, value });
    }
  }
  return out;
}

/**
 * Map an undici `request()` result onto the hop surface: headers
 * re-minted as fetch `Headers` (`set-cookie` arrays preserved
 * entry-wise for the jar), the body's Node stream bridged to a web
 * stream for the capped read, the reason phrase from the canonical
 * status table (`request()` does not surface one), and trailers as a
 * thunk over undici's live trailers object — it fills only once the
 * body has been consumed, so the reader must ask after the capped read.
 */
function adaptRequestResponse(url: string, response: NodeRequestResponse): HopResponse {
  const headers = new Headers();
  for (const { key, value } of transportHeadersOf(response.headers)) headers.append(key, value);
  return {
    status: response.statusCode,
    statusText: STATUS_CODES[response.statusCode] ?? '',
    url,
    headers,
    body: Readable.toWeb(response.body),
    trailers: () => transportHeadersOf(response.trailers ?? {}),
  };
}
