/**
 * Wire executor — takes a {@link ResolvedRequest}, normalizes it into a
 * data-only {@link TransportRequest} (scheme-normalized URL, body
 * resolved down to text / urlencoded fields / multipart bytes), hands it
 * to the host {@link RequestTransport}, and maps the response back to an
 * {@link ExecutedRequestSnapshot} with the body byte cap applied.
 *
 * Host-neutral. Everything host-specific — the offline pre-flight, host-
 * access gating, the actual `fetch`, and error classification — lives
 * behind `transport.send`. A {@link TransportError} (network failure)
 * becomes a structured error snapshot; a 4xx/5xx is a normal response.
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
import type { RequestStreamEventWire } from '@openheaders/core/bridge';
import type { ExecutedRequestSnapshot, RequestBody } from '@openheaders/core/types';
import { appendQueryParams, ensureScheme } from '@openheaders/core/utils';
import { getFileBlob } from '../../entity/files-store';
import type { SendOwner } from '../owned-sends';
import type { ResolvedRequest } from './resolve-request';
import { createStreamEmitter, registerActiveSend } from './send-stream';
import {
  type RequestTransport,
  type TransportBody,
  TransportError,
  type TransportHeader,
  type TransportMultipartPart,
  type TransportRequest,
  type TransportResponse,
} from './transport';

/** Body read cap — the transport streams up to this many bytes and aborts
 *  the read past it, so the always-on host never buffers an unbounded
 *  response. Larger responses surface truncated with a flag; this is also
 *  the exact ceiling on what the chain extractor ever reads, so aborting
 *  here discards only bytes that would have been sliced off anyway. */
const MAX_BODY_BYTES = 2 * 1024 * 1024;

/** What a send stopped before its response head says. */
const STOPPED_BEFORE_RESPONSE = 'Request stopped before a response arrived.';

/**
 * The streaming leg of an INTERACTIVE send — set only by the hosts'
 * `executeRequest` handlers when the caller minted a `sendId`. Chains,
 * MCP sends, and workflow steps never set it, so they keep the buffered
 * contract untouched.
 */
export interface ExecuteStreamOptions {
  /** Caller-minted id — the live frames' tag and the Stop handle. */
  sendId: string;
  /** The person the send is run for — the Stop handle is theirs alone
   *  (`owned-sends.ts`). Absent = this host's own person. */
  owner?: SendOwner;
  /** Host broadcast the flush-batched `requestStreamEvent` frames ride
   *  (chrome messages / `webContents.send` / daemon WS frames). */
  emitFrame: (event: RequestStreamEventWire) => void;
}

export interface ExecuteOverTransportOptions {
  /**
   * Per-attempt timeout the transport enforces — see
   * {@link TransportRequest.timeoutMs}. Takes precedence over the
   * request's own `timeoutMs` when both are set: the step-level option
   * is the more specific execution context (a workflow tuned its
   * retry/timeout policy for this step); the request value is the
   * default for sends without one.
   */
  timeoutMs?: number;
  /**
   * Streaming capture mode — the send rides the transport's
   * `sendStreaming` leg when it has one (live head + flush-batched
   * chunk frames, the Stop registry, partial materialization on
   * stop/timeout/mid-body failure, the `streamedCapture` rider).
   * Transports without the leg fall back to buffered `send` and emit
   * nothing — the RPC contract is unchanged either way.
   */
  stream?: ExecuteStreamOptions;
  /**
   * Aborts a buffered send from outside — a workflow step of a run a
   * person stopped. A streamed send is stopped by its id instead.
   */
  signal?: AbortSignal;
}

/**
 * Wire bytes the executor itself serialized for the request — the
 * lower-bound contract the size popover presents (the host network
 * stack adds its own headers the seam never sees). Multipart bodies
 * count their parts' bytes; the runtime-generated boundary is
 * unobservable ahead of send, so the figure is flagged approximate.
 */
function requestSizeOf(
  headers: ReadonlyArray<TransportHeader>,
  body: TransportBody,
): NonNullable<ExecutedRequestSnapshot['requestSize']> {
  const encoder = new TextEncoder();
  let headersBytes = 0;
  for (const h of headers) headersBytes += encoder.encode(`${h.key}: ${h.value}\r\n`).byteLength;
  let bodyBytes = 0;
  let approximate = false;
  switch (body.kind) {
    case 'none':
      break;
    case 'raw':
      bodyBytes = encoder.encode(body.content).byteLength;
      break;
    case 'urlencoded': {
      const params = new URLSearchParams();
      for (const f of body.fields) params.append(f.name, f.value);
      bodyBytes = encoder.encode(params.toString()).byteLength;
      break;
    }
    case 'multipart': {
      approximate = true;
      for (const part of body.parts) {
        bodyBytes += part.kind === 'text' ? encoder.encode(part.value).byteLength : part.bytes.byteLength;
      }
      break;
    }
    default: {
      const _exhaustive: never = body;
      void _exhaustive;
    }
  }
  return { headersBytes, bodyBytes, ...(approximate ? { bodyApproximate: true } : {}) };
}

export async function executeOverTransport(
  resolved: ResolvedRequest,
  transport: RequestTransport,
  options: ExecuteOverTransportOptions = {},
): Promise<ExecutedRequestSnapshot> {
  const trimmed = resolved.url.trim();
  if (!trimmed) return errorSnapshot('URL is empty');
  let url = ensureScheme(trimmed);

  // Pre-flight URL validation — catch malformed inputs before the wire
  // so the consumer sees a specific reason. Templated URLs are left
  // alone (a resolved request shouldn't carry one, but be defensive).
  if (!url.startsWith('{{')) {
    try {
      const parsed = new URL(url);
      if (!parsed.hostname) return errorSnapshot(`Invalid URL — missing host: "${url}"`);
    } catch (err) {
      return errorSnapshot(`Invalid URL: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const body = await buildTransportBody(resolved.body);
  const headers = transportHeaders(resolved.headers, body);

  // SigV4 signs HERE — the final wire shape, after any script mutation
  // — and its headers replace same-key user rows (a stale Authorization
  // would combine into garbage on the wire); query mode rewrites the
  // URL instead.
  if (resolved.awsSigV4) {
    try {
      const signed = await signAwsSigV4(resolved.awsSigV4, {
        method: resolved.method,
        url,
        headers,
        payloadHash: await transportPayloadHash(body),
        now: new Date(),
      });
      for (const h of signed.headers) setHeader(headers, h.key, h.value);
      url = signed.url;
    } catch (err) {
      return errorSnapshot(`AWS SigV4 signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // OAuth1 signs HERE too — same execute-time discipline. Header mode
  // replaces a same-key user Authorization row; query mode appends the
  // oauth_* params to the final URL.
  if (resolved.oauth1) {
    try {
      const signed = await signOAuth1(resolved.oauth1, {
        method: resolved.method,
        url,
        ...(body.kind === 'urlencoded' ? { bodyParams: body.fields } : {}),
        ...(body.kind === 'raw' ? { rawBody: body.content } : {}),
        timestampSec: Math.floor(Date.now() / 1000),
        nonce: generateNonce(),
      });
      for (const h of signed.headers) setHeader(headers, h.key, h.value);
      if (signed.queryParams.length > 0) url = appendQueryParams(url, signed.queryParams);
    } catch (err) {
      return errorSnapshot(`OAuth 1.0 signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // Hawk signs HERE too — same execute-time discipline; the header
  // replaces a same-key user Authorization row.
  if (resolved.hawk) {
    try {
      const payload = resolved.hawk.includePayloadHash === true ? hawkPayloadOf(body, headers) : undefined;
      const signed = await signHawk(resolved.hawk, {
        method: resolved.method,
        url,
        ...(payload !== undefined ? { payload } : {}),
        timestampSec: Math.floor(Date.now() / 1000),
        nonce: generateNonce(),
      });
      for (const h of signed) setHeader(headers, h.key, h.value);
    } catch (err) {
      return errorSnapshot(`Hawk signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // EdgeGrid signs HERE too — same execute-time discipline over the
  // transport's header rows (the Headers to Sign are read from them
  // by name) and the POST body text for the content hash; a multipart
  // POST has no signable bytes ahead of dispatch and the scheme has
  // no unsigned marker, so it is an honest send error. The header
  // replaces a same-key user Authorization row.
  if (resolved.edgegrid) {
    try {
      const payload = hawkPayloadOf(body, headers);
      if (resolved.method.toUpperCase() === 'POST' && body.kind === 'multipart') {
        return errorSnapshot('EdgeGrid signing failed: a multipart body cannot be content-hashed');
      }
      const signed = await signEdgeGrid(resolved.edgegrid, {
        method: resolved.method,
        url,
        headers,
        ...(payload ? { body: payload.text } : {}),
        timestamp: edgeGridTimestamp(new Date()),
        nonce: crypto.randomUUID(),
      });
      for (const h of signed) setHeader(headers, h.key, h.value);
    } catch (err) {
      return errorSnapshot(`EdgeGrid signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // ASAP mints HERE too — the send-time clock stamps iat/exp and a
  // fresh UUID is the jti nonce the scheme makes mandatory; the header
  // replaces a same-key user Authorization row.
  if (resolved.asap) {
    try {
      const signed = await signAsap(resolved.asap, {
        timestampSec: Math.floor(Date.now() / 1000),
        jti: crypto.randomUUID(),
      });
      for (const h of signed) setHeader(headers, h.key, h.value);
    } catch (err) {
      return errorSnapshot(`ASAP signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // JWT Bearer mints HERE too — the send-time clock stamps iat/exp
  // when a lifetime is set; the header replaces a same-key user
  // Authorization row, query mode appends the token param.
  if (resolved.jwt) {
    try {
      const signed = await signJwtBearer(resolved.jwt, { timestampSec: Math.floor(Date.now() / 1000) });
      for (const h of signed.headers) setHeader(headers, h.key, h.value);
      if (signed.queryParams.length > 0) url = appendQueryParams(url, signed.queryParams);
    } catch (err) {
      return errorSnapshot(`JWT Bearer signing failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // HTTP Message Signature signs HERE too — the final wire shape: the
  // covered components read from the URL and the transport's header
  // rows, the Content-Digest minted over the body text; a multipart
  // body has no signable bytes ahead of dispatch (the host picks the
  // boundary) and RFC 9530 has no unsigned marker, so a digest over it
  // is an honest send error. The three headers replace same-key rows.
  if (resolved.httpSignature) {
    try {
      const payload = hawkPayloadOf(body, headers);
      if (resolved.httpSignature.contentDigest !== undefined && body.kind === 'multipart') {
        return errorSnapshot('HTTP Message Signature signing failed: a multipart body cannot be content-digested');
      }
      const signed = await signHttpMessage(resolved.httpSignature, {
        method: resolved.method,
        url,
        headers,
        ...(payload ? { body: payload.text } : {}),
        timestampSec: Math.floor(Date.now() / 1000),
        nonce: generateNonce(),
      });
      for (const h of signed.headers) setHeader(headers, h.key, h.value);
    } catch (err) {
      return errorSnapshot(
        `HTTP Message Signature signing failed: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  const maxBodyBytes = resolved.maxResponseBytes ?? MAX_BODY_BYTES;
  const request: TransportRequest = {
    method: resolved.method,
    url,
    headers,
    body,
    redirect: resolved.followRedirects === false ? 'manual' : 'follow',
    credentials: resolved.credentialsMode,
    sslVerification: resolved.sslVerification,
    tlsMinVersion: resolved.tlsMinVersion,
    tlsMaxVersion: resolved.tlsMaxVersion,
    tlsCipherSuites: resolved.tlsCipherSuites,
    ...(resolved.sniServerName !== undefined ? { sniServerName: resolved.sniServerName } : {}),
    ...(resolved.trustedRootsPem !== undefined ? { trustedRootsPem: resolved.trustedRootsPem } : {}),
    httpVersion: resolved.httpVersion,
    resolveToAddress: resolved.resolveToAddress,
    clientCertificateRef: resolved.clientCertificateRef,
    clientCertificatePem: resolved.clientCertificatePem,
    clientCertificateKeyPem: resolved.clientCertificateKeyPem,
    clientCertificatePassphrase: resolved.clientCertificatePassphrase,
    proxyMode: resolved.proxyMode,
    proxyUrl: resolved.proxyUrl,
    proxyCredentialRef: resolved.proxyCredentialRef,
    proxyCredential: resolved.proxyCredential,
    unixSocketPath: resolved.unixSocketPath,
    cookieJarKey: resolved.cookieJarKey,
    maxBodyBytes,
    timeoutMs: options.timeoutMs ?? resolved.timeoutMs,
    maxRedirects: resolved.maxRedirects,
    followOriginalHttpMethod: resolved.followOriginalHttpMethod,
    followAuthorizationHeader: resolved.followAuthorizationHeader,
    ...(resolved.digest ? { digestAuth: resolved.digest } : {}),
    ...(resolved.dpop ? { dpop: resolved.dpop } : {}),
    // Interactive sends (the response panel's surface) opt into the
    // transport's instrumented dial — socket phases + endpoints for
    // the meta popovers. Chains, MCP sends, and workflow steps keep
    // pooled connections; nothing reads the facts there.
    ...(options.stream !== undefined ? { captureNetwork: true } : {}),
  };

  // A verification-off send is stamped on the snapshot (success or
  // failure) so the response surface marks the run even after the
  // request's setting is flipped back.
  const verificationOff = resolved.sslVerification === false;
  // Likewise a send that ran with the TLS floor lowered below the
  // runtime's 1.2 default — the policy is known before the wire, so
  // success and error paths mark alike.
  const tlsFloorLowered = resolved.tlsMinVersion === '1.0' || resolved.tlsMinVersion === '1.1';
  // And the trust anchors the dial trusts — per-scope counts, not the
  // list. An HTTP/3 send stays unstamped: the helper's TLS stack has no
  // seat for them yet, and the snapshot never claims trust it did not run.
  const anchorCounts = resolved.httpVersion !== '3' ? resolved.trustAnchorCounts : undefined;
  const trustedRootsApplied =
    anchorCounts !== undefined && anchorCounts.workspace > 0 ? anchorCounts.workspace : undefined;
  const deviceTrustApplied = anchorCounts !== undefined && anchorCounts.device > 0 ? anchorCounts.device : undefined;

  // A send stopped from outside before it left never goes out.
  const cutFromOutside = (): boolean => options.signal?.aborted === true;
  if (cutFromOutside()) return errorSnapshot(STOPPED_BEFORE_RESPONSE);

  // ── Streaming leg (interactive sends only) ──
  // The emitter batches live frames (time-engaged flush — an ordinary
  // response completes inside the first window and emits no chunk
  // frame); the registry hook is what `abortRequestSend` fires. Both
  // exist only while the exchange is in flight.
  const stream = transport.sendStreaming !== undefined ? options.stream : undefined;
  const emitter = stream !== undefined ? createStreamEmitter(stream.sendId, stream.emitFrame) : null;
  const controller = stream !== undefined ? new AbortController() : null;
  let stopped = false;
  let headArrived = false;
  const unregister =
    stream !== undefined && controller !== null
      ? registerActiveSend(
          stream.sendId,
          () => {
            stopped = true;
            controller.abort();
          },
          stream.owner,
        )
      : null;

  const startedAt = performance.now();
  try {
    const response =
      emitter !== null && controller !== null && transport.sendStreaming !== undefined
        ? await transport.sendStreaming(
            request,
            {
              onHead: (head) => {
                headArrived = true;
                emitter.head({
                  status: head.status,
                  statusText: head.statusText,
                  url: head.url,
                  headers: [...head.headers],
                });
              },
              onChunk: (bytes, totalBytes) => emitter.chunk(bytes, totalBytes),
            },
            controller.signal,
          )
        : options.signal !== undefined
          ? await transport.send(request, options.signal)
          : await transport.send(request);
    emitter?.done();
    const streamedCapture = streamedCaptureOf(response, stopped, (emitter?.chunkFramesSent() ?? 0) > 0);
    const durationMs = Math.round(performance.now() - startedAt);
    // The transport already streamed + capped the body at `maxBodyBytes`,
    // so we surface its result verbatim — no re-slice, no full-body
    // re-encode (which would defeat the streamed memory bound).
    return {
      status: response.status,
      statusText: response.statusText,
      url: response.url || url,
      headers: [...response.headers],
      // Trailers are attribution the transport could only read off its
      // own wire path — surface them verbatim when any arrived.
      ...(response.trailers !== undefined && response.trailers.length > 0 ? { trailers: [...response.trailers] } : {}),
      // Same for the redirect chain — only a transport that owns its
      // redirect follower can record per-hop attribution.
      ...(response.redirectChain !== undefined && response.redirectChain.length > 0
        ? { redirectChain: [...response.redirectChain] }
        : {}),
      // And for the phase marks — the node transport's manual-marks
      // twin of the browser's resource-timing entry.
      ...(response.phaseTimings !== undefined ? { phaseTimings: { ...response.phaseTimings } } : {}),
      // Socket-level facts an instrumented dial observed (interactive
      // sends on node transports) — negotiated protocol + endpoints.
      ...(response.network !== undefined ? { network: { ...response.network } } : {}),
      // The always-on negotiated protocol — reported from the wire on
      // every send whose transport owns its dial, never from the knob.
      ...(response.httpVersion !== undefined ? { httpVersion: response.httpVersion } : {}),
      // Proxy-routing wire truth — which plane decided the effective
      // route (only a transport that owns its egress can know).
      ...(response.proxyRoute !== undefined ? { proxyRoute: { ...response.proxyRoute } } : {}),
      // Wire bytes this executor serialized for the request — a lower
      // bound (the network stack adds headers the seam never sees),
      // presented as such by the size popover.
      requestSize: requestSizeOf(headers, body),
      body: response.body,
      ...(response.bodyEncoding ? { bodyEncoding: response.bodyEncoding } : {}),
      bodyTruncated: response.bodyTruncated,
      // A truncated read records the cap that was in force so the UI
      // labels the actual limit, not an assumed constant.
      ...(response.bodyTruncated ? { bodyCapBytes: maxBodyBytes } : {}),
      bodyBytes: response.bodyBytes,
      durationMs,
      ...(verificationOff ? { sslVerificationDisabled: true } : {}),
      ...(tlsFloorLowered ? { tlsFloorLowered: true } : {}),
      ...(trustedRootsApplied !== undefined ? { trustedRootsApplied } : {}),
      ...(deviceTrustApplied !== undefined ? { deviceTrustApplied } : {}),
      // The auth the send ran with and its source, and the settings an
      // ancestor supplied — resolve-time attribution, stamped on
      // success and error alike.
      ...(resolved.auth !== undefined ? { auth: resolved.auth } : {}),
      ...(resolved.inheritedSettings !== undefined ? { inheritedSettings: resolved.inheritedSettings } : {}),
      ...(resolved.sentAsWritten !== undefined ? { sentAsWritten: resolved.sentAsWritten } : {}),
      // The transport reports an actual cross-origin Authorization
      // re-send (only the redirect loop can know); stamp it so the
      // response surface marks the run.
      ...(response.authorizationForwarded ? { authorizationForwarded: true } : {}),
      // Jar activity is only knowable transport-side (per-hop attach and
      // capture happen inside the redirect loop); stamp what it reports
      // so the run stays reproducible after the jar changes.
      ...(response.cookieHeaderAttached !== undefined ? { cookieHeaderAttached: response.cookieHeaderAttached } : {}),
      ...(response.cookiesCaptured !== undefined ? { cookiesCaptured: response.cookiesCaptured } : {}),
      ...(streamedCapture !== undefined ? { streamedCapture } : {}),
      // A delegating transport names the host that opened the socket —
      // the egress the target saw belongs to that machine.
      ...(response.executedOn !== undefined ? { executedOn: response.executedOn } : {}),
      error: null,
      scripts: null,
    };
  } catch (err) {
    // A pre-head failure emitted no frames, so the feed needs no close;
    // a post-head throw (defensive — the streaming transport resolves
    // partial once the head is in) settles it.
    if (headArrived) emitter?.done();
    const durationMs = Math.round(performance.now() - startedAt);
    // A user Stop that fired before any response head arrived reaches
    // here as the transport's opaque abort — name what happened (a Stop
    // mid-body materializes a partial snapshot above instead). A
    // buffered send cut from outside has no head to arrive.
    const message =
      (stopped || cutFromOutside()) && !headArrived
        ? STOPPED_BEFORE_RESPONSE
        : // The transport classifies network failures into a user-
          // actionable message; anything else surfaces its raw message.
          err instanceof TransportError
          ? err.message
          : err instanceof Error
            ? err.message
            : String(err);
    // A transport that classified a remedy hands it over verbatim — the
    // response surface turns it into the action (trust the certificate).
    const errorHint = err instanceof TransportError ? err.hint : undefined;
    const errorAdvice = err instanceof TransportError ? err.advice : undefined;
    // Where the send failed is still the answering host, when one
    // answered through a delegating transport.
    const executedOn = err instanceof TransportError ? err.executedOn : undefined;
    return {
      ...errorSnapshot(message),
      ...(errorAdvice !== undefined ? { errorAdvice } : {}),
      ...(errorHint !== undefined ? { errorHint } : {}),
      ...(executedOn !== undefined ? { executedOn } : {}),
      durationMs,
      ...(verificationOff ? { sslVerificationDisabled: true } : {}),
      ...(tlsFloorLowered ? { tlsFloorLowered: true } : {}),
      ...(trustedRootsApplied !== undefined ? { trustedRootsApplied } : {}),
      ...(deviceTrustApplied !== undefined ? { deviceTrustApplied } : {}),
      ...(resolved.auth !== undefined ? { auth: resolved.auth } : {}),
      ...(resolved.inheritedSettings !== undefined ? { inheritedSettings: resolved.inheritedSettings } : {}),
      ...(resolved.sentAsWritten !== undefined ? { sentAsWritten: resolved.sentAsWritten } : {}),
    };
  } finally {
    unregister?.();
  }
}

/**
 * Map a settled streamed exchange onto the snapshot's `streamedCapture`
 * attribution (the browser SW executor's exact laws): a Stop, deadline,
 * or mid-body failure always stamps (the body is partial — the surface
 * must say so); a natural end or a cap abort stamps only when the live
 * stream phase engaged (chunk frames actually went out), so ordinary
 * responses — which complete before the first flush window — carry no
 * rider. Buffered sends never stamp: without the streaming leg there is
 * no early end and no engagement.
 */
export function streamedCaptureOf(
  response: TransportResponse,
  stopped: boolean,
  liveEngaged: boolean,
): ExecutedRequestSnapshot['streamedCapture'] | undefined {
  const early = response.streamEndedEarly;
  if (early !== undefined) {
    if (early.reason === 'aborted') return { endedBy: stopped ? 'stop' : 'timeout' };
    return { endedBy: 'error', ...(early.message !== undefined ? { message: early.message } : {}) };
  }
  if (!liveEngaged) return undefined;
  return { endedBy: response.bodyTruncated ? 'cap' : 'end' };
}

/**
 * Resolve the domain body union into the data-only transport shape.
 * File-part bytes are read here (engine-side) so the transport only
 * materializes host fetch primitives from plain data.
 */
async function buildTransportBody(body: RequestBody): Promise<TransportBody> {
  switch (body.type) {
    case 'none':
      return { kind: 'none' };
    case 'json':
    case 'xml':
    case 'text':
      return { kind: 'raw', content: body.content };
    case 'graphql': {
      // GraphQL HTTP transport: `{"query": "...", "variables": {...},
      // "operationName": "..."}`. `graphqlVariables` is JSON text —
      // embed it parsed when valid, else omit (better to send `{query}`
      // than a malformed wire body); `operationName` rides only when set.
      const wire: { query: string; variables?: unknown; operationName?: string } = { query: body.content };
      const variablesText = body.graphqlVariables?.trim();
      if (variablesText) {
        try {
          wire.variables = JSON.parse(variablesText);
        } catch {
          // Leave `variables` unset.
        }
      }
      if (body.operationName) wire.operationName = body.operationName;
      return { kind: 'raw', content: JSON.stringify(wire) };
    }
    case 'form': {
      const fields: Array<{ name: string; value: string }> = [];
      for (const p of body.formParts) {
        if (p.enabled === false) continue;
        fields.push({ name: p.key, value: p.value });
      }
      return { kind: 'urlencoded', fields };
    }
    case 'multipart': {
      const parts: TransportMultipartPart[] = [];
      for (const part of body.multipartParts) {
        if (part.enabled === false) continue;
        if (part.kind === 'text') {
          parts.push({ kind: 'text', name: part.name, value: part.value });
          continue;
        }
        // File parts hold a list — emit one part per FileRef so repeated
        // field names round-trip. Missing blobs are skipped silently;
        // the consumer sees the mismatch reflected in the response.
        for (const ref of part.fileRefs) {
          const blob = await getFileBlob(ref.fileId);
          if (!blob) continue;
          const mimeType = ref.mimeType ?? blob.type ?? 'application/octet-stream';
          const bytes = new Uint8Array(await blob.arrayBuffer());
          parts.push({ kind: 'file', name: part.name, filename: ref.filename, mimeType, bytes });
        }
      }
      return { kind: 'multipart', parts };
    }
    default: {
      const _exhaustive: never = body;
      void _exhaustive;
      return { kind: 'none' };
    }
  }
}

/**
 * SHA-256 of the wire payload for SigV4 signing. `raw` / `urlencoded`
 * bytes are deterministic (the transport serializes urlencoded fields
 * through the same `URLSearchParams` construction); multipart bytes are
 * not — the host generates the boundary — so multipart signs
 * `UNSIGNED-PAYLOAD` (honored by S3 over HTTPS).
 */
async function transportPayloadHash(body: TransportBody): Promise<string> {
  switch (body.kind) {
    case 'none':
      return sha256Hex('');
    case 'raw':
      return sha256Hex(body.content);
    case 'urlencoded': {
      const params = new URLSearchParams();
      for (const f of body.fields) params.append(f.name, f.value);
      return sha256Hex(params.toString());
    }
    case 'multipart':
      return AWS_SIGV4_UNSIGNED_PAYLOAD;
    default: {
      const _exhaustive: never = body;
      void _exhaustive;
      return sha256Hex('');
    }
  }
}

/**
 * Wire payload for Hawk's opted-in integrity hash — the body text plus
 * the Content-Type that rides the wire. `raw` / `urlencoded` bytes are
 * deterministic (the transport serializes urlencoded fields through
 * the same `URLSearchParams` construction); a bodyless send has
 * nothing to validate and multipart bytes are not knowable ahead of
 * dispatch (the host generates the boundary), so both sign without a
 * hash — the scheme keeps the attribute optional per request.
 */
function hawkPayloadOf(
  body: TransportBody,
  headers: ReadonlyArray<TransportHeader>,
): { text: string; contentType: string } | undefined {
  const contentType = headers.find((h) => h.key.toLowerCase() === 'content-type')?.value ?? '';
  switch (body.kind) {
    case 'raw':
      return { text: body.content, contentType };
    case 'urlencoded': {
      const params = new URLSearchParams();
      for (const f of body.fields) params.append(f.name, f.value);
      return { text: params.toString(), contentType: contentType || 'application/x-www-form-urlencoded' };
    }
    default:
      return undefined;
  }
}

/** 128-bit hex client nonce for OAuth1, Hawk and HTTP Message Signature signing. */
function generateNonce(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let out = '';
  for (const b of bytes) out += b.toString(16).padStart(2, '0');
  return out;
}

/** Replace-not-append header set (case-insensitive key match). */
function setHeader(headers: TransportHeader[], key: string, value: string): void {
  const lower = key.toLowerCase();
  for (let i = headers.length - 1; i >= 0; i--) {
    if (headers[i].key.toLowerCase() === lower) headers.splice(i, 1);
  }
  headers.push({ key, value });
}

/**
 * Strip a user-set `multipart/form-data` Content-Type when sending a
 * multipart body — the host MUST set its own with the generated
 * boundary, and a manual one omits it (every server rejects it). Other
 * Content-Types pass through.
 */
function transportHeaders(
  headers: ReadonlyArray<{ key: string; value: string }>,
  body: TransportBody,
): TransportHeader[] {
  if (body.kind !== 'multipart') return headers.map((h) => ({ key: h.key, value: h.value }));
  return headers
    .filter((h) => !(h.key.toLowerCase() === 'content-type' && h.value.toLowerCase().startsWith('multipart/form-data')))
    .map((h) => ({ key: h.key, value: h.value }));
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
