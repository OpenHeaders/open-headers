// @vitest-environment jsdom
/**
 * A workflow's header and a going run its own Stop does not reach — a
 * schedule's fire: after the run's phrase stand the words that lead to
 * its Workflow Status row, where that run is stopped.
 *
 * Pins:
 *   - who may run a workflow has the words, the row's Stop being theirs;
 *   - who may not reads the run's phrase alone: the row holds no Stop for
 *     them, so no words lead there.
 */

import type { LiveWorkflowRunEventWire, LiveWorkflowRunSnapshot } from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { initialCircuitSnapshot, type WorkflowRunFact } from '@openheaders/core/live';
import type { LiveWorkflow, Request } from '@openheaders/core/types';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { act, cleanup, render, screen } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { seatAPersonWhoMaySave, unseatThePerson } from '../helpers/save-seating';

// Monaco, which the conflict dialog pulls in, asks this at import time; jsdom has none.
if (typeof document.queryCommandSupported !== 'function') {
  document.queryCommandSupported = (() => false) as typeof document.queryCommandSupported;
}

// The editor's header reads the keyboard settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

beforeAll(() => {
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  const scope = globalThis as unknown as { ResizeObserver?: typeof ResizeObserver };
  if (typeof scope.ResizeObserver === 'undefined') {
    scope.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;
  }
});

const h = vi.hoisted(() => {
  const feed: { onFrame: ((frame: LiveWorkflowRunEventWire) => void) | null } = { onFrame: null };
  return { feed };
});

// The bridge as it is, but for its feed: a run's facts are handed to the page here.
vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  const subscribe = (type: string, listener: (frame: LiveWorkflowRunEventWire) => void) => {
    if (type === 'liveWorkflowRunEvent') h.feed.onFrame = listener;
    return () => undefined;
  };
  return {
    ...actual,
    hostBridge: new Proxy(actual.hostBridge, {
      get: (bridge, property, receiver) =>
        property === 'subscribe' ? subscribe : Reflect.get(bridge, property, receiver),
    }),
  };
});

const WS = 'ws-header-link';

const WORKFLOW: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wftoken1',
  path: 'live-workflows/token-wftoken1',
  name: 'Token',
  enabled: true,
  published: true,
  refresh: { kind: 'interval', seconds: 300 },
  steps: [
    {
      uid: 'stplogin',
      id: 'login',
      requestUid: 'reqlogin',
      captures: [{ uid: 'captoken', name: 'token', extractor: { kind: 'whole-body' } }],
    },
  ],
};

const REQUEST: Request = {
  schemaVersion: 5,
  uid: 'reqlogin',
  path: 'api-requests/login-reqlogin',
  name: 'Login',
  method: 'GET',
  url: 'https://openheaders.io/login',
  headers: [],
  params: [],
  body: { type: 'none' },
  auth: { type: 'none' },
};

// The workflow's row in Workflow Status: the run's environment has one, so its Stop is there.
const ROW: LiveWorkflowRunSnapshot = {
  workflowUid: WORKFLOW.uid,
  environmentId: null,
  stepCaptures: {},
  extractedAt: Date.now() - 600_000,
  expiresAt: Date.now() + 240_000,
  stepResponseBytes: {},
  consecutiveFailures: 0,
  lastExtractorOk: true,
  circuit: initialCircuitSnapshot(),
};

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({
    workflows: [WORKFLOW],
    isReady: true,
    createWorkflow: vi.fn(),
    updateWorkflow: vi.fn(),
    deleteWorkflow: vi.fn(),
    refreshNow: vi.fn(),
  }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveVariables', () => ({
  useLiveVariables: () => ({ variables: [], isReady: true, createVariable: vi.fn() }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => ({
    requests: [REQUEST],
    graphqlRequests: [],
    mqttRequests: [],
    collectionTrees: [],
    isReady: true,
  }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useEnvironments', () => ({
  useEnvironments: () => ({ activeEnvironmentId: null, environments: [], isReady: true }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveCache', () => ({
  useLiveWorkflowCache: () => ({ runs: [ROW], isReady: true, reload: vi.fn() }),
}));

// Importing after vi.mock so the mocked modules resolve first.
const { default: LiveWorkflowEditor } = await import('@openheaders/ui/workbench/components/live/LiveWorkflowEditor');
const { AwarenessIdentityProvider } = await import('@openheaders/ui/shared/awareness');
const { resolveWorkbenchIdentity } = await import('@/host/surface-identity-resolvers');
const { __resetWorkflowRunStoreForTests, installWorkflowRunStore } = await import(
  '@openheaders/ui/workbench/data/workflow-run-store'
);
const testIdentity = resolveWorkbenchIdentity();

let seq = 0;

async function feed(fact: WorkflowRunFact, runId: string): Promise<void> {
  await act(async () => {
    h.feed.onFrame?.({ workspaceId: WS, workflowUid: WORKFLOW.uid, environmentId: null, runId, seq: seq++, fact });
  });
}

/** A schedule's fire that began now, its one step going. */
async function feedGoingFire(runId: string): Promise<void> {
  const at = Date.now();
  const steps = WORKFLOW.steps.map(({ id, uid }) => ({ id, uid }));
  await feed({ type: 'begin', at, steps, trigger: 'schedule' }, runId);
  await feed({ type: 'step-start', at, stepId: 'login', maxAttempts: 1 }, runId);
}

function renderHeader(mayRun: boolean) {
  return render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <EditingScopeWorkspaceProvider workspaceId={WS}>
            <LiveWorkflowEditor mode="edit" mayRun={mayRun} mayPauseSchedule={mayRun} workflowUid={WORKFLOW.uid} />
          </EditingScopeWorkspaceProvider>
        </AwarenessIdentityProvider>
      </App>
    </ConfigProvider>,
  );
}

beforeEach(async () => {
  seq = 0;
  await seatAPersonWhoMaySave();
  registerCapability('workflowRunStop', () => true);
  installWorkflowRunStore();
});

afterEach(() => {
  cleanup();
  unseatThePerson();
  __resetWorkflowRunStoreForTests();
  unregisterCapability('workflowRunStop');
});

describe("a schedule's going fire in a workflow's header", () => {
  it('leads who may run a workflow to its Workflow Status row, where it is stopped', async () => {
    renderHeader(true);
    await feedGoingFire('run-fire');

    expect(screen.getByTestId('wf-header-status').textContent).toContain('Running');
    expect(screen.getByTestId('wf-header-stop-link').textContent).toBe('Stop in Workflow Status');
    // The header's own button stops a run started by hand alone: this one leaves it Run.
    expect(screen.queryByTestId('wf-stop')).toBeNull();
  });

  it('is said to who may not run one by its phrase alone, with no words that lead to a Stop', async () => {
    renderHeader(false);
    await feedGoingFire('run-fire');

    expect(screen.getByTestId('wf-header-status').textContent).toContain('Running');
    expect(screen.queryByTestId('wf-header-stop-link')).toBeNull();
    expect(screen.queryByTestId('wf-stop')).toBeNull();
    expect(screen.queryByTestId('wf-run')).toBeNull();
  });
});
