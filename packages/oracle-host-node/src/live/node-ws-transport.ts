/**
 * Node WebSocket transport — the node hosts' implementation of the
 * engine's {@link WsTransport} seam, over undici's `WebSocket` (the
 * SAME stack Node 22's built-in client is — imported from the undici
 * package the HTTP transport already rides, so the platform-native
 * fork ratification holds with the node-only knobs guaranteed: custom
 * handshake `headers` and a per-connect `dispatcher`). No `ws` dep,
 * per the S1 fork ratification.
 *
 * Wire ceremony owned here:
 *   - The handshake: subprotocol offers and custom headers ride the
 *     constructor options; `wss:` verifies against the system roots
 *     unless the request's `sslVerification: false` opts out (a fresh
 *     `Agent` dispatcher with `rejectUnauthorized: false` — the
 *     self-signed dev-server knob, minted per connect and closed on
 *     settle).
 *   - The connect deadline: `timeoutMs` spans dial + upgrade with a
 *     local timer — an OPEN session has no ceiling (the seam law).
 *     One deadline spans EVERY dial attempt of a connect (the HTTP
 *     transport's one-deadline discipline).
 *   - Socket-path dial: `unixSocketPath` rides the per-connect agent's
 *     connector as undici's `socketPath` — the dial-winning `path`
 *     into net/tls.connect, so the URL's host stays cosmetic for
 *     dialing while the handshake `Host`, SNI, and certificate
 *     verification keep it.
 *   - Address pin: `resolveToAddress` rides the per-connect agent's
 *     connector as the shared pinned `lookup` seat — undici derives
 *     `servername` from the URL's hostname, so SNI / `Host` /
 *     verification keep the name while the socket goes to the pin.
 *   - Handshake redirects: the handshake fetch pins the spec's
 *     "redirect mode error" (`maxRedirections: 0` on its dispatch), so
 *     `followRedirects` composes the per-connect dispatcher — the pin
 *     lifted, then undici's own redirect interceptor redials the
 *     upgrade at the Location (Host recomputed, Authorization dropped
 *     cross-origin, loops detected) up to `maxRedirects`. A 3xx that
 *     still reaches the handshake — following off, or the cap spent
 *     — is observed on the handler so the refusal names the redirect.
 *   - Proxy coverage (the request-engine proxy design, P6 + the
 *     request plane): a connect walks the shared session route — the
 *     request's own proxy setting first, else the host's system plane
 *     per target. An HTTP(S) proxy rides the shared hand-rolled
 *     CONNECT tunnel on the per-connect agent's connector (`wss://`
 *     tunnels; `ws://` through the same CONNECT tunnel — corporate
 *     proxies expect CONNECT for WS upgrades); a SOCKS5 proxy seats
 *     undici's `Socks5ProxyAgent` as the per-connect dispatcher. An
 *     ambient chain walks like HTTP sends (a dial failure REACHING one
 *     proxy falls through to the next entry); a socket- or
 *     address-pinned connect makes the ambient proxy stand down
 *     (recorded); the winning route reports through `onOpen` as wire
 *     truth.
 *   - The host's egress rule (a server's; `dial-policy.ts`): a local
 *     socket and a proxy the request named are checked as written
 *     before any socket, each hop's host at its dispatch (a followed
 *     redirect's among them), and a name by the lookup its dial is
 *     handed — the target's on a direct dial, the proxy's own on a
 *     proxy the request named.
 *   - Frame types honest: `binaryType = 'arraybuffer'`; a text frame
 *     crosses the seam as its UTF-8 bytes with `binary: false`.
 *   - The Close event verbatim (`code`, `reason`, `wasClean`) — the
 *     executor maps the platform's 1006 no-Close-frame marker onto
 *     the honest `null` close; nothing is rewritten here.
 *   - Abort (the Stop hook): before the handshake it settles through
 *     `onEnd` with a classified error; after `onOpen` it closes the
 *     socket and settles `onEnd()` IMMEDIATELY with no error — Stop
 *     materializes what arrived and never waits on a close handshake
 *     a hung server may not answer.
 *
 * Error classification mirrors the HTTP transport's: pre-open
 * failures surface as a {@link WsTransportError} with a
 * user-actionable message, the meaningful `code` walked off undici's
 * `cause` chain; proxied dials classify against the PROXY leg (407
 * names the credentials, a refused dial names the proxy).
 */

import type { LookupFunction } from 'node:net';
import type { TrustCertificateErrorHint } from '@openheaders/core/types';
import {
  type WsProxyRoute,
  type WsSessionCallbacks,
  type WsSessionWriter,
  type WsTransport,
  WsTransportError,
  type WsTransportRequest,
} from '@openheaders/oracle/live/ws-exec/transport';
import { Agent, buildConnector, type Dispatcher, interceptors, WebSocket as UndiciWebSocket } from 'undici';
import {
  type ClassifiedDialFailure,
  classifyEgressRefusal,
  classifyPinnedDialFailure,
  classifyProxyLegFailure,
  dialLookupOptionsFor,
  proxyLegLookupOptionsFor,
  type SendEgress,
  sessionEgressFor,
  writtenDialRefusal,
  writtenHostnameOf,
  writtenHostRefusal,
} from './dial-policy';
import { type EgressRefusedError, egressRefusalOf } from './egress-rule/refusal';
import { egressRule } from './egress-rule/registry';
import type { EgressRule } from './egress-rule/rule';
import { createDialConnector } from './instrumented-connector';
import { buildSocks5Agent } from './request-transport/dispatcher';
import type { ConnectOptions } from './request-transport/seam';
import { isSocks5ProxyUrl } from './system-proxy/proxy-value';
import { systemProxyResolver } from './system-proxy/registry';
import {
  isSessionProxyDialFailure,
  resolveSessionProxyAttempts,
  type SessionProxyAttempt,
  sessionRouteFieldsOf,
} from './system-proxy/session-route';
import type { SystemProxyResolver } from './system-proxy/types';
import { tlsPolicyOptionsFor } from './tls-policy';
import { isTlsVerificationCode, trustCertificateHintFor } from './tls-verification';
import { withHostUserAgent } from './user-agent';

export interface NodeWsTransportOptions {
  /** The system-plane resolver — injectable so unit rigs drive
   *  ambient-proxy connects with fake resolvers. `null` turns the
   *  plane off for this transport; omitted = the host's registered
   *  resolver (see `system-proxy/registry`). */
  systemProxy?: SystemProxyResolver | null;
  /** The egress rule this transport's sessions dial under. Omitted =
   *  the host's registered rule, read at each connect (see
   *  `egress-rule/registry`). `null` = outside the rule; a rule handed
   *  in is for unit rigs and for a transport that dials on another's
   *  behalf (MQTT over WebSocket). */
  egressRule?: EgressRule | null;
}

/** The failure's meaningful code, walking the `cause` chain (undici
 *  wraps dial errors in handshake-level events). */
function wsFailureCode(err: unknown): string | undefined {
  let current: unknown = err;
  for (let depth = 0; depth < 6 && current !== null && typeof current === 'object'; depth++) {
    const record = current as { code?: unknown; cause?: unknown };
    if (typeof record.code === 'string') return record.code;
    current = record.cause;
  }
  return undefined;
}

/** Classify a pre-open failure into a user-actionable message. */
function classifyWsFailure(
  request: WsTransportRequest,
  err: unknown,
  attempt: SessionProxyAttempt | undefined,
): ClassifiedDialFailure {
  const url = request.url;
  const socketPath = request.unixSocketPath;
  const host = hostLabelOf(url);
  const code = wsFailureCode(err);
  const refused = classifyEgressRefusal(err);
  if (refused !== undefined) return refused;
  // A socket-pinned session never dials TCP, so every dial-level
  // failure is about the socket itself — name the setting and the path
  // (the HTTP classifier's socket prose). Codes outside this set (TLS
  // handshake, upgrade refusal) fall through to the shared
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
  // fall through to the shared classification — by then the proxy is
  // a transparent pipe.
  const proxied = classifyProxyLegFailure(host, err, attempt, 'session', request.proxyCredentialRef);
  if (proxied !== undefined) return proxied;
  const pinned = classifyPinnedDialFailure(host, request.resolveToAddress, err);
  if (pinned !== undefined) return pinned;
  switch (code) {
    case 'ENOTFOUND':
    case 'EAI_AGAIN':
      return { message: `Could not resolve host ${host}.` };
    case 'ECONNREFUSED':
      return {
        message: `Connection refused by ${host}.`,
        advice: 'Is the WebSocket server running on that host/port?',
      };
    case 'EHOSTUNREACH':
    case 'ENETUNREACH':
      return { message: `No route to ${host} (${code}).` };
    case 'ETIMEDOUT':
      return { message: `Connection to ${host} timed out.` };
    case 'ECONNRESET':
      return { message: `Connection to ${host} was reset during the handshake.` };
    case 'CERT_HAS_EXPIRED':
    case 'DEPTH_ZERO_SELF_SIGNED_CERT':
    case 'SELF_SIGNED_CERT_IN_CHAIN':
    case 'UNABLE_TO_VERIFY_LEAF_SIGNATURE':
      return { message: `TLS certificate error reaching ${host} (${code}).` };
    default: {
      if (code !== undefined && (code.startsWith('ERR_SSL_') || code === 'EPROTO')) {
        return {
          message: `TLS handshake with ${host} failed (${code}).`,
          advice: 'If the server is plaintext, use ws:// instead of wss://.',
        };
      }
      const message = err instanceof Error ? err.message : String(err);
      if (message.trim() === '' || message === 'WebSocket error') {
        // Undici reports a rejected upgrade (non-101 answer) as a bare
        // error — with the dial itself captured separately, this is
        // the handshake refusal it is.
        return { message: `${host} did not accept the WebSocket handshake.`, advice: 'Is it a WebSocket endpoint?' };
      }
      return { message: `Could not open a WebSocket session to ${host}: ${message}` };
    }
  }
}

/** `host[:port]` for messages — the full URL may carry params. */
function hostLabelOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

/** Redirect cap when the request follows without naming one. */
const DEFAULT_MAX_REDIRECTS = 20;
const REDIRECT_STATUSES = new Set([300, 301, 302, 303, 307, 308]);

/** A 3xx answer that reached the handshake — the observer's fact. */
interface HandshakeRedirect {
  status: number;
  location: string | undefined;
}

/**
 * Compose the per-connect dispatcher for the handshake's redirect
 * policy. Always: an observer on the handler noting a 3xx answer that
 * reaches the handshake (undici's WebSocket layer reduces every
 * non-101 to one bare error — the fact would be lost). Following on:
 * the fetch's `maxRedirections: 0` pin lifted, then undici's redirect
 * interceptor (the LAST composed interceptor runs first, so the lift
 * sits outside the redirect). `held` is the host's egress check of
 * every hop ({@link hopRefusalInterceptor}), composed innermost; empty
 * on a host with no rule.
 */
function composeHandshakeDispatcher(
  dispatcher: Dispatcher,
  request: WsTransportRequest,
  onRedirect: (fact: HandshakeRedirect) => void,
  held: readonly Dispatcher.DispatcherComposeInterceptor[],
): Dispatcher {
  const observer = (handler: Dispatcher.DispatchHandler): Dispatcher.DispatchHandler => ({
    onRequestStart: (controller, context) => handler.onRequestStart?.(controller, context),
    onRequestUpgrade: (controller, statusCode, headers, socket) =>
      handler.onRequestUpgrade?.(controller, statusCode, headers, socket),
    onResponseStart: (controller, statusCode, headers, statusMessage) => {
      if (REDIRECT_STATUSES.has(statusCode)) {
        const location = headers.location;
        onRedirect({ status: statusCode, location: typeof location === 'string' ? location : undefined });
      }
      handler.onResponseStart?.(controller, statusCode, headers, statusMessage);
    },
    onResponseData: (controller, chunk) => handler.onResponseData?.(controller, chunk),
    onResponseEnd: (controller, trailers) => handler.onResponseEnd?.(controller, trailers),
    onResponseError: (controller, error) => handler.onResponseError?.(controller, error),
  });
  const observe: Dispatcher.DispatcherComposeInterceptor = (dispatch) => (opts, handler) =>
    dispatch(opts, observer(handler));
  if (request.followRedirects !== true) return dispatcher.compose(...held, observe);
  const liftPin: Dispatcher.DispatcherComposeInterceptor = (dispatch) => (opts, handler) => {
    // The pin is a fetch-internal extension of the dispatch options —
    // untyped, so it leaves through the reflective delete.
    const rest = { ...opts };
    Reflect.deleteProperty(rest, 'maxRedirections');
    return dispatch(rest, handler);
  };
  return dispatcher.compose(
    ...held,
    observe,
    interceptors.redirect({ maxRedirections: request.maxRedirects ?? DEFAULT_MAX_REDIRECTS }),
    liftPin,
  );
}

/**
 * The egress rule's check of a hop's host as WRITTEN, as the innermost
 * interceptor of the handshake's dispatcher: every hop's dispatch
 * passes it right before the wire — a followed redirect's too, and
 * under a proxy agent, where no connector of ours ever sees the target
 * (probed). A name is the lookup's to check, at the dial. The WebSocket
 * layer reduces whatever fails a handshake to one bare error, so the
 * refusal is handed to `onRefused` before it is thrown.
 */
function hopRefusalInterceptor(
  rule: EgressRule,
  onRefused: (refusal: EgressRefusedError) => void,
): Dispatcher.DispatcherComposeInterceptor {
  return (dispatch) => (opts, handler) => {
    const hostname = opts.origin !== undefined ? writtenHostnameOf(String(opts.origin)) : undefined;
    const refusal = hostname !== undefined ? writtenHostRefusal(rule, hostname) : undefined;
    if (refusal !== undefined) {
      onRefused(refusal);
      throw refusal;
    }
    return dispatch(opts, handler);
  };
}

/**
 * A proxy leg's checked lookup that hands `onRefused` the refusal it
 * answers. The SOCKS agent dials its proxy inside the library, past any
 * connector of this transport, and the WebSocket layer reduces that
 * failed dial to the same bare error.
 */
function refusalNotingLookup(lookup: LookupFunction, onRefused: (refusal: EgressRefusedError) => void): LookupFunction {
  return (hostname, options, callback) => {
    lookup(hostname, options, (err, address, family) => {
      const refusal = egressRefusalOf(err);
      if (refusal !== undefined) onRefused(refusal);
      callback(err, address, family);
    });
  };
}

/** The refusal prose for a 3xx that reached the handshake. */
function classifyHandshakeRedirect(request: WsTransportRequest, fact: HandshakeRedirect): ClassifiedDialFailure {
  const host = hostLabelOf(request.url);
  const target = fact.location !== undefined ? ` to ${fact.location}` : '';
  if (request.followRedirects === true) {
    const cap = request.maxRedirects ?? DEFAULT_MAX_REDIRECTS;
    return {
      message: `${host} kept redirecting the WebSocket handshake past the Max redirects setting (${cap}) — the last answer was a ${fact.status}${target}.`,
    };
  }
  return {
    message: `${host} answered the WebSocket handshake with a ${fact.status} redirect${target}.`,
    advice: 'Turn on Follow redirects to dial it.',
  };
}

/** One dial attempt's outcome: the session opened (or the connect
 *  already settled some other way), or a pre-open failure the walker
 *  may fall through from. */
type WsAttemptOutcome = { settled: true } | { settled: false; failure: unknown };

export function createNodeWsTransport(options: NodeWsTransportOptions = {}): WsTransport {
  return {
    connect(request: WsTransportRequest, callbacks: WsSessionCallbacks, signal?: AbortSignal): WsSessionWriter {
      let active: UndiciWebSocket | null = null;
      let dispatcher: Dispatcher | null = null;
      let ended = false;
      let opened = false;
      let deadlineExpired = false;
      let activeAttempt: SessionProxyAttempt | undefined;
      let timer: ReturnType<typeof setTimeout> | null = null;
      let handshakeRedirect: HandshakeRedirect | null = null;

      const cleanup = (): void => {
        if (timer !== null) clearTimeout(timer);
        timer = null;
        signal?.removeEventListener('abort', onAbort);
        // Closing the per-connect dispatcher releases its sockets; the
        // default global dispatcher is never ours to close.
        void dispatcher?.close();
        dispatcher = null;
      };
      const settleError = (message: string, hint?: TrustCertificateErrorHint, advice?: string): void => {
        if (ended) return;
        ended = true;
        cleanup();
        callbacks.onEnd(new WsTransportError(message, hint, advice));
      };
      const endWithError = (err: unknown): void => {
        if (ended) return;
        if (deadlineExpired) {
          settleError(`Connect deadline of ${request.timeoutMs} ms elapsed before the session opened.`);
          return;
        }
        if (signal?.aborted) {
          settleError('Session stopped before it connected.');
          return;
        }
        // A hop the egress rule refused is the whole story — read before
        // the redirect that led to it.
        if (handshakeRedirect !== null && egressRefusalOf(err) === undefined) {
          const redirect = classifyHandshakeRedirect(request, handshakeRedirect);
          settleError(redirect.message, undefined, redirect.advice);
          return;
        }
        // A verification failure carries the trust remedy — the same
        // hint the HTTP transport attaches, so the session pane can
        // offer the presented chain for pinning.
        const code = wsFailureCode(err);
        const failure = classifyWsFailure(request, err, activeAttempt);
        settleError(
          failure.message,
          isTlsVerificationCode(code) ? trustCertificateHintFor(request.url, code) : undefined,
          failure.advice,
        );
      };
      const endComplete = (): void => {
        if (ended) return;
        ended = true;
        cleanup();
        callbacks.onEnd();
      };
      const onAbort = (): void => {
        // Stop-abort: tear down and settle NOW — after the handshake
        // the arrived capture materializes without waiting on a Close
        // answer; before it, the classified stop error tells the story.
        try {
          active?.close();
        } catch {
          // A socket already closing throws nowhere we care about.
        }
        if (opened) endComplete();
        else endWithError(new Error('aborted'));
      };

      if (signal?.aborted) {
        queueMicrotask(() => endWithError(new Error('aborted')));
        return { send: () => {}, close: () => {} };
      }

      // ONE deadline spans resolution and every dial attempt — the
      // HTTP transport's one-deadline discipline.
      if (request.timeoutMs !== undefined) {
        timer = setTimeout(() => {
          if (opened) return;
          deadlineExpired = true;
          try {
            active?.close();
          } catch {
            // Ignore — the deadline settle below is the story.
          }
          endWithError(new Error('connect deadline elapsed'));
        }, request.timeoutMs);
      }
      signal?.addEventListener('abort', onAbort);

      // The per-connect dispatcher for one attempt. Direct attempts
      // keep undici's own connector (TLS policy + address pin + socket
      // path); an HTTP(S) proxy attempt rides the hand-rolled CONNECT tunnel
      // dial (CONNECT for ws:// and wss:// alike — the corporate-proxy
      // expectation); a SOCKS5 attempt seats undici's agent. The
      // connector wrap captures the REAL dial error (undici's
      // WebSocket layer swallows it into a bare event — probed live).
      // Under the host's egress rule a direct dial resolves through the
      // checked lookup, and a proxy the request named has its own leg's
      // lookup checked (the tunnel's dial, the SOCKS agent's connector).
      const mintDispatcher = (
        attempt: SessionProxyAttempt,
        egress: SendEgress | null,
        onDialError: (err: unknown) => void,
        onRefused: (refusal: EgressRefusedError) => void,
      ): Dispatcher => {
        const connectBag: ConnectOptions = { ...tlsPolicyOptionsFor(request) };
        const proxyLeg = proxyLegLookupOptionsFor(egress);
        if (attempt.proxy !== undefined && isSocks5ProxyUrl(attempt.proxy.url)) {
          return buildSocks5Agent(
            {
              ...attempt.proxy,
              ...(proxyLeg.lookup !== undefined ? { lookup: refusalNotingLookup(proxyLeg.lookup, onRefused) } : {}),
            },
            connectBag,
          );
        }
        const inner =
          attempt.proxy !== undefined
            ? createDialConnector(connectBag, { alpnProtocols: ['http/1.1'], pinH2: false }, () => {}, undefined, {
                url: attempt.proxy.url,
                ...(attempt.proxy.credential !== undefined ? { credential: attempt.proxy.credential } : {}),
                ...proxyLeg,
              })
            : buildConnector({
                ...connectBag,
                ...dialLookupOptionsFor(request, egress?.rule ?? null),
                ...(request.unixSocketPath !== undefined ? { socketPath: request.unixSocketPath } : {}),
              });
        return new Agent({
          connect: (opts, cb) => {
            inner(opts, (err, sock) => {
              if (err !== null) {
                onDialError(err);
                cb(err, null);
                return;
              }
              if (sock === null) {
                const noSocket = new Error('the connector produced no socket');
                onDialError(noSocket);
                cb(noSocket, null);
                return;
              }
              cb(null, sock);
            });
          },
        });
      };

      // One dial attempt: mint the socket on its own dispatcher, wire
      // the session events. A pre-open close resolves the attempt as a
      // failure (the walker decides fall-through); everything after
      // `open` settles through the shared paths.
      const dialAttempt = (attempt: SessionProxyAttempt, egress: SendEgress | null): Promise<WsAttemptOutcome> =>
        new Promise<WsAttemptOutcome>((resolveAttempt) => {
          let dialError: unknown = null;
          let lastError: unknown = null;
          // What the egress rule refused where the WebSocket layer would
          // lose it: a hop at its dispatch, a SOCKS proxy on its leg.
          let refused: EgressRefusedError | null = null;
          const onRefused = (refusal: EgressRefusedError): void => {
            refused = refusal;
          };
          let ws: UndiciWebSocket;
          try {
            dispatcher = composeHandshakeDispatcher(
              mintDispatcher(
                attempt,
                egress,
                (err) => {
                  dialError = err;
                },
                onRefused,
              ),
              request,
              (fact) => {
                handshakeRedirect = fact;
              },
              egress !== null ? [hopRefusalInterceptor(egress.rule, onRefused)] : [],
            );
            ws = new UndiciWebSocket(request.url, {
              protocols: [...request.subprotocols],
              dispatcher,
              headers: withHostUserAgent(request.headers).map(({ key, value }) => [key, value] as [string, string]),
            });
          } catch (err) {
            resolveAttempt({ settled: false, failure: err });
            return;
          }
          active = ws;
          ws.binaryType = 'arraybuffer';

          ws.addEventListener('open', () => {
            if (ended) return;
            opened = true;
            if (timer !== null) clearTimeout(timer);
            timer = null;
            const route: WsProxyRoute | undefined = attempt.route;
            callbacks.onOpen(ws.protocol, ws.extensions, route);
            resolveAttempt({ settled: true });
          });
          ws.addEventListener('message', (event) => {
            if (ended) return;
            const data = event.data;
            if (typeof data === 'string') {
              callbacks.onMessage({ data: new TextEncoder().encode(data), binary: false });
            } else if (data instanceof ArrayBuffer) {
              callbacks.onMessage({ data: new Uint8Array(data), binary: true });
            }
          });
          ws.addEventListener('error', (event) => {
            // The close event follows and settles; keep the real cause
            // for its classification (undici surfaces the dial error
            // here).
            const detail = event as { error?: unknown; message?: string };
            lastError = detail.error ?? new Error(detail.message ?? 'WebSocket error');
          });
          ws.addEventListener('close', (event) => {
            if (ended) {
              resolveAttempt({ settled: true });
              return;
            }
            if (!opened) {
              resolveAttempt({
                settled: false,
                failure:
                  refused ?? dialError ?? lastError ?? new Error(`the handshake failed (close code ${event.code})`),
              });
              return;
            }
            callbacks.onClose({ code: event.code, reason: event.reason, wasClean: event.wasClean });
            endComplete();
            resolveAttempt({ settled: true });
          });
        });

      const runConnect = async (): Promise<void> => {
        const resolver = options.systemProxy !== undefined ? options.systemProxy : systemProxyResolver();
        // The host's egress rule, read per connect like the resolver: a
        // server registers its own after this transport was made.
        const rule = options.egressRule !== undefined ? options.egressRule : egressRule();
        const resolved = await resolveSessionProxyAttempts(
          { ...sessionRouteFieldsOf(request), capability: 'socks5-dialable' },
          resolver,
        );
        if (ended) return;
        if ('errorMessage' in resolved) {
          // The honest pre-wire gate — the chain resolved only to
          // proxies this dial cannot traverse.
          settleError(resolved.errorMessage);
          return;
        }
        const attempts = resolved.attempts;
        for (let i = 0; i < attempts.length; i += 1) {
          if (ended) return;
          const attempt = attempts[i];
          activeAttempt = attempt;
          // The attempt as it is WRITTEN, before any socket — a refusal
          // ends the connect; the chain does not walk on from it. The
          // target is every hop's own to say, at its dispatch
          // (`hopRefusalInterceptor`).
          const egress = sessionEgressFor(rule, attempt);
          const refusal = writtenDialRefusal(egress, {
            unixSocketPath: request.unixSocketPath,
            hostname: undefined,
            proxyUrl: attempt.proxy?.url,
          });
          if (refusal !== undefined) {
            settleError(refusal.message);
            return;
          }
          const outcome = await dialAttempt(attempt, egress);
          if (outcome.settled) return;
          active = null;
          // Chain walking: a dial-level failure REACHING an
          // system-plane proxy falls through to the next chain
          // entry (Chromium's own fallback semantics). Everything else
          // — CONNECT rejections, target-leg failures — surfaces.
          const nextExists = i < attempts.length - 1;
          if (attempt.environmentChain === true && nextExists && isSessionProxyDialFailure(outcome.failure)) {
            void dispatcher?.close();
            dispatcher = null;
            continue;
          }
          endWithError(outcome.failure);
          return;
        }
      };
      void runConnect();

      return {
        send(text: string): void {
          if (ended || active === null || active.readyState !== UndiciWebSocket.OPEN) return;
          active.send(text);
        },
        sendBinary(data: Uint8Array): void {
          if (ended || active === null || active.readyState !== UndiciWebSocket.OPEN) return;
          active.send(data);
        },
        close(code: number, reason: string): void {
          if (
            ended ||
            active === null ||
            active.readyState === UndiciWebSocket.CLOSED ||
            active.readyState === UndiciWebSocket.CLOSING
          ) {
            return;
          }
          try {
            active.close(code, reason);
          } catch {
            // An invalid close code from a rider is a quiet no-op.
          }
        },
      };
    },
  };
}
