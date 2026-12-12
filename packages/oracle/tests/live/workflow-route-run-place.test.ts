/**
 * Where a run's connections open, as the workflow route asks its host:
 * once a run, before the first step. A host that answers no place runs
 * over its own transports; a place that is ready on another backend
 * hands every step that backend's; a place that is not ready refuses the
 * run by its sentence, and nothing is sent.
 *
 * The pure runner, the adapter, the session host and the stores are
 * stubbed — this pins the route's glue alone.
 */

import type { WorkflowRunPlace } from '@openheaders/core/execution-place';
import { type RunExecutedOn, UNKNOWN_STEP_PHASE, type WorkflowRunEvent } from '@openheaders/core/live';
import type { LiveWorkflow } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  runChain: vi.fn(),
  buildChainFetchAdapter: vi.fn((_options: { transport: unknown }) => ({ executeStep: vi.fn() })),
  buildRefreshOAuthHook: vi.fn((_workspaceId: unknown, _transport: unknown) => async () => null),
  createMqttRunSessionHost: vi.fn((_options: { transport: unknown; executedOn: () => unknown }) => ({
    open: vi.fn(),
  })),
  putWorkflowRunCache: vi.fn(),
  recordRefreshError: vi.fn(),
  recordManualBypassFailureForRun: vi.fn(),
  events: [] as unknown[],
}));

vi.mock('@openheaders/core/live', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/core/live')>()),
  runChain: h.runChain,
}));
vi.mock('../../src/live/request-exec/chain-adapter', () => ({
  buildChainFetchAdapter: h.buildChainFetchAdapter,
}));
vi.mock('../../src/live/request-exec/chain-template-resolver', () => ({
  createChainTemplateResolver: () => async (template: string) => ({ value: template, sensitive: false }),
}));
vi.mock('../../src/live/request-exec/oauth-refresh', () => ({
  buildRefreshOAuthHook: h.buildRefreshOAuthHook,
}));
vi.mock('../../src/live/mqtt-exec/run-session', () => ({
  createMqttRunSessionHost: h.createMqttRunSessionHost,
}));
vi.mock('../../src/sync/service', () => ({
  snapshotMqttRequestPostStates: () => [],
}));
vi.mock('../../src/live/live-cache-store', () => ({
  putWorkflowRunCache: h.putWorkflowRunCache,
  recordRefreshError: h.recordRefreshError,
  recordManualBypassFailureForRun: h.recordManualBypassFailureForRun,
}));
vi.mock('../../src/live/live-variable-store', () => ({
  publishLiveVariablesProducedByRun: vi.fn(async () => {}),
}));
vi.mock('../../src/live/workflow-run-feed', () => ({
  openWorkflowRunFeed: () => (event: unknown) => {
    h.events.push(event);
  },
}));
vi.mock('../../src/live/execution-policy-resolver', () => ({
  deriveExecutionPolicyForWorkflow: () => ({ policy: 'idempotent', reasons: [], credentialStepIds: new Set<string>() }),
}));
vi.mock('../../src/live/script-host/capability', () => ({
  getHostScriptCapability: () => null,
  resolveScriptRunner: async () => null,
  resolveSessionScriptHost: async () => null,
}));

import type { WorkflowRouteHost } from '../../src/live/workflow-route/host';
import { runRegisteredWorkflowRefresh, runWorkflowRefresh } from '../../src/live/workflow-route/run';

const WORKSPACE = 'ws-team';
const SERVER = 'backend-server';

const WORKFLOW: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wftokens',
  path: 'live-workflows/tokens-wftokens',
  name: 'Tokens',
  steps: [
    { uid: 'stptoken', id: 'token', requestUid: 'reqtoken', captures: [] },
    { uid: 'stpprofi', id: 'profile', requestUid: 'reqprofi', captures: [] },
  ],
  refresh: { kind: 'manual' },
  enabled: true,
  published: true,
};

const HERE: WorkflowRunPlace = {
  place: 'here',
  placeName: null,
  state: 'ready',
  reason: { kind: 'runs-here' },
  target: null,
};
const ON_SERVER: WorkflowRunPlace = {
  place: 'workspace-server',
  placeName: 'Acme',
  state: 'ready',
  reason: { kind: 'delegated', role: 'workspace-server', knobs: [], secretManagers: 0 },
  target: { backendId: SERVER },
};
const SERVER_DOWN: WorkflowRunPlace = {
  place: 'workspace-server',
  placeName: null,
  state: 'unsupported',
  reason: { kind: 'preference-unavailable', preferred: 'workspace-server' },
  target: null,
};
const SERVER_DOWN_SENTENCE = "This workflow is set to run on the workspace's server, and none is connected.";

const requestTransport = { send: vi.fn(), sendStreaming: vi.fn() };
const mqttTransport = { connect: vi.fn() };
const ANSWERED_BY: RunExecutedOn = { kind: 'backend', name: 'Acme' };

function host(place?: WorkflowRunPlace) {
  const asked = {
    place: vi.fn(async () => place ?? HERE),
    request: vi.fn(() => requestTransport),
    mqtt: vi.fn(() => ({ transport: mqttTransport, executedOn: () => ANSWERED_BY })),
  };
  const seam: WorkflowRouteHost = {
    requestTransportFor: asked.request,
    mqttTransportFor: asked.mqtt,
    ...(place !== undefined ? { runPlaceFor: asked.place } : {}),
  };
  return { seam, asked };
}

const args = { workspaceId: WORKSPACE, workflow: WORKFLOW, environmentId: null };

beforeEach(() => {
  vi.clearAllMocks();
  h.events.length = 0;
  h.runChain.mockResolvedValue({
    ok: true,
    stepCaptures: new Map(),
    stepResponseBytes: new Map(),
    stepAttempts: new Map(),
    completedAt: 1_000,
    skippedStepIds: [],
  });
});

describe('a host that answers no place', () => {
  it('runs over its own transports', async () => {
    const { seam, asked } = host();

    expect(await runWorkflowRefresh(args, seam)).toEqual({ ok: true, skippedStepIds: [] });

    expect(asked.request.mock.calls).toEqual([[WORKSPACE, undefined]]);
    expect(asked.mqtt.mock.calls).toEqual([[WORKSPACE, undefined]]);
  });
});

describe('a place that is ready', () => {
  it('is asked once a run, of the workspace and the workflow', async () => {
    const { seam, asked } = host(HERE);

    await runWorkflowRefresh(args, seam);

    expect(asked.place.mock.calls).toEqual([[WORKSPACE, WORKFLOW]]);
  });

  it('here, runs over the host’s own transports', async () => {
    const { seam, asked } = host(HERE);

    expect(await runWorkflowRefresh(args, seam)).toEqual({ ok: true, skippedStepIds: [] });

    expect(asked.request.mock.calls).toEqual([[WORKSPACE, undefined]]);
    expect(asked.mqtt.mock.calls).toEqual([[WORKSPACE, undefined]]);
  });

  it('on another backend, hands every step that backend’s transports', async () => {
    const { seam, asked } = host(ON_SERVER);

    expect(await runWorkflowRefresh(args, seam)).toEqual({ ok: true, skippedStepIds: [] });

    expect(asked.request.mock.calls).toEqual([[WORKSPACE, { backendId: SERVER }]]);
    expect(asked.mqtt.mock.calls).toEqual([[WORKSPACE, { backendId: SERVER }]]);
    expect(h.buildChainFetchAdapter.mock.calls[0][0].transport).toBe(requestTransport);
    expect(h.buildRefreshOAuthHook.mock.calls[0][1]).toBe(requestTransport);
    expect(h.createMqttRunSessionHost.mock.calls[0][0].transport).toBe(mqttTransport);
  });

  it('on another backend, tells the run’s sessions who answered their open, by the lease’s own stamp', async () => {
    const { seam } = host(ON_SERVER);

    await runWorkflowRefresh(args, seam);

    expect(h.createMqttRunSessionHost.mock.calls[0][0].executedOn()).toBe(ANSWERED_BY);
  });

  it('answers who sent each step as the run’s outcome says it — a passed run’s and a failed one’s', async () => {
    const { seam } = host(ON_SERVER);
    h.runChain.mockResolvedValueOnce({
      ok: true,
      stepCaptures: new Map(),
      stepResponseBytes: new Map(),
      stepAttempts: new Map(),
      completedAt: 1_000,
      skippedStepIds: [],
      stepExecutedOn: new Map([
        ['token', ANSWERED_BY],
        ['profile', ANSWERED_BY],
      ]),
    });

    expect(await runRegisteredWorkflowRefresh(args, seam)).toEqual({
      ok: true,
      skippedStepIds: [],
      stepExecutedOn: { token: ANSWERED_BY, profile: ANSWERED_BY },
    });

    h.runChain.mockResolvedValueOnce({
      ok: false,
      failedStepId: 'profile',
      failedPhase: 'fetch',
      failedReason: 'Connection refused by 127.0.0.1.',
      partialStepCaptures: new Map(),
      partialStepResponseBytes: new Map(),
      partialStepStatuses: new Map(),
      skippedStepIds: [],
      stepExecutedOn: new Map([['profile', ANSWERED_BY]]),
    });

    expect(await runWorkflowRefresh(args, seam)).toEqual({
      ok: false,
      failedStepId: 'profile',
      failedPhase: 'fetch',
      message: 'Connection refused by 127.0.0.1.',
      stepExecutedOn: { profile: ANSWERED_BY },
    });
  });

  it('is asked the same for a run a schedule or an agent started', async () => {
    const { seam, asked } = host(ON_SERVER);

    await runRegisteredWorkflowRefresh(args, seam);

    expect(asked.place).toHaveBeenCalledTimes(1);
    expect(asked.request.mock.calls).toEqual([[WORKSPACE, { backendId: SERVER }]]);
  });

  it('is not asked again where the caller hands its own read in — a schedule’s fire asks before its gates', async () => {
    const { seam, asked } = host(HERE);

    await runRegisteredWorkflowRefresh({ ...args, trigger: 'schedule', place: ON_SERVER }, seam);

    expect(asked.place).not.toHaveBeenCalled();
    expect(asked.request.mock.calls).toEqual([[WORKSPACE, { backendId: SERVER }]]);
  });
});

describe('a place that is not ready', () => {
  it('refuses the run before its first step, by its sentence, and asks for no transport', async () => {
    const { seam, asked } = host(SERVER_DOWN);

    expect(await runWorkflowRefresh(args, seam)).toEqual({
      ok: false,
      failedStepId: 'token',
      failedPhase: UNKNOWN_STEP_PHASE,
      message: SERVER_DOWN_SENTENCE,
    });

    expect(h.runChain).not.toHaveBeenCalled();
    expect(asked.request).not.toHaveBeenCalled();
    expect(asked.mqtt).not.toHaveBeenCalled();
    expect(h.putWorkflowRunCache).not.toHaveBeenCalled();
  });

  it('records the refusal on the cache row, named on the first step', async () => {
    const { seam } = host(SERVER_DOWN);

    await runWorkflowRefresh(args, seam);

    expect(h.recordRefreshError).toHaveBeenCalledTimes(1);
    expect(h.recordRefreshError.mock.calls[0]).toEqual([
      {
        workflowUid: 'wftokens',
        environmentId: null,
        message: SERVER_DOWN_SENTENCE,
        failedStepId: 'token',
        extractorOk: true,
      },
      WORKSPACE,
    ]);
  });

  it('leaves the circuit as it was for a press that overrides it', async () => {
    const { seam } = host(SERVER_DOWN);

    await runWorkflowRefresh({ ...args, bypass: true }, seam);

    expect(h.recordRefreshError).not.toHaveBeenCalled();
    expect(h.recordManualBypassFailureForRun).toHaveBeenCalledTimes(1);
  });

  it('tells the run’s surfaces: the first step cannot run, no other ran', async () => {
    const { seam } = host(SERVER_DOWN);

    await runWorkflowRefresh(args, seam);

    const events = h.events as WorkflowRunEvent[];
    expect(events.map((event) => event.type)).toEqual(['begin', 'step-settle', 'step-settle', 'end']);
    expect(events[1]).toMatchObject({
      stepId: 'token',
      settlement: { state: 'cannot-run', reason: SERVER_DOWN_SENTENCE },
    });
    expect(events[2]).toMatchObject({ stepId: 'profile', settlement: { state: 'not-run' } });
    expect(events[3]).toMatchObject({ ok: false });
  });
});

describe('a workflow this host refuses by itself', () => {
  it('is refused by its own sentence, and the place is never asked', async () => {
    const { seam, asked } = host(ON_SERVER);
    const unknown: LiveWorkflow = {
      ...WORKFLOW,
      steps: [...WORKFLOW.steps, { uid: 'stpfutur', id: 'later', action: 'teleport' }],
    };

    const result = await runWorkflowRefresh({ ...args, workflow: unknown }, seam);

    expect(result).toMatchObject({ ok: false, failedStepId: 'later' });
    expect(asked.place).not.toHaveBeenCalled();
    expect(asked.request).not.toHaveBeenCalled();
  });
});
