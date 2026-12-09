/**
 * live-refresh-scheduler — Alarm codec, scheduling gate, schedule/cancel, and cache-summary projection.
 *
 * Shared mock graph + fixtures live in `./_harness`; the static import
 * registers its `vi.mock` calls and `beforeEach`/`afterEach` hooks. The
 * freshly re-imported module is reached as `H.scheduler` (a live binding).
 */

import { describe, expect, it } from 'vitest';
import * as H from './_harness';

const { makeWorkflow, makeRequest, NOW, storeState, alarmsCreateMock, alarmsClearMock } = H;

// ── Alarm name codec ──────────────────────────────────────────────

describe('alarm name codec', () => {
  it('round-trips (workspaceId, workflowUid, environmentId)', () => {
    const name = H.scheduler.buildAlarmName('ws-1', 'wflow001', 'env-prod');
    expect(name.startsWith('live-refresh:')).toBe(true);
    expect(H.scheduler.parseAlarmName(name)).toEqual({
      workspaceId: 'ws-1',
      workflowUid: 'wflow001',
      environmentId: 'env-prod',
    });
  });

  it('round-trips null environment id', () => {
    const name = H.scheduler.buildAlarmName('ws-1', 'wflow001', null);
    expect(H.scheduler.parseAlarmName(name)?.environmentId).toBeNull();
  });

  it('returns null for non-live alarms', () => {
    expect(H.scheduler.parseAlarmName('oauth-refresh:xxx')).toBeNull();
    expect(H.scheduler.parseAlarmName('unrelated')).toBeNull();
  });

  it('isLiveRefreshAlarm filters correctly', () => {
    expect(
      H.scheduler.isLiveRefreshAlarm({ name: H.scheduler.buildAlarmName('a', 'b', null) } as chrome.alarms.Alarm),
    ).toBe(true);
    expect(H.scheduler.isLiveRefreshAlarm({ name: 'oauth-refresh:x' } as chrome.alarms.Alarm)).toBe(false);
  });
});

// ── canScheduleWorkflow ───────────────────────────────────────────

describe('canScheduleWorkflow', () => {
  it('true when the workflow is published, enabled and complete', () => {
    expect(H.scheduler.canScheduleWorkflow(makeWorkflow())).toBe(true);
  });

  it('false when workflow is disabled', () => {
    expect(H.scheduler.canScheduleWorkflow(makeWorkflow({ enabled: false }))).toBe(false);
  });

  it('true for a workflow that holds a session step: the shared gate asks no kind of step', () => {
    const listen = {
      uid: 'stplistn',
      id: 'probe',
      action: 'listen' as const,
      sessionRequestUid: 'mqttprob',
      timeoutMs: 5_000,
      captures: [],
    };
    expect(H.scheduler.canScheduleWorkflow(makeWorkflow({ steps: [listen, ...makeWorkflow().steps] }))).toBe(true);
  });

  it('false when a step references a request that was deleted', () => {
    storeState.requestStoreHydrated = true;
    // `reqfetch1` deliberately not seeded — the backing request is gone.
    expect(H.scheduler.canScheduleWorkflow(makeWorkflow())).toBe(false);
  });

  it('true when every step still resolves to an existing request', () => {
    storeState.requestStoreHydrated = true;
    storeState.requests.set('reqfetch1', makeRequest());
    expect(H.scheduler.canScheduleWorkflow(makeWorkflow())).toBe(true);
  });

  it('skips the request-resolution check while the request store is cold', () => {
    // Not hydrated + `reqfetch1` unseeded — a cold-wake window must not
    // strip the alarm; the resolution gate stays dormant until hydrate.
    storeState.requestStoreHydrated = false;
    expect(H.scheduler.canScheduleWorkflow(makeWorkflow())).toBe(true);
  });

  it('false while a person paused the schedule, whatever the field holds', () => {
    expect(H.scheduler.canScheduleWorkflow(makeWorkflow({ schedulePausedAt: NOW }))).toBe(false);
    expect(H.scheduler.canScheduleWorkflow(makeWorkflow({ schedulePausedAt: 0 }))).toBe(false);
  });
});

// ── Schedule + cancel ─────────────────────────────────────────────

describe('scheduleLiveWorkflowRefresh', () => {
  it('creates an alarm for an eligible interval-based workflow', async () => {
    const scheduled = await H.scheduler.scheduleLiveWorkflowRefresh(
      {
        workspaceId: 'ws-live',
        workflow: makeWorkflow({ refresh: { kind: 'interval', seconds: 300 } }),
        cache: null,
        environmentId: null,
      },
      NOW,
    );
    expect(scheduled).toBe(true);
    expect(alarmsCreateMock).toHaveBeenCalledOnce();
    const [name, info] = alarmsCreateMock.mock.calls[0];
    expect(name).toBe(H.scheduler.buildAlarmName('ws-live', 'wflow001', null));
    expect(info.when).toBe(NOW + H.scheduler.MIN_ALARM_DELAY_MS);
  });

  it("arms one for a workflow no live variable reads: a schedule is the workflow's own", async () => {
    storeState.variables = [];
    const scheduled = await H.scheduler.scheduleLiveWorkflowRefresh(
      {
        workspaceId: 'ws-live',
        workflow: makeWorkflow({ refresh: { kind: 'interval', seconds: 300 } }),
        cache: null,
        environmentId: null,
      },
      NOW,
    );
    expect(scheduled).toBe(true);
    expect(alarmsCreateMock).toHaveBeenCalledOnce();
  });

  it('arms nothing for a workflow its runner does not run whole, and clears the alarm it had', async () => {
    H.scheduler.__setLiveRefreshAdapter(H.makeRunner({ runsWhole: () => false }));
    const scheduled = await H.scheduler.scheduleLiveWorkflowRefresh(
      {
        workspaceId: 'ws-live',
        workflow: makeWorkflow({ refresh: { kind: 'interval', seconds: 300 } }),
        cache: null,
        environmentId: null,
      },
      NOW,
    );
    expect(scheduled).toBe(false);
    expect(alarmsCreateMock).not.toHaveBeenCalled();
    expect(alarmsClearMock).toHaveBeenCalledWith(H.scheduler.buildAlarmName('ws-live', 'wflow001', null));
  });

  it('arms a row whose recipe changed at its own tick, not at the floor: an edit never starts a run', async () => {
    const scheduled = await H.scheduler.scheduleLiveWorkflowRefresh(
      {
        workspaceId: 'ws-live',
        workflow: makeWorkflow({ refresh: { kind: 'interval', seconds: 300 } }),
        cache: {
          workflowUid: 'wflow001',
          environmentId: null,
          stepCaptures: { fetch: { v: 'x' } },
          extractedAt: NOW - 10_000,
          expiresAt: NOW + 290_000,
          stepResponseBytes: {},
          consecutiveFailures: 0,
          lastExtractorOk: true,
          circuit: {
            state: 'closed',
            consecutiveFailures: 0,
            consecutiveOpenings: 0,
            nextAttemptAt: null,
            halfOpenAttempts: 0,
            lastSuccessAt: NOW - 10_000,
            lastErrorAt: null,
          },
          definitionallyStale: true,
          definitionallyStaleSince: NOW - 1_000,
        },
        environmentId: null,
      },
      NOW,
    );
    expect(scheduled).toBe(true);
    expect(alarmsCreateMock.mock.calls[0][1].when).toBe(NOW + 290_000);
  });

  it('skips + cancels manual-policy workflows', async () => {
    const scheduled = await H.scheduler.scheduleLiveWorkflowRefresh(
      {
        workspaceId: 'ws-live',
        workflow: makeWorkflow({ refresh: { kind: 'manual' } }),
        cache: null,
        environmentId: null,
      },
      NOW,
    );
    expect(scheduled).toBe(false);
    expect(alarmsCreateMock).not.toHaveBeenCalled();
    expect(alarmsClearMock).toHaveBeenCalled();
  });

  it('cancels alarm for a disabled workflow', async () => {
    await H.scheduler.scheduleLiveWorkflowRefresh(
      {
        workspaceId: 'ws-live',
        workflow: makeWorkflow({ enabled: false }),
        cache: null,
        environmentId: null,
      },
      NOW,
    );
    expect(alarmsCreateMock).not.toHaveBeenCalled();
    expect(alarmsClearMock).toHaveBeenCalled();
  });

  it('arms nothing for a paused schedule and clears the alarm it had; resumed, it arms again', async () => {
    const entry = {
      workspaceId: 'ws-live',
      cache: null,
      environmentId: null,
    };
    const interval = { kind: 'interval' as const, seconds: 300 };
    const paused = makeWorkflow({ refresh: interval, schedulePausedAt: NOW });
    expect(await H.scheduler.scheduleLiveWorkflowRefresh({ ...entry, workflow: paused }, NOW)).toBe(false);
    expect(alarmsCreateMock).not.toHaveBeenCalled();
    expect(alarmsClearMock).toHaveBeenCalledWith(H.scheduler.buildAlarmName('ws-live', 'wflow001', null));

    const resumed = makeWorkflow({ refresh: interval });
    expect(await H.scheduler.scheduleLiveWorkflowRefresh({ ...entry, workflow: resumed }, NOW)).toBe(true);
    expect(alarmsCreateMock).toHaveBeenCalledOnce();
  });

  it('cancelLiveWorkflowRefresh clears the alarm by name', async () => {
    await H.scheduler.cancelLiveWorkflowRefresh('ws-live', 'wflow001', 'env-prod');
    expect(alarmsClearMock).toHaveBeenCalledWith(H.scheduler.buildAlarmName('ws-live', 'wflow001', 'env-prod'));
  });
});

// ── Cache summary projection ──────────────────────────────────────

describe('toCacheSummary', () => {
  it('returns null for null input', () => {
    expect(H.scheduler.toCacheSummary(null)).toBeNull();
  });

  it('projects extractedAt / captures / failure state + circuit snapshot', () => {
    const circuit = {
      state: 'closed' as const,
      consecutiveFailures: 2,
      consecutiveOpenings: 0,
      nextAttemptAt: null,
      halfOpenAttempts: 0,
      lastSuccessAt: null,
      lastErrorAt: NOW - 30_000,
    };
    const summary = H.scheduler.toCacheSummary({
      workflowUid: 'wflow001',
      environmentId: null,
      stepCaptures: { fetch: { v: 'x' } },
      extractedAt: NOW - 10_000,
      expiresAt: null,
      stepResponseBytes: {},
      consecutiveFailures: 2,
      lastErrorAt: NOW - 30_000,
      lastExtractorOk: false,
      circuit,
    });
    expect(summary).toEqual({
      extractedAt: NOW - 10_000,
      stepCaptures: { fetch: { v: 'x' } },
      consecutiveFailures: 2,
      lastErrorAt: NOW - 30_000,
      circuit,
    });
  });

  it('defaults missing circuit to the initial closed snapshot', () => {
    // Normalize-on-read is the belt; this is the braces. toCacheSummary
    // must project a usable circuit even when the input row predates
    // the field — the cadence path dereferences `circuit.state` without
    // guarding.
    const summary = H.scheduler.toCacheSummary({
      workflowUid: 'wflow001',
      environmentId: null,
      stepCaptures: {},
      extractedAt: NOW,
      expiresAt: null,
      stepResponseBytes: {},
      consecutiveFailures: 0,
      lastExtractorOk: true,
      // circuit: absent
    } as unknown as Parameters<typeof H.scheduler.toCacheSummary>[0]);
    expect(summary?.circuit).toEqual({
      state: 'closed',
      consecutiveFailures: 0,
      consecutiveOpenings: 0,
      nextAttemptAt: null,
      halfOpenAttempts: 0,
      lastSuccessAt: null,
      lastErrorAt: null,
    });
  });
});
