/**
 * Node gRPC transport — the node hosts' implementation of the engine's
 * {@link GrpcTransport} seam, hand-rolled over `node:http2` (no
 * `@grpc/grpc-js`, per the S1 fork ratification). One HTTP/2 session
 * per call — unary `invoke` and the streaming `openStream` twin alike:
 * a call is user-initiated and cheap, so pooling is a demand-gated
 * residual, and a fresh session keeps the failure story per-call.
 * `openStream` hands raw framed body chunks to the executor's
 * callbacks (frame unwrapping is the executor's core-proto pass) and
 * returns the upstream writer; the deadline and abort discipline is
 * `invoke`'s verbatim, settling through `onEnd` exactly once.
 *
 * Wire ceremony owned here:
 *   - `POST /{service}/{rpc}` with `content-type: application/grpc+proto`
 *     and `te: trailers`; the encoded message rides ONE gRPC frame
 *     (compression flag 0 — v1 negotiates no compression, and the flag
 *     is never claimed falsely: F5.2 flag honesty).
 *   - TLS per the request's flag: `https://` connect (verified against
 *     the system roots unless the request's `sslVerification: false`
 *     opts out — the self-signed dev-server knob) or cleartext h2c.
 *     Prior-knowledge h2c — gRPC servers speak HTTP/2 directly, no
 *     upgrade dance.
 *   - Socket-path dial: `unixSocketPath` pins the session's own
 *     `createConnection` to the local socket / named pipe (the
 *     prior-knowledge hop's hoisted-dial idiom) — the authority stays
 *     cosmetic for dialing while `:authority`, SNI, and certificate
 *     verification keep it.
 *   - Ambient proxy coverage (the request-engine proxy design,
 *     P6): a call consults the host's system plane per target —
 *     gRPC editors carry no request-plane proxy knobs (the H5
 *     ruling), so the plane's answer is the whole story. An HTTP(S)
 *     answer pre-dials the shared hand-rolled CONNECT tunnel
 *     (`connect-tunnel.ts` — the prior-knowledge hop's exact idiom),
 *     then the session's own `createConnection` runs the target leg
 *     over the tunnel socket: TLS wrapped with `:authority`-derived
 *     SNI and an h2 ALPN offer, or the raw tunnel for h2c. The
 *     session speaks HTTP CONNECT only, so ambient SOCKS5 entries
 *     skip like a failed dial (the pinned-h2 posture — a chain with
 *     nothing else fails honestly pre-wire); the chain walks like
 *     HTTP sends on dial-level failures REACHING a proxy; a
 *     socket-pinned call makes the ambient proxy stand down
 *     (recorded). The winning route reports on the unary response /
 *     through `onHead` as wire truth. ONE deadline spans resolution,
 *     tunnel dials, and every attempt.
 *   - `:authority`: the target by default (Node fills it from the
 *     session origin); the request's override rides the request
 *     headers instead — the name the server routes on changes, the
 *     dial, SNI and certificate verification keep the target.
 *   - Keepalive: with an interval on the request, an HTTP/2 PING every
 *     interval once the session connects, re-armed by each
 *     acknowledgement (one ping in flight — the grpc-js discipline);
 *     an acknowledgement missing past the timeout, or the server's
 *     GOAWAY `too_many_pings`, ends the call NAMING the reason —
 *     pre-head as the failure, post-head as `connectionError` beside
 *     what arrived. One session per call means nothing is kept alive
 *     between calls.
 *   - Deadline: `grpc-timeout` header (so the SERVER can enforce it)
 *     plus a local abort spanning connect, response head, and body
 *     read — the HTTP transport's one-deadline discipline.
 *   - Body read capped at `maxBodyBytes`, streaming with an abort past
 *     the cap (the always-on host's memory bound). Once the response
 *     head is in, arrived bytes are never discarded: an abort or
 *     connection failure mid-body resolves with the partial body and
 *     the truth lands on the capture (missing trailers read as the
 *     null grpc-status they are).
 *   - Trailers off the stream's own `trailers` event, verbatim.
 *     Trailers-only replies need nothing special here — their status
 *     rides the initial HEADERS and the executor's extraction knows.
 *
 * Error classification mirrors the HTTP transport's: pre-head failures
 * throw a {@link GrpcTransportError} with a user-actionable message
 * (undici isn't in this path, so the `err.code` is Node's own);
 * proxied dials classify against the PROXY leg (407 names the
 * credentials, a refused dial names the proxy).
 */

import { type ClientHttp2Session, type ClientHttp2Stream, connect, constants } from 'node:http2';
import * as net from 'node:net';
import * as tls from 'node:tls';
import { encodeGrpcTimeout, writeGrpcFrame } from '@openheaders/core/proto';
import type { TrustCertificateErrorHint } from '@openheaders/core/types';
import {
  GRPC_CANONICAL_CANCELLED,
  GRPC_CANONICAL_DEADLINE_EXCEEDED,
  GRPC_CANONICAL_UNAVAILABLE,
  type GrpcProxyRoute,
  type GrpcStreamCallbacks,
  type GrpcStreamWriter,
  type GrpcTransport,
  GrpcTransportError,
  type GrpcTransportHeader,
  type GrpcTransportRequest,
  type GrpcTransportResponse,
  type GrpcTransportStreamRequest,
} from '@openheaders/oracle/live/grpc-exec/transport';
import {
  type ClassifiedDialFailure,
  classifyEgressRefusal,
  classifyPinnedDialFailure,
  classifyProxyLegFailure,
  dialLookupOptionsFor,
  proxyLegLookupOptionsFor,
  sessionEgressFor,
  writtenDialRefusal,
} from './dial-policy';
import { egressRule } from './egress-rule/registry';
import type { EgressRule } from './egress-rule/rule';
import { servernameFor } from './instrumented-connector';
import { dialConnectTunnel } from './request-transport/connect-tunnel';
import { systemProxyResolver } from './system-proxy/registry';
import {
  isSessionProxyDialFailure,
  resolveSessionProxyAttempts,
  type SessionProxyAttempt,
  type SessionRouteResult,
  sessionRouteFieldsOf,
} from './system-proxy/session-route';
import type { SystemProxyResolver } from './system-proxy/types';
import { type TlsPolicyOptions, type TlsPolicyRequest, tlsPolicyOptionsFor } from './tls-policy';
import { isTlsVerificationCode, trustCertificateHintFor } from './tls-verification';
import { withHostUserAgent } from './user-agent';

export interface NodeGrpcTransportOptions {
  /** The system-plane resolver — injectable so unit rigs drive
   *  ambient-proxy calls with fake resolvers. `null` turns the plane
   *  off for this transport; omitted = the host's registered resolver
   *  (see `system-proxy/registry`). */
  systemProxy?: SystemProxyResolver | null;
  /** The egress rule this transport's calls dial under. Omitted = the
   *  host's registered rule, read at each call (see
   *  `egress-rule/registry`). `null` = outside the rule; a rule handed
   *  in is for unit rigs. */
  egressRule?: EgressRule | null;
}

/** The TLS policy slice of one session's request — what every dial
 *  shape below maps onto its `tls.connect` options. */
interface SessionTlsPolicy extends TlsPolicyRequest {
  tls: boolean;
}

/**
 * TLS connect options for one session — the shared policy bag
 * ({@link tlsPolicyOptionsFor}: verification, workspace roots, client
 * certificate, version window, ciphers, SNI override). Cleartext
 * connects ignore it all; a fully-default TLS session gets no option
 * bag at all.
 */
function tlsPolicyOptions(request: SessionTlsPolicy): TlsPolicyOptions {
  return request.tls ? tlsPolicyOptionsFor(request) : {};
}

/** The TCP session's own options: the TLS policy bag plus the dial's
 *  `lookup` seat (the pin's; the checked one under a host's egress
 *  rule) — `http2.connect` hands both to `net` / `tls.connect`. A
 *  fully-default request under no rule gets no option bag at all. */
function sessionOptions(request: SessionDialShape, rule: EgressRule | null): Parameters<typeof connect>[1] {
  const options = { ...tlsPolicyOptions(request), ...dialLookupOptionsFor(request, rule) };
  return Object.keys(options).length > 0 ? options : undefined;
}

/** The dial-shape slice of one call's request: the TLS policy plus
 *  the dial-only knobs (socket path, address pin). */
type SessionDialShape = SessionTlsPolicy & { unixSocketPath?: string; resolveToAddress?: string };

/**
 * Session options for one call's dial shape. A TCP call hands the dial
 * to `http2.connect` with the TLS policy above; a socket-pinned call
 * owns its `createConnection` instead (the prior-knowledge hop's
 * hoisted-dial idiom): `path` wins over host+port inside
 * `net.connect` / `tls.connect`, so the authority stays COSMETIC for
 * dialing while `:authority`, SNI, and certificate verification keep
 * it — a TLS channel over the socket verifies against the target's
 * hostname. TLS-only options ride only a TLS dial. Exported pure so
 * the mapping is testable without inspecting a live session (the HTTP
 * transport's `connectOptionsFor` discipline).
 */
export function sessionOptionsFor(
  request: SessionDialShape,
  target: URL,
  rule: EgressRule | null = null,
): Parameters<typeof connect>[1] {
  const socketPath = request.unixSocketPath;
  if (socketPath === undefined) return sessionOptions(request, rule);
  const servername = servernameFor(target.hostname);
  return {
    createConnection: (): net.Socket =>
      request.tls
        ? tls.connect({
            path: socketPath,
            ...(servername !== undefined ? { servername } : {}),
            ALPNProtocols: ['h2'],
            ...tlsPolicyOptions(request),
          })
        : net.connect({ path: socketPath }),
  };
}

/**
 * Session options for one call over an ESTABLISHED CONNECT tunnel —
 * the ambient-proxy leg (the prior-knowledge hop's tunnel idiom): the
 * target leg wraps the tunnel socket in TLS with the authority's SNI
 * and an h2 ALPN offer, or rides the raw tunnel for cleartext h2c.
 * Exported pure like {@link sessionOptionsFor}.
 */
export function tunnelSessionOptionsFor(
  request: SessionTlsPolicy,
  target: URL,
  tunnel: net.Socket,
): Parameters<typeof connect>[1] {
  const servername = servernameFor(target.hostname);
  return {
    createConnection: (): net.Socket =>
      request.tls
        ? tls.connect({
            socket: tunnel,
            ...(servername !== undefined ? { servername } : {}),
            ALPNProtocols: ['h2'],
            ...tlsPolicyOptions(request),
          })
        : tunnel,
  };
}

/** Node's incoming header shape flattened to seam headers — repeated
 *  keys entry-wise, HTTP/2 pseudo-headers (`:status` etc.) excluded. */
function seamHeadersOf(record: Record<string, string | string[] | undefined>): GrpcTransportHeader[] {
  const out: GrpcTransportHeader[] = [];
  for (const [key, value] of Object.entries(record)) {
    if (key.startsWith(':') || value === undefined) continue;
    if (Array.isArray(value)) {
      for (const v of value) out.push({ key, value: v });
    } else {
      out.push({ key, value });
    }
  }
  return out;
}

/** Outgoing headers: the ceremony fields plus the request's metadata,
 *  repeated keys folded into arrays (Node's repeat encoding); the
 *  `:authority` override rides here when the request names one. */
function buildOutgoingHeaders(
  request: Pick<GrpcTransportRequest, 'path' | 'metadata' | 'timeoutMs' | 'authorityOverride'>,
): Record<string, string | string[]> {
  const headers: Record<string, string | string[]> = {
    ':method': 'POST',
    ':path': request.path,
    ...(request.authorityOverride !== undefined ? { ':authority': request.authorityOverride } : {}),
    'content-type': 'application/grpc+proto',
    te: 'trailers',
    ...(request.timeoutMs !== undefined ? { 'grpc-timeout': encodeGrpcTimeout(request.timeoutMs) } : {}),
  };
  for (const { key, value } of withHostUserAgent(request.metadata)) {
    const existing = headers[key];
    if (existing === undefined) {
      headers[key] = value;
    } else if (Array.isArray(existing)) {
      existing.push(value);
    } else {
      headers[key] = [existing, value];
    }
  }
  return headers;
}

/** Reference wait for a PING's acknowledgement when the request names
 *  an interval but no timeout — the grpc-js default. */
const KEEPALIVE_TIMEOUT_MS = 20_000;

/** The GOAWAY debug data gRPC servers send when pings arrive faster
 *  than their floor (the A8 client-side keepalive contract). */
const TOO_MANY_PINGS = 'too_many_pings';

type KeepalivePolicy = Pick<GrpcTransportRequest, 'keepaliveIntervalMs' | 'keepaliveTimeoutMs'>;

/** The slice of a client session the keepalive drives — narrow so the
 *  arm is testable against a scripted session. */
export interface KeepaliveSession {
  ping(callback: (err: Error | null, duration: number, payload: Buffer) => void): boolean;
  once(event: 'connect', listener: () => void): unknown;
  once(event: 'goaway', listener: (code: number, lastStreamId: number, data?: Buffer) => void): unknown;
}

/**
 * Arm the channel's keepalive on one session: a PING every interval
 * once the session connects, the next armed by each acknowledgement
 * (one ping in flight); an acknowledgement missing past the timeout,
 * a ping the session refuses to send, or the server's GOAWAY
 * `too_many_pings` hands `onDead` its reason ONCE. Returns the disarm
 * — every settle path calls it. No interval = nothing armed. Exported
 * pure (the `sessionOptionsFor` discipline).
 */
export function armKeepalive(
  session: KeepaliveSession,
  authority: string,
  policy: KeepalivePolicy,
  onDead: (reason: string) => void,
): () => void {
  const intervalMs = policy.keepaliveIntervalMs;
  if (intervalMs === undefined) return () => {};
  const timeoutMs = policy.keepaliveTimeoutMs ?? KEEPALIVE_TIMEOUT_MS;
  let armed = true;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const disarm = (): void => {
    armed = false;
    if (timer !== null) clearTimeout(timer);
    timer = null;
  };
  const dead = (reason: string): void => {
    if (!armed) return;
    disarm();
    onDead(reason);
  };
  const ping = (): void => {
    timer = setTimeout(
      () => dead(`No keepalive response from ${authority} within ${timeoutMs} ms — the connection is dead.`),
      timeoutMs,
    );
    let sent = false;
    try {
      sent = session.ping((err: Error | null) => {
        if (!armed) return;
        if (timer !== null) clearTimeout(timer);
        timer = null;
        if (err !== null) {
          dead(`Keepalive ping to ${authority} failed: ${err.message}`);
          return;
        }
        timer = setTimeout(ping, intervalMs);
      });
    } catch {
      sent = false;
    }
    if (!sent) dead(`Keepalive ping to ${authority} could not be sent — the connection is closed.`);
  };
  session.once('connect', () => {
    if (armed) timer = setTimeout(ping, intervalMs);
  });
  session.once('goaway', (code: number, _lastStreamId: number, data?: Buffer) => {
    if (code === constants.NGHTTP2_ENHANCE_YOUR_CALM && data?.toString() === TOO_MANY_PINGS) {
      dead(
        `${authority} closed the connection: keepalive pings arrived faster than it allows (GOAWAY too_many_pings). Raise the keepalive ping interval.`,
      );
    }
  });
  return disarm;
}

/** Why a connection died AFTER the response head — the code names
 *  itself; the pre-head classifier's TLS-lock advice would mislead
 *  once the server has already answered. */
function postHeadLossMessage(authority: string, err: unknown): string {
  const code = grpcFailureCode(err);
  return code !== undefined
    ? `Connection to ${authority} was lost mid-call (${code}).`
    : `Connection to ${authority} was lost mid-call.`;
}

/**
 * A call that ended after the head WITHOUT a gRPC status was ended by
 * the connection, not the server's answer — a peer's `destroy()`
 * reaches the client as GOAWAY plus a clean-looking stream end (probed:
 * `rstCode` 0, no error event), so the missing status is the one
 * honest signal. Our own cap and abort end calls the same way and are
 * not losses. Returns the reason, or `undefined` for a completed call.
 */
function lossWithoutStatus(
  authority: string,
  facts: { statusArrived: boolean; ownEnd: boolean; goawayCode: number | null; rstCode: number },
): string | undefined {
  if (facts.statusArrived || facts.ownEnd) return undefined;
  if (facts.goawayCode !== null)
    return `${authority} closed the connection mid-call (GOAWAY code ${facts.goawayCode}).`;
  if (facts.rstCode !== constants.NGHTTP2_NO_ERROR) {
    return `Connection to ${authority} ended mid-call (HTTP/2 code ${facts.rstCode}).`;
  }
  return `Connection to ${authority} ended mid-call before a status arrived.`;
}

/** Whether a response head carries the call's status — a
 *  trailers-only reply, which ends the stream on its HEADERS. */
function headCarriesStatus(incoming: Record<string, string | string[] | undefined>): boolean {
  return incoming['grpc-status'] !== undefined;
}

/**
 * The failure's meaningful code, walking the `cause` chain: a dial
 * failure reaches the STREAM as a bare `ERR_HTTP2_STREAM_CANCEL` whose
 * `cause` carries the real error (probed live: connect-refused streams
 * cancel with `cause.code: 'ECONNREFUSED'` before the session's own
 * error fires). The cancel code itself is the fallback, never the
 * preferred answer.
 */
function grpcFailureCode(err: unknown): string | undefined {
  let current: unknown = err;
  let fallback: string | undefined;
  for (let depth = 0; depth < 6 && current !== null && typeof current === 'object'; depth++) {
    const record = current as { code?: unknown; cause?: unknown };
    if (typeof record.code === 'string') {
      if (record.code !== 'ERR_HTTP2_STREAM_CANCEL') return record.code;
      fallback ??= record.code;
    }
    current = record.cause;
  }
  return fallback;
}

/**
 * Classify a pre-head failure into a user-actionable message. `err` is
 * Node's own (no undici layers here); the codes below are the ones a
 * dial, handshake, or protocol mismatch actually surfaces. With
 * `proxyUrl` set the dial rode the ambient CONNECT tunnel — a rejected
 * CONNECT is the proxy's own answer, and a dial-level failure can only
 * be the proxy itself (target dialing happens at the proxy);
 * target-leg failures past the tunnel fall through to the shared
 * classification, because by then the proxy is a transparent pipe.
 */
/** The trust remedy for a verification failure on a TLS channel — the
 *  hint the HTTP and WS transports attach, so the pane can offer the
 *  presented chain for pinning; never on a plaintext channel. */
function grpcTrustHintFor(
  request: { authority: string; tls: boolean },
  err: unknown,
): TrustCertificateErrorHint | undefined {
  const code = grpcFailureCode(err);
  return request.tls && isTlsVerificationCode(code)
    ? trustCertificateHintFor(`https://${request.authority}`, code)
    : undefined;
}

function classifyGrpcFailure(
  request: Pick<
    GrpcTransportRequest,
    'authority' | 'tls' | 'unixSocketPath' | 'resolveToAddress' | 'proxyCredentialRef'
  >,
  err: unknown,
  attempt: SessionProxyAttempt | undefined,
): ClassifiedDialFailure {
  const { authority, unixSocketPath: socketPath, tls: tlsChannel } = request;
  const code = grpcFailureCode(err);
  const refused = classifyEgressRefusal(err);
  if (refused !== undefined) return refused;
  // A socket-pinned call never dials TCP, so every dial-level failure
  // is about the socket itself — name the setting and the path (the
  // HTTP classifier's socket prose). Codes outside this set (TLS
  // handshake, protocol mismatch) fall through to the shared
  // classification below.
  if (socketPath !== undefined) {
    switch (code) {
      case 'ENOENT': {
        // An overlong path fails as ENOENT too — the OS truncates or
        // rejects anything past its sun_path limit.
        const lengthHint =
          socketPath.length > 100
            ? ' Paths longer than the OS limit on socket paths (~104 characters) also fail this way.'
            : '';
        return {
          message: `No socket at ${socketPath} — the request's Unix-socket setting dials it.`,
          advice: `Is the service running and the path right?${lengthHint}`,
        };
      }
      case 'ENOTSOCK':
        return {
          message: `The path ${socketPath} exists but is not a socket — the request's Unix-socket setting dials it.`,
        };
      case 'EACCES':
        return {
          message: `Permission denied opening the socket at ${socketPath} — the request's Unix-socket setting dials it.`,
        };
      case 'ECONNREFUSED':
        return {
          message: `Connection refused on the socket at ${socketPath} — the request's Unix-socket setting dials it.`,
          advice: 'Is the service still listening on that socket?',
        };
      case 'ETIMEDOUT':
        return {
          message: `Connection on the socket at ${socketPath} timed out — the request's Unix-socket setting dials it.`,
        };
    }
  }
  // A proxied dial classifies against the PROXY leg (the shared prose
  // names the plane that sent it there); a pinned dial names the
  // resolve-to-address setting. Target-leg failures past the tunnel
  // fall through to the shared classification.
  const proxied = classifyProxyLegFailure(authority, err, attempt, 'call', request.proxyCredentialRef);
  if (proxied !== undefined) return proxied;
  const pinned = classifyPinnedDialFailure(authority, request.resolveToAddress, err);
  if (pinned !== undefined) return pinned;
  switch (code) {
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return { message: `Could not resolve host ${authority}.` };
    case 'ECONNREFUSED':
      return {
        message: `Connection refused by ${authority}.`,
        advice: 'Is the gRPC server running on that host/port?',
      };
    case 'EHOSTUNREACH':
    case 'ENETUNREACH':
      return { message: `No route to ${authority} (${code}).` };
    case 'ETIMEDOUT':
      return { message: `Connection to ${authority} timed out.` };
    case 'ECONNRESET':
      return {
        message: `Connection to ${authority} was reset.`,
        advice: tlsChannel
          ? "If the server is plaintext (no TLS), turn the channel's TLS lock off."
          : "If the server expects TLS, turn the channel's TLS lock on.",
      };
    case 'CERT_HAS_EXPIRED':
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
    case 'SELF_SIGNED_CERT_IN_CHAIN':
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
      return { message: `TLS certificate error reaching ${authority} (${code}).` };
    default: {
      if (code !== undefined && (code.startsWith('ERR_SSL_') || code === 'EPROTO')) {
        return {
          message: `TLS handshake with ${authority} failed (${code}).`,
          advice: "If the server is plaintext (no TLS), turn the channel's TLS lock off.",
        };
      }
      if (code?.startsWith('ERR_HTTP2_')) {
        return {
          message: `${authority} did not speak HTTP/2 for this call (${code}).`,
          advice: 'Is it a gRPC endpoint?',
        };
      }
      const message = err instanceof Error ? err.message : String(err);
      return { message: `Could not reach ${authority}: ${message}` };
    }
  }
}

/** The target's dial port — the authority's own, or the scheme
 *  default (the URL keeps `port` empty for defaults). */
function targetPortOf(target: URL, tlsChannel: boolean): number {
  return target.port !== '' ? Number(target.port) : tlsChannel ? 443 : 80;
}

/** A pending upstream write queued while the ambient route was still
 *  resolving — flushed in order the moment the stream exists. */
type PendingStreamWrite = { kind: 'message'; message: Uint8Array } | { kind: 'half-close' };

export function createNodeGrpcTransport(options: NodeGrpcTransportOptions = {}): GrpcTransport {
  const resolverFor = (): SystemProxyResolver | null =>
    options.systemProxy !== undefined ? options.systemProxy : systemProxyResolver();
  // The host's egress rule, read per call like the resolver: a server
  // registers its own after this transport was made.
  const ruleFor = (): EgressRule | null => (options.egressRule !== undefined ? options.egressRule : egressRule());
  const resolveCallAttempts = (
    target: URL,
    request: GrpcTransportRequest | GrpcTransportStreamRequest,
  ): Promise<SessionRouteResult> =>
    resolveSessionProxyAttempts(
      { ...sessionRouteFieldsOf({ ...request, url: target.origin }), capability: 'connect-only' },
      resolverFor(),
    );

  return {
    invoke(request: GrpcTransportRequest, signal?: AbortSignal): Promise<GrpcTransportResponse> {
      const scheme = request.tls ? 'https' : 'http';
      let target: URL;
      try {
        target = new URL(`${scheme}://${request.authority}`);
      } catch {
        return Promise.reject(new GrpcTransportError(`Invalid target: "${request.authority}".`));
      }
      if (target.pathname !== '/' || target.search !== '' || target.username !== '') {
        return Promise.reject(
          new GrpcTransportError(`The target must be host or host:port — got "${request.authority}".`),
        );
      }

      // The walk's shared abort: ONE deadline spans resolution, tunnel
      // dials, and every attempt; the caller's Stop signal merges onto
      // the same abort.
      const walk = new AbortController();
      let deadlineExpired = false;

      // One attempt's full exchange over an already-decided session
      // shape — the original single-shot body, its deadline and abort
      // now the walk's.
      const invokeAttempt = (
        sessionOpts: Parameters<typeof connect>[1],
        attempt: SessionProxyAttempt,
      ): Promise<GrpcTransportResponse> =>
        new Promise<GrpcTransportResponse>((resolve, reject) => {
          let settled = false;
          let headArrived = false;
          let httpStatus = 0;
          let headers: GrpcTransportHeader[] = [];
          let trailers: GrpcTransportHeader[] = [];
          const parts: Buffer[] = [];
          let bytesRead = 0;
          let truncated = false;
          let stream: ClientHttp2Stream | null = null;
          // The reason the connection died after the head, if it did —
          // the response carries it beside what arrived.
          let connectionLoss: string | null = null;
          let statusArrived = false;
          let goawayCode: number | null = null;

          const session: ClientHttp2Session = connect(target.origin, sessionOpts);

          const cleanup = (): void => {
            disarmKeepalive();
            walk.signal.removeEventListener('abort', onAbort);
            session.close();
          };
          const settleError = (err: unknown): void => {
            if (settled) return;
            settled = true;
            cleanup();
            if (connectionLoss !== null) {
              reject(new GrpcTransportError(connectionLoss, GRPC_CANONICAL_UNAVAILABLE));
              return;
            }
            if (deadlineExpired) {
              reject(
                new GrpcTransportError(
                  `Call deadline of ${request.timeoutMs} ms elapsed before a response arrived.`,
                  GRPC_CANONICAL_DEADLINE_EXCEEDED,
                ),
              );
              return;
            }
            if (signal?.aborted) {
              reject(new GrpcTransportError('Call aborted before a response arrived.', GRPC_CANONICAL_CANCELLED));
              return;
            }
            const failure = classifyGrpcFailure(request, err, attempt);
            reject(
              new GrpcTransportError(
                failure.message,
                GRPC_CANONICAL_UNAVAILABLE,
                grpcTrustHintFor(request, err),
                failure.advice,
              ),
            );
          };
          const settleResponse = (): void => {
            if (settled) return;
            settled = true;
            cleanup();
            const body = Buffer.concat(parts, Math.min(bytesRead, request.maxBodyBytes));
            const route: GrpcProxyRoute | undefined = attempt.route;
            connectionLoss ??=
              lossWithoutStatus(request.authority, {
                statusArrived,
                ownEnd: truncated || walk.signal.aborted,
                goawayCode,
                rstCode: stream?.rstCode ?? 0,
              }) ?? null;
            resolve({
              httpStatus,
              headers,
              trailers,
              body: new Uint8Array(body.buffer, body.byteOffset, body.byteLength),
              bodyTruncated: truncated,
              ...(route !== undefined ? { proxyRoute: route } : {}),
              ...(connectionLoss !== null ? { connectionError: connectionLoss } : {}),
            });
          };
          // A failure after the head: the reason is recorded, the
          // arrived bytes settle (never discarded).
          const settleLost = (err: unknown): void => {
            connectionLoss ??= postHeadLossMessage(request.authority, err);
            settleResponse();
          };
          const disarmKeepalive = armKeepalive(session, request.authority, request, (reason) => {
            connectionLoss = reason;
            stream?.close(constants.NGHTTP2_CANCEL);
            session.destroy();
            if (!headArrived) settleError(new Error(reason));
            else settleResponse();
          });
          const abortExchange = (): void => {
            // Once the head is in, arrived bytes materialize instead of
            // erroring — destroying the stream fires 'close', which
            // settles with the partial body below.
            stream?.close(constants.NGHTTP2_CANCEL);
            session.destroy();
            if (!headArrived) settleError(new Error('aborted'));
            else settleResponse();
          };
          const onAbort = (): void => abortExchange();

          if (walk.signal.aborted) {
            session.destroy();
            settleError(new Error('aborted'));
            return;
          }
          walk.signal.addEventListener('abort', onAbort);

          session.on('error', (err: unknown) => {
            if (headArrived) settleLost(err);
            else settleError(err);
          });
          session.on('goaway', (code: number) => {
            goawayCode ??= code;
          });
          stream = session.request(buildOutgoingHeaders(request));
          stream.on('error', (err: unknown) => {
            if (headArrived) settleLost(err);
            else settleError(err);
          });
          stream.on('response', (incoming) => {
            headArrived = true;
            statusArrived = headCarriesStatus(incoming);
            const status = incoming[':status'];
            httpStatus = typeof status === 'number' ? status : 0;
            headers = seamHeadersOf(incoming);
          });
          stream.on('trailers', (incoming) => {
            statusArrived = true;
            trailers = seamHeadersOf(incoming);
          });
          stream.on('data', (chunk: Buffer) => {
            if (truncated) return;
            parts.push(chunk);
            bytesRead += chunk.byteLength;
            if (bytesRead > request.maxBodyBytes) {
              truncated = true;
              stream?.close(constants.NGHTTP2_CANCEL);
            }
          });
          stream.on('close', () => {
            if (headArrived) settleResponse();
            else settleError(new Error(`stream closed (HTTP/2 code ${stream?.rstCode ?? 'unknown'})`));
          });
          stream.write(Buffer.from(writeGrpcFrame(request.message)));
          stream.end();
        });

      const runInvoke = async (): Promise<GrpcTransportResponse> => {
        const rule = ruleFor();
        const resolved = await resolveCallAttempts(target, request);
        if ('errorMessage' in resolved) throw new GrpcTransportError(resolved.errorMessage, GRPC_CANONICAL_UNAVAILABLE);
        const attempts = resolved.attempts;
        const timer =
          request.timeoutMs !== undefined
            ? setTimeout(() => {
                deadlineExpired = true;
                walk.abort();
              }, request.timeoutMs)
            : null;
        const onExternalAbort = (): void => walk.abort();
        if (signal !== undefined) {
          if (signal.aborted) walk.abort();
          else signal.addEventListener('abort', onExternalAbort);
        }
        try {
          for (let i = 0; i < attempts.length; i += 1) {
            const attempt = attempts[i];
            // The attempt as it is WRITTEN, before any socket — a
            // refusal ends the call; the chain does not walk on from it.
            const egress = sessionEgressFor(rule, attempt);
            const refusal = writtenDialRefusal(egress, {
              unixSocketPath: request.unixSocketPath,
              hostname: target.hostname,
              proxyUrl: attempt.proxy?.url,
            });
            if (refusal !== undefined) throw new GrpcTransportError(refusal.message, GRPC_CANONICAL_UNAVAILABLE);
            let tunnel: net.Socket | undefined;
            if (attempt.proxy !== undefined) {
              try {
                tunnel = await dialConnectTunnel(
                  { hostname: target.hostname, port: targetPortOf(target, request.tls) },
                  { proxy: { ...attempt.proxy, ...proxyLegLookupOptionsFor(egress) }, signal: walk.signal },
                );
              } catch (err) {
                // Chain walking: a dial-level failure REACHING the
                // proxy falls through to the next entry (Chromium's
                // own fallback semantics); everything else surfaces.
                const nextExists = i < attempts.length - 1;
                if (
                  attempt.environmentChain === true &&
                  nextExists &&
                  !walk.signal.aborted &&
                  isSessionProxyDialFailure(err)
                ) {
                  continue;
                }
                if (deadlineExpired) {
                  throw new GrpcTransportError(
                    `Call deadline of ${request.timeoutMs} ms elapsed before a response arrived.`,
                    GRPC_CANONICAL_DEADLINE_EXCEEDED,
                  );
                }
                if (signal?.aborted) {
                  throw new GrpcTransportError('Call aborted before a response arrived.', GRPC_CANONICAL_CANCELLED);
                }
                const failure = classifyGrpcFailure(request, err, attempt);
                throw new GrpcTransportError(
                  failure.message,
                  GRPC_CANONICAL_UNAVAILABLE,
                  grpcTrustHintFor(request, err),
                  failure.advice,
                );
              }
            }
            const sessionOpts =
              tunnel !== undefined
                ? tunnelSessionOptionsFor(request, target, tunnel)
                : sessionOptionsFor(request, target, rule);
            return await invokeAttempt(sessionOpts, attempt);
          }
          // Unreachable while the attempt list is non-empty (the last
          // attempt never falls through) — defensive for the type
          // system.
          throw new GrpcTransportError('The proxy fallback chain produced no attempt to dial.');
        } finally {
          if (timer !== null) clearTimeout(timer);
          signal?.removeEventListener('abort', onExternalAbort);
        }
      };
      return runInvoke();
    },

    openStream(
      request: GrpcTransportStreamRequest,
      callbacks: GrpcStreamCallbacks,
      signal?: AbortSignal,
    ): GrpcStreamWriter {
      const scheme = request.tls ? 'https' : 'http';
      let target: URL | null = null;
      try {
        const parsed = new URL(`${scheme}://${request.authority}`);
        if (parsed.pathname === '/' && parsed.search === '' && parsed.username === '') target = parsed;
      } catch {
        // Reported below — openStream must return a writer, so the
        // failure surfaces through onEnd instead of a throw.
      }
      if (target === null) {
        queueMicrotask(() =>
          callbacks.onEnd(new GrpcTransportError(`The target must be host or host:port — got "${request.authority}".`)),
        );
        return { sendMessage: () => {}, halfClose: () => {} };
      }
      const resolvedTarget = target;

      let ended = false;
      let headArrived = false;
      let deadlineExpired = false;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let stream: ClientHttp2Stream | null = null;
      let session: ClientHttp2Session | null = null;
      let disarmKeepalive: () => void = () => {};
      let connectionLoss: string | null = null;
      let statusArrived = false;
      let goawayCode: number | null = null;
      let activeAttempt: SessionProxyAttempt | undefined;
      // Upstream writes issued while the ambient route was still
      // resolving (a server-stream call writes and half-closes the
      // moment this returns) — flushed in order once the stream exists.
      const pending: PendingStreamWrite[] = [];
      const walk = new AbortController();

      const cleanup = (): void => {
        disarmKeepalive();
        if (timer !== null) clearTimeout(timer);
        timer = null;
        signal?.removeEventListener('abort', onExternalAbort);
        walk.signal.removeEventListener('abort', onWalkAbort);
        session?.close();
      };
      const endWithError = (err: unknown): void => {
        if (ended) return;
        ended = true;
        cleanup();
        if (connectionLoss !== null) {
          callbacks.onEnd(new GrpcTransportError(connectionLoss, GRPC_CANONICAL_UNAVAILABLE));
          return;
        }
        if (deadlineExpired) {
          callbacks.onEnd(
            new GrpcTransportError(
              `Call deadline of ${request.timeoutMs} ms elapsed before a response arrived.`,
              GRPC_CANONICAL_DEADLINE_EXCEEDED,
            ),
          );
          return;
        }
        if (signal?.aborted) {
          callbacks.onEnd(new GrpcTransportError('Call aborted before a response arrived.', GRPC_CANONICAL_CANCELLED));
          return;
        }
        const failure = classifyGrpcFailure(request, err, activeAttempt);
        callbacks.onEnd(
          new GrpcTransportError(
            failure.message,
            GRPC_CANONICAL_UNAVAILABLE,
            grpcTrustHintFor(request, err),
            failure.advice,
          ),
        );
      };
      // Proxy-plane resolution failures — the call never reached the
      // service, the unavailability semantic.
      const endMessage = (message: string): void => {
        if (ended) return;
        ended = true;
        cleanup();
        callbacks.onEnd(new GrpcTransportError(message, GRPC_CANONICAL_UNAVAILABLE));
      };
      // Post-head settle: clean, or naming the connection loss the
      // call died of — what arrived already reached the callbacks.
      const endComplete = (): void => {
        if (ended) return;
        ended = true;
        cleanup();
        connectionLoss ??=
          lossWithoutStatus(request.authority, {
            statusArrived,
            ownEnd: walk.signal.aborted,
            goawayCode,
            rstCode: stream?.rstCode ?? 0,
          }) ?? null;
        if (connectionLoss !== null)
          callbacks.onEnd(new GrpcTransportError(connectionLoss, GRPC_CANONICAL_UNAVAILABLE));
        else callbacks.onEnd();
      };
      const endLost = (err: unknown): void => {
        connectionLoss ??= postHeadLossMessage(request.authority, err);
        endComplete();
      };
      const abortExchange = (): void => {
        // Same discipline as unary: once the head is in, arrived data
        // materializes — the close settles without an error.
        stream?.close(constants.NGHTTP2_CANCEL);
        session?.destroy();
        if (!headArrived) endWithError(new Error('aborted'));
        else endComplete();
      };
      const onWalkAbort = (): void => abortExchange();
      const onExternalAbort = (): void => walk.abort();

      if (signal?.aborted) {
        queueMicrotask(() => endWithError(new Error('aborted')));
        return { sendMessage: () => {}, halfClose: () => {} };
      }
      // ONE deadline spans resolution, tunnel dials, and the whole
      // exchange (the unary walk's discipline).
      if (request.timeoutMs !== undefined) {
        timer = setTimeout(() => {
          deadlineExpired = true;
          walk.abort();
        }, request.timeoutMs);
      }
      signal?.addEventListener('abort', onExternalAbort);
      walk.signal.addEventListener('abort', onWalkAbort);

      // Open the session over the decided dial shape and flush the
      // queued upstream writes — post-open failures settle through the
      // shared paths.
      const openAttempt = (sessionOpts: Parameters<typeof connect>[1], attempt: SessionProxyAttempt): void => {
        session = connect(resolvedTarget.origin, sessionOpts);
        const opening = session;
        disarmKeepalive = armKeepalive(opening, request.authority, request, (reason) => {
          connectionLoss = reason;
          stream?.close(constants.NGHTTP2_CANCEL);
          opening.destroy();
          if (!headArrived) endWithError(new Error(reason));
          else endComplete();
        });
        opening.on('error', (err: unknown) => {
          if (headArrived) endLost(err);
          else endWithError(err);
        });
        opening.on('goaway', (code: number) => {
          goawayCode ??= code;
        });
        const opened = opening.request(buildOutgoingHeaders(request));
        stream = opened;
        opened.on('error', (err: unknown) => {
          if (headArrived) endLost(err);
          else endWithError(err);
        });
        opened.on('response', (incoming) => {
          headArrived = true;
          statusArrived = headCarriesStatus(incoming);
          const status = incoming[':status'];
          const route: GrpcProxyRoute | undefined = attempt.route;
          callbacks.onHead(typeof status === 'number' ? status : 0, seamHeadersOf(incoming), route);
        });
        opened.on('trailers', (incoming) => {
          statusArrived = true;
          callbacks.onTrailers(seamHeadersOf(incoming));
        });
        opened.on('data', (chunk: Buffer) => {
          callbacks.onData(new Uint8Array(chunk.buffer, chunk.byteOffset, chunk.byteLength));
        });
        opened.on('close', () => {
          if (headArrived) endComplete();
          else endWithError(new Error(`stream closed (HTTP/2 code ${opened.rstCode ?? 'unknown'})`));
        });
        for (const write of pending) {
          if (opened.destroyed || opened.writableEnded) break;
          if (write.kind === 'message') opened.write(Buffer.from(writeGrpcFrame(write.message)));
          else opened.end();
        }
        pending.length = 0;
      };

      const runOpen = async (): Promise<void> => {
        const rule = ruleFor();
        const resolved = await resolveCallAttempts(resolvedTarget, request);
        if (ended) return;
        if ('errorMessage' in resolved) {
          endMessage(resolved.errorMessage);
          return;
        }
        const attempts = resolved.attempts;
        for (let i = 0; i < attempts.length; i += 1) {
          if (ended) return;
          const attempt = attempts[i];
          activeAttempt = attempt;
          const egress = sessionEgressFor(rule, attempt);
          const refusal = writtenDialRefusal(egress, {
            unixSocketPath: request.unixSocketPath,
            hostname: resolvedTarget.hostname,
            proxyUrl: attempt.proxy?.url,
          });
          if (refusal !== undefined) {
            endMessage(refusal.message);
            return;
          }
          let tunnel: net.Socket | undefined;
          if (attempt.proxy !== undefined) {
            try {
              tunnel = await dialConnectTunnel(
                { hostname: resolvedTarget.hostname, port: targetPortOf(resolvedTarget, request.tls) },
                { proxy: { ...attempt.proxy, ...proxyLegLookupOptionsFor(egress) }, signal: walk.signal },
              );
            } catch (err) {
              const nextExists = i < attempts.length - 1;
              if (
                attempt.environmentChain === true &&
                nextExists &&
                !walk.signal.aborted &&
                isSessionProxyDialFailure(err)
              ) {
                continue;
              }
              endWithError(err);
              return;
            }
          }
          const sessionOpts =
            tunnel !== undefined
              ? tunnelSessionOptionsFor(request, resolvedTarget, tunnel)
              : sessionOptionsFor(request, resolvedTarget, rule);
          openAttempt(sessionOpts, attempt);
          return;
        }
      };
      void runOpen();

      return {
        sendMessage(message: Uint8Array): void {
          if (ended) return;
          if (stream === null) {
            pending.push({ kind: 'message', message });
            return;
          }
          if (stream.destroyed || stream.writableEnded) return;
          stream.write(Buffer.from(writeGrpcFrame(message)));
        },
        halfClose(): void {
          if (ended) return;
          if (stream === null) {
            pending.push({ kind: 'half-close' });
            return;
          }
          if (stream.destroyed || stream.writableEnded) return;
          stream.end();
        },
      };
    },
  };
}
