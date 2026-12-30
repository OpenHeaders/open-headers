/**
 * The Workflow Status panel's rows as a page that sees a run draws them
 * (the workflow runs plan, Decisions log, S57 and S58): the line of a
 * going run with what started it, the line of a run a person stopped,
 * and the row a workflow's header led to — brought into view and lit,
 * once. With it, the header's words that lead there and when they show.
 *
 * And the rows by what the person holds on the workspace the window
 * shows: a read-only member reads every row and has no Run now, no Stop
 * and no Pause; Reset, this device's own, stays.
 */

import type { LiveWorkflowRunEventWire, LiveWorkflowRunSnapshot } from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { WorkspaceServer } from '@openheaders/core/execution-place';
import {
  initialCircuitSnapshot,
  type RunTrigger,
  type WorkflowRunFact,
  type WorkflowRunRecord,
} from '@openheaders/core/live';
import type { LiveWorkflow } from '@openheaders/core/types';
import { BROUGHT_TO_MARK_MS } from '@openheaders/ui/shared/brought-to-mark';
import { type HeldActs, heldActsKey, heldActsOfKey } from '@openheaders/ui/shared/permissions/held-acts';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_HOLDS_EVERYTHING, A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../helpers/held-acts';

const h = vi.hoisted(() => {
  const feed: { onFrame: ((frame: LiveWorkflowRunEventWire) => void) | null } = { onFrame: null };
  return {
    feed,
    call: vi.fn<(...args: unknown[]) => Promise<{ success: boolean }>>(),
    pause: vi.fn<(...args: unknown[]) => Promise<{ ok: true } | { ok: false; reason: 'other' }>>(),
  };
});

// The write itself has its own suite; here a press is watched, and its answer set.
vi.mock('@openheaders/ui/shared/sync/live-workflow-write-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/ui/shared/sync/live-workflow-write-client')>()),
  applyLiveWorkflowSchedulePause: (...args: unknown[]) => h.pause(...args),
}));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: {
      ...actual.hostBridge,
      subscribe: (type: string, listener: (frame: LiveWorkflowRunEventWire) => void) => {
        if (type === 'liveWorkflowRunEvent') h.feed.onFrame = listener;
        return () => undefined;
      },
      call: (...args: unknown[]) => h.call(...args),
    },
  };
});

const WS = 'ws-status';
const QA = 'envqa001';
const STAGING = 'envstg01';

const workflow: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wftoken1',
  path: 'live-workflows/token-wftoken1',
  name: 'Token',
  enabled: true,
  refresh: { kind: 'interval', seconds: 300 },
  steps: [
    { uid: 'stplogin', id: 'login', requestUid: 'reqlogin', captures: [] },
    { uid: 'stptoken', id: 'token', requestUid: 'reqtoken', captures: [] },
  ],
};

function makeRow(overrides: Partial<LiveWorkflowRunSnapshot> = {}): LiveWorkflowRunSnapshot {
  return {
    workflowUid: workflow.uid,
    environmentId: QA,
    stepCaptures: {},
    extractedAt: Date.now() - 600_000,
    expiresAt: Date.now() + 240_000,
    stepResponseBytes: {},
    consecutiveFailures: 0,
    lastExtractorOk: true,
    circuit: initialCircuitSnapshot(),
    ...overrides,
  };
}

// Mutable so a case sets the rows the panel reads, and whether they are read yet.
let cacheState: { byWorkflowUid: Record<string, LiveWorkflowRunSnapshot[]>; isReady: boolean };
// Mutable so a case shows the workflow as another host left it.
let shownWorkflow: LiveWorkflow = workflow;

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: [shownWorkflow], isReady: true }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useRules', () => ({
  useRules: () => ({ activeWorkspaceId: WS }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useEnvironments', () => ({
  useEnvironments: () => ({
    activeEnvironmentId: QA,
    environments: [
      { uid: QA, name: 'QA' },
      { uid: STAGING, name: 'Staging' },
    ],
    isReady: true,
  }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveCache', () => ({
  useAllLiveCaches: () => cacheState,
}));
// Mutable so a case gives the workspace a server; a personal workspace has none.
let workspaceServer: WorkspaceServer | null = null;
vi.mock('@openheaders/ui/workbench/execution-place/useWorkspaceServer', () => ({
  useWorkspaceServer: () => workspaceServer,
}));
// Mutable so a case names who paused the schedule; who that is has its own suite.
let pausedByName: string | undefined;
vi.mock('@openheaders/ui/workbench/components/live/use-schedule-paused-by', () => ({
  useSchedulePausedBy: () => pausedByName,
}));
// Mutable so a case seats who looks at the window, and reads which workspace was asked about.
let lookingAs: HeldActs = A_PERSON_WHO_HOLDS_EVERYTHING;
const askedAbout = vi.fn<(workspaceId: string | null) => void>();
vi.mock('@openheaders/ui/shared/permissions/useHeldActs', () => ({
  useHeldActs: (workspaceId: string | null) => {
    askedAbout(workspaceId);
    return lookingAs;
  },
}));

const { default: WorkflowStatusPanel } = await import('@openheaders/ui/workbench/components/live/WorkflowStatusPanel');
const { default: StopInStatusLink, stopsOnStatusRow } = await import(
  '@openheaders/ui/workbench/components/live/StopInStatusLink'
);
const { __resetWorkflowRunStoreForTests, installWorkflowRunStore } = await import(
  '@openheaders/ui/workbench/data/workflow-run-store'
);
const { postWorkflowStatusReveal, takeWorkflowStatusReveal } = await import(
  '@openheaders/ui/workbench/data/workflow-status-reveal'
);

// jsdom computes no layout and draws no animation: what a lit row asks of its element is watched here.
const scrolled = vi.fn<(options?: boolean | ScrollIntoViewOptions) => void>();
const animated = vi.fn<(keyframes: Keyframe[], options: KeyframeAnimationOptions) => void>();

// A tree made anew at each draw: the panel reads the rows of that moment.
const panel = () => (
  <ConfigProvider theme={{ token: { motion: false } }}>
    <App>
      <WorkflowStatusPanel
        info={{ title: 'Workflow Status', summary: 'How each workflow stands.' }}
        onClose={() => undefined}
      />
    </App>
  </ConfigProvider>
);

function renderPanel() {
  const view = render(panel());
  return { redraw: () => view.rerender(panel()) };
}

function rowOf(environmentId: string): HTMLElement {
  const row = screen
    .getAllByTestId('wf-status-row')
    .find((each) => each.getAttribute('data-environment-id') === environmentId);
  if (row === undefined) throw new Error(`no row for ${environmentId}`);
  return row;
}

// A row's last-error sentence measures itself for its ellipsis via rc-resize-observer; jsdom ships no ResizeObserver.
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

let seq = 0;

async function feed(fact: WorkflowRunFact, runId: string, environmentId: string | null = QA): Promise<void> {
  await act(async () => {
    h.feed.onFrame?.({ workspaceId: WS, workflowUid: workflow.uid, environmentId, runId, seq: seq++, fact });
  });
}

/** A run that began now, with `login` done and `token` going. */
async function feedGoingRun(trigger: RunTrigger, runId: string, environmentId: string | null = QA): Promise<number> {
  const at = Date.now();
  const steps = workflow.steps.map(({ id, uid }) => ({ id, uid }));
  await feed({ type: 'begin', at, steps, trigger }, runId, environmentId);
  await feed({ type: 'step-start', at, stepId: 'login', maxAttempts: 1 }, runId, environmentId);
  await feed(
    {
      type: 'step-settle',
      at,
      stepId: 'login',
      hasProduct: false,
      settlement: { state: 'passed', status: 200, responseBytes: 2, attempts: 1, maxAttempts: 1, captureNames: [] },
    },
    runId,
    environmentId,
  );
  await feed({ type: 'step-start', at, stepId: 'token', maxAttempts: 1 }, runId, environmentId);
  return at;
}

async function feedStop(runId: string, at: number): Promise<void> {
  await feed({ type: 'step-settle', at, stepId: 'token', hasProduct: false, settlement: { state: 'stopped' } }, runId);
  await feed({ type: 'end', at, ok: false, durationMs: 20, stopped: true }, runId);
}

beforeEach(() => {
  seq = 0;
  shownWorkflow = workflow;
  workspaceServer = null;
  pausedByName = undefined;
  lookingAs = A_PERSON_WHO_HOLDS_EVERYTHING;
  askedAbout.mockClear();
  cacheState = { byWorkflowUid: { [workflow.uid]: [makeRow(), makeRow({ environmentId: STAGING })] }, isReady: true };
  h.call.mockReset();
  h.call.mockResolvedValue({ success: true });
  h.pause.mockReset();
  h.pause.mockResolvedValue({ ok: true });
  scrolled.mockClear();
  animated.mockClear();
  Object.defineProperty(Element.prototype, 'scrollIntoView', { configurable: true, value: scrolled });
  Object.defineProperty(Element.prototype, 'animate', { configurable: true, value: animated });
  registerCapability('workflowRunStop', () => true);
  installWorkflowRunStore();
});

afterEach(() => {
  cleanup();
  __resetWorkflowRunStoreForTests();
  takeWorkflowStatusReveal();
  unregisterCapability('workflowRunStop');
  Reflect.deleteProperty(Element.prototype, 'scrollIntoView');
  Reflect.deleteProperty(Element.prototype, 'animate');
});

describe('a Workflow Status row and the run its page sees', () => {
  it('at rest says its schedule, with Run now', () => {
    renderPanel();

    const row = rowOf(QA);
    expect(row.getAttribute('data-workflow-uid')).toBe(workflow.uid);
    expect(row.textContent).toContain('Token');
    expect(row.textContent).toContain('· QA (active)');
    expect(row.querySelector('[data-testid="wf-status-run-line"]')).toBeNull();
    expect(row.querySelector('[data-testid="wf-status-run"]')?.textContent).toBe('Run now');
  });

  it('a going fire is said on its line with what started it, and its button reads Stop', async () => {
    renderPanel();
    await feedGoingRun('schedule', 'run-fire');

    const line = rowOf(QA).querySelector('[data-testid="wf-status-run-line"]');
    expect(line?.textContent).toBe('Running, 1 of 2 done · Schedule');
    expect(line?.getAttribute('data-run-state')).toBe('going');
    expect(rowOf(QA).querySelector('[data-testid="wf-status-stop"]')?.textContent).toBe('Stop');
    // The other environment's row is another row: nothing of this run is on it.
    expect(rowOf(STAGING).querySelector('[data-testid="wf-status-run-line"]')).toBeNull();
    expect(rowOf(STAGING).querySelector('[data-testid="wf-status-stop"]')).toBeNull();
  });

  it('the row’s Stop names the fire by the id its facts carry', async () => {
    renderPanel();
    await feedGoingRun('schedule', 'run-fire');

    const stop = rowOf(QA).querySelector('[data-testid="wf-status-stop"]');
    if (stop === null) throw new Error('no Stop on the row');
    await act(async () => fireEvent.click(stop));

    expect(h.call).toHaveBeenCalledWith('stopLiveWorkflowRun', { runId: 'run-fire' });
  });

  it('an agent’s going run is said with its own word', async () => {
    renderPanel();
    await feedGoingRun('agent', 'run-agent');

    expect(rowOf(QA).querySelector('[data-testid="wf-status-run-line"]')?.textContent).toBe(
      'Running, 1 of 2 done · Agent',
    );
  });

  it('a stopped fire on a row that is due says where it was cut and that it runs again, with Run now back', async () => {
    cacheState = {
      byWorkflowUid: { [workflow.uid]: [makeRow({ expiresAt: Date.now() - 1_000 })] },
      isReady: true,
    };
    renderPanel();
    const at = await feedGoingRun('schedule', 'run-fire');
    await feedStop('run-fire', at);

    const row = rowOf(QA);
    const line = row.querySelector('[data-testid="wf-status-run-line"]');
    expect(line?.textContent).toBe('Stopped at token');
    expect(line?.getAttribute('data-run-state')).toBe('stopped');
    expect(row.textContent).toContain('runs again shortly');
    expect(row.querySelector('[data-testid="wf-status-stop"]')).toBeNull();
    expect(row.querySelector('[data-testid="wf-status-run"]')?.textContent).toBe('Run now');
  });

  it('a stopped run by hand says where it was cut, and nothing of running again', async () => {
    cacheState = {
      byWorkflowUid: { [workflow.uid]: [makeRow({ expiresAt: Date.now() - 1_000 })] },
      isReady: true,
    };
    renderPanel();
    const at = await feedGoingRun('manual', 'run-hand');
    await feedStop('run-hand', at);

    expect(rowOf(QA).querySelector('[data-testid="wf-status-run-line"]')?.textContent).toBe('Stopped at token');
    expect(rowOf(QA).textContent).not.toContain('runs again shortly');
  });
});

describe('a row whose scheduled fires wait for the workflow’s place', () => {
  const MINUTE = 60_000;
  const waitingFor = (
    place: 'desktop-app' | 'workspace-server',
    reason: 'preference-unavailable' | 'server-off' = 'preference-unavailable',
  ): LiveWorkflowRunSnapshot => makeRow({ placeWait: { since: Date.now() - 50 * MINUTE, place, reason } });
  const showing = (row: LiveWorkflowRunSnapshot): void => {
    cacheState = { byWorkflowUid: { [workflow.uid]: [row, makeRow({ environmentId: STAGING })] }, isReady: true };
  };
  const waitLine = (): string | null | undefined =>
    rowOf(QA).querySelector('[data-testid="wf-status-wait-line"]')?.textContent;

  it('reads WAITING in its pill, and says on its line how long, for which place and why', () => {
    showing(waitingFor('desktop-app'));
    renderPanel();

    const row = rowOf(QA);
    expect(row.querySelector('[data-testid="wf-status-waiting"]')?.textContent).toBe('WAITING');
    expect(row.textContent).not.toContain('HEALTHY');
    expect(waitLine()).toBe('Waiting 50m for the desktop app · not connected');
    expect(row.textContent).toContain('last 10m ago');
    expect(row.querySelector('[data-testid="wf-status-run"]')?.textContent).toBe('Run now');
  });

  it('is counted as waiting in the header, and as nothing else', () => {
    showing(waitingFor('desktop-app'));
    renderPanel();

    expect(screen.getByTestId('wf-status-summary-waiting').textContent).toBe('1 waiting');
    expect(screen.getByText('1 healthy')).toBeTruthy();
  });

  it('leaves a row that does not wait as it was: no chip, the circuit’s own pill', () => {
    renderPanel();

    expect(screen.queryByTestId('wf-status-summary-waiting')).toBeNull();
    expect(rowOf(QA).querySelector('[data-testid="wf-status-waiting"]')).toBeNull();
    expect(rowOf(QA).textContent).toContain('HEALTHY');
    expect(screen.getByText('2 healthy')).toBeTruthy();
  });

  it('tells a server that is not connected from a workspace that has none, and the setting that keeps it off', () => {
    showing(waitingFor('workspace-server'));
    const { redraw } = renderPanel();
    expect(waitLine()).toBe('Waiting 50m for a server · this workspace has none');

    workspaceServer = { backendId: 'backend-server', name: 'Acme', connected: false };
    redraw();
    expect(waitLine()).toBe('Waiting 50m for the server · not connected');

    showing(waitingFor('workspace-server', 'server-off'));
    redraw();
    expect(waitLine()).toBe('Waiting 50m for the server · turned off in Settings');
  });

  it('keeps what its circuit says beside the wait: a refused press’s failure and its sentence', () => {
    const refused = 'This workflow is set to run on the desktop app, and it is not connected.';
    showing({
      ...waitingFor('desktop-app'),
      consecutiveFailures: 1,
      circuit: { ...initialCircuitSnapshot(), consecutiveFailures: 1, lastErrorAt: Date.now() - MINUTE },
      lastErrorAt: Date.now() - MINUTE,
      lastErrorMessage: refused,
      lastErrorStepId: 'login',
    });
    renderPanel();

    const row = rowOf(QA);
    expect(row.querySelector('[data-testid="wf-status-waiting"]')?.textContent).toBe('WAITING');
    expect(row.textContent).toContain('failures: 1');
    expect(row.textContent).toContain(`${refused} (login)`);
    expect(waitLine()).toBe('Waiting 50m for the desktop app · not connected');
  });
});

describe('a row whose schedule a person paused', () => {
  it('says when it last ran and promises no next run, with Run now as it was', () => {
    renderPanel();
    expect(rowOf(QA).textContent).toContain('runs again in');
    cleanup();

    shownWorkflow = { ...workflow, schedulePausedAt: Date.now() - 60_000 };
    renderPanel();
    const row = rowOf(QA);
    expect(row.textContent).toContain('last 10m ago');
    expect(row.textContent).not.toContain('runs again');
    expect(row.querySelector('[data-testid="wf-status-run"]')?.textContent).toBe('Run now');
  });

  it('a fire stopped just before the pause says where it was cut, and nothing of running again', async () => {
    shownWorkflow = { ...workflow, schedulePausedAt: Date.now() };
    cacheState = {
      byWorkflowUid: { [workflow.uid]: [makeRow({ expiresAt: Date.now() - 1_000 })] },
      isReady: true,
    };
    renderPanel();
    const at = await feedGoingRun('schedule', 'run-fire');
    await feedStop('run-fire', at);

    expect(rowOf(QA).querySelector('[data-testid="wf-status-run-line"]')?.textContent).toBe('Stopped at token');
    expect(rowOf(QA).textContent).not.toContain('runs again');
  });

  const HOUR = 3_600_000;
  const backingOff = (): LiveWorkflowRunSnapshot =>
    makeRow({
      consecutiveFailures: 3,
      circuit: {
        ...initialCircuitSnapshot(),
        state: 'open',
        consecutiveFailures: 3,
        consecutiveOpenings: 1,
        nextAttemptAt: Date.now() + 4 * 60_000,
      },
    });

  it('reads PAUSED in the pill of every row of the workflow, with when on its line', () => {
    shownWorkflow = { ...workflow, schedulePausedAt: Date.now() - 2 * HOUR };
    renderPanel();

    for (const environmentId of [QA, STAGING]) {
      const row = rowOf(environmentId);
      expect(row.querySelector('[data-testid="wf-status-paused"]')?.textContent).toBe('PAUSED');
      expect(row.textContent).not.toContain('HEALTHY');
      expect(row.querySelector('[data-testid="wf-status-paused-line"]')?.textContent).toBe('paused · 2h ago');
    }
  });

  it('says who paused it on that line, in every row of the workflow, where the pause names a person', () => {
    shownWorkflow = { ...workflow, schedulePausedAt: Date.now() - 2 * HOUR };
    pausedByName = 'John Doe';
    renderPanel();

    for (const environmentId of [QA, STAGING]) {
      expect(rowOf(environmentId).querySelector('[data-testid="wf-status-paused-line"]')?.textContent).toBe(
        'paused by John Doe · 2h ago',
      );
    }
  });

  it('is counted as paused in the header, and as nothing else', () => {
    shownWorkflow = { ...workflow, schedulePausedAt: Date.now() - 60_000 };
    renderPanel();

    expect(screen.getByTestId('wf-status-summary-paused').textContent).toBe('2 paused');
    expect(screen.queryByText(/healthy/)).toBeNull();
  });

  it('keeps PAUSED over a circuit that backs off: its failures and Reset circuit stay, no attempt is promised', () => {
    shownWorkflow = { ...workflow, schedulePausedAt: Date.now() - 60_000 };
    cacheState = { byWorkflowUid: { [workflow.uid]: [backingOff()] }, isReady: true };
    renderPanel();

    const row = rowOf(QA);
    expect(row.querySelector('[data-testid="wf-status-paused"]')?.textContent).toBe('PAUSED');
    expect(row.textContent).not.toContain('BACKING OFF');
    expect(row.textContent).not.toContain('next attempt');
    expect(row.textContent).toContain('Reset circuit');
    expect(screen.getByTestId('wf-status-summary-paused').textContent).toBe('1 paused');
    expect(screen.queryByText(/backing off/)).toBeNull();
  });

  it('keeps PAUSED over a wait for the workflow’s place: no fire is coming, so none waits', () => {
    shownWorkflow = { ...workflow, schedulePausedAt: Date.now() - 60_000 };
    cacheState = {
      byWorkflowUid: {
        [workflow.uid]: [
          makeRow({ placeWait: { since: Date.now() - HOUR, place: 'desktop-app', reason: 'preference-unavailable' } }),
        ],
      },
      isReady: true,
    };
    renderPanel();

    const row = rowOf(QA);
    expect(row.querySelector('[data-testid="wf-status-paused"]')?.textContent).toBe('PAUSED');
    expect(row.querySelector('[data-testid="wf-status-waiting"]')).toBeNull();
    expect(row.querySelector('[data-testid="wf-status-wait-line"]')).toBeNull();
    expect(screen.queryByTestId('wf-status-summary-waiting')).toBeNull();
  });

  it('a circuit that backs off with nobody’s pause reads BACKING OFF, and is counted so', () => {
    cacheState = { byWorkflowUid: { [workflow.uid]: [backingOff()] }, isReady: true };
    renderPanel();

    const row = rowOf(QA);
    expect(row.textContent).toContain('BACKING OFF');
    expect(row.textContent).toContain('next attempt in 4m');
    expect(row.querySelector('[data-testid="wf-status-paused"]')).toBeNull();
    expect(row.querySelector('[data-testid="wf-status-paused-line"]')).toBeNull();
    expect(screen.getByText('1 backing off')).toBeTruthy();
    expect(screen.queryByTestId('wf-status-summary-paused')).toBeNull();
  });
});

describe('a row’s Pause and Resume', () => {
  const pauseOf = (environmentId: string): HTMLElement => {
    const button = rowOf(environmentId).querySelector<HTMLElement>('[data-testid="wf-status-pause"]');
    if (button === null) throw new Error(`no Pause in the row of ${environmentId}`);
    return button;
  };
  const heldWord = (button: HTMLElement): string | null | undefined =>
    button.querySelector('.oh-wf-held-label')?.getAttribute('data-other');

  it('every row has Pause beside Run now, holding the width of Resume; a press pauses the workflow at once', async () => {
    renderPanel();

    for (const environmentId of [QA, STAGING]) {
      expect(pauseOf(environmentId).textContent).toBe('Pause');
      expect(heldWord(pauseOf(environmentId))).toBe('Resume');
    }
    await act(async () => {
      fireEvent.click(pauseOf(STAGING));
    });

    expect(h.pause).toHaveBeenCalledTimes(1);
    expect(h.pause).toHaveBeenCalledWith(workflow.uid, true, { workspaceId: WS, surfaceId: 'workbench' });
  });

  it('a paused workflow’s rows have Resume, holding the width of Pause; a press resumes it', async () => {
    shownWorkflow = { ...workflow, schedulePausedAt: Date.now() - 60_000 };
    renderPanel();

    expect(pauseOf(QA).textContent).toBe('Resume');
    expect(heldWord(pauseOf(QA))).toBe('Pause');
    await act(async () => {
      fireEvent.click(pauseOf(QA));
    });

    expect(h.pause).toHaveBeenCalledWith(workflow.uid, false, { workspaceId: WS, surfaceId: 'workbench' });
  });

  it('a workflow that runs by hand has Pause too', () => {
    shownWorkflow = { ...workflow, refresh: { kind: 'manual' } };
    renderPanel();

    expect(pauseOf(QA).textContent).toBe('Pause');
  });

  it('a press that could not be applied says so in one sentence, and the row stays as it was', async () => {
    h.pause.mockResolvedValue({ ok: false, reason: 'other' });
    renderPanel();

    await act(async () => {
      fireEvent.click(pauseOf(QA));
    });

    expect(await screen.findByText('The schedule could not be paused.')).toBeTruthy();
    expect(pauseOf(QA).textContent).toBe('Pause');
    expect(pauseOf(QA)).toHaveProperty('disabled', false);
  });

  it('a Resume that could not be applied says its own sentence', async () => {
    h.pause.mockRejectedValue(new Error('offline'));
    shownWorkflow = { ...workflow, schedulePausedAt: Date.now() - 60_000 };
    renderPanel();

    await act(async () => {
      fireEvent.click(pauseOf(QA));
    });

    expect(await screen.findByText('The schedule could not be resumed.')).toBeTruthy();
  });
});

describe('the row a workflow’s header led to', () => {
  const LIT_FRAMES = 3;

  it('is brought into view and marked as every thing brought to is, and no other row is', async () => {
    renderPanel();

    await act(async () => postWorkflowStatusReveal({ workflowUid: workflow.uid, environmentId: STAGING }));

    expect(scrolled).toHaveBeenCalledTimes(1);
    expect(scrolled).toHaveBeenCalledWith({ block: 'nearest' });
    expect(scrolled.mock.contexts[0]).toBe(rowOf(STAGING));
    expect(animated).toHaveBeenCalledTimes(1);
    expect(animated.mock.contexts[0]).toBe(rowOf(STAGING));
    const [frames, timing] = animated.mock.calls[0];
    expect(frames).toHaveLength(LIT_FRAMES);
    // Held, then faded: the orange border stands whole to past the half of its time.
    expect(frames[0]).toMatchObject({ outlineStyle: 'solid', outlineWidth: '2px', outlineOffset: '-2px' });
    expect(frames[1]).toMatchObject({ ...frames[0] });
    expect(frames[1].offset).toBeGreaterThan(0.5);
    expect(frames[2].outlineColor).toBe('transparent');
    expect(timing).toEqual({ duration: BROUGHT_TO_MARK_MS, easing: 'ease-out' });
  });

  it('is lit once: a later fact of a run does not light it again, a second press does', async () => {
    renderPanel();
    await act(async () => postWorkflowStatusReveal({ workflowUid: workflow.uid, environmentId: QA }));
    expect(animated).toHaveBeenCalledTimes(1);

    await feedGoingRun('schedule', 'run-fire');
    expect(animated).toHaveBeenCalledTimes(1);
    expect(scrolled).toHaveBeenCalledTimes(1);

    await act(async () => postWorkflowStatusReveal({ workflowUid: workflow.uid, environmentId: QA }));
    expect(animated).toHaveBeenCalledTimes(2);
    expect(scrolled).toHaveBeenCalledTimes(2);
  });

  it('a press made with no panel mounted is taken as the panel mounts', () => {
    postWorkflowStatusReveal({ workflowUid: workflow.uid, environmentId: QA });

    renderPanel();

    expect(scrolled.mock.contexts[0]).toBe(rowOf(QA));
    expect(animated).toHaveBeenCalledTimes(1);
    expect(takeWorkflowStatusReveal()).toBeNull();
  });

  it('waits for the rows to be read, then lights the row', async () => {
    const rows = cacheState.byWorkflowUid;
    cacheState = { byWorkflowUid: {}, isReady: false };
    const { redraw } = renderPanel();
    await act(async () => postWorkflowStatusReveal({ workflowUid: workflow.uid, environmentId: QA }));
    expect(scrolled).not.toHaveBeenCalled();

    cacheState = { byWorkflowUid: rows, isReady: true };
    await act(async () => redraw());

    expect(scrolled.mock.contexts[0]).toBe(rowOf(QA));
    expect(animated).toHaveBeenCalledTimes(1);
  });

  it('a row the panel does not hold is not waited for: one that comes later is not lit', async () => {
    cacheState = { byWorkflowUid: { [workflow.uid]: [makeRow()] }, isReady: true };
    const { redraw } = renderPanel();
    await act(async () => postWorkflowStatusReveal({ workflowUid: workflow.uid, environmentId: STAGING }));

    cacheState = { byWorkflowUid: { [workflow.uid]: [makeRow(), makeRow({ environmentId: STAGING })] }, isReady: true };
    await act(async () => redraw());

    expect(rowOf(STAGING)).toBeTruthy();
    expect(scrolled).not.toHaveBeenCalled();
    expect(animated).not.toHaveBeenCalled();
  });
});

describe('the header’s words for a run its own button cannot stop', () => {
  const going: WorkflowRunRecord = {
    runId: 'run-fire',
    environmentId: QA,
    startedAt: 100,
    trigger: 'schedule',
    steps: [{ id: 'login', uid: 'stplogin', state: 'running', attempt: 1, maxAttempts: 1 }],
    ended: null,
  };
  const noStopOfItsOwn = { stopsHere: true, stoppableRunId: null };
  const rows = [{ environmentId: QA }];

  it('show for a going run whose environment has a row, where the header’s button is not its Stop', () => {
    expect(stopsOnStatusRow(going, noStopOfItsOwn, rows)).toBe(true);
    // A press made in another environment's row: the header's button stops the active environment's alone.
    expect(
      stopsOnStatusRow({ ...going, trigger: 'manual', environmentId: STAGING }, noStopOfItsOwn, [
        { environmentId: STAGING },
      ]),
    ).toBe(true);
  });

  it('do not show once the run has ended, or where the header’s own button stops it', () => {
    expect(stopsOnStatusRow({ ...going, ended: { ok: true, durationMs: 40 } }, noStopOfItsOwn, rows)).toBe(false);
    expect(stopsOnStatusRow(going, { stopsHere: true, stoppableRunId: 'run-fire' }, rows)).toBe(false);
  });

  it('do not show where the host stops no run, or the run’s environment has no row', () => {
    expect(stopsOnStatusRow(going, { stopsHere: false, stoppableRunId: null }, rows)).toBe(false);
    expect(stopsOnStatusRow(going, noStopOfItsOwn, [])).toBe(false);
    expect(stopsOnStatusRow(going, noStopOfItsOwn, [{ environmentId: STAGING }])).toBe(false);
    // A run with no environment has the row with none.
    expect(stopsOnStatusRow({ ...going, environmentId: null }, noStopOfItsOwn, rows)).toBe(false);
    expect(stopsOnStatusRow({ ...going, environmentId: null }, noStopOfItsOwn, [{ environmentId: null }])).toBe(true);
  });

  it('are "Stop in Workflow Status", and a press asks for the run’s row', () => {
    render(<StopInStatusLink workflowUid={workflow.uid} environmentId={QA} />);

    const link = screen.getByTestId('wf-header-stop-link');
    expect(link.textContent).toBe('Stop in Workflow Status');
    fireEvent.click(link);

    expect(takeWorkflowStatusReveal()).toEqual({ workflowUid: workflow.uid, environmentId: QA });
    // Taken once.
    expect(takeWorkflowStatusReveal()).toBeNull();
  });
});

describe('a Workflow Status row, by what the person holds', () => {
  const HOURS = 3_600_000;
  const showingFailures = (): void => {
    const circuit = { ...initialCircuitSnapshot(), consecutiveFailures: 2 };
    cacheState = { byWorkflowUid: { [workflow.uid]: [makeRow({ consecutiveFailures: 2, circuit })] }, isReady: true };
  };
  const emptyWindow = (onCreateWorkflow: () => void) =>
    render(
      <ConfigProvider theme={{ token: { motion: false } }}>
        <App>
          <WorkflowStatusPanel
            info={{ title: 'Workflow Status', summary: 'How each workflow stands.' }}
            onClose={() => undefined}
            onCreateWorkflow={onCreateWorkflow}
          />
        </App>
      </ConfigProvider>,
    );

  it('asks what is held on the workspace the window shows', () => {
    renderPanel();

    expect(askedAbout).toHaveBeenCalledWith(WS);
  });

  it('a read-only member reads every row, with no Run now and no Pause', () => {
    lookingAs = A_PERSON_WHO_ONLY_READS;
    renderPanel();

    expect(rowOf(QA).textContent).toContain('Token');
    expect(rowOf(QA).textContent).toContain('HEALTHY');
    expect(rowOf(STAGING).textContent).toContain('· Staging');
    expect(screen.queryByTestId('wf-status-run')).toBeNull();
    expect(screen.queryByTestId('wf-status-pause')).toBeNull();
  });

  it('a read-only member reads a going run on its line, with no Stop', async () => {
    lookingAs = A_PERSON_WHO_ONLY_READS;
    renderPanel();
    await feedGoingRun('schedule', 'run-fire');

    expect(rowOf(QA).querySelector('[data-testid="wf-status-run-line"]')?.textContent).toBe(
      'Running, 1 of 2 done · Schedule',
    );
    expect(screen.queryByTestId('wf-status-stop')).toBeNull();
    expect(screen.queryByTestId('wf-status-run')).toBeNull();
  });

  it('a read-only member reads a paused workflow as paused and when, with no Resume', () => {
    lookingAs = A_PERSON_WHO_ONLY_READS;
    shownWorkflow = { ...workflow, schedulePausedAt: Date.now() - 2 * HOURS };
    renderPanel();

    expect(rowOf(QA).querySelector('[data-testid="wf-status-paused"]')?.textContent).toBe('PAUSED');
    expect(rowOf(QA).querySelector('[data-testid="wf-status-paused-line"]')).not.toBeNull();
    expect(screen.queryByTestId('wf-status-pause')).toBeNull();
  });

  it('Reset is this device’s own: a read-only member has it, and a press resets the circuit', async () => {
    lookingAs = A_PERSON_WHO_ONLY_READS;
    showingFailures();
    renderPanel();

    await act(async () => fireEvent.click(screen.getByTestId('wf-status-reset')));

    expect(h.call).toHaveBeenCalledWith('resetLiveWorkflowCircuit', {
      workflowUid: workflow.uid,
      environmentId: QA,
      workspaceId: WS,
    });
    expect(screen.queryByTestId('wf-status-run')).toBeNull();
    expect(screen.queryByTestId('wf-status-pause')).toBeNull();
  });

  it('who may run a workflow and not pause one has Run now alone', () => {
    lookingAs = aPersonWhoHolds(['workspace:read', 'workflow:run', 'workflow:update']);
    renderPanel();

    expect(rowOf(QA).querySelector('[data-testid="wf-status-run"]')?.textContent).toBe('Run now');
    expect(screen.queryByTestId('wf-status-pause')).toBeNull();
  });

  it('who may pause a schedule and not run a workflow has Pause alone', () => {
    lookingAs = aPersonWhoHolds(['workspace:read', 'workflow:pause']);
    renderPanel();

    expect(rowOf(QA).querySelector('[data-testid="wf-status-pause"]')?.textContent).toBe('Pause');
    expect(screen.queryByTestId('wf-status-run')).toBeNull();
  });

  it('until the page knows what the person holds, a row has no Run now and no Pause', () => {
    lookingAs = heldActsOfKey(heldActsKey({ snapshot: null, ownRealm: true, workspaceId: 'workspace-team' }));
    renderPanel();

    expect(rowOf(QA).textContent).toContain('Token');
    expect(screen.queryByTestId('wf-status-run')).toBeNull();
    expect(screen.queryByTestId('wf-status-pause')).toBeNull();
  });

  it('the empty window offers Create a workflow to who may make one', () => {
    cacheState = { byWorkflowUid: {}, isReady: true };
    const created = vi.fn();
    emptyWindow(created);

    fireEvent.click(screen.getByRole('button', { name: /Create a workflow$/ }));

    expect(created).toHaveBeenCalledTimes(1);
  });

  it('the empty window offers a read-only member no Create a workflow', () => {
    lookingAs = A_PERSON_WHO_ONLY_READS;
    cacheState = { byWorkflowUid: {}, isReady: true };
    emptyWindow(vi.fn());

    expect(screen.getByText('No workflow runs yet.', { exact: false })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Create a workflow$/ })).toBeNull();
  });
});
