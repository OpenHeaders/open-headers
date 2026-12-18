/**
 * Wire execution — folds the structured params into the URL, validates
 * it, drives `fetch()` with the resolved init (body variants, redirect
 * + cookie policy), and maps the outcome (or the browser's opaque
 * failure) into an `ExecutedRequestSnapshot`.
 */

import {
  AWS_SIGV4_UNSIGNED_PAYLOAD,
  edgeGridTimestamp,
  sha256Hex,
  signAsap,
  signAwsSigV4,
  signEdgeGrid,
  signHawk,
  signHttpMessage,
  signJwtBearer,
  signOAuth1,
} from '@openheaders/core/auth-signing';
import {
  DPOP_HEADER,
  isDpopNonceChallengeFromResource,
  mintDpopProof,
  type OAuth2DpopProofMaterial,
} from '@openheaders/core/oauth';
import type { ExecutedRequestSnapshot, MultipartPart } from '@openheaders/core/types';
import { appendQueryParams } from '@openheaders/core/utils';
import { getFileBlob } from '@openheaders/oracle/entity/files-store';
import { materializeBody } from '@openheaders/oracle/live/request-exec/body-decode';
import { cookieJarFor } from '@openheaders/oracle/live/request-exec/cookie-jar';
import { createDelegatingRequestTransport } from '@openheaders/oracle/live/request-exec/delegating-transport';
import { dpopNonceFor, rememberDpopNonce } from '@openheaders/oracle/live/request-exec/dpop-nonces';
import { streamedCaptureOf as streamedCaptureOfTransport } from '@openheaders/oracle/live/request-exec/execute';
import {
  type TransportBody,
  TransportError,
  type TransportMultipartPart,
  type TransportRequest,
} from '@openheaders/oracle/live/request-exec/transport';
import { delegatedWireFor } from '@openheaders/oracle/sync/client/delegated-wire-client';
import { ensureScheme } from '@openheaders/ui/shared/fetch';
import { report as reportStatus } from '@openheaders/ui/shared/status';
import { get as getSetting } from '@openheaders/ui/workbench/settings/store';
import { logger } from '@utils/logger';
import { withHostAccess } from '@/shared/fetch/with-host-access';
import { base64ToBytes } from '@/shared/wire-fetch/plan';
import { recordLog } from '../observability-log';
import { graphqlWireText } from './body';
import { classifyFetchFailure } from './failure-classify';
import { isCertRejection, retryCertRejectedFetch } from './offscreen-retry';
import type { ResolvedRequest } from './resolve';
import { createStreamEmitter, registerActiveSend, type StreamEmitter } from './send-stream';
import {
  estimateMultipartBytes,
  type MultipartFieldSize,
  serializedHeaderBytes,
  startTimingCapture,
  stringBodyBytes,
} from './timing';
import { startWireCapture } from './wire-capture';

/** Body cap in bytes — a user setting (MB), read per send. The
 *  per-request `maxResponseBytes` knob is node-runtime-only and is
 *  deliberately not consulted here. */
function maxBodyBytes(): number {
  return getSetting('requests.responseBodyCapMB') * 1024 * 1024;
}

/** Abort control spanning the whole exchange — connect, response, and
 *  body read — so a body stream stalled mid-read aborts too, which a
 *  fetch-only signal would miss. Two triggers share the one signal:
 *  the per-request deadline (`expired`) and the user's Stop on an
 *  interactive send carrying a `sendId` (`stopped`). `null` when
 *  neither is in play, so signal-less sends stay exactly as before. */
function startExchangeControl(timeoutMs: number | undefined, sendId: string | undefined) {
  if (timeoutMs === undefined && sendId === undefined) return null;
  const controller = new AbortController();
  let expired = false;
  let stopped = false;
  const timer =
    timeoutMs === undefined
      ? null
      : setTimeout(() => {
          expired = true;
          controller.abort();
        }, timeoutMs);
  const unregister =
    sendId === undefined
      ? null
      : registerActiveSend(sendId, () => {
          stopped = true;
          controller.abort();
        });
  return {
    signal: controller.signal,
    expired: () => expired,
    stopped: () => stopped,
    clear: () => {
      if (timer !== null) clearTimeout(timer);
      unregister?.();
    },
  };
}

/** The place a delegated send's socket opens on — the resolved role's
 *  backend by EXPLICIT id, and the workspace the place gates on. */
export interface ExecutionPlaceLeg {
  backendId: string;
  workspaceId: string;
}

export async function executeResolved(
  req: ResolvedRequest,
  options: { silentStatus?: boolean; sendId?: string; place?: ExecutionPlaceLeg } = {},
): Promise<ExecutedRequestSnapshot> {
  const trimmed = req.url.trim();
  if (!trimmed) {
    return errorSnapshot('URL is empty');
  }
  // Normalize scheme-less URLs. Chrome's `fetch()` resolves relative
  // URLs against the caller's origin — and the SW's origin is
  // `chrome-extension://<id>/`, whose asset filesystem returns
  // `ERR_FILE_NOT_FOUND` for unknown paths. That makes "example.com"
  // + GET produce a confusing "Failed to fetch" with no actionable
  // cause. Scheme inference picks `http://` for loopback + RFC 1918 +
  // mDNS + single-label hosts (intranet / hosts-file / dev-server
  // pattern) and `https://` for everything else. Templated URLs
  // (`{{BASE}}/x`) are left alone — the template may carry the scheme.
  //
  // Structured params fold into the URL HERE, at the wire — after the
  // pre-request script has had its chance to read + replace them. This
  // is the single point where `req.params` becomes query string, so the
  // server sees script-set params exactly like user-set ones.
  req = { ...req, url: appendQueryParams(ensureScheme(trimmed), req.params) };

  // Pre-flight URL validation — catch malformed inputs BEFORE fetch
  // so the user sees "Invalid URL: <reason>" instead of the browser's
  // generic "Failed to fetch". Matches Postman's "Invalid URI" error
  // surface. Templated URLs still skip — the template may only resolve
  // to a valid URL at runtime, and a pre-resolution parse failure on
  // a raw template string would be a false positive.
  if (!req.url.startsWith('{{')) {
    try {
      const parsed = new URL(req.url);
      // Chrome accepts URLs with empty hostnames (e.g. `http:///path`)
      // at `new URL()`, but fetch() will fail with an opaque "Failed
      // to fetch." Reject here with a specific message.
      if (!parsed.hostname) {
        return errorSnapshot(`Invalid URL — missing host: "${req.url}"`);
      }
    } catch (err) {
      const reason = err instanceof Error ? err.message : String(err);
      return errorSnapshot(`Invalid URL: ${reason}`);
    }
  }

  // Offline gate — browsers report every network error as an opaque
  // `TypeError: Failed to fetch`, so we can't classify "DNS failure"
  // vs "connection refused" vs "offline" after the fact. Catching
  // offline up front produces a clean, actionable message; everything
  // else falls through to the catch below and surfaces the browser's
  // raw error.
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return errorSnapshot("Can't reach network — device reports offline. Check your connection and try again.");
  }

  const init: RequestInit = {
    method: req.method,
    // `followRedirects !== false` means chase 3xx to the final target
    // (matches curl / browsers by default). `false` selects `'manual'`,
    // which surfaces the first 3xx response verbatim — the fetch
    // resolves with an `opaqueredirect` response so the UI shows that
    // the hop happened without chasing it further. MV3 fetch can't
    // expose intermediate redirect headers, so the UI rail documents
    // that the max-redirects cap is browser-governed.
    redirect: req.followRedirects === false ? 'manual' : 'follow',
    cache: 'no-store',
    // Wire-level cookie policy: default `'omit'` so nothing leaks from
    // the browser's cookie jar to arbitrary hosts. Users opt in per
    // request via `credentialsMode: 'include'` (UI toggle warns about
    // the leak potential).
    credentials: req.credentialsMode,
  };

  const fetchHeaders = new Headers();
  for (const { key, value } of req.headers) fetchHeaders.append(key, value);
  init.headers = fetchHeaders;

  // Body handling — attach the body for any method the user chose,
  // EXCEPT where the platform makes it impossible: browser `fetch()`
  // refuses to construct a GET/HEAD request carrying a body (a
  // TypeError before any wire activity), so attaching it would fail
  // the whole send. Be permissive instead — the request goes out
  // without the body and the snapshot carries `requestBodyOmitted` so
  // the response panel says what the server actually saw. Node
  // runtimes have no such restriction and put the same draft's body on
  // the wire.
  //
  // Exhaustive over the resolved-body union — every variant attaches
  // its wire payload here. `none` attaches nothing; `form` produces a
  // URLSearchParams (browser-set Content-Type); `multipart` produces
  // FormData (browser-set Content-Type with boundary); JSON / XML /
  // text / graphql produce raw strings using the resolved content.
  // A delegated send's socket opens on a node place, which puts the
  // same draft's body on the wire for every method — the omission is
  // the browser's fact alone.
  const method = req.method.toUpperCase();
  const requestBodyOmitted =
    options.place === undefined && (method === 'GET' || method === 'HEAD') && req.body.type !== 'none';
  if (requestBodyOmitted) req = { ...req, body: { type: 'none' } };
  let bodyBytes = 0;
  let bodyApproximate = false;
  // The seam's shape of the same body, kept beside the fetch init for
  // the delegated leg — file parts stay blobs until that leg needs bytes.
  let seamBody: SeamBody = { kind: 'none' };
  switch (req.body.type) {
    case 'none':
      break;
    case 'json':
    case 'xml':
    case 'text':
      init.body = req.body.content;
      seamBody = { kind: 'raw', content: req.body.content };
      bodyBytes = stringBodyBytes(req.body.content);
      break;
    case 'graphql': {
      // GraphQL wire fold — see graphqlWireText: `{"query", "variables"}`
      // as application/json, shared with the offscreen wire-plan builder.
      const wireText = graphqlWireText(req.body.content, req.body.graphqlVariables, req.body.operationName);
      init.body = wireText;
      seamBody = { kind: 'raw', content: wireText };
      bodyBytes = stringBodyBytes(wireText);
      break;
    }
    case 'form': {
      // Structured `formParts` is the source of truth — each enabled
      // entry becomes a URLSearchParams field. Disabled rows stay on
      // disk for later re-enable but are skipped on the wire.
      const params = new URLSearchParams();
      const fields: Array<{ name: string; value: string }> = [];
      for (const p of req.body.formParts) {
        if (p.enabled === false) continue;
        params.append(p.key, p.value);
        fields.push({ name: p.key, value: p.value });
      }
      init.body = params;
      seamBody = { kind: 'urlencoded', fields };
      bodyBytes = stringBodyBytes(params.toString());
      break;
    }
    case 'multipart': {
      // Build FormData from the structured part list. For file parts
      // we resolve `fileRef.hash` to bytes via the BlobStore; dropped
      // parts (missing blob) land as a report entry in the response
      // snapshot so the user sees exactly what slipped through.
      const built = await buildMultipartForm(req.body.multipartParts);
      init.body = built.form;
      seamBody = { kind: 'multipart', parts: built.parts };
      bodyBytes = built.bodyBytes;
      bodyApproximate = true;
      // IMPORTANT: clear any user-set `Content-Type: multipart/form-data`
      // header. The browser MUST set its own Content-Type with the
      // generated boundary; a manually-set header omits the boundary
      // and every server rejects the request with "malformed multipart".
      if (fetchHeaders.has('Content-Type')) {
        const ct = (fetchHeaders.get('Content-Type') ?? '').toLowerCase();
        if (ct.startsWith('multipart/form-data')) {
          fetchHeaders.delete('Content-Type');
        }
      }
      break;
    }
    default: {
      const _exhaustive: never = req.body;
      void _exhaustive;
    }
  }

  // SigV4 signs HERE — the final wire shape, after the pre-request
  // script's mutations and the params → URL fold — and its headers
  // replace same-key user rows (a stale Authorization would combine
  // into garbage on the wire); query mode rewrites the URL instead.
  // Twin of the oracle wire executor's leg. The signed set is what
  // fetch will SHIP: a Request's header guard sheds the forbidden
  // names the browser never sends, so the browser decides — no
  // hand-kept list to drift.
  if (req.awsSigV4) {
    try {
      const shipping = new Request(req.url, { method: req.method, headers: fetchHeaders }).headers;
      const signed = await signAwsSigV4(req.awsSigV4, {
        method: req.method,
        url: req.url,
        headers: [...shipping.entries()].map(([key, value]) => ({ key, value })),
        payloadHash: await fetchPayloadHash(init.body),
        now: new Date(),
      });
      for (const h of signed.headers) fetchHeaders.set(h.key, h.value);
      // Mirror the signed shape back onto `req` so the offscreen
      // cert-exception retry (which rebuilds its plan from `req`)
      // ships the same signature.
      req = { ...req, url: signed.url, headers: [...fetchHeaders.entries()].map(([key, value]) => ({ key, value })) };
    } catch (err) {
      return errorSnapshot(`AWS SigV4 signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // OAuth1 signs HERE too — same wire-time discipline as SigV4. Header
  // mode replaces a same-key user Authorization row; query mode appends
  // the oauth_* params to the final URL. Both mirror back onto `req` so
  // the offscreen cert-exception retry ships the same signature.
  if (req.oauth1) {
    try {
      const signed = await signOAuth1(req.oauth1, {
        method: req.method,
        url: req.url,
        ...(init.body instanceof URLSearchParams
          ? { bodyParams: [...init.body.entries()].map(([name, value]) => ({ name, value })) }
          : {}),
        ...(typeof init.body === 'string' ? { rawBody: init.body } : {}),
        timestampSec: Math.floor(Date.now() / 1000),
        nonce: generateOAuth1Nonce(),
      });
      for (const h of signed.headers) fetchHeaders.set(h.key, h.value);
      const url = signed.queryParams.length > 0 ? appendQueryParams(req.url, signed.queryParams) : req.url;
      req = { ...req, url, headers: [...fetchHeaders.entries()].map(([key, value]) => ({ key, value })) };
    } catch (err) {
      return errorSnapshot(`OAuth 1.0 signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // Hawk signs HERE too — same wire-time discipline; the header
  // replaces a same-key user Authorization row and mirrors back onto
  // `req` so the offscreen cert-exception retry ships the same
  // signature.
  if (req.hawk) {
    try {
      const payload = req.hawk.includePayloadHash === true ? hawkFetchPayload(init.body, fetchHeaders) : undefined;
      const signed = await signHawk(req.hawk, {
        method: req.method,
        url: req.url,
        ...(payload !== undefined ? { payload } : {}),
        timestampSec: Math.floor(Date.now() / 1000),
        nonce: generateOAuth1Nonce(),
      });
      for (const h of signed) fetchHeaders.set(h.key, h.value);
      req = { ...req, headers: [...fetchHeaders.entries()].map(([key, value]) => ({ key, value })) };
    } catch (err) {
      return errorSnapshot(`Hawk signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // EdgeGrid signs HERE too — same wire-time discipline over the
  // shipping header set (the Headers to Sign are read from it by
  // name) and the POST body text for the content hash; a multipart
  // POST has no signable bytes ahead of dispatch and the scheme has
  // no unsigned marker, so it is an honest send error. The header
  // replaces a same-key user Authorization row and mirrors back onto
  // `req` for the offscreen cert-exception retry.
  if (req.edgegrid) {
    try {
      const payload = hawkFetchPayload(init.body, fetchHeaders);
      if (req.method.toUpperCase() === 'POST' && init.body !== undefined && init.body !== null && !payload) {
        return errorSnapshot('EdgeGrid signing failed: a multipart body cannot be content-hashed');
      }
      const shipping = new Request(req.url, { method: req.method, headers: fetchHeaders }).headers;
      const signed = await signEdgeGrid(req.edgegrid, {
        method: req.method,
        url: req.url,
        headers: [...shipping.entries()].map(([key, value]) => ({ key, value })),
        ...(payload ? { body: payload.text } : {}),
        timestamp: edgeGridTimestamp(new Date()),
        nonce: crypto.randomUUID(),
      });
      for (const h of signed) fetchHeaders.set(h.key, h.value);
      req = { ...req, headers: [...fetchHeaders.entries()].map(([key, value]) => ({ key, value })) };
    } catch (err) {
      return errorSnapshot(`EdgeGrid signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // ASAP mints HERE too — the send-time clock stamps iat/exp and a
  // fresh UUID is the jti nonce the scheme makes mandatory. The header
  // replaces a same-key user Authorization row and mirrors back onto
  // `req` for the offscreen cert-exception retry.
  if (req.asap) {
    try {
      const signed = await signAsap(req.asap, {
        timestampSec: Math.floor(Date.now() / 1000),
        jti: crypto.randomUUID(),
      });
      for (const h of signed) fetchHeaders.set(h.key, h.value);
      req = { ...req, headers: [...fetchHeaders.entries()].map(([key, value]) => ({ key, value })) };
    } catch (err) {
      return errorSnapshot(`ASAP signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // JWT Bearer mints HERE too — the send-time clock stamps iat/exp
  // when a lifetime is set. Header mode replaces a same-key user
  // Authorization row; query mode appends the token param. Both
  // mirror back onto `req` so the offscreen cert-exception retry
  // ships the same token.
  if (req.jwt) {
    try {
      const signed = await signJwtBearer(req.jwt, { timestampSec: Math.floor(Date.now() / 1000) });
      for (const h of signed.headers) fetchHeaders.set(h.key, h.value);
      const url = signed.queryParams.length > 0 ? appendQueryParams(req.url, signed.queryParams) : req.url;
      req = { ...req, url, headers: [...fetchHeaders.entries()].map(([key, value]) => ({ key, value })) };
    } catch (err) {
      return errorSnapshot(`JWT Bearer signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // HTTP Message Signature signs HERE too — the final wire shape: the
  // covered components read from the URL and the SHIPPING header set
  // (a Request's guard sheds the names the browser never sends, so a
  // covered `host` or `content-length` is the error naming it — the
  // browser owns those), the Content-Digest minted over the body text;
  // a multipart body has no signable bytes ahead of dispatch and RFC
  // 9530 has no unsigned marker, so a digest over it is an honest send
  // error. The three headers replace same-key rows; the signed shape
  // mirrors back onto `req` for the offscreen cert-exception retry.
  if (req.httpSignature) {
    try {
      const payload = hawkFetchPayload(init.body, fetchHeaders);
      if (req.httpSignature.contentDigest !== undefined && init.body instanceof FormData) {
        return errorSnapshot('HTTP Message Signature signing failed: a multipart body cannot be content-digested');
      }
      const shipping = new Request(req.url, { method: req.method, headers: fetchHeaders }).headers;
      const signed = await signHttpMessage(req.httpSignature, {
        method: req.method,
        url: req.url,
        headers: [...shipping.entries()].map(([key, value]) => ({ key, value })),
        ...(payload ? { body: payload.text } : {}),
        timestampSec: Math.floor(Date.now() / 1000),
        nonce: generateOAuth1Nonce(),
      });
      for (const h of signed.headers) fetchHeaders.set(h.key, h.value);
      req = { ...req, headers: [...fetchHeaders.entries()].map(([key, value]) => ({ key, value })) };
    } catch (err) {
      return errorSnapshot(
        `HTTP Message Signature signing failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  // DPoP proof mints HERE — this send's method + URL, the token's hash,
  // the origin's nonce (the resolver folded `Authorization: DPoP`).
  // Mirrored onto `req` for the offscreen cert-exception retry; a nonce
  // challenge re-mints below. Browser fetch follows redirects opaquely,
  // so the proof binds the first hop (the node transport re-mints per
  // hop).
  const dpop = req.dpop;
  if (dpop !== undefined) {
    try {
      fetchHeaders.set(DPOP_HEADER, await dpopProofFor(dpop, req, dpopNonceFor(req.url)));
      req = { ...req, headers: [...fetchHeaders.entries()].map(([key, value]) => ({ key, value })) };
    } catch (err) {
      return errorSnapshot(`DPoP proof signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const requestSize = {
    headersBytes: serializedHeaderBytes(fetchHeaders),
    bodyBytes,
    ...(bodyApproximate ? { bodyApproximate: true } : {}),
  };

  // The delegated leg: the final wire shape above — signed, folded —
  // rides to the place; everything below is the browser's own socket.
  if (options.place !== undefined) {
    return executeDelegated({
      req,
      headers: fetchHeaders,
      body: await seamBodyBytes(seamBody),
      requestSize,
      place: options.place,
      ...(options.sendId !== undefined ? { sendId: options.sendId } : {}),
      ...(options.silentStatus !== undefined ? { silentStatus: options.silentStatus } : {}),
    });
  }

  // Per-request timeout + interactive Stop — the abort surfaces below
  // with a message naming what fired, mirroring the node transport's
  // "Request timed out after N ms." (the raw AbortError is useless).
  const exchange = startExchangeControl(req.timeoutMs, options.sendId);
  if (exchange) init.signal = exchange.signal;

  // Wire-layer capture (Set-Cookie, remote IP) — a window joined against
  // the extension-traffic webRequest channel. Opened before the clock
  // starts: it takes the headers the browser keeps back for its window,
  // and the fetch waits until they are given.
  const wireCapture = startWireCapture({
    method: req.method,
    url: req.url,
    credentialsMode: req.credentialsMode,
  });
  await wireCapture.ready;
  const startedAt = performance.now();
  // Window-scoped observer for this fetch's resource-timing entry —
  // opened right at the mark so the pick can anchor on `startedAt`.
  const capture = startTimingCapture(startedAt);
  try {
    // Every user-facing fetch routes through withHostAccess — today a
    // pass-through, tomorrow the gate for a minimal-permissions SKU.
    let response = await withHostAccess(req.url, () => fetch(req.url, init));
    if (dpop !== undefined) response = await answerDpopNonceChallenge(response, dpop, req, init, fetchHeaders);
    // A successful fetch resets the Status pill — the user sees
    // green again on their next glance. A reset is a clean transition
    // from yellow (most recent failure) back to green (baseline).
    // `silentStatus` suppresses the pill update for non-user-initiated
    // fetches (e.g., Live Workflow refreshes, which report through the
    // `live` subsystem instead).
    if (!options.silentStatus) {
      reportStatus({
        subsystem: 'requests',
        state: 'green',
        message: `Last request: ${response.status} ${response.statusText || 'OK'}`,
      });
    }

    const headers: Array<{ key: string; value: string }> = [];
    response.headers.forEach((value, key) => {
      headers.push({ key, value });
    });

    // Read the body as BYTES, STREAMED, with the size cap applied
    // byte-wise as it arrives — never a whole-body buffer (a response
    // that streams forever would otherwise hang the send and grow
    // memory without bound). Interactive sends carrying a `sendId`
    // push live frames (head immediately, flush-batched chunks) so the
    // response panel can tail the stream; a Stop / deadline / mid-body
    // failure materializes the snapshot from what arrived instead of
    // discarding it. Then materialize: valid UTF-8 stays text, anything
    // else goes base64 (`bodyEncoding`) — lossless either way.
    // `bodyBytes` counts the wire bytes read, so binary sizes match
    // the server's Content-Length instead of inflating through a
    // lossy decode.
    const capBytes = maxBodyBytes();
    const emitter = options.sendId ? createStreamEmitter(options.sendId) : null;
    emitter?.head({
      status: response.status,
      statusText: response.statusText,
      url: response.url || req.url,
      headers,
    });
    const read = await readInteractiveBody(response, capBytes, emitter);
    emitter?.done();
    const durationMs = Math.round(performance.now() - startedAt);
    const { body, bodyEncoding } = materializeBody(read.bytes, read.truncated);
    const streamedCapture = streamedCaptureOf(
      read,
      exchange?.expired() === true,
      (emitter?.chunkFramesSent() ?? 0) > 0,
    );

    // The entry queues once the body finishes downloading — which the
    // settled body read implies (an aborted read may never queue one;
    // settle is bounded and returns undefined) — so settle after it.
    const timing = await capture.settle({ submittedUrl: req.url, finalUrl: response.url || req.url });
    const wire = await wireCapture.settle();

    return {
      status: response.status,
      statusText: response.statusText,
      url: response.url || req.url,
      headers,
      body,
      ...(bodyEncoding ? { bodyEncoding } : {}),
      bodyTruncated: read.truncated,
      ...(read.truncated ? { bodyCapBytes: capBytes } : {}),
      bodyBytes: read.bytesRead,
      durationMs,
      ...(timing ? { timing } : {}),
      ...(wire ? { wire } : {}),
      ...(streamedCapture ? { streamedCapture } : {}),
      requestSize,
      ...(requestBodyOmitted ? { requestBodyOmitted: true } : {}),
      error: null,
      scripts: null,
    };
  } catch (err) {
    capture.cancel();
    const durationMs = Math.round(performance.now() - startedAt);
    const rawMessage = err instanceof Error ? err.message : String(err);
    // An expired per-request deadline aborts the exchange with an
    // opaque AbortError — replace it with a message naming the
    // configured ceiling (same string the node transport surfaces).
    const timedOut = exchange?.expired() === true;
    // A user Stop that fired before any response head reaches here the
    // same way (nothing arrived, so there is nothing to materialize —
    // a Stop mid-body materializes a partial snapshot above instead).
    const stoppedByUser = !timedOut && exchange?.stopped() === true;
    // `fetch()` opaques every network error — DNS failure, connection
    // refused, bad certificate, missing host permission — into the
    // exact same `TypeError: Failed to fetch` with no `err.cause`
    // chain. The webRequest layer sees the real net-stack code for the
    // SW's own traffic, so for the generic failure the wire capture is
    // settled (not canceled) to recover it; classification leads with
    // that code — the same string the browser's own Network panel
    // shows — and falls back to protocol/host heuristics without it.
    // Chromium spells the opaque failure "Failed to fetch"; Firefox
    // spells it "NetworkError when attempting to fetch resource." —
    // both are the same generic TypeError with the real cause hidden.
    const isGenericFetchFail =
      !timedOut &&
      !stoppedByUser &&
      err instanceof TypeError &&
      /failed to fetch|networkerror when attempting to fetch/i.test(rawMessage);
    let netError: string | undefined;
    if (isGenericFetchFail) {
      netError = await wireCapture.settleNetError();
      // Certificate-family rejection: Chromium never honors a user-
      // accepted certificate exception for a SW fetch, but it does for
      // a document — re-run the exchange inside the offscreen document
      // so "open in tab → accept the warning → retry" actually works
      // (see offscreen-retry.ts). Falls through to the classified error
      // when the retry can't do better.
      if (isCertRejection(netError)) {
        const capBytes = maxBodyBytes();
        const retried = await retryCertRejectedFetch(req, capBytes);
        if (retried) {
          const { body, bodyEncoding } = materializeBody(base64ToBytes(retried.bodyBase64), retried.truncated);
          if (!options.silentStatus) {
            reportStatus({
              subsystem: 'requests',
              state: 'green',
              message: `Last request: ${retried.status} ${retried.statusText || 'OK'}`,
            });
          }
          return {
            status: retried.status,
            statusText: retried.statusText,
            url: retried.url,
            headers: retried.headers,
            body,
            ...(bodyEncoding ? { bodyEncoding } : {}),
            bodyTruncated: retried.truncated,
            ...(retried.truncated ? { bodyCapBytes: capBytes } : {}),
            bodyBytes: retried.bodyBytes,
            durationMs: retried.durationMs,
            requestSize,
            ...(requestBodyOmitted ? { requestBodyOmitted: true } : {}),
            error: null,
            scripts: null,
          };
        }
      }
    } else {
      wireCapture.cancel();
    }
    const { message, advice, hint } = timedOut
      ? { message: `Request timed out after ${req.timeoutMs} ms.`, advice: undefined, hint: undefined }
      : stoppedByUser
        ? { message: 'Request stopped before a response arrived.', advice: undefined, hint: undefined }
        : isGenericFetchFail
          ? classifyFetchFailure(req.url, rawMessage, netError)
          : { message: rawMessage, advice: undefined, hint: undefined };
    logger.info('RequestExecutor', `fetch failed for ${req.url}: ${netError ?? rawMessage}`);
    recordLog({
      subsystem: 'request-executor',
      op: 'fetch',
      level: 'error',
      message: `Fetch failed for ${req.url}: ${netError ?? rawMessage}`,
      context: {
        errorClass: err instanceof Error ? err.name : undefined,
        ...(netError !== undefined ? { netError } : {}),
        stack: err instanceof Error ? err.stack : undefined,
      },
    });
    // Surface as a Status pill — one-shot fetch failures don't need
    // red (they may be routine offline / DNS blips), but the user
    // should see the most recent failure when they glance at the footer.
    if (!options.silentStatus) {
      reportStatus({
        subsystem: 'requests',
        state: 'yellow',
        message: `Last request failed: ${message}`,
        context: {
          url: req.url,
          errorClass: err instanceof Error ? err.name : undefined,
        },
      });
    }
    return {
      status: 0,
      statusText: '',
      url: req.url,
      headers: [],
      body: '',
      bodyTruncated: false,
      bodyBytes: 0,
      durationMs,
      ...(requestBodyOmitted ? { requestBodyOmitted: true } : {}),
      error: message,
      ...(advice !== undefined ? { errorAdvice: advice } : {}),
      ...(hint ? { errorHint: hint } : {}),
      scripts: null,
    };
  } finally {
    exchange?.clear();
  }
}

/** Outcome of the streamed interactive body read. */
interface InteractiveBodyRead {
  /** Retained (cap-bounded) wire bytes. */
  bytes: Uint8Array;
  /** Total bytes read off the wire before any truncation. */
  bytesRead: number;
  /** True when the cap aborted the read — `bytes` is the capped prefix. */
  truncated: boolean;
  /** How the read settled: the stream completed, the cap aborted it,
   *  the exchange signal fired mid-read (Stop / deadline), or the
   *  connection failed mid-body. */
  ended: 'end' | 'cap' | 'aborted' | 'error';
  /** Failure text for `ended: 'error'`. */
  errorMessage?: string;
}

/**
 * Stream the response body, retaining at most `capBytes` and aborting
 * the read once the upstream overflows the cap (same discipline as the
 * chain transport's capped read — the SW must never buffer an unbounded
 * response). A read() rejection after the head arrived is a PARTIAL
 * capture, not a loss: Stop, deadline, and mid-body connection failures
 * all settle with whatever bytes made it, and the caller materializes a
 * normal snapshot from them. Live frames (when an emitter rides along)
 * carry only cap-bounded bytes, so the tail never shows bytes the
 * snapshot won't keep.
 */
async function readInteractiveBody(
  response: Response,
  capBytes: number,
  emitter: StreamEmitter | null,
): Promise<InteractiveBodyRead> {
  const stream = response.body;
  if (!stream) return { bytes: new Uint8Array(0), bytesRead: 0, truncated: false, ended: 'end' };
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let bytesRead = 0;
  let ended: InteractiveBodyRead['ended'] = 'end';
  let errorMessage: string | undefined;
  try {
    while (true) {
      let result: ReadableStreamReadResult<Uint8Array>;
      try {
        result = await reader.read();
      } catch (err) {
        const aborted = err instanceof DOMException && err.name === 'AbortError';
        ended = aborted ? 'aborted' : 'error';
        if (!aborted) errorMessage = err instanceof Error ? err.message : String(err);
        break;
      }
      if (result.done) break;
      const value = result.value;
      if (!value || value.byteLength === 0) continue;
      const before = bytesRead;
      parts.push(value);
      bytesRead += value.byteLength;
      if (emitter) {
        const allowed = Math.min(value.byteLength, Math.max(0, capBytes - before));
        if (allowed > 0) {
          emitter.chunk(
            allowed === value.byteLength ? value : value.subarray(0, allowed),
            Math.min(bytesRead, capBytes),
          );
        }
      }
      if (bytesRead > capBytes) {
        ended = 'cap';
        try {
          await reader.cancel();
        } catch {
          // Upstream already failed — the retained bytes still stand.
        }
        break;
      }
    }
  } finally {
    reader.releaseLock();
  }
  const retained = Math.min(bytesRead, capBytes);
  const buf = new Uint8Array(retained);
  let offset = 0;
  for (const part of parts) {
    if (offset >= retained) break;
    const take = Math.min(part.byteLength, retained - offset);
    buf.set(part.subarray(0, take), offset);
    offset += take;
  }
  return {
    bytes: buf,
    bytesRead,
    truncated: ended === 'cap',
    ended,
    ...(errorMessage !== undefined ? { errorMessage } : {}),
  };
}

/**
 * Map a settled read onto the snapshot's `streamedCapture` attribution.
 * Stop/deadline/mid-body failure always stamp (the body is partial —
 * the surface must say so); a natural end or a cap abort stamp only
 * when the live stream phase engaged (chunk frames actually went out),
 * so ordinary responses — which complete before the first flush window
 * — carry no rider.
 */
function streamedCaptureOf(
  read: InteractiveBodyRead,
  expired: boolean,
  liveEngaged: boolean,
): ExecutedRequestSnapshot['streamedCapture'] | undefined {
  switch (read.ended) {
    case 'aborted':
      return { endedBy: expired ? 'timeout' : 'stop' };
    case 'error':
      return { endedBy: 'error', ...(read.errorMessage !== undefined ? { message: read.errorMessage } : {}) };
    case 'cap':
      return liveEngaged ? { endedBy: 'cap' } : undefined;
    case 'end':
      return liveEngaged ? { endedBy: 'end' } : undefined;
    default: {
      const _exhaustive: never = read.ended;
      void _exhaustive;
      return undefined;
    }
  }
}

/** 128-bit hex client nonce for OAuth1, Hawk and HTTP Message Signature signing. */
function generateOAuth1Nonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

/**
 * Wire payload for Hawk's opted-in integrity hash — the body text plus
 * the Content-Type that rides the wire. String bodies hash verbatim;
 * URLSearchParams serializes to the exact bytes fetch ships (the
 * browser's own Content-Type normalizes to the same hashed value); a
 * bodyless send has nothing to validate and FormData bytes are
 * unknowable ahead of dispatch (the browser picks the boundary), so
 * both sign without a hash — the scheme keeps the attribute optional
 * per request.
 */
function hawkFetchPayload(
  body: RequestInit['body'],
  headers: Headers,
): { text: string; contentType: string } | undefined {
  const contentType = headers.get('Content-Type') ?? '';
  if (typeof body === 'string') return { text: body, contentType };
  if (body instanceof URLSearchParams) {
    return { text: body.toString(), contentType: contentType || 'application/x-www-form-urlencoded' };
  }
  return undefined;
}

/**
 * SHA-256 of the wire payload for SigV4 signing. String bodies hash
 * verbatim; URLSearchParams serializes to the exact bytes fetch ships;
 * FormData bytes are unknowable ahead of dispatch (the browser picks
 * the boundary), so multipart signs `UNSIGNED-PAYLOAD` (honored by S3
 * over HTTPS).
 */
async function fetchPayloadHash(body: RequestInit['body']): Promise<string> {
  if (body === undefined || body === null) return sha256Hex('');
  if (typeof body === 'string') return sha256Hex(body);
  if (body instanceof URLSearchParams) return sha256Hex(body.toString());
  return AWS_SIGV4_UNSIGNED_PAYLOAD;
}

/**
 * Build a FormData object from a multipart part list. Text parts
 * go through verbatim; file parts resolve `fileRef.hash` to the
 * actual blob bytes via the per-workspace BlobStore. Missing blobs
 * are skipped silently today — the user sees the mismatch reflected
 * in the response (no part by that name) rather than a hard error.
 * A future dedicated Status-subsystem entry could surface this more
 * loudly once we have the UI affordance.
 */
async function buildMultipartForm(
  parts: readonly MultipartPart[],
): Promise<{ form: FormData; bodyBytes: number; parts: SeamMultipartPart[] }> {
  const form = new FormData();
  const fields: MultipartFieldSize[] = [];
  const seamParts: SeamMultipartPart[] = [];
  for (const part of parts) {
    if (part.enabled === false) continue;
    if (part.kind === 'text') {
      form.append(part.name, part.value);
      seamParts.push({ kind: 'text', name: part.name, value: part.value });
      fields.push({ name: part.name, payloadBytes: stringBodyBytes(part.value) });
      continue;
    }
    // File parts hold a list — emit one FormData append per FileRef so
    // `<input type="file" multiple>` semantics round-trip correctly
    // (HTTP multipart allows repeated field names by design). Missing
    // blobs are skipped silently; the user sees the mismatch reflected
    // in the response.
    for (const ref of part.fileRefs) {
      const blob = await getFileBlob(ref.fileId);
      if (!blob) continue;
      const mimeType = ref.mimeType ?? blob.type ?? 'application/octet-stream';
      // Retype the blob so the multipart boundary carries the right
      // content-type (browsers default to application/octet-stream
      // for generic blobs, which some servers treat as opaque).
      const typed = blob.type === mimeType ? blob : new Blob([blob], { type: mimeType });
      form.append(part.name, typed, ref.filename);
      seamParts.push({ kind: 'file', name: part.name, filename: ref.filename, mimeType, blob: typed });
      fields.push({ name: part.name, filename: ref.filename, mimeType, payloadBytes: typed.size });
    }
  }
  return { form, bodyBytes: estimateMultipartBytes(fields), parts: seamParts };
}

/** The seam's multipart part with the file still a blob — bytes are
 *  read only when a delegated leg needs them, never for the browser's
 *  own fetch (FormData takes the blob as is). */
type SeamMultipartPart =
  | { kind: 'text'; name: string; value: string }
  | { kind: 'file'; name: string; filename: string; mimeType: string; blob: Blob };

type SeamBody = Exclude<TransportBody, { kind: 'multipart' }> | { kind: 'multipart'; parts: SeamMultipartPart[] };

async function seamBodyBytes(body: SeamBody): Promise<TransportBody> {
  if (body.kind !== 'multipart') return body;
  const parts: TransportMultipartPart[] = [];
  for (const part of body.parts) {
    parts.push(
      part.kind === 'text'
        ? part
        : {
            kind: 'file',
            name: part.name,
            filename: part.filename,
            mimeType: part.mimeType,
            bytes: new Uint8Array(await part.blob.arrayBuffer()),
          },
    );
  }
  return { kind: 'multipart', parts };
}

/**
 * The delegated round-trip — the Execution Place plan's context side:
 * the final wire shape (signed, folded, the body as bytes) rides the
 * delegating transport to the place that opens the socket; the live
 * frames the place streams back feed THIS surface's own emitter (the
 * response panel tails the same `sendId`); a Stop forwards as the
 * place's abort through the shared exchange control; the answer maps
 * onto the snapshot with the node-side facts the place observed and
 * `executedOn` naming who answered. The browser's own knobs stay on
 * the browser: no resource timing, no webRequest wire capture, no
 * offscreen certificate retry — the place's TLS stack is the one that
 * dialed.
 */
async function executeDelegated(input: {
  req: ResolvedRequest;
  headers: Headers;
  body: TransportBody;
  requestSize: NonNullable<ExecutedRequestSnapshot['requestSize']>;
  place: ExecutionPlaceLeg;
  sendId?: string;
  silentStatus?: boolean;
}): Promise<ExecutedRequestSnapshot> {
  const { req, place } = input;
  // The jar is the context's: this worker's in-memory jar registry,
  // the jar's Cookie attached on every hop and every hop's Set-Cookie
  // captured here — the place holds no jar (Phase W's law).
  const transport = createDelegatingRequestTransport({
    wire: delegatedWireFor(place.backendId),
    workspaceId: place.workspaceId,
    jars: cookieJarFor,
  });
  // The node-only knobs and the vault material the resolver carried
  // for this place (`ResolvedRequest.delegated`) ride the seam one for
  // one — the place applies what the browser socket never could.
  const { trustAnchorCounts, maxResponseBytes, ...knobs } = req.delegated ?? {};
  const request: TransportRequest = {
    method: req.method,
    url: req.url,
    headers: [...input.headers.entries()].map(([key, value]) => ({ key, value })),
    body: input.body,
    redirect: req.followRedirects === false ? 'manual' : 'follow',
    credentials: req.credentialsMode,
    ...(req.cookieJarKey !== undefined ? { cookieJarKey: req.cookieJarKey } : {}),
    ...knobs,
    maxBodyBytes: maxResponseBytes ?? maxBodyBytes(),
    ...(req.timeoutMs !== undefined ? { timeoutMs: req.timeoutMs } : {}),
    captureNetwork: true,
  };
  // Trust-relaxing knobs and the trust list in force are stamped on
  // the snapshot — attribution of what the send did, never a live read.
  const trustMarkers = {
    ...(request.sslVerification === false ? { sslVerificationDisabled: true } : {}),
    ...(request.tlsMinVersion === '1.0' || request.tlsMinVersion === '1.1' ? { tlsFloorLowered: true } : {}),
    ...(trustAnchorCounts !== undefined && trustAnchorCounts.workspace > 0
      ? { trustedRootsApplied: trustAnchorCounts.workspace }
      : {}),
    ...(trustAnchorCounts !== undefined && trustAnchorCounts.device > 0
      ? { deviceTrustApplied: trustAnchorCounts.device }
      : {}),
  };
  // Stop only — the deadline rides inside the frame and the place
  // enforces it, answering the partial body exactly as it would its own.
  const exchange = startExchangeControl(undefined, input.sendId);
  const emitter = input.sendId ? createStreamEmitter(input.sendId) : null;
  const startedAt = performance.now();
  let headArrived = false;
  try {
    const response = await transport.sendStreaming?.(
      request,
      {
        onHead: (head) => {
          headArrived = true;
          emitter?.head({
            status: head.status,
            statusText: head.statusText,
            url: head.url,
            headers: [...head.headers],
          });
        },
        onChunk: (bytes, totalBytes) => emitter?.chunk(bytes, totalBytes),
      },
      exchange?.signal,
    );
    if (response === undefined) throw new Error('The delegating transport has no streaming leg');
    emitter?.done();
    const durationMs = Math.round(performance.now() - startedAt);
    if (!input.silentStatus) {
      reportStatus({
        subsystem: 'requests',
        state: 'green',
        message: `Last request: ${response.status} ${response.statusText || 'OK'}`,
      });
    }
    const streamedCapture = streamedCaptureOfTransport(
      response,
      exchange?.stopped() === true,
      (emitter?.chunkFramesSent() ?? 0) > 0,
    );
    const capBytes = request.maxBodyBytes;
    return {
      status: response.status,
      statusText: response.statusText,
      url: response.url || req.url,
      headers: [...response.headers],
      ...(response.trailers !== undefined && response.trailers.length > 0 ? { trailers: [...response.trailers] } : {}),
      ...(response.redirectChain !== undefined && response.redirectChain.length > 0
        ? { redirectChain: [...response.redirectChain] }
        : {}),
      ...(response.phaseTimings !== undefined ? { phaseTimings: { ...response.phaseTimings } } : {}),
      ...(response.network !== undefined ? { network: { ...response.network } } : {}),
      ...(response.httpVersion !== undefined ? { httpVersion: response.httpVersion } : {}),
      ...(response.proxyRoute !== undefined ? { proxyRoute: { ...response.proxyRoute } } : {}),
      body: response.body,
      ...(response.bodyEncoding ? { bodyEncoding: response.bodyEncoding } : {}),
      bodyTruncated: response.bodyTruncated,
      ...(response.bodyTruncated ? { bodyCapBytes: capBytes } : {}),
      bodyBytes: response.bodyBytes,
      durationMs,
      ...(response.authorizationForwarded ? { authorizationForwarded: true } : {}),
      // The jar's activity is the transport's fact — per-hop attach
      // and capture inside its redirect loop — stamped as the oracle
      // route stamps it.
      ...(response.cookieHeaderAttached !== undefined ? { cookieHeaderAttached: response.cookieHeaderAttached } : {}),
      ...(response.cookiesCaptured !== undefined ? { cookiesCaptured: response.cookiesCaptured } : {}),
      ...(streamedCapture !== undefined ? { streamedCapture } : {}),
      ...(response.executedOn !== undefined ? { executedOn: response.executedOn } : {}),
      ...trustMarkers,
      requestSize: input.requestSize,
      error: null,
      scripts: null,
    };
  } catch (err) {
    if (headArrived) emitter?.done();
    const durationMs = Math.round(performance.now() - startedAt);
    const stoppedBeforeHead = exchange?.stopped() === true && !headArrived;
    const message = stoppedBeforeHead
      ? 'Request stopped before a response arrived.'
      : err instanceof Error
        ? err.message
        : String(err);
    const hint = err instanceof TransportError ? err.hint : undefined;
    const advice = err instanceof TransportError ? err.advice : undefined;
    const executedOn = err instanceof TransportError ? err.executedOn : undefined;
    logger.info('RequestExecutor', `delegated send failed for ${req.url}: ${message}`);
    recordLog({
      subsystem: 'request-executor',
      op: 'delegate',
      level: 'error',
      message: `Delegated send to backend ${place.backendId} failed for ${req.url}: ${message}`,
      context: { workspaceId: place.workspaceId, errorClass: err instanceof Error ? err.name : undefined },
    });
    if (!input.silentStatus) {
      reportStatus({
        subsystem: 'requests',
        state: 'yellow',
        message: `Last request failed: ${message}`,
        context: { url: req.url, errorClass: err instanceof Error ? err.name : undefined },
      });
    }
    return {
      status: 0,
      statusText: '',
      url: req.url,
      headers: [],
      body: '',
      bodyTruncated: false,
      bodyBytes: 0,
      durationMs,
      requestSize: input.requestSize,
      ...trustMarkers,
      error: message,
      ...(advice !== undefined ? { errorAdvice: advice } : {}),
      ...(hint !== undefined ? { errorHint: hint } : {}),
      ...(executedOn !== undefined ? { executedOn } : {}),
      scripts: null,
    };
  } finally {
    exchange?.clear();
  }
}

export function errorSnapshot(message: string): ExecutedRequestSnapshot {
  return {
    status: 0,
    statusText: '',
    url: '',
    headers: [],
    body: '',
    bodyTruncated: false,
    bodyBytes: 0,
    durationMs: 0,
    error: message,
    scripts: null,
  };
}

function dpopProofFor(dpop: OAuth2DpopProofMaterial, req: ResolvedRequest, nonce: string | undefined): Promise<string> {
  return mintDpopProof(dpop.key, { method: req.method, url: req.url, accessToken: dpop.accessToken, nonce });
}

function issuedDpopNonceOf(response: Response): string | undefined {
  const value = response.headers.get('dpop-nonce')?.trim();
  return value ? value : undefined;
}

/**
 * The resource's `use_dpop_nonce` challenge (RFC 9449 §9): remember
 * the nonce any answer issued, and when the answer is the challenge,
 * re-mint the proof with the nonce and send ONCE more — a second
 * challenge flows on as the response. The body init is reused (the
 * executor never attaches a stream).
 */
async function answerDpopNonceChallenge(
  response: Response,
  dpop: OAuth2DpopProofMaterial,
  req: ResolvedRequest,
  init: RequestInit,
  headers: Headers,
): Promise<Response> {
  const issued = issuedDpopNonceOf(response);
  rememberDpopNonce(req.url, issued);
  if (
    issued === undefined ||
    !isDpopNonceChallengeFromResource(response.status, response.headers.get('www-authenticate'))
  ) {
    return response;
  }
  await response.body?.cancel();
  const retryHeaders = new Headers(headers);
  retryHeaders.set(DPOP_HEADER, await dpopProofFor(dpop, req, issued));
  const retry = await withHostAccess(req.url, () => fetch(req.url, { ...init, headers: retryHeaders }));
  rememberDpopNonce(req.url, issuedDpopNonceOf(retry));
  return retry;
}
