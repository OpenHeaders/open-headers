import { describe, expect, it } from 'vitest';
import {
  type CacheSummary,
  computeDeferredFireAt,
  computeNextFireAt,
  DEFAULT_PEER_DEFER_LEAD_MS,
  DEFAULT_REFRESH_LEAD_MS,
  FRESHNESS_PROPAGATION_BUDGET_MS,
  isFreshnessBudgetSound,
  isWithinDeferHatchWindow,
  MAX_BACKOFF_SECONDS,
  MIN_ALARM_DELAY_MS,
} from '../../src/live/refresh-cadence';
import type { LiveWorkflow, RefreshPolicy } from '../../src/types/live';

const NOW = 1_700_000_000_000;

function makeWorkflow(refresh: RefreshPolicy, overrides: Partial<LiveWorkflow> = {}): LiveWorkflow {
  return {
    schemaVersion: 5,
    uid: 'wflow001',
    path: 'live-workflows/demo-wflow001',
    name: 'Demo',
    enabled: true,
    refresh,
    steps: [
      {
        uid: 'stpfetch',
        id: 'fetch',
        requestUid: 'reqfetch1',
        captures: [
          { uid: 'capvalue', name: 'value', extractor: { kind: 'whole-body' } },
          { uid: 'capexpin', name: 'expires_in', extractor: { kind: 'json-path', path: '$.expires_in' } },
          { uid: 'capexpat', name: 'exp', extractor: { kind: 'json-path', path: '$.exp' } },
        ],
      },
    ],
    ...overrides,
  };
}

function makeCache(overrides: Partial<CacheSummary> = {}): CacheSummary {
  return {
    extractedAt: NOW - 10_000,
    stepCaptures: {},
    consecutiveFailures: 0,
    ...overrides,
  };
}

describe('computeNextFireAt — manual', () => {
  it('returns null regardless of cache state', () => {
    const wf = makeWorkflow({ kind: 'manual' });
    expect(computeNextFireAt(wf, null, NOW)).toBeNull();
    expect(computeNextFireAt(wf, makeCache(), NOW)).toBeNull();
  });
});

describe('computeNextFireAt — interval', () => {
  it('fires at extractedAt + interval on healthy path', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 300 });
    const cache = makeCache({ extractedAt: NOW - 10_000 });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(cache.extractedAt! + 300_000);
  });

  it('clamps to MIN_ALARM_DELAY when the computed target is in the past', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 60 });
    const cache = makeCache({ extractedAt: NOW - 10 * 60_000 }); // 10 minutes old
    const result = computeNextFireAt(wf, cache, NOW);
    expect(result).toBe(NOW + MIN_ALARM_DELAY_MS);
  });

  it('fires ASAP (min delay) when never refreshed', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 300 });
    expect(computeNextFireAt(wf, null, NOW)).toBe(NOW + MIN_ALARM_DELAY_MS);
  });
});

describe('computeNextFireAt — expires-in', () => {
  it('computes fire = extractedAt + expires_in - leadSeconds', () => {
    const wf = makeWorkflow({ kind: 'expires-in', stepId: 'fetch', captureName: 'expires_in', leadSeconds: 60 });
    const cache = makeCache({
      extractedAt: NOW,
      stepCaptures: { fetch: { expires_in: '600' } },
    });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + 600_000 - 60_000);
  });

  it('kicks a fast retry when the capture is missing', () => {
    const wf = makeWorkflow({ kind: 'expires-in', stepId: 'fetch', captureName: 'expires_in', leadSeconds: 60 });
    const cache = makeCache({ extractedAt: NOW - 1000, stepCaptures: {} });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + MIN_ALARM_DELAY_MS);
  });

  it('kicks a fast retry when the capture is non-numeric', () => {
    const wf = makeWorkflow({ kind: 'expires-in', stepId: 'fetch', captureName: 'expires_in', leadSeconds: 60 });
    const cache = makeCache({ extractedAt: NOW - 1000, stepCaptures: { fetch: { expires_in: 'abc' } } });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + MIN_ALARM_DELAY_MS);
  });

  it('fires ASAP when never refreshed', () => {
    const wf = makeWorkflow({ kind: 'expires-in', stepId: 'fetch', captureName: 'expires_in', leadSeconds: 60 });
    expect(computeNextFireAt(wf, null, NOW)).toBe(NOW + MIN_ALARM_DELAY_MS);
  });
});

describe('computeNextFireAt — expires-at', () => {
  it('computes fire = absolute - leadSeconds', () => {
    const wf = makeWorkflow({ kind: 'expires-at', stepId: 'fetch', captureName: 'exp', leadSeconds: 30 });
    const absolute = NOW + 2 * 60_000;
    const cache = makeCache({
      extractedAt: NOW,
      stepCaptures: { fetch: { exp: String(absolute) } },
    });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(absolute - 30_000);
  });

  it('respects the min-delay floor when the computed target is past', () => {
    const wf = makeWorkflow({ kind: 'expires-at', stepId: 'fetch', captureName: 'exp', leadSeconds: 30 });
    const cache = makeCache({
      extractedAt: NOW - 60_000,
      stepCaptures: { fetch: { exp: String(NOW - 10_000) } },
    });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + MIN_ALARM_DELAY_MS);
  });
});

describe('computeNextFireAt — backoff', () => {
  it('applies 60·2^(n-1) on failure state (n=1)', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 300 });
    const cache = makeCache({ consecutiveFailures: 1, lastErrorAt: NOW });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + 60_000);
  });

  it('doubles on each consecutive failure', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 300 });
    // n=3 → 60 * 2^2 = 240s
    const cache = makeCache({ consecutiveFailures: 3, lastErrorAt: NOW });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + 240_000);
  });

  it('caps backoff at MAX_BACKOFF_SECONDS', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 300 });
    // n=20 would explode; capped at 3600s
    const cache = makeCache({ consecutiveFailures: 20, lastErrorAt: NOW });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + MAX_BACKOFF_SECONDS * 1000);
  });

  it('overrides manual policy with backoff once failures accumulate', () => {
    // Defensive: the scheduler shouldn't re-fire a manual workflow on its
    // own, but if the caller explicitly asks for the next-fire-at with a
    // failure in play, we serve the backoff tick rather than null.
    const wf = makeWorkflow({ kind: 'manual' });
    const cache = makeCache({ consecutiveFailures: 1, lastErrorAt: NOW });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + 60_000);
  });

  it('clamps backoff target to min-delay when lastErrorAt is old', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 300 });
    const cache = makeCache({ consecutiveFailures: 1, lastErrorAt: NOW - 120_000 });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + MIN_ALARM_DELAY_MS);
  });
});

describe('computeNextFireAt — definitionally stale', () => {
  it('fires ASAP for a flagged row whose interval has not elapsed', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 300 });
    // Healthy cadence would be extractedAt + 300s — far in the future.
    const cache = makeCache({ extractedAt: NOW - 10_000, definitionallyStale: true });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + MIN_ALARM_DELAY_MS);
  });

  it('fires ASAP for a flagged expires-at row not yet near expiry', () => {
    const wf = makeWorkflow({ kind: 'expires-at', stepId: 'fetch', captureName: 'exp', leadSeconds: 30 });
    const cache = makeCache({
      extractedAt: NOW - 10_000,
      stepCaptures: { fetch: { exp: String(NOW + 3_600_000) } },
      definitionallyStale: true,
    });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + MIN_ALARM_DELAY_MS);
  });

  it('still returns null for a flagged manual workflow — the flag never auto-runs', () => {
    const wf = makeWorkflow({ kind: 'manual' });
    const cache = makeCache({ definitionallyStale: true });
    expect(computeNextFireAt(wf, cache, NOW)).toBeNull();
  });

  it('backoff takes precedence over the flag — a failing flagged row stays on its curve', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 300 });
    const cache = makeCache({ consecutiveFailures: 1, lastErrorAt: NOW, definitionallyStale: true });
    // Without precedence the flag would hot-loop a failing workflow at
    // the alarm floor; the backoff tick (60s) must win.
    expect(computeNextFireAt(wf, cache, NOW)).toBe(NOW + 60_000);
  });
});

describe('computeNextFireAt — a server asked to wait', () => {
  const ASKED = NOW + 900_000;

  it('moves a failing row’s next attempt to the server’s time', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 300 });
    const cache = makeCache({ consecutiveFailures: 1, lastErrorAt: NOW, serverWaitUntil: ASKED });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(ASKED);
  });

  it('holds a healthy row’s next run where the server’s time is the later one', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 300 });
    expect(computeNextFireAt(wf, makeCache({ serverWaitUntil: ASKED }), NOW)).toBe(ASKED);
  });

  it('moves a fire later only: a schedule or a paused circuit past the server’s time keeps its own', () => {
    const hourly = makeWorkflow({ kind: 'interval', seconds: 3600 });
    const healthy = makeCache({ serverWaitUntil: ASKED });
    expect(computeNextFireAt(hourly, healthy, NOW)).toBe(healthy.extractedAt! + 3_600_000);

    const paused = makeCache({
      consecutiveFailures: 3,
      lastErrorAt: NOW,
      serverWaitUntil: ASKED,
      circuit: {
        state: 'open',
        consecutiveFailures: 3,
        consecutiveOpenings: 4,
        nextAttemptAt: NOW + 1_800_000,
        halfOpenAttempts: 0,
        lastSuccessAt: null,
        lastErrorAt: NOW,
      },
    });
    expect(computeNextFireAt(hourly, paused, NOW)).toBe(NOW + 1_800_000);
  });

  it('is nothing once it has passed', () => {
    const wf = makeWorkflow({ kind: 'interval', seconds: 300 });
    const cache = makeCache({ serverWaitUntil: NOW - 1 });
    expect(computeNextFireAt(wf, cache, NOW)).toBe(cache.extractedAt! + 300_000);
  });

  it('makes no fire for a workflow run by hand only', () => {
    const wf = makeWorkflow({ kind: 'manual' });
    expect(computeNextFireAt(wf, makeCache({ serverWaitUntil: ASKED }), NOW)).toBeNull();
  });
});

describe('cadence ownership — computeDeferredFireAt / isWithinDeferHatchWindow', () => {
  it('arms the safety fire at expiresAt − default peer lead when expiry is far', () => {
    const expiresAt = NOW + 3_600_000; // 1h out
    expect(computeDeferredFireAt(expiresAt, NOW)).toBe(expiresAt - DEFAULT_PEER_DEFER_LEAD_MS);
  });

  it('fires later than the backend producer lead (peer waits closer to expiry)', () => {
    const expiresAt = NOW + 3_600_000;
    // The backend fires at its larger DEFAULT_REFRESH_LEAD_MS; the peer's
    // deferred safety fire (smaller DEFAULT_PEER_DEFER_LEAD_MS) is strictly
    // later, so the backend gets the first shot in steady state.
    const backendLeadFire = expiresAt - DEFAULT_REFRESH_LEAD_MS;
    expect(computeDeferredFireAt(expiresAt, NOW)).toBeGreaterThan(backendLeadFire);
  });

  it('clamps to the MV3 alarm floor when expiry is already near', () => {
    const expiresAt = NOW + 10_000; // 10s out — inside the 30s lead
    expect(computeDeferredFireAt(expiresAt, NOW)).toBe(NOW + MIN_ALARM_DELAY_MS);
  });

  it('honours an explicit lead override', () => {
    const expiresAt = NOW + 3_600_000;
    expect(computeDeferredFireAt(expiresAt, NOW, 90_000)).toBe(expiresAt - 90_000);
  });

  it('isWithinDeferHatchWindow is false before the threshold, true at/after it', () => {
    const expiresAt = NOW + 100_000;
    expect(isWithinDeferHatchWindow(expiresAt, NOW)).toBe(false);
    // At exactly expiresAt − lead the hatch opens.
    expect(isWithinDeferHatchWindow(expiresAt, expiresAt - DEFAULT_PEER_DEFER_LEAD_MS)).toBe(true);
    // And past it.
    expect(isWithinDeferHatchWindow(expiresAt, expiresAt - 5_000)).toBe(true);
  });
});

describe('freshness budget (WS-C C11)', () => {
  it('backend lead covers the full propagation budget', () => {
    // The producer must fire early enough to outrun an evicted consumer's
    // wake + reconnect + catch-up + recompile.
    expect(DEFAULT_REFRESH_LEAD_MS).toBeGreaterThanOrEqual(FRESHNESS_PROPAGATION_BUDGET_MS);
  });

  it('peer self-rescue lead sits strictly below the backend lead', () => {
    // The race-safety invariant: the backend always fires first, so the
    // peer's safety fire only lands when the backend has gone silent.
    expect(DEFAULT_PEER_DEFER_LEAD_MS).toBeLessThan(DEFAULT_REFRESH_LEAD_MS);
  });

  it('peer lead is never below the MV3 alarm floor', () => {
    // A lead under the floor would clamp away, collapsing the gap.
    expect(DEFAULT_PEER_DEFER_LEAD_MS).toBeGreaterThanOrEqual(MIN_ALARM_DELAY_MS);
  });

  it('isFreshnessBudgetSound holds for the shipped constants', () => {
    expect(isFreshnessBudgetSound()).toBe(true);
  });
});
