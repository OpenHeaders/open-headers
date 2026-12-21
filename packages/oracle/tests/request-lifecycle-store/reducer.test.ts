/**
 * Pure reducer tests — invariants 3, 5, 6 each asserted by name.
 *
 * Invariants 1 + 2 are not the reducer's responsibility; they live in
 * the store's keyed map + per-tab partition + `forgetTab` (covered in
 * `store.test.ts`).
 */

import { MAX_STREAM_MESSAGES_PER_REQUEST } from '@openheaders/core/request-lifecycle';
import { describe, expect, it } from 'vitest';

import { reduce } from '../../src/request-lifecycle-store/reducer';
import { makeLifecycle } from './factories';

describe('reducer — invariant 3 (monotonic steady-phase advance)', () => {
  it('accepts forward advance pending → headers-received → completed', () => {
    let state = makeLifecycle();
    const r1 = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { phase: 'headers-received', statusCode: 200 },
    });
    expect(r1.kind).toBe('update');
    if (r1.kind !== 'update') return;
    state = r1.next;

    const r2 = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { phase: 'completed', completedAtMs: 2_000 },
    });
    expect(r2.kind).toBe('update');
    if (r2.kind !== 'update') return;
    expect(r2.next.phase).toBe('completed');
  });

  it('rejects retrograde advance completed → headers-received', () => {
    const state = makeLifecycle({ phase: 'completed', completedAtMs: 2_000, statusCode: 200 });
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { phase: 'headers-received' },
    });
    expect(r).toEqual({ kind: 'reject', reason: 'phase-retrograde' });
  });

  it('rejects terminal-to-terminal swap completed → failed', () => {
    const state = makeLifecycle({ phase: 'completed', completedAtMs: 2_000 });
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { phase: 'failed', error: { code: 'net::ERR_FAILED', reason: 'failed' } },
    });
    expect(r).toEqual({ kind: 'reject', reason: 'phase-terminal-swap' });
  });

  it('accepts same-phase patch (refinement without phase change)', () => {
    const state = makeLifecycle({ phase: 'headers-received', statusCode: 200 });
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { phase: 'headers-received', statusText: 'OK' },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.statusText).toBe('OK');
  });
});

describe('reducer — invariant 5 (monotonic information content)', () => {
  it('allows refining error.code from net::* to oh:*', () => {
    const state = makeLifecycle({
      phase: 'failed',
      error: { code: 'net::ERR_FAILED', reason: 'failed' },
    });
    // Same-phase patch with a refined error code.
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { error: { code: 'oh:cors-missing-acao', reason: 'missing-acao' } },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.error?.code).toBe('oh:cors-missing-acao');
  });

  it('rejects patch that would clear a previously-set field', () => {
    const state = makeLifecycle({ phase: 'headers-received', statusCode: 200 });
    // Construct the rejection-shaped patch using `as const`-style runtime
    // values; TypeScript optional fields are explicitly undefined here.
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { statusCode: undefined },
    });
    expect(r).toEqual({ kind: 'reject', reason: 'patch-disappearance' });
  });

  it('absent fields in patch are unchanged (trivially refining)', () => {
    const state = makeLifecycle({ phase: 'headers-received', statusCode: 200, statusText: 'OK' });
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { phase: 'completed', completedAtMs: 2_000 },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.statusCode).toBe(200);
    expect(r.next.statusText).toBe('OK');
  });
});

describe('reducer — invariant 6 (redirect is the sole retrograde transition)', () => {
  it('appends a hop, resets phase to pending, increments hop count, updates url', () => {
    const state = makeLifecycle({ phase: 'headers-received', statusCode: 301 });
    const r = reduce(state, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'req-1',
      hop: {
        sourceUrl: 'https://api.openheaders.io/users',
        redirectUrl: 'https://api.openheaders.io/v2/users',
        statusCode: 301,
        timestampMs: 1_500,
      },
      nextUrl: 'https://api.openheaders.io/v2/users',
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.phase).toBe('pending');
    expect(r.next.redirectHopCount).toBe(1);
    expect(r.next.redirectHops).toHaveLength(1);
    expect(r.next.url).toBe('https://api.openheaders.io/v2/users');
    expect(r.next.hopStartedAtMs).toBe(1_500);
    // Per-hop fields reset (the load-bearing carve-out from invariant 5).
    expect(r.next.statusCode).toBeUndefined();
  });

  it('preserves the loader id across a redirect hop (set-once, redirect-stable)', () => {
    // The host reuses one loader id for every hop of a navigation (it never
    // re-creates the request with a new one), so the page binding survives the
    // per-hop reset — unlike the timing fields above.
    const state = makeLifecycle({ phase: 'headers-received', statusCode: 301, loaderId: 'L1' });
    const r = reduce(state, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'req-1',
      hop: {
        sourceUrl: 'https://api.openheaders.io/users',
        redirectUrl: 'https://api.openheaders.io/v2/users',
        statusCode: 301,
        timestampMs: 1_500,
      },
      nextUrl: 'https://api.openheaders.io/v2/users',
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.loaderId).toBe('L1');
  });

  it('rejects redirect arriving from a terminal phase', () => {
    const state = makeLifecycle({ phase: 'completed', completedAtMs: 2_000 });
    const r = reduce(state, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'req-1',
      hop: {
        sourceUrl: 'https://api.openheaders.io/users',
        redirectUrl: 'https://api.openheaders.io/v2/users',
        statusCode: 301,
        timestampMs: 1_500,
      },
      nextUrl: 'https://api.openheaders.io/v2/users',
    });
    expect(r).toEqual({ kind: 'reject', reason: 'redirect-from-terminal' });
  });

  it('rejects redirect on unknown request', () => {
    const r = reduce(undefined, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'req-missing',
      hop: {
        sourceUrl: 'https://api.openheaders.io/users',
        redirectUrl: 'https://api.openheaders.io/v2/users',
        statusCode: 301,
        timestampMs: 1_500,
      },
      nextUrl: 'https://api.openheaders.io/v2/users',
    });
    expect(r).toEqual({ kind: 'reject', reason: 'unknown-request' });
  });
});

describe('reducer — insert / delete / noop semantics', () => {
  it('inserts on started for a fresh key', () => {
    const lifecycle = makeLifecycle();
    const r = reduce(undefined, { kind: 'started', lifecycle });
    expect(r).toEqual({ kind: 'insert', next: lifecycle });
  });

  it('rejects duplicate started for an existing key', () => {
    const lifecycle = makeLifecycle();
    const r = reduce(lifecycle, { kind: 'started', lifecycle });
    expect(r).toEqual({ kind: 'reject', reason: 'duplicate-started' });
  });

  it('produces delete on gone for a known key', () => {
    const r = reduce(makeLifecycle(), { kind: 'gone', tabId: 1, requestId: 'req-1' });
    expect(r).toEqual({ kind: 'delete' });
  });

  it('produces noop on gone for an unknown key', () => {
    const r = reduce(undefined, { kind: 'gone', tabId: 1, requestId: 'req-1' });
    expect(r).toEqual({ kind: 'noop' });
  });

  it('rejects phase patch on an unknown key', () => {
    const r = reduce(undefined, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { phase: 'completed' },
    });
    expect(r).toEqual({ kind: 'reject', reason: 'unknown-request' });
  });
});

describe('reducer — har / body attachment', () => {
  it('inserts har entry at the given hop index', () => {
    const state = makeLifecycle();
    const r = reduce(state, {
      kind: 'har-attached',
      tabId: 1,
      requestId: 'req-1',
      hopIndex: 0,
      har: { startedDateTime: '2026-05-25T00:00:00.000Z' },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.har.length).toBe(1);
    expect(r.next.har[0]).not.toBeNull();
  });
});

describe('reducer — in-flight progress (lastActivityAtMs / running byte counts)', () => {
  it('applies the running byte counts + last-activity carried on a chunk progress patch', () => {
    const state = makeLifecycle({ phase: 'headers-received' });
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { lastActivityAtMs: 1_500, bytesReceivedSoFar: 2048, bytesTransferredSoFar: 2200 },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.lastActivityAtMs).toBe(1_500);
    expect(r.next.bytesReceivedSoFar).toBe(2048);
    expect(r.next.bytesTransferredSoFar).toBe(2200);
    // A pure progress patch carries no phase change.
    expect(r.next.phase).toBe('headers-received');
  });

  it('resets the in-flight progress fields on redirect (per-hop, re-accumulated next hop)', () => {
    const state = makeLifecycle({
      phase: 'headers-received',
      lastActivityAtMs: 1_400,
      bytesReceivedSoFar: 999,
      bytesTransferredSoFar: 1099,
    });
    const r = reduce(state, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'req-1',
      hop: {
        sourceUrl: 'https://openheaders.io/',
        redirectUrl: 'https://openheaders.io/ro',
        statusCode: 302,
        timestampMs: 1_500,
      },
      nextUrl: 'https://openheaders.io/ro',
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.lastActivityAtMs).toBeUndefined();
    expect(r.next.bytesReceivedSoFar).toBeUndefined();
    expect(r.next.bytesTransferredSoFar).toBeUndefined();
  });
});

describe('reducer — unwatchedAtMs (the request\u2019s correlator let go of it in flight)', () => {
  it('stamps the instant on a row still in flight and leaves its phase alone', () => {
    const state = makeLifecycle({ phase: 'headers-received' });
    const r = reduce(state, { kind: 'phase', tabId: 1, requestId: 'req-1', patch: { unwatchedAtMs: 1_500 } });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.unwatchedAtMs).toBe(1_500);
    expect(r.next.phase).toBe('headers-received');
  });

  it('a terminal that arrives later still ends the row, and the instant stays', () => {
    const state = makeLifecycle({ phase: 'pending', unwatchedAtMs: 1_500 });
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { phase: 'completed', statusCode: 200, completedAtMs: 2_000 },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.phase).toBe('completed');
    expect(r.next.unwatchedAtMs).toBe(1_500);
  });
});

describe('reducer — responseHeaders (headers-received carriage)', () => {
  it('applies the response headers carried on a phase patch', () => {
    const state = makeLifecycle({ phase: 'pending' });
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { phase: 'headers-received', responseHeaders: [{ name: 'X-OH-Echo', value: 'true' }] },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.responseHeaders).toEqual([{ name: 'X-OH-Echo', value: 'true' }]);
  });

  it('resets the response headers on redirect (per-hop — each reply carries its own)', () => {
    const state = makeLifecycle({
      phase: 'headers-received',
      responseHeaders: [{ name: 'Location', value: '/ro' }],
    });
    const r = reduce(state, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'req-1',
      hop: {
        sourceUrl: 'https://openheaders.io/',
        redirectUrl: 'https://openheaders.io/ro',
        statusCode: 302,
        timestampMs: 1_500,
      },
      nextUrl: 'https://openheaders.io/ro',
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.responseHeaders).toBeUndefined();
  });
});

describe('reducer — pausedByDebugMs (CDP Fetch interception hold)', () => {
  it('applies the hold carried on a phase patch (the control-plane wire)', () => {
    const state = makeLifecycle({ phase: 'headers-received' });
    const r = reduce(state, { kind: 'phase', tabId: 1, requestId: 'req-1', patch: { pausedByDebugMs: 42 } });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.pausedByDebugMs).toBe(42);
    // A pure pause patch carries no phase change.
    expect(r.next.phase).toBe('headers-received');
  });

  it('rejects a patch that would clear a known hold (invariant 5)', () => {
    const state = makeLifecycle({ pausedByDebugMs: 42 });
    const r = reduce(state, { kind: 'phase', tabId: 1, requestId: 'req-1', patch: { pausedByDebugMs: undefined } });
    expect(r).toEqual({ kind: 'reject', reason: 'patch-disappearance' });
  });

  it('drops a pause whose lifecycle has not started yet (the rare pre-started arrival)', () => {
    const r = reduce(undefined, { kind: 'phase', tabId: 1, requestId: 'req-1', patch: { pausedByDebugMs: 42 } });
    expect(r).toEqual({ kind: 'reject', reason: 'unknown-request' });
  });

  it('resets the hold on redirect (per wire attempt, re-paused on the next hop)', () => {
    const state = makeLifecycle({ phase: 'headers-received', pausedByDebugMs: 42 });
    const r = reduce(state, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'req-1',
      hop: {
        sourceUrl: 'https://openheaders.io/',
        redirectUrl: 'https://openheaders.io/ro',
        statusCode: 302,
        timestampMs: 1_500,
      },
      nextUrl: 'https://openheaders.io/ro',
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.pausedByDebugMs).toBeUndefined();
  });
});

describe('reducer — hopNetworkStartMs (footer anchor = network start)', () => {
  it('applies a network start carried on a phase patch (the CDP path)', () => {
    const state = makeLifecycle();
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { phase: 'headers-received', hopNetworkStartMs: 1_000.7 },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.hopNetworkStartMs).toBe(1_000.7);
  });

  it('rejects a patch that would clear a known network start (invariant 5)', () => {
    const state = makeLifecycle({ hopNetworkStartMs: 1_000.7 });
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { hopNetworkStartMs: undefined },
    });
    expect(r).toEqual({ kind: 'reject', reason: 'patch-disappearance' });
  });

  it('derives the current-hop network start from the attached HAR queueing leg (heuristic path)', () => {
    // The heuristic path's events carry no network start; the attached HAR's
    // `_blocked_queueing` is its only source. start = hopStartedAtMs + queueing.
    const state = makeLifecycle({ hopStartedAtMs: 1_000 });
    const r = reduce(state, {
      kind: 'har-attached',
      tabId: 1,
      requestId: 'req-1',
      hopIndex: 0,
      har: { startedDateTime: '2026-05-25T00:00:00.000Z', timings: { _blocked_queueing: 0.843 } },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.hopNetworkStartMs).toBe(1_000.843);
  });

  it('does not overwrite an upstream-stamped network start when HAR lands (CDP precision wins)', () => {
    const state = makeLifecycle({ hopStartedAtMs: 1_000, hopNetworkStartMs: 1_000.7 });
    const r = reduce(state, {
      kind: 'har-attached',
      tabId: 1,
      requestId: 'req-1',
      hopIndex: 0,
      har: { startedDateTime: '2026-05-25T00:00:00.000Z', timings: { _blocked_queueing: 0.843 } },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.hopNetworkStartMs).toBe(1_000.7);
  });

  it('ignores HAR for an earlier hop (only the current hop sets the anchor)', () => {
    const state = makeLifecycle({ redirectHopCount: 1, hopStartedAtMs: 2_000 });
    const r = reduce(state, {
      kind: 'har-attached',
      tabId: 1,
      requestId: 'req-1',
      hopIndex: 0,
      har: { startedDateTime: '2026-05-25T00:00:00.000Z', timings: { _blocked_queueing: 0.843 } },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.hopNetworkStartMs).toBeUndefined();
  });

  it('leaves the anchor unset when the HAR records no queueing leg (degrades to issue instant)', () => {
    const state = makeLifecycle({ hopStartedAtMs: 1_000 });
    const r = reduce(state, {
      kind: 'har-attached',
      tabId: 1,
      requestId: 'req-1',
      hopIndex: 0,
      har: { startedDateTime: '2026-05-25T00:00:00.000Z', timings: { _blocked_queueing: -1 } },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.hopNetworkStartMs).toBeUndefined();
  });

  it('resets the network start with the hop on redirect', () => {
    const state = makeLifecycle({ phase: 'headers-received', statusCode: 301, hopNetworkStartMs: 1_000.7 });
    const r = reduce(state, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'req-1',
      hop: {
        sourceUrl: 'https://api.openheaders.io/users',
        redirectUrl: 'https://api.openheaders.io/v2/users',
        statusCode: 301,
        timestampMs: 1_500,
      },
      nextUrl: 'https://api.openheaders.io/v2/users',
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.hopNetworkStartMs).toBeUndefined();
  });
});

describe('reducer — message stream (message-appended)', () => {
  const frame = (n: number) =>
    ({ kind: 'ws', type: 'receive', atMs: 2_000 + n, opcode: 1, mask: false, data: `frame ${n}` }) as const;

  it('appends in arrival order on a tracked lifecycle', () => {
    const prev = makeLifecycle({ phase: 'headers-received' });
    const first = reduce(prev, { kind: 'message-appended', tabId: 1, requestId: 'req-1', message: frame(0) });
    if (first.kind !== 'update') throw new Error('expected update');
    const second = reduce(first.next, { kind: 'message-appended', tabId: 1, requestId: 'req-1', message: frame(1) });
    if (second.kind !== 'update') throw new Error('expected update');
    expect(second.next.messages).toEqual([frame(0), frame(1)]);
    expect(second.next.messagesDropped).toBeUndefined();
  });

  it('rejects a message for an unknown lifecycle', () => {
    const result = reduce(undefined, { kind: 'message-appended', tabId: 1, requestId: 'req-1', message: frame(0) });
    expect(result).toEqual({ kind: 'reject', reason: 'unknown-request' });
  });

  it('enforces the drop-oldest ring at the shared core bound', () => {
    const atCap = makeLifecycle({
      phase: 'headers-received',
      messages: Array.from({ length: MAX_STREAM_MESSAGES_PER_REQUEST }, (_, i) => frame(i)),
    });
    const result = reduce(atCap, {
      kind: 'message-appended',
      tabId: 1,
      requestId: 'req-1',
      message: frame(MAX_STREAM_MESSAGES_PER_REQUEST),
    });
    if (result.kind !== 'update') throw new Error('expected update');
    expect(result.next.messages).toHaveLength(MAX_STREAM_MESSAGES_PER_REQUEST);
    expect(result.next.messages?.[0]).toEqual(frame(1));
    expect(result.next.messagesDropped).toBe(1);
  });
});

describe('reducer — wrapper captures (message-capture-appended)', () => {
  const capture = (n: number) =>
    ({
      ruleUid: 'ws-rule-1',
      direction: 'send',
      op: 'replaced',
      original: `original ${n}`,
      delivered: 'patched',
      atMs: 3_000 + n,
    }) as const;

  it('appends in arrival order on a tracked lifecycle', () => {
    const prev = makeLifecycle({ phase: 'headers-received' });
    const first = reduce(prev, {
      kind: 'message-capture-appended',
      tabId: 1,
      requestId: 'req-1',
      capture: capture(0),
    });
    if (first.kind !== 'update') throw new Error('expected update');
    const second = reduce(first.next, {
      kind: 'message-capture-appended',
      tabId: 1,
      requestId: 'req-1',
      capture: capture(1),
    });
    if (second.kind !== 'update') throw new Error('expected update');
    expect(second.next.messageCaptures).toEqual([capture(0), capture(1)]);
    expect(second.next.messageCapturesDropped).toBeUndefined();
  });

  it('rejects a capture for an unknown lifecycle', () => {
    const result = reduce(undefined, {
      kind: 'message-capture-appended',
      tabId: 1,
      requestId: 'req-1',
      capture: capture(0),
    });
    expect(result).toEqual({ kind: 'reject', reason: 'unknown-request' });
  });

  it('enforces the drop-oldest ring at the shared core bound', () => {
    const atCap = makeLifecycle({
      phase: 'headers-received',
      messageCaptures: Array.from({ length: MAX_STREAM_MESSAGES_PER_REQUEST }, (_, i) => capture(i)),
    });
    const result = reduce(atCap, {
      kind: 'message-capture-appended',
      tabId: 1,
      requestId: 'req-1',
      capture: capture(MAX_STREAM_MESSAGES_PER_REQUEST),
    });
    if (result.kind !== 'update') throw new Error('expected update');
    expect(result.next.messageCaptures).toHaveLength(MAX_STREAM_MESSAGES_PER_REQUEST);
    expect(result.next.messageCaptures?.[0]).toEqual(capture(1));
    expect(result.next.messageCapturesDropped).toBe(1);
  });
});

describe('reducer — override-attached (served/original capture)', () => {
  it('sets responseOverride on the lifecycle (last write wins)', () => {
    const state = makeLifecycle({ phase: 'completed', statusCode: 200 });
    const result = reduce(state, {
      kind: 'response-override-attached',
      tabId: 1,
      requestId: 'req-1',
      override: {
        ruleUid: 'r1',
        served: { statusCode: 200, body: { content: 'served', encoding: '' } },
        original: { statusCode: 200, body: { content: 'server', encoding: '' } },
      },
    });
    if (result.kind !== 'update') throw new Error('expected update');
    expect(result.next.responseOverride?.served.body?.content).toBe('served');
    expect(result.next.responseOverride?.original?.body?.content).toBe('server');
  });

  it('sets requestOverride on the lifecycle', () => {
    const state = makeLifecycle({ phase: 'completed', statusCode: 200 });
    const result = reduce(state, {
      kind: 'request-override-attached',
      tabId: 1,
      requestId: 'req-1',
      override: {
        ruleUid: 'r1',
        sent: { body: { content: 'sent', encoding: '' } },
        original: { body: { content: 'page', encoding: '' } },
      },
    });
    if (result.kind !== 'update') throw new Error('expected update');
    expect(result.next.requestOverride?.sent.body?.content).toBe('sent');
    expect(result.next.requestOverride?.original?.body?.content).toBe('page');
  });

  it('rejects an override for an unknown lifecycle', () => {
    const result = reduce(undefined, {
      kind: 'response-override-attached',
      tabId: 1,
      requestId: 'req-1',
      override: { ruleUid: 'r1', served: { body: { content: 'x', encoding: '' } } },
    });
    expect(result).toEqual({ kind: 'reject', reason: 'unknown-request' });
  });
});

describe('reducer — worker provenance (started-only field)', () => {
  it('inserts issuedByWorker at started and preserves it across patch and redirect', () => {
    const inserted = reduce(undefined, {
      kind: 'started',
      lifecycle: makeLifecycle({ issuedByWorker: 'service-worker' }),
    });
    if (inserted.kind !== 'insert') throw new Error('expected insert');
    expect(inserted.next.issuedByWorker).toBe('service-worker');

    const patched = reduce(inserted.next, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { phase: 'headers-received', statusCode: 200 },
    });
    if (patched.kind !== 'update') throw new Error('expected update');
    expect(patched.next.issuedByWorker).toBe('service-worker');

    const redirected = reduce(patched.next, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'req-1',
      hop: {
        sourceUrl: 'https://api.openheaders.io/users',
        redirectUrl: 'https://api.openheaders.io/v2/users',
        statusCode: 301,
        timestampMs: 1_500,
      },
      nextUrl: 'https://api.openheaders.io/v2/users',
    });
    if (redirected.kind !== 'update') throw new Error('expected update');
    expect(redirected.next.issuedByWorker).toBe('service-worker');
  });
});

describe('reducer — requestHeadersWireOnly (which request headers only the wire holds)', () => {
  const WIRE = [
    { name: 'X-App', value: '1' },
    { name: 'Cache-Control', value: 'max-age=0' },
  ];

  it('applies the names carried with the on-the-wire set', () => {
    const state = makeLifecycle({ requestHeaders: [{ name: 'X-App', value: '1' }], requestHeadersProvisional: true });
    const r = reduce(state, {
      kind: 'phase',
      tabId: 1,
      requestId: 'req-1',
      patch: { requestHeaders: WIRE, requestHeadersProvisional: false, requestHeadersWireOnly: ['cache-control'] },
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.requestHeaders).toEqual(WIRE);
    expect(r.next.requestHeadersWireOnly).toEqual(['cache-control']);
  });

  it('keeps the names through a patch that says nothing of them', () => {
    const state = makeLifecycle({ requestHeaders: WIRE, requestHeadersWireOnly: ['cache-control'] });
    const r = reduce(state, { kind: 'phase', tabId: 1, requestId: 'req-1', patch: { phase: 'headers-received' } });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.requestHeadersWireOnly).toEqual(['cache-control']);
  });

  it('resets the names on redirect (per-hop — the next hop is held against its own request)', () => {
    const state = makeLifecycle({
      requestHeaders: WIRE,
      requestHeadersProvisional: false,
      requestHeadersWireOnly: ['cache-control'],
    });
    const r = reduce(state, {
      kind: 'redirect',
      tabId: 1,
      requestId: 'req-1',
      hop: {
        sourceUrl: 'https://api.openheaders.io/users',
        redirectUrl: 'https://api.openheaders.io/v2/users',
        statusCode: 307,
        timestampMs: 1_500,
      },
      nextUrl: 'https://api.openheaders.io/v2/users',
    });
    expect(r.kind).toBe('update');
    if (r.kind !== 'update') return;
    expect(r.next.requestHeaders).toBeUndefined();
    expect(r.next.requestHeadersWireOnly).toBeUndefined();
  });
});
