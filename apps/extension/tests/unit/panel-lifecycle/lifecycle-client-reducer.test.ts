/**
 * Client-side reducer (P1) — trust-but-apply over the six
 * `RequestLifecycleUpdate` variants. The engine already enforced
 * invariants; the client side only verifies the shape of `next`.
 */

import type { RequestLifecycle } from '@openheaders/core/request-lifecycle';
import { MAX_STREAM_MESSAGES_PER_REQUEST } from '@openheaders/core/request-lifecycle';
import { NOOP, reduceClientUpdate } from '@openheaders/ui/panel/data/lifecycle';
import { describe, expect, it } from 'vitest';

function makeLifecycle(over: Partial<RequestLifecycle> = {}): RequestLifecycle {
  return {
    tabId: 1,
    requestId: 'r1',
    url: 'https://openheaders.io/a',
    method: 'GET',
    resourceType: 'xmlhttprequest',
    phase: 'pending',
    redirectHopCount: 0,
    redirectHops: [],
    startedAtMs: 100,
    hopStartedAtMs: 100,
    har: [],
    harBodyByHop: [],
    ...over,
  };
}

describe('reduceClientUpdate — started', () => {
  it('inserts a new lifecycle when none exists', () => {
    const lifecycle = makeLifecycle();
    const result = reduceClientUpdate(undefined, { kind: 'started', lifecycle });
    expect(result).toBe(lifecycle);
  });

  it('noops when a lifecycle for the same requestId already exists', () => {
    const prev = makeLifecycle();
    const result = reduceClientUpdate(prev, {
      kind: 'started',
      lifecycle: makeLifecycle({ url: 'https://other.example' }),
    });
    expect(result).toBe(NOOP);
  });
});

describe('reduceClientUpdate — phase', () => {
  it('merges patch fields, leaving other fields untouched', () => {
    const prev = makeLifecycle({ statusCode: undefined });
    const result = reduceClientUpdate(prev, {
      kind: 'phase',
      tabId: 1,
      requestId: 'r1',
      patch: { phase: 'headers-received', statusCode: 200, statusText: 'OK' },
    });
    expect(result).not.toBe(NOOP);
    expect(result).not.toBeNull();
    const next = result as RequestLifecycle;
    expect(next.phase).toBe('headers-received');
    expect(next.statusCode).toBe(200);
    expect(next.statusText).toBe('OK');
    expect(next.url).toBe(prev.url);
    expect(next.method).toBe(prev.method);
  });

  it('noops when target lifecycle is unknown', () => {
    const result = reduceClientUpdate(undefined, {
      kind: 'phase',
      tabId: 1,
      requestId: 'missing',
      patch: { phase: 'completed' },
    });
    expect(result).toBe(NOOP);
  });
});

describe('reduceClientUpdate — redirect', () => {
  it('appends hop, resets per-hop fields, advances hop count', () => {
    const prev = makeLifecycle({ statusCode: 301, statusText: 'Moved' });
    const result = reduceClientUpdate(prev, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'r1',
      hop: { sourceUrl: prev.url, redirectUrl: 'https://openheaders.io/b', statusCode: 301, timestampMs: 110 },
      nextUrl: 'https://openheaders.io/b',
    });
    const next = result as RequestLifecycle;
    expect(next.url).toBe('https://openheaders.io/b');
    expect(next.phase).toBe('pending');
    expect(next.redirectHopCount).toBe(1);
    expect(next.redirectHops).toHaveLength(1);
    expect(next.hopStartedAtMs).toBe(110);
    expect(next.statusCode).toBeUndefined();
    expect(next.statusText).toBeUndefined();
  });

  it('preserves the loader id across a redirect hop (mirror of the engine reducer)', () => {
    // Loader id is the page-binding key — set once at start, stable across
    // hops. The twin reducer must carry it just like the engine side does.
    const prev = makeLifecycle({ phase: 'headers-received', statusCode: 301, loaderId: 'L1' });
    const result = reduceClientUpdate(prev, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'r1',
      hop: { sourceUrl: prev.url, redirectUrl: 'https://openheaders.io/b', statusCode: 301, timestampMs: 110 },
      nextUrl: 'https://openheaders.io/b',
    });
    expect((result as RequestLifecycle).loaderId).toBe('L1');
  });
});

describe('reduceClientUpdate — har-attached / body-attached', () => {
  it('stores HAR at hopIndex, copying the array (no shared mutation)', () => {
    const prev = makeLifecycle();
    const harEntry = { request: {}, response: {} } as never;
    const result = reduceClientUpdate(prev, {
      kind: 'har-attached',
      tabId: 1,
      requestId: 'r1',
      hopIndex: 0,
      har: harEntry,
    });
    const next = result as RequestLifecycle;
    expect(next.har[0]).toBe(harEntry);
    expect(next.har).not.toBe(prev.har);
  });

  it('stores body under hopIndex', () => {
    const prev = makeLifecycle();
    const body = { encoding: 'utf-8', text: 'hi' } as never;
    const result = reduceClientUpdate(prev, {
      kind: 'body-attached',
      tabId: 1,
      requestId: 'r1',
      hopIndex: 0,
      body,
    });
    const next = result as RequestLifecycle;
    expect(next.harBodyByHop[0]).toBe(body);
  });
});

describe('reduceClientUpdate — hopNetworkStartMs (footer anchor mirror)', () => {
  it('carries a network start stamped on a phase patch (CDP path)', () => {
    const prev = makeLifecycle();
    const result = reduceClientUpdate(prev, {
      kind: 'phase',
      tabId: 1,
      requestId: 'r1',
      patch: { phase: 'headers-received', hopNetworkStartMs: 100.7 },
    });
    expect((result as RequestLifecycle).hopNetworkStartMs).toBe(100.7);
  });

  it('resets the network start with the hop on redirect', () => {
    const prev = makeLifecycle({ phase: 'headers-received', hopNetworkStartMs: 100.7 });
    const result = reduceClientUpdate(prev, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'r1',
      hop: { sourceUrl: prev.url, redirectUrl: 'https://openheaders.io/b', statusCode: 302, timestampMs: 110 },
      nextUrl: 'https://openheaders.io/b',
    });
    expect((result as RequestLifecycle).hopNetworkStartMs).toBeUndefined();
  });

  it('derives the network start from the attached HAR queueing leg (heuristic path)', () => {
    const prev = makeLifecycle({ hopStartedAtMs: 100 });
    const harEntry = { startedDateTime: '2026-05-25T00:00:00.000Z', timings: { _blocked_queueing: 0.843 } } as never;
    const result = reduceClientUpdate(prev, {
      kind: 'har-attached',
      tabId: 1,
      requestId: 'r1',
      hopIndex: 0,
      har: harEntry,
    });
    expect((result as RequestLifecycle).hopNetworkStartMs).toBe(100.843);
  });
});

describe('reduceClientUpdate — in-flight progress mirror (twin of the engine reducer)', () => {
  it('carries the running byte counts + last-activity stamped on a chunk progress patch', () => {
    const prev = makeLifecycle({ phase: 'headers-received' });
    const result = reduceClientUpdate(prev, {
      kind: 'phase',
      tabId: 1,
      requestId: 'r1',
      patch: { lastActivityAtMs: 1_500, bytesReceivedSoFar: 2048, bytesTransferredSoFar: 2200 },
    });
    const next = result as RequestLifecycle;
    expect(next.lastActivityAtMs).toBe(1_500);
    expect(next.bytesReceivedSoFar).toBe(2048);
    expect(next.bytesTransferredSoFar).toBe(2200);
  });

  it('resets the in-flight progress fields with the hop on redirect', () => {
    const prev = makeLifecycle({
      phase: 'headers-received',
      lastActivityAtMs: 1_400,
      bytesReceivedSoFar: 999,
      bytesTransferredSoFar: 1099,
    });
    const result = reduceClientUpdate(prev, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'r1',
      hop: { sourceUrl: prev.url, redirectUrl: 'https://openheaders.io/b', statusCode: 302, timestampMs: 110 },
      nextUrl: 'https://openheaders.io/b',
    });
    const next = result as RequestLifecycle;
    expect(next.lastActivityAtMs).toBeUndefined();
    expect(next.bytesReceivedSoFar).toBeUndefined();
    expect(next.bytesTransferredSoFar).toBeUndefined();
  });
});

describe('reduceClientUpdate — unwatchedAtMs mirror (twin of the engine reducer)', () => {
  it('carries the instant the request\u2019s correlator let go of it', () => {
    const prev = makeLifecycle({ phase: 'headers-received' });
    const result = reduceClientUpdate(prev, {
      kind: 'phase',
      tabId: 1,
      requestId: 'r1',
      patch: { unwatchedAtMs: 1_500 },
    });
    const next = result as RequestLifecycle;
    expect(next.unwatchedAtMs).toBe(1_500);
    expect(next.phase).toBe('headers-received');
  });
});

describe('reduceClientUpdate — pausedByDebugMs mirror (twin of the engine reducer)', () => {
  it('carries the CDP Fetch interception hold stamped on a phase patch', () => {
    const prev = makeLifecycle({ phase: 'headers-received' });
    const result = reduceClientUpdate(prev, {
      kind: 'phase',
      tabId: 1,
      requestId: 'r1',
      patch: { pausedByDebugMs: 42 },
    });
    expect((result as RequestLifecycle).pausedByDebugMs).toBe(42);
  });

  it('noops a pause whose lifecycle has not started yet (the rare pre-started arrival)', () => {
    const result = reduceClientUpdate(undefined, {
      kind: 'phase',
      tabId: 1,
      requestId: 'r1',
      patch: { pausedByDebugMs: 42 },
    });
    expect(result).toBe(NOOP);
  });

  it('resets the hold with the hop on redirect', () => {
    const prev = makeLifecycle({ phase: 'headers-received', pausedByDebugMs: 42 });
    const result = reduceClientUpdate(prev, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'r1',
      hop: { sourceUrl: prev.url, redirectUrl: 'https://openheaders.io/b', statusCode: 302, timestampMs: 110 },
      nextUrl: 'https://openheaders.io/b',
    });
    expect((result as RequestLifecycle).pausedByDebugMs).toBeUndefined();
  });
});

describe('reduceClientUpdate — request headers + provisional (twin of the engine reducer)', () => {
  it('carries the cooked request headers + provisional flag from a phase patch', () => {
    const prev = makeLifecycle();
    const result = reduceClientUpdate(prev, {
      kind: 'phase',
      tabId: 1,
      requestId: 'r1',
      patch: {
        requestHeaders: [{ name: 'Origin', value: 'https://openheaders.io' }],
        requestHeadersProvisional: true,
      },
    });
    const next = result as RequestLifecycle;
    expect(next.requestHeaders).toEqual([{ name: 'Origin', value: 'https://openheaders.io' }]);
    expect(next.requestHeadersProvisional).toBe(true);
  });

  it('promotes to the on-the-wire set, clearing provisional (cooked → wire refinement)', () => {
    const prev = makeLifecycle({
      requestHeaders: [{ name: 'Origin', value: 'https://openheaders.io' }],
      requestHeadersProvisional: true,
    });
    const result = reduceClientUpdate(prev, {
      kind: 'phase',
      tabId: 1,
      requestId: 'r1',
      patch: {
        requestHeaders: [
          { name: 'Origin', value: 'https://openheaders.io' },
          { name: 'Cookie', value: 'sid=wire' },
        ],
        requestHeadersProvisional: false,
      },
    });
    const next = result as RequestLifecycle;
    expect(next.requestHeaders).toHaveLength(2);
    expect(next.requestHeadersProvisional).toBe(false);
  });

  it('carries the names of the headers only the wire holds, and keeps them through a patch that says nothing of them', () => {
    const prev = makeLifecycle({
      requestHeaders: [{ name: 'X-App', value: '1' }],
      requestHeadersProvisional: true,
    });
    const promoted = reduceClientUpdate(prev, {
      kind: 'phase',
      tabId: 1,
      requestId: 'r1',
      patch: {
        requestHeaders: [
          { name: 'X-App', value: '1' },
          { name: 'Cache-Control', value: 'max-age=0' },
        ],
        requestHeadersProvisional: false,
        requestHeadersWireOnly: ['cache-control'],
      },
    }) as RequestLifecycle;
    expect(promoted.requestHeadersWireOnly).toEqual(['cache-control']);
    const answered = reduceClientUpdate(promoted, {
      kind: 'phase',
      tabId: 1,
      requestId: 'r1',
      patch: { phase: 'headers-received' },
    }) as RequestLifecycle;
    expect(answered.requestHeadersWireOnly).toEqual(['cache-control']);
  });

  it('resets those names with the hop on redirect', () => {
    const prev = makeLifecycle({
      requestHeaders: [{ name: 'Cache-Control', value: 'max-age=0' }],
      requestHeadersProvisional: false,
      requestHeadersWireOnly: ['cache-control'],
    });
    const next = reduceClientUpdate(prev, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'r1',
      hop: { sourceUrl: prev.url, redirectUrl: 'https://openheaders.io/b', statusCode: 307, timestampMs: 110 },
      nextUrl: 'https://openheaders.io/b',
    }) as RequestLifecycle;
    expect(next.requestHeadersWireOnly).toBeUndefined();
  });

  it('resets request headers + provisional with the hop on redirect', () => {
    const prev = makeLifecycle({
      requestHeaders: [{ name: 'Origin', value: 'https://openheaders.io' }],
      requestHeadersProvisional: true,
    });
    const result = reduceClientUpdate(prev, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'r1',
      hop: { sourceUrl: prev.url, redirectUrl: 'https://openheaders.io/b', statusCode: 302, timestampMs: 110 },
      nextUrl: 'https://openheaders.io/b',
    });
    const next = result as RequestLifecycle;
    expect(next.requestHeaders).toBeUndefined();
    expect(next.requestHeadersProvisional).toBeUndefined();
  });
});

describe('reduceClientUpdate — gone', () => {
  it('returns null when the lifecycle exists', () => {
    const prev = makeLifecycle();
    const result = reduceClientUpdate(prev, { kind: 'gone', tabId: 1, requestId: 'r1' });
    expect(result).toBeNull();
  });

  it('noops when the lifecycle is unknown', () => {
    const result = reduceClientUpdate(undefined, { kind: 'gone', tabId: 1, requestId: 'r1' });
    expect(result).toBe(NOOP);
  });
});

describe('reduceClientUpdate — message-appended', () => {
  const frame = (n: number) =>
    ({ kind: 'ws', type: 'receive', atMs: 2_000 + n, opcode: 1, mask: false, data: `frame ${n}` }) as const;

  it('appends in arrival order through the shared core policy', () => {
    const prev = makeLifecycle();
    const first = reduceClientUpdate(prev, {
      kind: 'message-appended',
      tabId: prev.tabId,
      requestId: prev.requestId,
      message: frame(0),
    });
    if (first === NOOP || first === null) throw new Error('expected state');
    const second = reduceClientUpdate(first, {
      kind: 'message-appended',
      tabId: prev.tabId,
      requestId: prev.requestId,
      message: frame(1),
    });
    if (second === NOOP || second === null) throw new Error('expected state');
    expect(second.messages).toEqual([frame(0), frame(1)]);
  });

  it('noops for an unknown request (trust-but-apply, no insert)', () => {
    const result = reduceClientUpdate(undefined, {
      kind: 'message-appended',
      tabId: 1,
      requestId: 'req-1',
      message: frame(0),
    });
    expect(result).toBe(NOOP);
  });

  it('mirrors the engine ring bound exactly (drop-oldest + droppedCount)', () => {
    const prev = makeLifecycle({
      messages: Array.from({ length: MAX_STREAM_MESSAGES_PER_REQUEST }, (_, i) => frame(i)),
    });
    const result = reduceClientUpdate(prev, {
      kind: 'message-appended',
      tabId: prev.tabId,
      requestId: prev.requestId,
      message: frame(MAX_STREAM_MESSAGES_PER_REQUEST),
    });
    if (result === NOOP || result === null) throw new Error('expected state');
    expect(result.messages).toHaveLength(MAX_STREAM_MESSAGES_PER_REQUEST);
    expect(result.messages?.[0]).toEqual(frame(1));
    expect(result.messagesDropped).toBe(1);
  });
});

describe('reduceClientUpdate — message-capture-appended', () => {
  const capture = (n: number) =>
    ({
      ruleUid: 'ws-rule-1',
      direction: 'receive',
      op: 'replaced',
      original: `echo ${n}`,
      delivered: '{"replaced":true}',
      atMs: 3_000 + n,
    }) as const;

  it('appends through the shared core policy and noops for unknown requests', () => {
    const prev = makeLifecycle();
    const first = reduceClientUpdate(prev, {
      kind: 'message-capture-appended',
      tabId: prev.tabId,
      requestId: prev.requestId,
      capture: capture(0),
    });
    if (first === NOOP || first === null) throw new Error('expected state');
    expect(first.messageCaptures).toEqual([capture(0)]);
    expect(
      reduceClientUpdate(undefined, {
        kind: 'message-capture-appended',
        tabId: 1,
        requestId: 'req-1',
        capture: capture(0),
      }),
    ).toBe(NOOP);
  });

  it('mirrors the engine ring bound exactly (drop-oldest + droppedCount)', () => {
    const prev = makeLifecycle({
      messageCaptures: Array.from({ length: MAX_STREAM_MESSAGES_PER_REQUEST }, (_, i) => capture(i)),
    });
    const result = reduceClientUpdate(prev, {
      kind: 'message-capture-appended',
      tabId: prev.tabId,
      requestId: prev.requestId,
      capture: capture(MAX_STREAM_MESSAGES_PER_REQUEST),
    });
    if (result === NOOP || result === null) throw new Error('expected state');
    expect(result.messageCaptures).toHaveLength(MAX_STREAM_MESSAGES_PER_REQUEST);
    expect(result.messageCaptures?.[0]).toEqual(capture(1));
    expect(result.messageCapturesDropped).toBe(1);
  });
});

describe('reduceClientUpdate — worker provenance (started-only field)', () => {
  it('inserts issuedByWorker at started and preserves it across patch and redirect', () => {
    const inserted = reduceClientUpdate(undefined, {
      kind: 'started',
      lifecycle: makeLifecycle({ issuedByWorker: 'service-worker' }),
    });
    if (inserted === NOOP || inserted === null) throw new Error('expected state');
    expect(inserted.issuedByWorker).toBe('service-worker');

    const patched = reduceClientUpdate(inserted, {
      kind: 'phase',
      tabId: 1,
      requestId: 'r1',
      patch: { phase: 'headers-received', statusCode: 200 },
    });
    if (patched === NOOP || patched === null) throw new Error('expected state');
    expect(patched.issuedByWorker).toBe('service-worker');

    const redirected = reduceClientUpdate(patched, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'r1',
      hop: {
        sourceUrl: 'https://openheaders.io/a',
        redirectUrl: 'https://openheaders.io/b',
        statusCode: 301,
        timestampMs: 150,
      },
      nextUrl: 'https://openheaders.io/b',
    });
    if (redirected === NOOP || redirected === null) throw new Error('expected state');
    expect(redirected.issuedByWorker).toBe('service-worker');
  });
});
