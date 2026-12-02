/**
 * live-refresh-scheduler — A fire and its workflow's place — the wait for a place that is not ready (the workflow runs plan, Decisions log, S76), the place handed to the run, and the wake when a backend's wire comes up.
 *
 * Shared mock graph + fixtures live in `./_harness`; the static import
 * registers its `vi.mock` calls and `beforeEach`/`afterEach` hooks. The
 * freshly re-imported module is reached as `H.scheduler` (a live binding).
 */

import type { WorkflowRunPlace } from '@openheaders/core/execution-place';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { TestCacheRow } from './_harness';
import * as H from './_harness';

const {
  makeWorkflow,
  makeVariable,
  NOW,
  storeState,
  alarmsCreateMock,
  recordLogMock,
  recordRefreshErrorMock,
  markPlaceWaitForRunMock,
  clearPlaceWaitForRunMock,
  flushAsync,
} = H;

const AT_APP: WorkflowRunPlace = {
  place: 'desktop-app',
  placeName: null,
  state: 'ready',
  reason: { kind: 'delegated', role: 'desktop-app', knobs: [], secretManagers: 0 },
  target: { backendId: 'backend-app' },
};
const APP_AWAY: WorkflowRunPlace = {
  place: 'desktop-app',
  placeName: null,
  state: 'unsupported',
  reason: { kind: 'preference-unavailable', preferred: 'desktop-app' },
  target: null,
};

/** The workflow's row, due: its last run is older than its five-minute interval. */
function dueRow(over: Partial<TestCacheRow> = {}): TestCacheRow {
  return {
    workflowUid: 'wflow001',
    environmentId: null,
    stepCaptures: { fetch: { v: 't-1' } },
    extractedAt: NOW - 600_000,
    expiresAt: null,
    stepResponseBytes: {},
    consecutiveFailures: 0,
    lastExtractorOk: true,
    ...over,
  };
}

const WAITING = { since: NOW - 60_000, place: 'desktop-app', reason: 'preference-unavailable' } as const;

function fire(): Promise<void> {
  return H.scheduler.handleLiveAlarm({
    name: H.scheduler.buildAlarmName('ws-live', 'wflow001', null),
    scheduledTime: NOW,
  } as chrome.alarms.Alarm);
}

function failedLog(): { level: string; context: { errorClass: string } } | undefined {
  const call = recordLogMock.mock.calls.find((c) => (c[0] as { op: string }).op === 'refresh-failed');
  return call?.[0] as { level: string; context: { errorClass: string } } | undefined;
}

beforeEach(() => {
  // Another file's offline cases can leave `navigator.onLine` false; the place gate sits behind that one.
  Object.defineProperty(globalThis.navigator, 'onLine', { value: true, configurable: true, writable: true });
  storeState.workflows = [makeWorkflow()];
  storeState.variables = [makeVariable()];
  storeState.caches = [dueRow()];
});

describe('a fire whose place is not ready', () => {
  it('runs nothing and records no failure: the gate keeps the row’s mark of the wait', async () => {
    const refreshWorkflow = vi.fn();
    H.scheduler.__setLiveRefreshAdapter(H.makeRunner({ runPlaceFor: async () => APP_AWAY, refreshWorkflow }));

    await fire();

    expect(refreshWorkflow).not.toHaveBeenCalled();
    expect(recordRefreshErrorMock).not.toHaveBeenCalled();
    expect(markPlaceWaitForRunMock).toHaveBeenCalledExactlyOnceWith(
      'wflow001',
      null,
      { place: 'desktop-app', reason: 'preference-unavailable' },
      expect.any(Number),
      'ws-live',
    );
  });

  it('logs the wait at info, by its own class', async () => {
    H.scheduler.__setLiveRefreshAdapter(H.makeRunner({ runPlaceFor: async () => APP_AWAY, refreshWorkflow: vi.fn() }));

    await fire();

    expect(failedLog()).toMatchObject({ level: 'info', context: { errorClass: 'PlaceWait' } });
  });

  it('re-arms the alarm, so the place is checked again', async () => {
    H.scheduler.__setLiveRefreshAdapter(H.makeRunner({ runPlaceFor: async () => APP_AWAY, refreshWorkflow: vi.fn() }));
    alarmsCreateMock.mockClear();

    await fire();

    expect(alarmsCreateMock).toHaveBeenCalledTimes(1);
  });

  it('is asked before the circuit: a row whose probe is due waits, and no probe is counted', async () => {
    storeState.caches = [
      dueRow({
        consecutiveFailures: 3,
        circuit: {
          state: 'open',
          consecutiveFailures: 3,
          consecutiveOpenings: 1,
          nextAttemptAt: 0,
          halfOpenAttempts: 0,
          lastSuccessAt: null,
          lastErrorAt: NOW - 600_000,
        },
      }),
    ];
    H.scheduler.__setLiveRefreshAdapter(H.makeRunner({ runPlaceFor: async () => APP_AWAY, refreshWorkflow: vi.fn() }));

    await fire();

    expect(failedLog()?.context.errorClass).toBe('PlaceWait');
    expect(recordRefreshErrorMock).not.toHaveBeenCalled();
  });
});

describe('a fire whose place is ready', () => {
  it('asks the place once and hands the run what it read', async () => {
    const runPlaceFor = vi.fn(async () => AT_APP);
    const refreshWorkflow = vi.fn();
    H.scheduler.__setLiveRefreshAdapter(H.makeRunner({ runPlaceFor, refreshWorkflow }));

    await fire();

    expect(runPlaceFor).toHaveBeenCalledExactlyOnceWith('ws-live', storeState.workflows[0]);
    expect(refreshWorkflow).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ workspaceId: 'ws-live', environmentId: null, trigger: 'schedule', place: AT_APP }),
    );
    expect(markPlaceWaitForRunMock).not.toHaveBeenCalled();
    expect(clearPlaceWaitForRunMock).not.toHaveBeenCalled();
  });

  it('lifts the mark a waiting fire left, then runs', async () => {
    storeState.caches = [dueRow({ placeWait: WAITING })];
    const refreshWorkflow = vi.fn();
    H.scheduler.__setLiveRefreshAdapter(H.makeRunner({ runPlaceFor: async () => AT_APP, refreshWorkflow }));

    await fire();

    expect(clearPlaceWaitForRunMock).toHaveBeenCalledExactlyOnceWith('wflow001', null, 'ws-live');
    expect(refreshWorkflow).toHaveBeenCalledTimes(1);
  });

  it('runs as before where the adapter answers no place: the run is handed none', async () => {
    const refreshWorkflow = vi.fn();
    H.scheduler.__setLiveRefreshAdapter(H.makeRunner({ refreshWorkflow }));

    await fire();

    expect(refreshWorkflow).toHaveBeenCalledTimes(1);
    expect(refreshWorkflow.mock.calls[0][0]).not.toHaveProperty('place');
  });
});

describe('a backend’s wire coming up', () => {
  async function wireComesUp(): Promise<void> {
    const { reportBackendSyncStatus } = await import('@openheaders/oracle/sync/client/sync-status-aggregate');
    reportBackendSyncStatus('backend-app', { state: 'green', message: 'Connected' });
    await flushAsync();
  }

  it('fires the row that waits at once, without its alarm', async () => {
    storeState.caches = [dueRow({ placeWait: WAITING })];
    const refreshWorkflow = vi.fn();
    H.scheduler.__setLiveRefreshAdapter(H.makeRunner({ runPlaceFor: async () => AT_APP, refreshWorkflow }));
    H.scheduler.startLiveScheduler();

    await wireComesUp();

    expect(refreshWorkflow).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ workspaceId: 'ws-live', environmentId: null, trigger: 'schedule', place: AT_APP }),
    );
  });

  it('fires no row that does not wait', async () => {
    const refreshWorkflow = vi.fn();
    H.scheduler.__setLiveRefreshAdapter(H.makeRunner({ runPlaceFor: async () => AT_APP, refreshWorkflow }));
    H.scheduler.startLiveScheduler();

    await wireComesUp();

    expect(refreshWorkflow).not.toHaveBeenCalled();
  });

  it('is heard no more once the scheduler is stopped', async () => {
    storeState.caches = [dueRow({ placeWait: WAITING })];
    const refreshWorkflow = vi.fn();
    H.scheduler.__setLiveRefreshAdapter(H.makeRunner({ runPlaceFor: async () => AT_APP, refreshWorkflow }));
    H.scheduler.startLiveScheduler();
    H.scheduler.stopLiveScheduler();

    await wireComesUp();

    expect(refreshWorkflow).not.toHaveBeenCalled();
  });
});
