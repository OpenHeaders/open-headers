/**
 * executeOverTransport — the host-neutral wire layer: normalizes a
 * ResolvedRequest into a data-only TransportRequest, hands it to the
 * injected transport, and maps the response back with the byte cap.
 * Exercised with a fake transport that captures what it was handed.
 */

import { createHash, createHmac, generateKeyPairSync, verify as nodeVerify } from 'node:crypto';
import {
  buildHttpSignatureBase,
  type HawkCredentials,
  type JwtCredentials,
  type OAuth1Credentials,
  sha256Hex,
  signAwsSigV4,
  signEdgeGrid,
  signHawk,
  signOAuth1,
} from '@openheaders/core/auth-signing';
import type { RequestStreamEventWire } from '@openheaders/core/bridge';
import type { RequestBody } from '@openheaders/core/types';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { executeOverTransport } from '../../../src/live/request-exec/execute';
import type { ResolvedRequest } from '../../../src/live/request-exec/resolve-request';
import { stopActiveSend } from '../../../src/live/request-exec/send-stream';
import {
  type RequestTransport,
  TransportError,
  type TransportRequest,
  type TransportResponse,
  type TransportStreamObserver,
} from '../../../src/live/request-exec/transport';

const getFileBlobMock = vi.fn();
vi.mock('../../../src/entity/files-store', () => ({
  getFileBlob: (...args: unknown[]) => getFileBlobMock(...args),
}));

afterEach(() => {
  getFileBlobMock.mockReset();
});

function makeResolved(overrides: Partial<ResolvedRequest> = {}): ResolvedRequest {
  return {
    method: 'GET',
    url: 'https://api.openheaders.io/v1/ping',
    headers: [],
    body: { type: 'none' },
    credentialsMode: 'omit',
    ...overrides,
  };
}

/** A transport that records the request it was handed and returns a
 *  canned response (overridable). */
function captureTransport(response?: Partial<TransportResponse>): {
  transport: RequestTransport;
  sent: () => TransportRequest;
} {
  let captured: TransportRequest | undefined;
  const transport: RequestTransport = {
    async send(req) {
      captured = req;
      const body = response?.body ?? '{"ok":true}';
      const base: TransportResponse = {
        status: 200,
        statusText: 'OK',
        url: req.url,
        headers: [{ key: 'content-type', value: 'application/json' }],
        body,
        bodyTruncated: false,
        bodyBytes: new TextEncoder().encode(body).byteLength,
      };
      return { ...base, ...response };
    },
  };
  return {
    transport,
    sent: () => {
      if (!captured) throw new Error('transport.send was not called');
      return captured;
    },
  };
}

describe('executeOverTransport', () => {
  it('normalizes the URL scheme and passes method + headers through', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({ url: 'api.openheaders.io/v1/ping', method: 'POST', headers: [{ key: 'X-A', value: '1' }] }),
      transport,
    );
    expect(snap.error).toBeNull();
    expect(snap.status).toBe(200);
    expect(sent().url).toBe('https://api.openheaders.io/v1/ping');
    expect(sent().method).toBe('POST');
    expect(sent().headers).toEqual([{ key: 'X-A', value: '1' }]);
  });

  it('maps redirect + credentials policy', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved({ followRedirects: false, credentialsMode: 'include' }), transport);
    expect(sent().redirect).toBe('manual');
    expect(sent().credentials).toBe('include');
  });

  it('passes the SSL verification policy through to the transport', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved({ sslVerification: false }), transport);
    expect(sent().sslVerification).toBe(false);
  });

  it('marks a verification-off run on the snapshot — success and failure alike', async () => {
    const { transport } = captureTransport();
    const ok = await executeOverTransport(makeResolved({ sslVerification: false }), transport);
    expect(ok.sslVerificationDisabled).toBe(true);

    const failing: RequestTransport = {
      async send() {
        throw new TransportError('Connection refused by api.openheaders.io.');
      },
    };
    const failed = await executeOverTransport(makeResolved({ sslVerification: false }), failing);
    expect(failed.error).toBe('Connection refused by api.openheaders.io.');
    expect(failed.sslVerificationDisabled).toBe(true);
  });

  it('hands the trust anchors to the transport and stamps the per-scope counts on the snapshot', async () => {
    // The resolver composes the list from the workspace's roots followed
    // by the device's pins and records how many came from each scope —
    // the snapshot counts ride those counts, never the list's length.
    const roots = [
      '-----BEGIN CERTIFICATE-----\nA\n-----END CERTIFICATE-----\n',
      '-----BEGIN CERTIFICATE-----\nB\n-----END CERTIFICATE-----\n',
      '-----BEGIN CERTIFICATE-----\nPIN\n-----END CERTIFICATE-----\n',
    ];
    const anchors = { trustedRootsPem: roots, trustAnchorCounts: { workspace: 2, device: 1 } };
    const { transport, sent } = captureTransport();
    const ok = await executeOverTransport(makeResolved(anchors), transport);
    expect(sent().trustedRootsPem).toEqual(roots);
    expect(ok.trustedRootsApplied).toBe(2);
    expect(ok.deviceTrustApplied).toBe(1);

    const failing: RequestTransport = {
      async send() {
        throw new TransportError('Connection refused by api.openheaders.io.');
      },
    };
    const failed = await executeOverTransport(makeResolved(anchors), failing);
    expect(failed.trustedRootsApplied).toBe(2);
    expect(failed.deviceTrustApplied).toBe(1);

    // A scope that contributed nothing leaves its count off.
    const workspaceOnly = await executeOverTransport(
      makeResolved({ trustedRootsPem: roots.slice(0, 2), trustAnchorCounts: { workspace: 2, device: 0 } }),
      transport,
    );
    expect(workspaceOnly.trustedRootsApplied).toBe(2);
    expect(workspaceOnly.deviceTrustApplied).toBeUndefined();
  });

  it('counts the roots under verification-off too — the snapshot says what trust the dial ran with', async () => {
    const { transport } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        sslVerification: false,
        trustedRootsPem: ['-----BEGIN CERTIFICATE-----\nA\n-----END CERTIFICATE-----\n'],
        trustAnchorCounts: { workspace: 1, device: 0 },
      }),
      transport,
    );
    expect(snap.sslVerificationDisabled).toBe(true);
    expect(snap.trustedRootsApplied).toBe(1);
  });

  it("leaves the count off an empty list and off an HTTP/3 send (the helper's TLS stack has no seat)", async () => {
    const { transport } = captureTransport();
    const none = await executeOverTransport(makeResolved(), transport);
    expect(none.trustedRootsApplied).toBeUndefined();
    const empty = await executeOverTransport(makeResolved({ trustedRootsPem: [] }), transport);
    expect(empty.trustedRootsApplied).toBeUndefined();
    const h3 = await executeOverTransport(
      makeResolved({
        httpVersion: '3',
        trustedRootsPem: ['-----BEGIN CERTIFICATE-----\nA\n-----END CERTIFICATE-----\n'],
        trustAnchorCounts: { workspace: 1, device: 0 },
      }),
      transport,
    );
    expect(h3.trustedRootsApplied).toBeUndefined();
  });

  it('leaves a verified run unmarked', async () => {
    const { transport } = captureTransport();
    const snap = await executeOverTransport(makeResolved(), transport);
    expect(snap.sslVerificationDisabled).toBeUndefined();
    const explicit = await executeOverTransport(makeResolved({ sslVerification: true }), transport);
    expect(explicit.sslVerificationDisabled).toBeUndefined();
  });

  it('passes the TLS version window + cipher list through to the transport', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(
      makeResolved({ tlsMinVersion: '1.1', tlsMaxVersion: '1.2', tlsCipherSuites: 'TLS_AES_128_GCM_SHA256' }),
      transport,
    );
    expect(sent().tlsMinVersion).toBe('1.1');
    expect(sent().tlsMaxVersion).toBe('1.2');
    expect(sent().tlsCipherSuites).toBe('TLS_AES_128_GCM_SHA256');

    const bare = captureTransport();
    await executeOverTransport(makeResolved(), bare.transport);
    expect(bare.sent().tlsMinVersion).toBeUndefined();
    expect(bare.sent().tlsMaxVersion).toBeUndefined();
    expect(bare.sent().tlsCipherSuites).toBeUndefined();
  });

  it('passes httpVersion through to the transport without marking the snapshot', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(makeResolved({ httpVersion: '2' }), transport);
    expect(sent().httpVersion).toBe('2');
    // The version policy is not trust-relaxing — no snapshot marker;
    // the snapshot's httpVersion field carries only the WIRE's answer,
    // which this transport stub never reports.
    expect('httpVersion' in snap).toBe(false);

    const bare = captureTransport();
    await executeOverTransport(makeResolved(), bare.transport);
    expect(bare.sent().httpVersion).toBeUndefined();
  });

  it('surfaces the transport-reported negotiated protocol on the snapshot', async () => {
    const { transport } = captureTransport({ httpVersion: 'h2' });
    const snap = await executeOverTransport(makeResolved(), transport);
    expect(snap.httpVersion).toBe('h2');
  });

  it('passes resolveToAddress through to the transport without marking the snapshot', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(makeResolved({ resolveToAddress: '10.0.0.7' }), transport);
    expect(sent().resolveToAddress).toBe('10.0.0.7');
    // Pinning an address with cert verification intact is not
    // trust-relaxing — no snapshot marker of any kind.
    expect('resolveToAddress' in snap).toBe(false);

    const bare = captureTransport();
    await executeOverTransport(makeResolved(), bare.transport);
    expect(bare.sent().resolveToAddress).toBeUndefined();
  });

  it('passes the client-certificate seam fields through without marking the snapshot', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        clientCertificateRef: 'gateway-mtls',
        clientCertificatePem: 'CERT-PEM',
        clientCertificateKeyPem: 'KEY-PEM',
        clientCertificatePassphrase: 'pw',
      }),
      transport,
    );
    expect(sent().clientCertificateRef).toBe('gateway-mtls');
    expect(sent().clientCertificatePem).toBe('CERT-PEM');
    expect(sent().clientCertificateKeyPem).toBe('KEY-PEM');
    expect(sent().clientCertificatePassphrase).toBe('pw');
    // Presenting a client certificate does not weaken server
    // verification — not trust-relaxing, no snapshot marker.
    expect('clientCertificateRef' in snap).toBe(false);

    const bare = captureTransport();
    await executeOverTransport(makeResolved(), bare.transport);
    expect(bare.sent().clientCertificateRef).toBeUndefined();
    expect(bare.sent().clientCertificatePem).toBeUndefined();
  });

  it('passes the proxy seam fields through without marking the snapshot', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        proxyUrl: 'http://proxy.openheaders.io:3128',
        proxyCredentialRef: 'corp-proxy',
        proxyCredential: 'user:secret',
      }),
      transport,
    );
    expect(sent().proxyUrl).toBe('http://proxy.openheaders.io:3128');
    expect(sent().proxyCredentialRef).toBe('corp-proxy');
    expect(sent().proxyCredential).toBe('user:secret');
    // CONNECT tunneling keeps end-to-end TLS and verification runs
    // against the target — not trust-relaxing, no snapshot marker.
    expect('proxyUrl' in snap).toBe(false);

    const bare = captureTransport();
    await executeOverTransport(makeResolved(), bare.transport);
    expect(bare.sent().proxyUrl).toBeUndefined();
    expect(bare.sent().proxyCredentialRef).toBeUndefined();
    expect(bare.sent().proxyCredential).toBeUndefined();
  });

  it('passes unixSocketPath through without marking the snapshot', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({ unixSocketPath: '/var/run/openheaders/api.sock' }),
      transport,
    );
    expect(sent().unixSocketPath).toBe('/var/run/openheaders/api.sock');
    // No TLS relaxation — verification still runs against the URL's
    // hostname on an https-over-socket send. No snapshot marker.
    expect('unixSocketPath' in snap).toBe(false);

    const bare = captureTransport();
    await executeOverTransport(makeResolved(), bare.transport);
    expect(bare.sent().unixSocketPath).toBeUndefined();
  });

  it('passes cookieJarKey through and stamps the transport-reported jar activity', async () => {
    const { transport, sent } = captureTransport({
      cookieHeaderAttached: 'session=abc123',
      cookiesCaptured: ['session', 'theme'],
    });
    const snap = await executeOverTransport(makeResolved({ cookieJarKey: 'ws-a' }), transport);
    expect(sent().cookieJarKey).toBe('ws-a');
    // Attribution, not a trust marker: the snapshot records what the
    // jar did so the run stays reproducible after the jar changes.
    expect(snap.cookieHeaderAttached).toBe('session=abc123');
    expect(snap.cookiesCaptured).toEqual(['session', 'theme']);

    const bare = captureTransport();
    const quiet = await executeOverTransport(makeResolved(), bare.transport);
    expect(bare.sent().cookieJarKey).toBeUndefined();
    expect(quiet.cookieHeaderAttached).toBeUndefined();
    expect(quiet.cookiesCaptured).toBeUndefined();
  });

  it('marks a lowered-floor run on the snapshot — success and failure alike', async () => {
    const { transport } = captureTransport();
    const ok = await executeOverTransport(makeResolved({ tlsMinVersion: '1.0' }), transport);
    expect(ok.tlsFloorLowered).toBe(true);

    const failing: RequestTransport = {
      async send() {
        throw new TransportError('Connection refused by api.openheaders.io.');
      },
    };
    const failed = await executeOverTransport(makeResolved({ tlsMinVersion: '1.1' }), failing);
    expect(failed.error).toBe('Connection refused by api.openheaders.io.');
    expect(failed.tlsFloorLowered).toBe(true);
  });

  it('leaves a default-or-raised-floor run unmarked', async () => {
    const { transport } = captureTransport();
    const snap = await executeOverTransport(makeResolved(), transport);
    expect(snap.tlsFloorLowered).toBeUndefined();
    // Keeping or raising the floor is not trust-relaxing — no marker.
    const raised = await executeOverTransport(makeResolved({ tlsMinVersion: '1.3' }), transport);
    expect(raised.tlsFloorLowered).toBeUndefined();
    const kept = await executeOverTransport(makeResolved({ tlsMinVersion: '1.2' }), transport);
    expect(kept.tlsFloorLowered).toBeUndefined();
  });

  it('serializes a json body as raw content', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved({ body: { type: 'json', content: '{"a":1}' } }), transport);
    expect(sent().body).toEqual({ kind: 'raw', content: '{"a":1}' });
  });

  it('builds a graphql body into the {query,variables} wire shape', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(
      makeResolved({ body: { type: 'graphql', content: 'query{x}', graphqlVariables: '{"v":1}' } }),
      transport,
    );
    expect(sent().body).toEqual({ kind: 'raw', content: JSON.stringify({ query: 'query{x}', variables: { v: 1 } }) });
  });

  it('carries the graphql operation pick on the wire envelope', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(
      makeResolved({ body: { type: 'graphql', content: 'query A{x} query B{y}', operationName: 'B' } }),
      transport,
    );
    expect(sent().body).toEqual({
      kind: 'raw',
      content: JSON.stringify({ query: 'query A{x} query B{y}', operationName: 'B' }),
    });
  });

  it('omits invalid graphql variables rather than sending a malformed body', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(
      makeResolved({ body: { type: 'graphql', content: 'query{x}', graphqlVariables: 'not json' } }),
      transport,
    );
    expect(sent().body).toEqual({ kind: 'raw', content: JSON.stringify({ query: 'query{x}' }) });
  });

  it('builds urlencoded fields and skips disabled form rows', async () => {
    const { transport, sent } = captureTransport();
    const body: RequestBody = {
      type: 'form',
      formParts: [
        { uid: 'f1', key: 'a', value: '1' },
        { uid: 'f2', key: 'skip', value: 'x', enabled: false },
        { uid: 'f3', key: 'b', value: '2' },
      ],
    };
    await executeOverTransport(makeResolved({ method: 'POST', body }), transport);
    expect(sent().body).toEqual({
      kind: 'urlencoded',
      fields: [
        { name: 'a', value: '1' },
        { name: 'b', value: '2' },
      ],
    });
  });

  it('strips a user-set multipart Content-Type so the host sets the boundary', async () => {
    const { transport, sent } = captureTransport();
    const body: RequestBody = {
      type: 'multipart',
      multipartParts: [{ kind: 'text', uid: 'p1', name: 'field', value: 'v' }],
    };
    await executeOverTransport(
      makeResolved({
        method: 'POST',
        body,
        headers: [
          { key: 'Content-Type', value: 'multipart/form-data; boundary=xxx' },
          { key: 'X-Keep', value: 'yes' },
        ],
      }),
      transport,
    );
    expect(sent().headers).toEqual([{ key: 'X-Keep', value: 'yes' }]);
    expect(sent().body).toEqual({ kind: 'multipart', parts: [{ kind: 'text', name: 'field', value: 'v' }] });
  });

  it('reads file-part bytes from the blob store for multipart file parts', async () => {
    getFileBlobMock.mockResolvedValue(new Blob([new Uint8Array([1, 2, 3])], { type: 'application/pdf' }));
    const { transport, sent } = captureTransport();
    const body: RequestBody = {
      type: 'multipart',
      multipartParts: [
        {
          kind: 'file',
          uid: 'p1',
          name: 'upload',
          fileRefs: [{ fileId: 'file-1', hash: 'h1', size: 3, filename: 'doc.pdf', mimeType: 'application/pdf' }],
        },
      ],
    };
    await executeOverTransport(makeResolved({ method: 'POST', body }), transport);
    const part = sent().body;
    expect(part.kind).toBe('multipart');
    if (part.kind !== 'multipart') throw new Error('expected multipart');
    expect(part.parts).toHaveLength(1);
    const filePart = part.parts[0];
    expect(filePart.kind).toBe('file');
    if (filePart.kind !== 'file') throw new Error('expected file part');
    expect(filePart.filename).toBe('doc.pdf');
    expect(filePart.mimeType).toBe('application/pdf');
    expect([...filePart.bytes]).toEqual([1, 2, 3]);
  });

  it('forwards its byte cap to the transport so the read is streamed + bounded', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved(), transport);
    expect(sent().maxBodyBytes).toBe(2 * 1024 * 1024);
  });

  it('lets a per-request maxResponseBytes override the default byte cap', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved({ maxResponseBytes: 4096 }), transport);
    expect(sent().maxBodyBytes).toBe(4096);
  });

  it("maps the request's own timeoutMs into the transport request", async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved({ timeoutMs: 15000 }), transport);
    expect(sent().timeoutMs).toBe(15000);
  });

  it('prefers the step-level timeout option over the request value', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved({ timeoutMs: 15000 }), transport, { timeoutMs: 5000 });
    expect(sent().timeoutMs).toBe(5000);
  });

  it('leaves the transport timeout unset when neither request nor step set one', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved(), transport);
    expect(sent().timeoutMs).toBeUndefined();
  });

  it('maps the redirect-policy trio into the transport request', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(
      makeResolved({ maxRedirects: 5, followOriginalHttpMethod: true, followAuthorizationHeader: true }),
      transport,
    );
    expect(sent().maxRedirects).toBe(5);
    expect(sent().followOriginalHttpMethod).toBe(true);
    expect(sent().followAuthorizationHeader).toBe(true);

    const bare = captureTransport();
    await executeOverTransport(makeResolved(), bare.transport);
    expect(bare.sent().maxRedirects).toBeUndefined();
    expect(bare.sent().followOriginalHttpMethod).toBeUndefined();
    expect(bare.sent().followAuthorizationHeader).toBeUndefined();
  });

  it('stamps authorizationForwarded only when the transport reports an actual re-send', async () => {
    const forwarded = captureTransport({ authorizationForwarded: true });
    const marked = await executeOverTransport(makeResolved({ followAuthorizationHeader: true }), forwarded.transport);
    expect(marked.authorizationForwarded).toBe(true);

    // Knob on but the chain never crossed origin — the transport reports
    // nothing, so the snapshot carries no marker.
    const quiet = captureTransport();
    const unmarked = await executeOverTransport(makeResolved({ followAuthorizationHeader: true }), quiet.transport);
    expect(unmarked.authorizationForwarded).toBeUndefined();
  });

  it('surfaces transport-reported trailers verbatim, omitted when none arrived', async () => {
    // gRPC's status channel — only hosts whose network stack exposes
    // trailers report them; the snapshot records what arrived.
    const withTrailers = captureTransport({
      trailers: [
        { key: 'grpc-status', value: '0' },
        { key: 'grpc-message', value: 'OK' },
      ],
    });
    const marked = await executeOverTransport(makeResolved(), withTrailers.transport);
    expect(marked.trailers).toEqual([
      { key: 'grpc-status', value: '0' },
      { key: 'grpc-message', value: 'OK' },
    ]);

    const quiet = captureTransport();
    const unmarked = await executeOverTransport(makeResolved(), quiet.transport);
    expect(unmarked.trailers).toBeUndefined();
  });

  it('surfaces the transport-reported redirect chain verbatim, omitted when none was followed', async () => {
    // Per-hop attribution only a transport owning its redirect
    // follower can record — the snapshot carries what the send did.
    const hop = {
      url: 'https://api.openheaders.io/v1/ping',
      method: 'POST',
      status: 303,
      statusText: 'See Other',
      location: '/v1/status',
      methodChangedTo: 'GET',
    };
    const withChain = captureTransport({ redirectChain: [hop] });
    const marked = await executeOverTransport(makeResolved({ method: 'POST' }), withChain.transport);
    expect(marked.redirectChain).toEqual([hop]);

    const quiet = captureTransport();
    const unmarked = await executeOverTransport(makeResolved(), quiet.transport);
    expect(unmarked.redirectChain).toBeUndefined();
  });

  it('surfaces the transport-reported phase timings verbatim, omitted when the host has none', async () => {
    const withMarks = captureTransport({ phaseTimings: { redirectMs: 12.5, waitingMs: 88.1, downloadMs: 5 } });
    const marked = await executeOverTransport(makeResolved(), withMarks.transport);
    expect(marked.phaseTimings).toEqual({ redirectMs: 12.5, waitingMs: 88.1, downloadMs: 5 });

    const quiet = captureTransport();
    const unmarked = await executeOverTransport(makeResolved(), quiet.transport);
    expect(unmarked.phaseTimings).toBeUndefined();
  });

  it('surfaces the transport-reported network facts verbatim, omitted when the host has none', async () => {
    const facts = {
      httpVersion: 'h2',
      localAddress: '192.168.1.20',
      localPort: 52344,
      remoteAddress: '203.0.113.7',
      remotePort: 443,
    };
    const withFacts = captureTransport({ network: facts });
    const marked = await executeOverTransport(makeResolved(), withFacts.transport);
    expect(marked.network).toEqual(facts);

    const quiet = captureTransport();
    const unmarked = await executeOverTransport(makeResolved(), quiet.transport);
    expect(unmarked.network).toBeUndefined();
  });

  it('opts interactive sends into the transport network capture; buffered sends stay pooled', async () => {
    const interactive = captureTransport();
    await executeOverTransport(makeResolved(), interactive.transport, {
      stream: { sendId: 'send-cap', emitFrame: () => undefined },
    });
    expect(interactive.sent().captureNetwork).toBe(true);

    const buffered = captureTransport();
    await executeOverTransport(makeResolved(), buffered.transport);
    expect(buffered.sent().captureNetwork).toBeUndefined();
  });

  it('stamps the wire bytes this executor serialized for the request', async () => {
    const { transport } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        method: 'POST',
        headers: [{ key: 'X-A', value: '1' }],
        body: { type: 'json', content: '{"q":"books"}' } as RequestBody,
      }),
      transport,
    );
    // Raw bodies auto-stamp a Content-Type header alongside the user
    // rows — count what actually went on the seam.
    const sentHeaders = snap.requestSize;
    expect(sentHeaders).toBeDefined();
    expect(sentHeaders?.bodyBytes).toBe('{"q":"books"}'.length);
    expect(sentHeaders?.headersBytes).toBeGreaterThanOrEqual('X-A: 1\r\n'.length);
    expect(sentHeaders?.bodyApproximate).toBeUndefined();
  });

  it('flags a multipart request body size as approximate (boundary unobservable)', async () => {
    const { transport } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        method: 'POST',
        body: {
          type: 'multipart',
          multipartParts: [{ kind: 'text', name: 'note', value: 'hello', enabled: true }],
        } as RequestBody,
      }),
      transport,
    );
    expect(snap.requestSize?.bodyApproximate).toBe(true);
    expect(snap.requestSize?.bodyBytes).toBe('hello'.length);
  });

  it('surfaces the transport-reported truncation + byte count verbatim (no re-slice)', async () => {
    // Capping moved into the transport (only it can stream + abort the
    // read); execute passes the already-capped result straight through.
    const { transport } = captureTransport({
      body: 'capped-prefix',
      bodyTruncated: true,
      bodyBytes: 2 * 1024 * 1024,
    });
    const snap = await executeOverTransport(makeResolved(), transport);
    expect(snap.bodyTruncated).toBe(true);
    expect(snap.bodyBytes).toBe(2 * 1024 * 1024);
    expect(snap.body).toBe('capped-prefix');
  });

  it('stamps the cap in force on a truncated snapshot — default and per-request alike', async () => {
    const truncated = { body: 'capped', bodyTruncated: true, bodyBytes: 4096 };
    const viaDefault = captureTransport(truncated);
    const snapDefault = await executeOverTransport(makeResolved(), viaDefault.transport);
    expect(snapDefault.bodyCapBytes).toBe(2 * 1024 * 1024);

    const viaKnob = captureTransport(truncated);
    const snapKnob = await executeOverTransport(makeResolved({ maxResponseBytes: 4096 }), viaKnob.transport);
    expect(snapKnob.bodyCapBytes).toBe(4096);

    const { transport } = captureTransport();
    const untruncated = await executeOverTransport(makeResolved(), transport);
    expect(untruncated.bodyCapBytes).toBeUndefined();
  });

  it('surfaces a TransportError as a structured error snapshot', async () => {
    const transport: RequestTransport = {
      async send() {
        throw new TransportError('Connection refused by api.openheaders.io.');
      },
    };
    const snap = await executeOverTransport(makeResolved(), transport);
    expect(snap.status).toBe(0);
    expect(snap.error).toBe('Connection refused by api.openheaders.io.');
  });

  it('rejects an empty URL before touching the transport', async () => {
    const send = vi.fn();
    const snap = await executeOverTransport(makeResolved({ url: '   ' }), { send });
    expect(snap.error).toBe('URL is empty');
    expect(send).not.toHaveBeenCalled();
  });

  it('rejects a URL with no host', async () => {
    const send = vi.fn();
    const snap = await executeOverTransport(makeResolved({ url: 'http://' }), { send });
    expect(snap.error).toMatch(/Invalid URL/);
    expect(send).not.toHaveBeenCalled();
  });

  it('does NOT throw on a 4xx/5xx — extractors may read error bodies', async () => {
    const { transport } = captureTransport({ status: 500, statusText: 'Server Error', body: 'boom' });
    const snap = await executeOverTransport(makeResolved(), transport);
    expect(snap.error).toBeNull();
    expect(snap.status).toBe(500);
    expect(snap.body).toBe('boom');
  });
});

describe('executeOverTransport — ASAP minting', () => {
  it('mints a bearer JWT with the composed claims and a fresh jti, replacing a user Authorization row', async () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        asap: {
          algorithm: 'ES256',
          issuer: 'openheaders/service',
          audience: 'api.openheaders.io',
          keyId: 'openheaders/service/key-1',
          privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
          expiresInSeconds: 600,
        },
        headers: [{ key: 'Authorization', value: 'Bearer stale-user-token' }],
      }),
      transport,
    );
    expect(snap.error).toBeNull();
    const auth = sent().headers.filter((h) => h.key.toLowerCase() === 'authorization');
    expect(auth).toHaveLength(1);
    const jwt = (auth[0]?.value ?? '').replace(/^Bearer /, '');
    const [h, p, sig] = jwt.split('.');
    const header = JSON.parse(Buffer.from(h ?? '', 'base64url').toString('utf8'));
    const claims = JSON.parse(Buffer.from(p ?? '', 'base64url').toString('utf8'));
    expect(header).toEqual({ typ: 'JWT', kid: 'openheaders/service/key-1', alg: 'ES256' });
    expect(claims).toMatchObject({ iss: 'openheaders/service', sub: 'openheaders/service', aud: 'api.openheaders.io' });
    expect(claims.exp - claims.iat).toBe(600);
    expect(claims.jti).toMatch(/^[0-9a-f-]{36}$/);
    expect(
      nodeVerify(
        'sha256',
        Buffer.from(`${h}.${p}`),
        { key: publicKey, dsaEncoding: 'ieee-p1363' },
        Buffer.from(sig ?? '', 'base64url'),
      ),
    ).toBe(true);
  });
});

describe('executeOverTransport — EdgeGrid signing', () => {
  const credentials = {
    clientToken: 'akab-client-token-xxx-xxxxxxxxxxxxxxxx',
    accessToken: 'akab-access-token-xxx-xxxxxxxxxxxxxxxx',
    clientSecret: 'xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx=',
    headersToSign: 'X-Test1',
  };

  it('signs the final wire shape, folds the listed header, and replaces a user Authorization row', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        method: 'POST',
        url: 'https://akaa-openheaders.luna.akamaiapis.net/papi/v1/contracts?limit=5',
        edgegrid: credentials,
        headers: [
          { key: 'Authorization', value: 'Bearer stale-user-token' },
          { key: 'X-Test1', value: '  test-simple-header  ' },
        ],
        body: { type: 'json', content: '{"ok":true}' },
      }),
      transport,
    );
    expect(snap.error).toBeNull();
    const auth = sent().headers.filter((h) => h.key.toLowerCase() === 'authorization');
    expect(auth).toHaveLength(1);
    const value = auth[0]?.value ?? '';
    expect(value).toMatch(
      /^EG1-HMAC-SHA256 client_token=akab-client-token-xxx-xxxxxxxxxxxxxxxx;access_token=akab-access-token-xxx-xxxxxxxxxxxxxxxx;timestamp=\d{8}T\d{2}:\d{2}:\d{2}\+0000;nonce=[0-9a-f-]{36};signature=[A-Za-z0-9+/]+=*$/,
    );
    // Re-sign the shipped shape at the header's own timestamp + nonce:
    // an independent signer call over the same bytes must agree.
    const timestamp = value.match(/timestamp=([^;]+);/)?.[1] ?? '';
    const nonce = value.match(/nonce=([^;]+);/)?.[1] ?? '';
    const [expected] = await signEdgeGrid(credentials, {
      method: 'POST',
      url: sent().url,
      headers: sent().headers,
      body: '{"ok":true}',
      timestamp,
      nonce,
    });
    expect(value).toBe(expected?.value);
  });

  it('a multipart POST is the send error — the scheme has no unsigned marker', async () => {
    const { transport } = captureTransport();
    const body: RequestBody = {
      type: 'multipart',
      multipartParts: [{ uid: 'mpart001', kind: 'text', name: 'a', value: 'b' }],
    };
    const snap = await executeOverTransport(
      makeResolved({ method: 'POST', edgegrid: credentials, body, headers: [] }),
      transport,
    );
    expect(snap.error).toBe('EdgeGrid signing failed: a multipart body cannot be content-hashed');
  });
});

describe('executeOverTransport — AWS SigV4 signing', () => {
  const credentials = {
    accessKeyId: 'AKIDEXAMPLE',
    secretAccessKey: 'wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY',
    service: 'execute-api',
    region: 'us-east-1',
  };

  function amzDateToDate(amzDate: string): Date {
    return new Date(
      `${amzDate.slice(0, 4)}-${amzDate.slice(4, 6)}-${amzDate.slice(6, 8)}T` +
        `${amzDate.slice(9, 11)}:${amzDate.slice(11, 13)}:${amzDate.slice(13, 15)}Z`,
    );
  }

  it('signs the final wire shape and replaces a user Authorization header', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        awsSigV4: credentials,
        headers: [{ key: 'Authorization', value: 'Bearer stale-user-token' }],
      }),
      transport,
    );
    expect(snap.error).toBeNull();
    const headers = new Map(sent().headers.map((h) => [h.key.toLowerCase(), h.value]));
    const amzDate = headers.get('x-amz-date');
    expect(amzDate).toMatch(/^\d{8}T\d{6}Z$/);
    const auth = headers.get('authorization') ?? '';
    expect(auth).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\//);
    expect(auth).toContain('/us-east-1/execute-api/aws4_request');
    expect(auth).toContain('SignedHeaders=host;x-amz-date');
    expect(auth).not.toContain('stale-user-token');
    expect(sent().headers.filter((h) => h.key.toLowerCase() === 'authorization')).toHaveLength(1);

    // The signature must equal an independent signer call over the same
    // wire shape at the timestamp the send stamped.
    const expected = await signAwsSigV4(credentials, {
      method: 'GET',
      url: sent().url,
      headers: [],
      payloadHash: await sha256Hex(''),
      now: amzDateToDate(amzDate ?? ''),
    });
    expect(auth).toBe(expected.headers.find((h) => h.key === 'Authorization')?.value);
  });

  it('hashes the urlencoded payload exactly as the transport serializes it', async () => {
    const { transport, sent } = captureTransport();
    const body: RequestBody = {
      type: 'form',
      formParts: [{ uid: 'ffield01', key: 'grant type', value: 'client&credentials' }],
    };
    await executeOverTransport(makeResolved({ method: 'POST', awsSigV4: credentials, body, headers: [] }), transport);
    const headers = new Map(sent().headers.map((h) => [h.key.toLowerCase(), h.value]));
    const amzDate = headers.get('x-amz-date') ?? '';
    const wireBytes = new URLSearchParams([['grant type', 'client&credentials']]).toString();
    const expected = await signAwsSigV4(credentials, {
      method: 'POST',
      url: sent().url,
      headers: [],
      payloadHash: await sha256Hex(wireBytes),
      now: amzDateToDate(amzDate),
    });
    expect(headers.get('authorization')).toBe(expected.headers.find((h) => h.key === 'Authorization')?.value);
  });

  it('query mode rewrites the URL with the X-Amz-* parameters and sets no headers', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        url: 'https://abc123.execute-api.us-east-1.amazonaws.com/prod/items?limit=5',
        awsSigV4: { ...credentials, service: '', region: '', addTo: 'query' },
        headers: [],
      }),
      transport,
    );
    expect(snap.error).toBeNull();
    const headers = new Map(sent().headers.map((h) => [h.key.toLowerCase(), h.value]));
    expect(headers.has('authorization')).toBe(false);
    expect(headers.has('x-amz-date')).toBe(false);
    const url = new URL(sent().url);
    expect(url.searchParams.get('limit')).toBe('5');
    expect(url.searchParams.get('X-Amz-Algorithm')).toBe('AWS4-HMAC-SHA256');
    // The scope derived from the host — both fields were blank.
    expect(url.searchParams.get('X-Amz-Credential')).toMatch(
      /^AKIDEXAMPLE\/\d{8}\/us-east-1\/execute-api\/aws4_request$/,
    );
    expect(url.searchParams.get('X-Amz-SignedHeaders')).toBe('host');
    expect(sent().url.split('&').at(-1)).toMatch(/^X-Amz-Signature=[0-9a-f]{64}$/);
    const expected = await signAwsSigV4(
      { ...credentials, addTo: 'query' },
      {
        method: 'GET',
        url: 'https://abc123.execute-api.us-east-1.amazonaws.com/prod/items?limit=5',
        headers: [],
        payloadHash: await sha256Hex(''),
        now: amzDateToDate(url.searchParams.get('X-Amz-Date') ?? ''),
      },
    );
    expect(sent().url).toBe(expected.url);
  });

  it('a blank service on a foreign host is the send error', async () => {
    const { transport } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({ awsSigV4: { ...credentials, service: '', region: '' }, headers: [] }),
      transport,
    );
    expect(snap.error).toMatch(/^AWS SigV4 signing failed: no service name set/);
  });

  it('signs multipart bodies as UNSIGNED-PAYLOAD with the s3 content header', async () => {
    const { transport, sent } = captureTransport();
    const body: RequestBody = {
      type: 'multipart',
      multipartParts: [{ kind: 'text', uid: 'mpart001', name: 'label', value: 'report' }],
    };
    await executeOverTransport(
      makeResolved({ method: 'POST', awsSigV4: { ...credentials, service: 's3' }, body }),
      transport,
    );
    const headers = new Map(sent().headers.map((h) => [h.key.toLowerCase(), h.value]));
    expect(headers.get('x-amz-content-sha256')).toBe('UNSIGNED-PAYLOAD');
    expect(headers.get('authorization')).toContain('x-amz-content-sha256');
  });

  it('signs + ships the session token for temporary credentials', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(
      makeResolved({ awsSigV4: { ...credentials, sessionToken: 'FQoGZXIvYXdzEXAMPLE' } }),
      transport,
    );
    const headers = new Map(sent().headers.map((h) => [h.key.toLowerCase(), h.value]));
    expect(headers.get('x-amz-security-token')).toBe('FQoGZXIvYXdzEXAMPLE');
    expect(headers.get('authorization')).toContain('x-amz-security-token');
  });

  it('leaves unsigned requests untouched', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved({ headers: [{ key: 'X-A', value: '1' }] }), transport);
    expect(sent().headers).toEqual([{ key: 'X-A', value: '1' }]);
  });
});

describe('executeOverTransport — OAuth1 signing', () => {
  const credentials: OAuth1Credentials = {
    consumerKey: 'ck_openheaders',
    consumerSecret: 'cs_openheaders',
    token: 'tok_openheaders',
    tokenSecret: 'ts_openheaders',
    signatureMethod: 'HMAC-SHA1',
    paramsLocation: 'header',
  };

  function oauthHeaderParams(authorization: string): Map<string, string> {
    const out = new Map<string, string>();
    for (const part of authorization.slice('OAuth '.length).split(', ')) {
      const eq = part.indexOf('=');
      out.set(part.slice(0, eq), decodeURIComponent(part.slice(eq + 1).replace(/^"|"$/g, '')));
    }
    return out;
  }

  it('signs the final wire shape and replaces a user Authorization header', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        url: 'https://api.openheaders.io/v1/items?page=2',
        oauth1: credentials,
        headers: [{ key: 'Authorization', value: 'Bearer stale-user-token' }],
      }),
      transport,
    );
    expect(snap.error).toBeNull();
    const rows = sent().headers.filter((h) => h.key.toLowerCase() === 'authorization');
    expect(rows).toHaveLength(1);
    expect(rows[0].value.startsWith('OAuth ')).toBe(true);
    expect(rows[0].value).not.toContain('stale-user-token');
    const params = oauthHeaderParams(rows[0].value);
    expect(params.get('oauth_consumer_key')).toBe('ck_openheaders');
    expect(params.get('oauth_token')).toBe('tok_openheaders');

    // The signature must equal an independent signer call over the same
    // wire shape at the nonce + timestamp the send stamped.
    const expected = await signOAuth1(credentials, {
      method: 'GET',
      url: sent().url,
      timestampSec: Number(params.get('oauth_timestamp')),
      nonce: params.get('oauth_nonce') ?? '',
    });
    expect(rows[0].value).toBe(expected.headers[0].value);
  });

  it('folds the urlencoded body fields into the signature', async () => {
    const { transport, sent } = captureTransport();
    const body: RequestBody = {
      type: 'form',
      formParts: [{ uid: 'ffield01', key: 'status', value: 'openheaders release' }],
    };
    await executeOverTransport(makeResolved({ method: 'POST', oauth1: credentials, body, headers: [] }), transport);
    const auth = sent().headers.find((h) => h.key.toLowerCase() === 'authorization')?.value ?? '';
    const params = oauthHeaderParams(auth);
    const expected = await signOAuth1(credentials, {
      method: 'POST',
      url: sent().url,
      bodyParams: [{ name: 'status', value: 'openheaders release' }],
      timestampSec: Number(params.get('oauth_timestamp')),
      nonce: params.get('oauth_nonce') ?? '',
    });
    expect(auth).toBe(expected.headers[0].value);
  });

  it('appends the oauth_* params to the URL in query mode', async () => {
    const { transport, sent } = captureTransport();
    const creds: OAuth1Credentials = { ...credentials, paramsLocation: 'query' };
    await executeOverTransport(
      makeResolved({ url: 'https://api.openheaders.io/v1/items?page=2', oauth1: creds }),
      transport,
    );
    const url = new URL(sent().url);
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('oauth_consumer_key')).toBe('ck_openheaders');
    expect(url.searchParams.get('oauth_signature')).toBeTruthy();
    expect(sent().headers.some((h) => h.key.toLowerCase() === 'authorization')).toBe(false);
  });
});

describe('executeOverTransport — Hawk signing', () => {
  const credentials: HawkCredentials = { authId: 'oh-hawk-id', authKey: 'oh-hawk-key', algorithm: 'sha256' };

  function hawkAttributes(authorization: string): Map<string, string> {
    const out = new Map<string, string>();
    for (const match of authorization.slice('Hawk '.length).matchAll(/(\w+)="((?:[^"\\]|\\.)*)"/g)) {
      out.set(match[1], match[2].replace(/\\(.)/g, '$1'));
    }
    return out;
  }

  it('signs the final wire shape and replaces a user Authorization header', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        url: 'https://api.openheaders.io/v1/items?page=2',
        hawk: credentials,
        headers: [{ key: 'Authorization', value: 'Bearer stale-user-token' }],
      }),
      transport,
    );
    expect(snap.error).toBeNull();
    const rows = sent().headers.filter((h) => h.key.toLowerCase() === 'authorization');
    expect(rows).toHaveLength(1);
    expect(rows[0].value.startsWith('Hawk ')).toBe(true);
    expect(rows[0].value).not.toContain('stale-user-token');
    const attrs = hawkAttributes(rows[0].value);
    expect(attrs.get('id')).toBe('oh-hawk-id');
    expect(attrs.has('hash')).toBe(false);

    // The MAC must equal an independent signer call over the same wire
    // shape at the nonce + timestamp the send stamped.
    const [expected] = await signHawk(credentials, {
      method: 'GET',
      url: sent().url,
      timestampSec: Number(attrs.get('ts')),
      nonce: attrs.get('nonce') ?? '',
    });
    expect(rows[0].value).toBe(expected.value);
  });

  it('hashes the wire payload when the config opts in', async () => {
    const { transport, sent } = captureTransport();
    const body: RequestBody = { type: 'json', content: '{"a":1}' };
    await executeOverTransport(
      makeResolved({
        method: 'POST',
        hawk: { ...credentials, includePayloadHash: true },
        body,
        headers: [{ key: 'Content-Type', value: 'application/json' }],
      }),
      transport,
    );
    const auth = sent().headers.find((h) => h.key.toLowerCase() === 'authorization')?.value ?? '';
    const attrs = hawkAttributes(auth);
    const [expected] = await signHawk(credentials, {
      method: 'POST',
      url: sent().url,
      payload: { text: '{"a":1}', contentType: 'application/json' },
      timestampSec: Number(attrs.get('ts')),
      nonce: attrs.get('nonce') ?? '',
    });
    expect(attrs.has('hash')).toBe(true);
    expect(auth).toBe(expected.value);
  });

  it('signs without a hash when the opt-in is absent or the send is bodyless', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved({ hawk: { ...credentials, includePayloadHash: true } }), transport);
    const auth = sent().headers.find((h) => h.key.toLowerCase() === 'authorization')?.value ?? '';
    expect(hawkAttributes(auth).has('hash')).toBe(false);
  });
});

describe('executeOverTransport — JWT Bearer minting', () => {
  const credentials: JwtCredentials = {
    algorithm: 'HS256',
    secret: 'oh-jwt-secret',
    privateKey: '',
    payload: '{"iss":"openheaders"}',
    addTo: 'header',
  };

  it('mints at the wire, replaces a user Authorization header, and verifies under node HMAC', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        jwt: { ...credentials, expiresInSeconds: 600 },
        headers: [{ key: 'Authorization', value: 'Bearer stale-user-token' }],
      }),
      transport,
    );
    expect(snap.error).toBeNull();
    const rows = sent().headers.filter((h) => h.key.toLowerCase() === 'authorization');
    expect(rows).toHaveLength(1);
    expect(rows[0].value.startsWith('Bearer eyJ')).toBe(true);
    const token = rows[0].value.slice('Bearer '.length);
    const [head, body, signature] = token.split('.');
    const expected = createHmac('sha256', 'oh-jwt-secret').update(`${head}.${body}`).digest('base64url');
    expect(signature).toBe(expected);
    const claims = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    expect(claims.iss).toBe('openheaders');
    expect(claims.exp - claims.iat).toBe(600);
  });

  it('appends the token query param in query mode', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(
      makeResolved({ url: 'https://api.openheaders.io/v1/items?page=2', jwt: { ...credentials, addTo: 'query' } }),
      transport,
    );
    const url = new URL(sent().url);
    expect(url.searchParams.get('page')).toBe('2');
    expect(url.searchParams.get('token')?.split('.')).toHaveLength(3);
    expect(sent().headers.some((h) => h.key.toLowerCase() === 'authorization')).toBe(false);
  });

  it('surfaces a malformed payload as an error snapshot, never a garbage token', async () => {
    const { transport } = captureTransport();
    const snap = await executeOverTransport(makeResolved({ jwt: { ...credentials, payload: '{nope' } }), transport);
    expect(snap.error).toContain('JWT Bearer signing failed');
    expect(snap.error).toContain('JWT payload is not valid JSON');
  });
});

describe('executeOverTransport — HTTP Message Signature signing', () => {
  const pair = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const credentials = {
    algorithm: 'ecdsa-p256-sha256' as const,
    privateKey: pair.privateKey.export({ type: 'pkcs8', format: 'pem' }).toString(),
    secret: '',
    keyId: 'oh-key-1',
    components: '@method @target-uri content-type content-digest',
    contentDigest: 'sha-256' as const,
    expiresInSeconds: 300,
  };

  it('signs the final wire shape, mints Content-Digest over the body, replaces stale user rows, verifies under the public key', async () => {
    const { transport, sent } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({
        method: 'POST',
        url: 'https://api.openheaders.io/v1/items?limit=5',
        httpSignature: credentials,
        headers: [
          { key: 'Content-Type', value: 'application/json' },
          { key: 'Signature', value: 'sig1=:c3RhbGU=:' },
        ],
        body: { type: 'json', content: '{"ok":true}' },
      }),
      transport,
    );
    expect(snap.error).toBeNull();
    const shipped = sent().headers;
    const one = (name: string) => shipped.filter((h) => h.key.toLowerCase() === name);
    expect(one('signature')).toHaveLength(1);
    expect(one('signature-input')).toHaveLength(1);
    expect(one('content-digest')[0]?.value).toBe(
      `sha-256=:${createHash('sha256').update('{"ok":true}').digest('base64')}:`,
    );
    const input = one('signature-input')[0]?.value ?? '';
    expect(input).toMatch(
      /^sig1=\("@method" "@target-uri" "content-type" "content-digest"\);created=\d+;expires=\d+;keyid="oh-key-1"$/,
    );
    const created = Number(input.match(/created=(\d+)/)?.[1]);
    expect(Number(input.match(/expires=(\d+)/)?.[1])).toBe(created + 300);
    // Rebuild the base from the SHIPPED shape at the header's own
    // created instant and verify the shipped signature under the key.
    const { base } = await buildHttpSignatureBase(
      { ...credentials, contentDigest: undefined },
      { method: 'POST', url: sent().url, headers: shipped, timestampSec: created, nonce: '' },
    );
    const signature = Buffer.from((one('signature')[0]?.value ?? '').slice('sig1=:'.length, -1), 'base64');
    expect(signature).toHaveLength(64);
    expect(nodeVerify('sha256', Buffer.from(base), { key: pair.publicKey, dsaEncoding: 'ieee-p1363' }, signature)).toBe(
      true,
    );
  });

  it('a covered header the request does not carry is the send error naming it', async () => {
    const { transport } = captureTransport();
    const snap = await executeOverTransport(
      makeResolved({ httpSignature: { ...credentials, components: '@method date' }, headers: [] }),
      transport,
    );
    expect(snap.error).toBe('HTTP Message Signature signing failed: the request carries no "date" header to cover');
  });

  it('a multipart body under the digest setting is the send error; without the digest it signs', async () => {
    const { transport, sent } = captureTransport();
    const body: RequestBody = {
      type: 'multipart',
      multipartParts: [{ uid: 'mpart001', kind: 'text', name: 'a', value: 'b' }],
    };
    const refused = await executeOverTransport(
      makeResolved({ method: 'POST', httpSignature: credentials, body, headers: [] }),
      transport,
    );
    expect(refused.error).toBe('HTTP Message Signature signing failed: a multipart body cannot be content-digested');
    const signed = await executeOverTransport(
      makeResolved({
        method: 'POST',
        httpSignature: { ...credentials, components: '@method @path', contentDigest: undefined },
        body,
        headers: [],
      }),
      transport,
    );
    expect(signed.error).toBeNull();
    expect(sent().headers.some((h) => h.key === 'Signature')).toBe(true);
    expect(sent().headers.some((h) => h.key === 'Content-Digest')).toBe(false);
  });
});

describe('executeOverTransport — digest carry', () => {
  it('forwards digest credentials onto the transport seam untouched', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved({ digest: { username: 'cam-admin', password: 'pw' } }), transport);
    expect(sent().digestAuth).toEqual({ username: 'cam-admin', password: 'pw' });
  });

  it('leaves digestAuth absent when the request carries no digest config', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved(), transport);
    expect('digestAuth' in sent()).toBe(false);
  });
});

describe('executeOverTransport — DPoP carry', () => {
  it('forwards the proof material onto the transport seam untouched — the transport mints per hop', async () => {
    const { transport, sent } = captureTransport();
    const dpop = {
      key: {
        algorithm: 'ES256' as const,
        privateKeyPkcs8: 'MIG…',
        publicJwk: { kty: 'EC' as const, crv: 'P-256', x: 'x', y: 'y' },
        jkt: 'thumb',
      },
      accessToken: 'at-bound',
    };
    await executeOverTransport(makeResolved({ dpop }), transport);
    expect(sent().dpop).toEqual(dpop);
  });

  it('leaves dpop absent when the request carries no bound bundle', async () => {
    const { transport, sent } = captureTransport();
    await executeOverTransport(makeResolved(), transport);
    expect('dpop' in sent()).toBe(false);
  });
});

function baseResponse(url: string, body: string, extra?: Partial<TransportResponse>): TransportResponse {
  return {
    status: 200,
    statusText: 'OK',
    url,
    headers: [{ key: 'content-type', value: 'text/event-stream' }],
    body,
    bodyTruncated: false,
    bodyBytes: new TextEncoder().encode(body).byteLength,
    ...extra,
  };
}

describe('executeOverTransport — streaming capture mode (F1)', () => {
  const encoder = new TextEncoder();
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  interface FrameLog {
    frames: RequestStreamEventWire[];
    ofKind(kind: RequestStreamEventWire['kind']): RequestStreamEventWire[];
  }

  function frameLog(): FrameLog {
    const frames: RequestStreamEventWire[] = [];
    return {
      frames,
      ofKind: (kind) => frames.filter((f) => f.kind === kind),
    };
  }

  /** A transport whose streaming leg is scripted by the test. `send`
   *  throws, so a test proves the streaming leg was actually taken. */
  function streamingTransport(
    run: (
      observer: TransportStreamObserver,
      signal: AbortSignal | undefined,
      url: string,
    ) => Promise<TransportResponse>,
  ): RequestTransport {
    return {
      async send() {
        throw new Error('unexpected buffered send — the streaming leg should have been taken');
      },
      async sendStreaming(request, observer, signal) {
        return run(observer, signal, request.url);
      },
    };
  }

  it('ordinary response: head + done frames only, no chunk frames, no rider', async () => {
    const log = frameLog();
    const transport = streamingTransport(async (observer, _signal, url) => {
      observer.onHead({
        status: 200,
        statusText: 'OK',
        url,
        headers: [{ key: 'content-type', value: 'application/json' }],
      });
      observer.onChunk(encoder.encode('{"ok":true}'), 11);
      return baseResponse(url, '{"ok":true}');
    });
    const snap = await executeOverTransport(makeResolved(), transport, {
      stream: { sendId: 'send-ordinary', emitFrame: (e) => log.frames.push(e) },
    });
    expect(snap.error).toBeNull();
    expect(snap.body).toBe('{"ok":true}');
    expect(snap.streamedCapture).toBeUndefined();
    expect(log.ofKind('head')).toHaveLength(1);
    expect(log.ofKind('head')[0]).toMatchObject({ sendId: 'send-ordinary', head: { status: 200 } });
    // The body completed inside the first flush window — no chunk frame.
    expect(log.ofKind('chunk')).toHaveLength(0);
    expect(log.ofKind('done')).toHaveLength(1);
  });

  it('live stream: flush-batched chunk frames, endedBy "end", monotonic seq', async () => {
    const log = frameLog();
    const transport = streamingTransport(async (observer, _signal, url) => {
      observer.onHead({ status: 200, statusText: 'OK', url, headers: [] });
      observer.onChunk(encoder.encode('data: one\n\n'), 11);
      // Past the 100ms flush window so the live phase engages.
      await sleep(150);
      observer.onChunk(encoder.encode('data: two\n\n'), 22);
      return baseResponse(url, 'data: one\n\ndata: two\n\n');
    });
    const snap = await executeOverTransport(makeResolved(), transport, {
      stream: { sendId: 'send-live', emitFrame: (e) => log.frames.push(e) },
    });
    expect(snap.error).toBeNull();
    expect(snap.streamedCapture).toEqual({ endedBy: 'end' });
    expect(log.ofKind('chunk').length).toBeGreaterThanOrEqual(1);
    const seqs = log.frames.map((f) => f.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => a - b));
  });

  it('Stop mid-stream: partial materialization with endedBy "stop", registry unregisters on settle', async () => {
    const log = frameLog();
    const transport = streamingTransport(async (observer, signal, url) => {
      observer.onHead({ status: 200, statusText: 'OK', url, headers: [] });
      observer.onChunk(encoder.encode('data: partial\n\n'), 15);
      await new Promise<void>((resolve) => {
        signal?.addEventListener('abort', () => resolve());
      });
      return baseResponse(url, 'data: partial\n\n', { streamEndedEarly: { reason: 'aborted' } });
    });
    const pending = executeOverTransport(makeResolved(), transport, {
      stream: { sendId: 'send-stop', emitFrame: (e) => log.frames.push(e) },
    });
    await sleep(20);
    expect(stopActiveSend('send-stop')).toBe(true);
    const snap = await pending;
    expect(snap.error).toBeNull();
    expect(snap.status).toBe(200);
    expect(snap.body).toBe('data: partial\n\n');
    expect(snap.bodyTruncated).toBe(false);
    expect(snap.streamedCapture).toEqual({ endedBy: 'stop' });
    expect(log.ofKind('done')).toHaveLength(1);
    // Settled sends leave the registry — a second Stop finds nothing.
    expect(stopActiveSend('send-stop')).toBe(false);
  });

  it('deadline abort without a Stop maps to endedBy "timeout"', async () => {
    const transport = streamingTransport(async (observer, _signal, url) => {
      observer.onHead({ status: 200, statusText: 'OK', url, headers: [] });
      observer.onChunk(encoder.encode('tick 1\n'), 7);
      return baseResponse(url, 'tick 1\n', { streamEndedEarly: { reason: 'aborted' } });
    });
    const snap = await executeOverTransport(makeResolved(), transport, {
      stream: { sendId: 'send-timeout', emitFrame: () => undefined },
    });
    expect(snap.error).toBeNull();
    expect(snap.streamedCapture).toEqual({ endedBy: 'timeout' });
  });

  it('mid-body connection failure maps to endedBy "error" with the message', async () => {
    const transport = streamingTransport(async (observer, _signal, url) => {
      observer.onHead({ status: 200, statusText: 'OK', url, headers: [] });
      observer.onChunk(encoder.encode('partial payload'), 15);
      return baseResponse(url, 'partial payload', {
        streamEndedEarly: { reason: 'error', message: 'connection reset' },
      });
    });
    const snap = await executeOverTransport(makeResolved(), transport, {
      stream: { sendId: 'send-err', emitFrame: () => undefined },
    });
    expect(snap.error).toBeNull();
    expect(snap.streamedCapture).toEqual({ endedBy: 'error', message: 'connection reset' });
  });

  it('cap truncation stamps endedBy "cap" only when the live phase engaged', async () => {
    // Engaged: a chunk frame went out before the cap tripped.
    const engaged = streamingTransport(async (observer, _signal, url) => {
      observer.onHead({ status: 200, statusText: 'OK', url, headers: [] });
      observer.onChunk(encoder.encode('x'.repeat(64)), 64);
      await sleep(150);
      return baseResponse(url, 'x'.repeat(64), { bodyTruncated: true });
    });
    const withFrames = await executeOverTransport(makeResolved(), engaged, {
      stream: { sendId: 'send-cap-live', emitFrame: () => undefined },
    });
    expect(withFrames.streamedCapture).toEqual({ endedBy: 'cap' });
    expect(withFrames.bodyTruncated).toBe(true);

    // Not engaged: everything arrived inside the first flush window —
    // the cap abort is ordinary truncation, not a live-stream fact.
    const quiet = streamingTransport(async (observer, _signal, url) => {
      observer.onHead({ status: 200, statusText: 'OK', url, headers: [] });
      observer.onChunk(encoder.encode('x'.repeat(64)), 64);
      return baseResponse(url, 'x'.repeat(64), { bodyTruncated: true });
    });
    const noFrames = await executeOverTransport(makeResolved(), quiet, {
      stream: { sendId: 'send-cap-quiet', emitFrame: () => undefined },
    });
    expect(noFrames.streamedCapture).toBeUndefined();
    expect(noFrames.bodyTruncated).toBe(true);
  });

  it('Stop before any response head yields an error snapshot with the canonical message', async () => {
    const log = frameLog();
    const transport = streamingTransport(async (_observer, signal) => {
      await new Promise<void>((resolve) => {
        signal?.addEventListener('abort', () => resolve());
      });
      throw new TransportError('This operation was aborted.');
    });
    const pending = executeOverTransport(makeResolved(), transport, {
      stream: { sendId: 'send-prehead', emitFrame: (e) => log.frames.push(e) },
    });
    await sleep(20);
    expect(stopActiveSend('send-prehead')).toBe(true);
    const snap = await pending;
    expect(snap.status).toBe(0);
    expect(snap.error).toBe('Request stopped before a response arrived.');
    expect(snap.streamedCapture).toBeUndefined();
    // Nothing arrived — the feed never opened, so no frames at all.
    expect(log.frames).toHaveLength(0);
  });

  it("registers a send run for a person as theirs — another person's Stop and the host's own find nothing", async () => {
    const transport = streamingTransport(async (_observer, signal) => {
      await new Promise<void>((resolve) => {
        signal?.addEventListener('abort', () => resolve());
      });
      throw new TransportError('This operation was aborted.');
    });
    const pending = executeOverTransport(makeResolved(), transport, {
      stream: { sendId: 'send-owned', owner: 'user-john-doe', emitFrame: () => undefined },
    });
    await sleep(20);
    expect(stopActiveSend('send-owned', 'user-jane-doe')).toBe(false);
    expect(stopActiveSend('send-owned')).toBe(false);
    expect(stopActiveSend('send-owned', 'user-john-doe')).toBe(true);
    const snap = await pending;
    expect(snap.error).toBe('Request stopped before a response arrived.');
  });

  it('falls back to buffered send when the transport has no streaming leg — no frames, no rider', async () => {
    const log = frameLog();
    const { transport } = captureTransport();
    const snap = await executeOverTransport(makeResolved(), transport, {
      stream: { sendId: 'send-fallback', emitFrame: (e) => log.frames.push(e) },
    });
    expect(snap.error).toBeNull();
    expect(snap.streamedCapture).toBeUndefined();
    expect(log.frames).toHaveLength(0);
    // No streaming leg means no Stop hook either.
    expect(stopActiveSend('send-fallback')).toBe(false);
  });

  it('never takes the streaming leg without the stream option', async () => {
    let streamingCalled = false;
    const transport: RequestTransport = {
      async send(request) {
        return baseResponse(request.url, 'buffered');
      },
      async sendStreaming(request) {
        streamingCalled = true;
        return baseResponse(request.url, 'streamed');
      },
    };
    const snap = await executeOverTransport(makeResolved(), transport);
    expect(snap.body).toBe('buffered');
    expect(streamingCalled).toBe(false);
  });
});

describe('executeOverTransport — a buffered send cut from outside', () => {
  it('hands the transport the signal, and a send cut on the wire says it was stopped', async () => {
    const cutting = new AbortController();
    const seen: Array<AbortSignal | undefined> = [];
    const transport: RequestTransport = {
      send(_request, signal) {
        seen.push(signal);
        return new Promise((_resolve, reject) => {
          signal?.addEventListener('abort', () => reject(new TransportError('This operation was aborted.')));
        });
      },
    };
    const pending = executeOverTransport(makeResolved(), transport, { signal: cutting.signal });
    await new Promise((resolve) => setTimeout(resolve, 20));
    cutting.abort();

    const snap = await pending;
    expect(seen).toEqual([cutting.signal]);
    expect(snap.status).toBe(0);
    expect(snap.error).toBe('Request stopped before a response arrived.');
  });

  it('a send cut before it left never reaches the transport', async () => {
    const cutting = new AbortController();
    cutting.abort();
    let sent = 0;
    const transport: RequestTransport = {
      async send(request) {
        sent += 1;
        return baseResponse(request.url, 'sent');
      },
    };

    const snap = await executeOverTransport(makeResolved(), transport, { signal: cutting.signal });
    expect(snap.error).toBe('Request stopped before a response arrived.');
    expect(sent).toBe(0);
  });

  it('a send with no signal is handed none', async () => {
    const calls: unknown[][] = [];
    const transport: RequestTransport = {
      async send(...args) {
        calls.push(args);
        return baseResponse(args[0].url, 'sent');
      },
    };

    await executeOverTransport(makeResolved(), transport);
    expect(calls[0]).toHaveLength(1);
  });
});

describe('executeOverTransport — inherited settings attribution', () => {
  const INHERITED = [{ key: 'timeoutMs' as const, level: 'collection' as const, uid: 'rcol0001', name: 'API' }];

  it('stamps the resolve-time attribution on the success snapshot', async () => {
    const { transport } = captureTransport();
    const snapshot = await executeOverTransport(makeResolved({ inheritedSettings: INHERITED }), transport);
    expect(snapshot.error).toBeNull();
    expect(snapshot.inheritedSettings).toEqual(INHERITED);
  });

  it('stamps it on the error snapshot too, and leaves an unattributed send bare', async () => {
    const failing: RequestTransport = {
      async send() {
        throw new TransportError('Could not reach the host.');
      },
    };
    const failed = await executeOverTransport(makeResolved({ inheritedSettings: INHERITED }), failing);
    expect(failed.error).toBe('Could not reach the host.');
    expect(failed.inheritedSettings).toEqual(INHERITED);
    const { transport } = captureTransport();
    expect((await executeOverTransport(makeResolved(), transport)).inheritedSettings).toBeUndefined();
  });
});
