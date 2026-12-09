/**
 * Node-host live refresh scheduler (WS-C C3) — provider + timer plumbing
 * over the shared `RefreshScheduler` core (which runs UNMOCKED here,
 * with its in-memory `setTimeout` adapter under fake timers).
 *
 * The cadence/circuit math (`computeNextFireAt`, `canAttempt`) and every
 * store are mocked: this isolates the host module's own job — feed
 * the core active-workspace entries, fire the runner on cadence, and
 * tear everything down on stop. The math is covered at the core level;
 * the scheduler core's truth table lives in the oracle suite.
 */

import type { WorkflowRunPlace } from '@openheaders/core/execution-place';
import type { LiveWorkflow } from '@openheaders/core/types';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { describeLiveSchedule, startLiveRunner, stopLiveRunner } from '../../../src/daemon/live/live-refresh-scheduler';

const h = vi.hoisted(() => ({
  // core/live
  computeNextFireAt: vi.fn(),
  canAttempt: vi.fn(),
  initialCircuitSnapshot: vi.fn(),
  isWorkflowEffective: vi.fn(),
  isLiveVariableEffective: vi.fn(),
  // stores
  getActiveWorkspaceId: vi.fn(),
  onWorkspaceStoreChange: vi.fn(),
  getLiveWorkflows: vi.fn(),
  getLiveWorkflowInWorkspace: vi.fn(),
  onLiveWorkflowStoreChange: vi.fn(),
  getLiveVariables: vi.fn(),
  getLiveVariablesForWorkflow: vi.fn(),
  getLiveVariablesForWorkflowInWorkspace: vi.fn(),
  onLiveVariableStoreChange: vi.fn(),
  listCachesForWorkflow: vi.fn(),
  markProbeStartForRun: vi.fn(),
  onLiveCacheStoreChange: vi.fn(),
  getActiveEnvironmentId: vi.fn(),
  onEnvironmentStoreChange: vi.fn(),
  getRequest: vi.fn(),
  isRequestStoreHydrated: vi.fn(),
  onRequestStoreChange: vi.fn(),
  // lifted scheduling gate + host-neutral definitional-freshness module
  // (the latter is exhaustively covered by the extension suite; here it
  // is stubbed so the host scheduler test stays on its own plumbing).
  canScheduleWorkflow: vi.fn(),
  startDefinitionalFreshness: vi.fn(),
  stopDefinitionalFreshness: vi.fn(),
  // the place gate and its wake (covered at the engine level)
  gatePlaceForFire: vi.fn(),
  onBackendConnected: vi.fn(),
  // runner
  runRegisteredWorkflowRefresh: vi.fn(),
  workflowRunPlaceFor: vi.fn(),
  // status
  recomputeLiveStatus: vi.fn(),
}));

vi.mock('@openheaders/core/live', () => ({
  computeNextFireAt: h.computeNextFireAt,
  canAttempt: h.canAttempt,
  initialCircuitSnapshot: h.initialCircuitSnapshot,
  isWorkflowEffective: h.isWorkflowEffective,
  isLiveVariableEffective: h.isLiveVariableEffective,
  // The dependency graph (unmocked) walks each workflow's call steps.
  callStepsOf: (workflow: LiveWorkflow) => workflow.steps,
}));
vi.mock('@openheaders/core/utils', () => ({
  logger: { warn: vi.fn(), info: vi.fn(), debug: vi.fn(), error: vi.fn() },
}));
vi.mock('@openheaders/oracle/workspace/extension-workspace-store', () => ({
  getActiveWorkspaceId: h.getActiveWorkspaceId,
  onWorkspaceStoreChange: h.onWorkspaceStoreChange,
}));
vi.mock('@openheaders/oracle/live/live-workflow-store', () => ({
  getLiveWorkflows: h.getLiveWorkflows,
  getLiveWorkflowInWorkspace: h.getLiveWorkflowInWorkspace,
  onLiveWorkflowStoreChange: h.onLiveWorkflowStoreChange,
}));
vi.mock('@openheaders/oracle/live/live-variable-store', () => ({
  getLiveVariables: h.getLiveVariables,
  getLiveVariablesForWorkflow: h.getLiveVariablesForWorkflow,
  getLiveVariablesForWorkflowInWorkspace: h.getLiveVariablesForWorkflowInWorkspace,
  onLiveVariableStoreChange: h.onLiveVariableStoreChange,
}));
vi.mock('@openheaders/oracle/live/live-cache-store', () => ({
  listCachesForWorkflow: h.listCachesForWorkflow,
  markProbeStartForRun: h.markProbeStartForRun,
  onLiveCacheStoreChange: h.onLiveCacheStoreChange,
}));
vi.mock('@openheaders/oracle/entity/environment-store', () => ({
  getActiveEnvironmentId: h.getActiveEnvironmentId,
  onEnvironmentStoreChange: h.onEnvironmentStoreChange,
}));
vi.mock('@openheaders/oracle/entity/request-store', () => ({
  getRequest: h.getRequest,
  isRequestStoreHydrated: h.isRequestStoreHydrated,
  onRequestStoreChange: h.onRequestStoreChange,
}));
vi.mock('@openheaders/oracle/live/scheduling-gate', () => ({
  canScheduleWorkflow: h.canScheduleWorkflow,
}));
vi.mock('@openheaders/oracle/live/definitional-freshness', () => ({
  startDefinitionalFreshness: h.startDefinitionalFreshness,
  stopDefinitionalFreshness: h.stopDefinitionalFreshness,
}));
vi.mock('@openheaders/oracle/live/fire-place-gate', () => ({
  gatePlaceForFire: h.gatePlaceForFire,
  onBackendConnected: h.onBackendConnected,
}));
vi.mock('../../../src/daemon/live/chain-runner', () => ({
  runRegisteredWorkflowRefresh: h.runRegisteredWorkflowRefresh,
  workflowRunPlaceFor: h.workflowRunPlaceFor,
}));
vi.mock('../../../src/daemon/live/live-status', () => ({
  recomputeLiveStatus: h.recomputeLiveStatus,
}));

const reportStatus = vi.fn();

const WF: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wf-1',
  path: 'live/wf-1',
  name: 'WF',
  steps: [],
  refresh: { kind: 'interval', seconds: 60 },
  enabled: true,
  published: true,
};
// A live-variable binding stand-in; only ever flows through mocked store
// reads, so its exact shape is immaterial to these scheduler tests.
const LV = { uid: 'lv-1', name: 'TOKEN', workflowUid: 'wf-1', enabled: true, published: true };

beforeEach(() => {
  vi.clearAllMocks();
  vi.useFakeTimers();
  vi.setSystemTime(0);
  // Deterministic reconcile jitter — the core spreads same-wave arms by
  // random(0..250ms); pin it to 0 so cadence assertions stay exact.
  vi.spyOn(Math, 'random').mockReturnValue(0);

  // Effective + schedulable by default; cache empty; cadence 1s out.
  h.isWorkflowEffective.mockReturnValue(true);
  h.isLiveVariableEffective.mockReturnValue(true);
  h.canScheduleWorkflow.mockReturnValue(true);
  h.canAttempt.mockReturnValue(true);
  h.initialCircuitSnapshot.mockReturnValue({});
  h.computeNextFireAt.mockImplementation((_wf: unknown, _cache: unknown, now: number) => now + 1000);

  h.getActiveWorkspaceId.mockReturnValue('ws-1');
  h.getLiveWorkflows.mockReturnValue([WF]);
  h.getLiveWorkflowInWorkspace.mockReturnValue(WF);
  h.getLiveVariables.mockReturnValue([LV]);
  h.getLiveVariablesForWorkflow.mockReturnValue([LV]);
  h.getLiveVariablesForWorkflowInWorkspace.mockReturnValue([LV]);
  h.listCachesForWorkflow.mockResolvedValue([]);
  h.markProbeStartForRun.mockResolvedValue(undefined);
  h.getActiveEnvironmentId.mockReturnValue(null);
  h.isRequestStoreHydrated.mockReturnValue(false);
  for (const on of [
    h.onWorkspaceStoreChange,
    h.onLiveWorkflowStoreChange,
    h.onLiveVariableStoreChange,
    h.onLiveCacheStoreChange,
    h.onEnvironmentStoreChange,
    h.onRequestStoreChange,
  ]) {
    on.mockReturnValue(() => {});
  }
  h.runRegisteredWorkflowRefresh.mockResolvedValue({ ok: true, skippedStepIds: [] });
  // A host with one place by default: no place to read, the gate lets every fire through.
  h.workflowRunPlaceFor.mockResolvedValue(undefined);
  h.gatePlaceForFire.mockResolvedValue(true);
  h.onBackendConnected.mockReturnValue(() => {});
  h.recomputeLiveStatus.mockResolvedValue(undefined);
});

afterEach(() => {
  stopLiveRunner();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('startLiveRunner', () => {
  it('subscribes to every store-change source exactly once', () => {
    startLiveRunner({ reportStatus });
    expect(h.onWorkspaceStoreChange).toHaveBeenCalledTimes(1);
    expect(h.onLiveWorkflowStoreChange).toHaveBeenCalledTimes(1);
    expect(h.onLiveVariableStoreChange).toHaveBeenCalledTimes(1);
    expect(h.onLiveCacheStoreChange).toHaveBeenCalledTimes(1);
    expect(h.onEnvironmentStoreChange).toHaveBeenCalledTimes(1);
    expect(h.onRequestStoreChange).toHaveBeenCalledTimes(1);
  });

  it('arms a timer that fires the runner for the active workspace entry on cadence', async () => {
    startLiveRunner({ reportStatus });
    await vi.advanceTimersByTimeAsync(0); // settle the initial reconcile
    expect(h.runRegisteredWorkflowRefresh).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000); // reach the cadence target
    expect(h.runRegisteredWorkflowRefresh).toHaveBeenCalledTimes(1);
    expect(h.runRegisteredWorkflowRefresh).toHaveBeenCalledWith({
      workspaceId: 'ws-1',
      workflow: WF,
      environmentId: null,
      trigger: 'schedule',
    });
  });

  it('re-arms off the row as it was after a fire a person stopped, and fires again', async () => {
    h.runRegisteredWorkflowRefresh.mockResolvedValueOnce({ ok: false, stopped: true, stoppedStepId: 'login' });
    startLiveRunner({ reportStatus });
    await vi.advanceTimersByTimeAsync(1000);
    expect(h.runRegisteredWorkflowRefresh).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(1000); // the post-fire re-arm's target
    expect(h.runRegisteredWorkflowRefresh).toHaveBeenCalledTimes(2);
  });

  it('recomputes the live status pill on each reconcile pass', async () => {
    startLiveRunner({ reportStatus });
    await vi.advanceTimersByTimeAsync(0); // settle the initial reconcile
    expect(h.recomputeLiveStatus).toHaveBeenCalledTimes(1);

    // A store-change event drives a debounced reconcile → second recompute.
    const onCache = h.onLiveCacheStoreChange.mock.calls[0]?.[0] as () => void;
    onCache();
    await vi.advanceTimersByTimeAsync(50);
    expect(h.recomputeLiveStatus).toHaveBeenCalledTimes(2);
  });

  it('does not schedule an ineffective workflow', async () => {
    h.canScheduleWorkflow.mockReturnValue(false);
    startLiveRunner({ reportStatus });
    await vi.advanceTimersByTimeAsync(5000);
    expect(h.runRegisteredWorkflowRefresh).not.toHaveBeenCalled();
  });
});

describe('a fire and its workflow’s place', () => {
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
  /** A row whose circuit is open and due: the next fire would be its probe. */
  const DUE_PROBE = { environmentId: null, circuit: { state: 'open', nextAttemptAt: 0 } };

  it('asks the place first, and a place that is not ready is a wait: no run, the circuit not asked, checked again at the next instant', async () => {
    h.listCachesForWorkflow.mockResolvedValue([DUE_PROBE]);
    h.workflowRunPlaceFor.mockResolvedValue(APP_AWAY);
    h.gatePlaceForFire.mockResolvedValue(false);
    startLiveRunner({ reportStatus });

    await vi.advanceTimersByTimeAsync(1000);
    expect(h.workflowRunPlaceFor).toHaveBeenCalledExactlyOnceWith('ws-1', WF);
    expect(h.gatePlaceForFire).toHaveBeenCalledExactlyOnceWith({
      place: APP_AWAY,
      cache: DUE_PROBE,
      workflowUid: 'wf-1',
      environmentId: null,
      workspaceId: 'ws-1',
      nowMs: 1000,
    });
    expect(h.canAttempt).not.toHaveBeenCalled();
    expect(h.markProbeStartForRun).not.toHaveBeenCalled();
    expect(h.runRegisteredWorkflowRefresh).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(1000); // the post-fire re-arm's target
    expect(h.gatePlaceForFire).toHaveBeenCalledTimes(2);
    expect(h.runRegisteredWorkflowRefresh).not.toHaveBeenCalled();
  });

  it('runs once the place is ready, and hands the run the place it read', async () => {
    h.workflowRunPlaceFor.mockResolvedValue(AT_APP);
    startLiveRunner({ reportStatus });

    await vi.advanceTimersByTimeAsync(1000);

    expect(h.workflowRunPlaceFor).toHaveBeenCalledTimes(1);
    expect(h.runRegisteredWorkflowRefresh).toHaveBeenCalledExactlyOnceWith({
      workspaceId: 'ws-1',
      workflow: WF,
      environmentId: null,
      trigger: 'schedule',
      place: AT_APP,
    });
  });

  it('fires the rows that wait the moment a backend’s wire comes up, and no other row', async () => {
    h.listCachesForWorkflow.mockResolvedValue([
      { environmentId: 'env-a', placeWait: { since: 0, place: 'desktop-app', reason: 'preference-unavailable' } },
      { environmentId: 'env-b' },
    ]);
    startLiveRunner({ reportStatus });
    await vi.advanceTimersByTimeAsync(0); // settle the initial reconcile
    const wireCameUp = h.onBackendConnected.mock.calls[0]?.[0] as () => void;

    wireCameUp();
    await vi.advanceTimersByTimeAsync(0);

    expect(h.runRegisteredWorkflowRefresh).toHaveBeenCalledExactlyOnceWith({
      workspaceId: 'ws-1',
      workflow: WF,
      environmentId: 'env-a',
      trigger: 'schedule',
    });
  });
});

describe('stopLiveRunner', () => {
  it('stops hearing of a backend’s wire', () => {
    const unsubscribe = vi.fn();
    h.onBackendConnected.mockReturnValue(unsubscribe);
    startLiveRunner({ reportStatus });

    stopLiveRunner();

    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('tears down timers + subscriptions so no further fire happens', async () => {
    const unsub = vi.fn();
    h.onWorkspaceStoreChange.mockReturnValue(unsub);
    startLiveRunner({ reportStatus });
    await vi.advanceTimersByTimeAsync(0);

    stopLiveRunner();
    expect(unsub).toHaveBeenCalledTimes(1);

    await vi.advanceTimersByTimeAsync(10_000);
    expect(h.runRegisteredWorkflowRefresh).not.toHaveBeenCalled();
  });
});

describe('describeLiveSchedule', () => {
  it('answers nothing while the runner is not started', () => {
    expect(describeLiveSchedule()).toBeNull();
  });

  it('counts the workflows with a refresh armed and names the earliest instant', async () => {
    startLiveRunner({ reportStatus });
    await vi.advanceTimersByTimeAsync(0);
    expect(describeLiveSchedule()).toEqual({ scheduled: 1, nextFireAt: 1000 });
  });

  it('counts a workflow once across its environments, at the earlier of their instants', async () => {
    // The cadence math sees a cache's summary, not its environment — the two rows are told apart by their stamp.
    h.listCachesForWorkflow.mockResolvedValue([
      { environmentId: 'env-a', extractedAt: 100 },
      { environmentId: 'env-b', extractedAt: 200 },
    ]);
    h.computeNextFireAt.mockImplementation((_wf: unknown, cache: { extractedAt?: number } | null, now: number) =>
      cache?.extractedAt === 200 ? now + 400 : now + 1000,
    );
    startLiveRunner({ reportStatus });
    await vi.advanceTimersByTimeAsync(0);
    expect(describeLiveSchedule()).toEqual({ scheduled: 1, nextFireAt: 400 });
  });

  it('reads the timers at each ask — a workflow gone between two asks is gone from the second', async () => {
    startLiveRunner({ reportStatus });
    await vi.advanceTimersByTimeAsync(0);
    expect(describeLiveSchedule()?.scheduled).toBe(1);

    h.getLiveWorkflows.mockReturnValue([]);
    const onWorkflows = h.onLiveWorkflowStoreChange.mock.calls[0]?.[0] as () => void;
    onWorkflows();
    await vi.advanceTimersByTimeAsync(50);
    expect(describeLiveSchedule()).toEqual({ scheduled: 0, nextFireAt: null });
  });

  it('answers none scheduled for a workflow the gate refuses', async () => {
    h.canScheduleWorkflow.mockReturnValue(false);
    startLiveRunner({ reportStatus });
    await vi.advanceTimersByTimeAsync(0);
    expect(describeLiveSchedule()).toEqual({ scheduled: 0, nextFireAt: null });
  });
});
