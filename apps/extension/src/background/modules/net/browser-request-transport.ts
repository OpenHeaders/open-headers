/**
 * Browser request transport — the service worker's implementation of the
 * engine's `RequestTransport` seam (`@openheaders/oracle/live/request-exec`),
 * used by the Live Workflow chain executor.
 *
 * Browser-specific concerns the host-neutral executor delegates here:
 *   - **Offline pre-flight.** Chromium opaques every network error into
 *     `TypeError: Failed to fetch`, so we catch `navigator.onLine` up
 *     front for a clean, actionable message.
 *   - **Host-access gate.** Every fetch routes through `withHostAccess`
 *     — today a pass-through, tomorrow the gate for a minimal-permissions
 *     SKU.
 *   - **Error classification.** The browser withholds the underlying OS
 *     error, so we replace the content-free default with a likely-cause
 *     breakdown (vs. Node, which exposes `err.cause.code`).
 *
 * Body construction (URLSearchParams / FormData) uses the SW's Web APIs;
 * the engine hands down a data-only `TransportBody` so this layer only
 * materializes the host fetch primitives.
 *
 * NOTE: the user-facing `executeResolved` in `request-executor.ts` still
 * carries its own copy of this wire logic (plus the Status-pill report);
 * converging it onto this transport is the deferred "full lift" of the
 * request executor onto the shared core.
 */

import {
  DPOP_HEADER,
  isDpopNonceChallengeFromResource,
  mintDpopProof,
  type OAuth2DpopProofMaterial,
} from '@openheaders/core/oauth';
import { materializeBody } from '@openheaders/oracle/live/request-exec/body-decode';
import { dpopNonceFor, rememberDpopNonce } from '@openheaders/oracle/live/request-exec/dpop-nonces';
import {
  type RequestTransport,
  type TransportBody,
  TransportError,
  type TransportHeader,
  type TransportRequest,
  type TransportResponse,
} from '@openheaders/oracle/live/request-exec/transport';
import { withHostAccess } from '@/shared/fetch/with-host-access';

/** Singleton — the chain executor reuses one instance per host. */
export const browserRequestTransport: RequestTransport = {
  async send(request: TransportRequest, signal?: AbortSignal): Promise<TransportResponse> {
    // Offline gate — produce a clean message before the opaque
    // `Failed to fetch` the browser would otherwise return.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      throw new TransportError(
        "Can't reach network — device reports offline.",
        undefined,
        undefined,
        'Check your connection and try again.',
      );
    }

    const headers = new Headers();
    for (const { key, value } of request.headers) headers.append(key, value);
    // DPoP proof (RFC 9449) — this send's method + URL, the token's
    // hash, the origin's nonce. Browser fetch follows redirects
    // opaquely, so the proof binds the FIRST hop (the node transport
    // re-mints per hop); a same-origin redirect under DPoP fails at the
    // resource, as documented.
    const dpop = request.dpop;
    if (dpop !== undefined) headers.set(DPOP_HEADER, await proofFor(dpop, request, dpopNonceFor(request.url)));

    const init: RequestInit = {
      method: request.method,
      headers,
      redirect: request.redirect,
      cache: 'no-store',
      credentials: request.credentials,
    };
    const body = buildBody(request.body);
    if (body !== undefined) init.body = body;

    // Per-attempt timeout — one deadline spans the whole round-trip
    // (connect + response + body read); the abort also cancels a body
    // stream stalled mid-read, which a fetch-only signal would miss. A
    // signal from outside — a workflow run a person stopped — merges
    // onto the same abort.
    const deadline = startDeadline(request.timeoutMs, signal);
    if (deadline) init.signal = deadline.signal;

    try {
      let response: Response;
      try {
        response = await withHostAccess(request.url, () => fetch(request.url, init));
        if (dpop !== undefined) {
          // The resource's `use_dpop_nonce` challenge (§9) is answered
          // once with a proof carrying the issued nonce; every answer's
          // nonce feeds the origin cache.
          const issued = issuedNonceOf(response);
          rememberDpopNonce(request.url, issued);
          if (
            issued !== undefined &&
            isDpopNonceChallengeFromResource(response.status, response.headers.get('www-authenticate'))
          ) {
            await response.body?.cancel();
            const retryHeaders = new Headers(headers);
            retryHeaders.set(DPOP_HEADER, await proofFor(dpop, request, issued));
            response = await withHostAccess(request.url, () =>
              fetch(request.url, { ...init, headers: retryHeaders, body: buildBody(request.body) }),
            );
            rememberDpopNonce(request.url, issuedNonceOf(response));
          }
        }
      } catch (err) {
        if (deadline?.expired()) throw timeoutError(request.timeoutMs);
        const failure = classifyFetchFailure(request.url, err);
        throw new TransportError(failure.message, undefined, undefined, failure.advice);
      }

      const outHeaders: TransportHeader[] = [];
      response.headers.forEach((value, key) => {
        outHeaders.push({ key, value });
      });
      let read: Awaited<ReturnType<typeof readCappedBody>>;
      try {
        read = await readCappedBody(response, request.maxBodyBytes);
      } catch (err) {
        if (deadline?.expired()) throw timeoutError(request.timeoutMs);
        throw err;
      }
      return {
        status: response.status,
        statusText: response.statusText,
        url: response.url || request.url,
        headers: outHeaders,
        body: read.body,
        ...(read.bodyEncoding ? { bodyEncoding: read.bodyEncoding } : {}),
        bodyBytes: read.bodyBytes,
        bodyTruncated: read.bodyTruncated,
      };
    } finally {
      deadline?.clear();
    }
  },
};

function proofFor(
  dpop: OAuth2DpopProofMaterial,
  request: TransportRequest,
  nonce: string | undefined,
): Promise<string> {
  return mintDpopProof(dpop.key, { method: request.method, url: request.url, accessToken: dpop.accessToken, nonce });
}

function issuedNonceOf(response: Response): string | undefined {
  const value = response.headers.get('dpop-nonce')?.trim();
  return value ? value : undefined;
}

/**
 * Arm an abort deadline for the round-trip; `null` when neither trigger
 * exists. `expired()` names only the timeout, which is how the caller
 * tells it from a stop.
 */
function startDeadline(timeoutMs: number | undefined, outsideSignal?: AbortSignal) {
  if (timeoutMs === undefined && outsideSignal === undefined) return null;
  const controller = new AbortController();
  let expired = false;
  const timer =
    timeoutMs === undefined
      ? null
      : setTimeout(() => {
          expired = true;
          controller.abort();
        }, timeoutMs);
  const onOutsideAbort = () => controller.abort();
  if (outsideSignal !== undefined) {
    if (outsideSignal.aborted) controller.abort();
    else outsideSignal.addEventListener('abort', onOutsideAbort);
  }
  return {
    signal: controller.signal,
    expired: () => expired,
    clear: () => {
      if (timer !== null) clearTimeout(timer);
      outsideSignal?.removeEventListener('abort', onOutsideAbort);
    },
  };
}

function timeoutError(timeoutMs: number | undefined): TransportError {
  return new TransportError(`Request timed out after ${timeoutMs} ms.`);
}

/**
 * Stream the response body, retaining at most `maxBodyBytes` and aborting
 * the read once the upstream overflows the cap. Mirrors the Node
 * transport so both hosts honor the one seam contract: the SW is
 * evictable, so the memory pressure is milder than the always-on desktop,
 * but a single contract keeps the cap from drifting between hosts.
 */
async function readCappedBody(
  response: Response,
  maxBodyBytes: number,
): Promise<{ body: string; bodyEncoding?: 'base64'; bodyBytes: number; bodyTruncated: boolean }> {
  const stream = response.body;
  if (!stream) {
    return { body: '', bodyBytes: 0, bodyTruncated: false };
  }
  const reader = stream.getReader();
  const parts: Uint8Array[] = [];
  let bytesRead = 0;
  let truncated = false;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (!value || value.byteLength === 0) continue;
      parts.push(value);
      bytesRead += value.byteLength;
      if (bytesRead > maxBodyBytes) {
        truncated = true;
        await reader.cancel();
        break;
      }
    }
  } finally {
    reader.releaseLock();
  }
  const retained = Math.min(bytesRead, maxBodyBytes);
  const buf = new Uint8Array(retained);
  let offset = 0;
  for (const part of parts) {
    if (offset >= retained) break;
    const take = Math.min(part.byteLength, retained - offset);
    buf.set(part.subarray(0, take), offset);
    offset += take;
  }
  return { ...materializeBody(buf, truncated), bodyBytes: retained, bodyTruncated: truncated };
}

function buildBody(body: TransportBody): BodyInit | undefined {
  switch (body.kind) {
    case 'none':
      return undefined;
    case 'raw':
      return body.content;
    case 'urlencoded': {
      const params = new URLSearchParams();
      for (const f of body.fields) params.append(f.name, f.value);
      return params;
    }
    case 'multipart': {
      const form = new FormData();
      for (const part of body.parts) {
        if (part.kind === 'text') {
          form.append(part.name, part.value);
          continue;
        }
        const blob = new Blob([part.bytes], { type: part.mimeType });
        form.append(part.name, blob, part.filename);
      }
      return form;
    }
    default: {
      const _exhaustive: never = body;
      void _exhaustive;
      return undefined;
    }
  }
}

/**
 * Produce a user-actionable error string for the generic
 * `TypeError: Failed to fetch` Chromium returns for every non-TLS
 * network failure. The browser withholds the underlying OS error, so we
 * replace the content-free default with the likely causes.
 */
function classifyFetchFailure(url: string, err: unknown): { message: string; advice?: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  let hostname = '';
  let protocol = '';
  try {
    const parsed = new URL(url);
    hostname = parsed.hostname;
    protocol = parsed.protocol;
  } catch {
    return { message: `${rawMessage} — invalid URL "${url}"` };
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return { message: `Network offline — could not reach ${hostname}.` };
  }
  const looksLocal =
    /^(localhost|127\.)/.test(hostname) ||
    hostname === '::1' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.localhost') ||
    (!hostname.includes('.') && !hostname.includes(':'));
  if (looksLocal) {
    return {
      message: `Could not reach ${hostname} (${protocol.replace(':', '')}).`,
      advice: 'Is the service running? If it requires HTTPS, enter the full URL with https:// prefix.',
    };
  }
  return {
    message: `Could not reach ${hostname}. Possible causes: host not found (DNS), connection refused, TLS certificate error, or missing host permission.`,
    advice: 'Check the URL and retry.',
  };
}
