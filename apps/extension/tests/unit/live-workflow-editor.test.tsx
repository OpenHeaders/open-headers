/**
 * Coverage for {@link LiveWorkflowEditor} — the tab-body editor for one
 * Live Workflow. This file is scoped to the show-but-disable catalog's
 * "Run independent steps in parallel" toggle. It's the only catalog
 * entry that lives at workflow scope (the step-scope entries are
 * covered by `workflow-step-editor.test.tsx`, the gate-scope ones by
 * `step-gate-editor.test.tsx`).
 *
 * The editor reads five hooks + `App.useApp()`. We stub the minimum
 * surface each contributes: one workflow fixture via `useLiveWorkflows`,
 * empty lists for the other hooks, and a no-op message API.
 *
 * Queries go through `screen.getByRole('switch', { name })` — the Switch
 * is semantically a switch (AntD adds `role="switch"`), and the disabled
 * state is exposed via `aria-disabled` + the native `disabled` property.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { LiveWorkflowSchema } from '@openheaders/core/schemas';
import { getHostStorage, type HostStorage, setHostStorage, UI, wsKeys } from '@openheaders/core/storage';
import type { GraphqlRequest, LiveWorkflow, MqttRequest, Request } from '@openheaders/core/types';
import type { StepRequestOpeners } from '@openheaders/ui/workbench/components/live/step-facts';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import type { WorkflowSeedStep } from '@openheaders/ui/workbench/types';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import * as v from 'valibot';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../helpers/save-seating';

// Monaco (transitively pulled in via EntityConflictDialog) calls
// `document.queryCommandSupported` at module-load time. The polyfill
// must run BEFORE any import that reaches Monaco — beforeAll is too
// late for top-level static imports.
if (typeof document.queryCommandSupported !== 'function') {
  document.queryCommandSupported = (() => false) as typeof document.queryCommandSupported;
}

// EditorHeader (rendered inside LiveWorkflowEditor) reads `keyboard.save`
// via useShortcutLabel; the registry is populated by importing the
// schema barrel for its side effects.
import '@openheaders/ui/workbench/settings/schema';

// AntD's pickers and several other of its primitives rely on
// ResizeObserver via rc-resize-observer. jsdom doesn't ship one.
beforeAll(() => {
  // Monaco (transitively pulled in via EntityConflictDialog) calls
  // `document.queryCommandSupported` at import time; jsdom doesn't
  // ship it.
  if (typeof document.queryCommandSupported !== 'function') {
    document.queryCommandSupported = (() => false) as typeof document.queryCommandSupported;
  }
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

// ── Hook mocks ────────────────────────────────────────────────────
// Each mock provides the minimum slice LiveWorkflowEditor reads. The
// module paths match the `@openheaders/ui/shared/hooks/*` export.
const workflowFixture: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wftestfxt',
  path: 'live-workflows/test-fixture-wftestfxt',
  name: 'test fixture',
  enabled: true,
  refresh: { kind: 'manual' },
  steps: [
    {
      uid: 'stponly0',
      id: 'only',
      requestUid: 'reqtestfxt',
      captures: [{ uid: 'capvxxxx', name: 'v', extractor: { kind: 'whole-body' } }],
    },
  ],
};

// A workflow as a newer build wrote it — a `listen` with no captures, a
// call, an `expect` — reaching this build by sync.
const needsUpdateFixture: LiveWorkflow = v.parse(LiveWorkflowSchema, {
  ...workflowFixture,
  uid: 'wfdevice',
  name: 'Reboot',
  steps: [
    { uid: 'stplistn', id: 'probe', action: 'watch', session: 'mqttreq1' },
    { uid: 'stpcall0', id: 'reboot', requestUid: 'reqfixt1', captures: [] },
    { uid: 'stpexpct', id: 'status', action: 'verify', on: 'probe', after: 'reboot', captures: [] },
  ],
});

// Mutable so a suite can open a different workflow and watch the two
// write doors.
let workflowState: LiveWorkflow = workflowFixture;
const updateWorkflowMock = vi.fn(async (..._args: unknown[]) => ({ success: true }));
const createWorkflowMock = vi.fn(async (..._args: unknown[]) => null);
const refreshNowMock = vi.fn(async (..._args: unknown[]) => ({ success: true }));
// The pause's write has its own suite; here a press of the header's row is watched.
const pauseWrite = vi.hoisted(() => ({ press: vi.fn(async (..._args: unknown[]) => ({ ok: true })) }));

vi.mock('@openheaders/ui/shared/sync/live-workflow-write-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/ui/shared/sync/live-workflow-write-client')>()),
  applyLiveWorkflowSchedulePause: (...args: unknown[]) => pauseWrite.press(...args),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({
    workflows: [workflowState],
    isReady: true,
    createWorkflow: createWorkflowMock,
    updateWorkflow: updateWorkflowMock,
    deleteWorkflow: vi.fn(),
    refreshNow: refreshNowMock,
  }),
}));
const createVariableMock = vi.fn(async (..._args: unknown[]) => ({ success: true }));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveVariables', () => ({
  useLiveVariables: () => ({ variables: [], isReady: true, createVariable: createVariableMock }),
}));
function makeRequest(overrides: Partial<Request> = {}): Request {
  return {
    schemaVersion: 5,
    uid: overrides.uid ?? 'reqtestfxt',
    path: `api-requests/fixture-${overrides.uid ?? 'reqtestfxt'}`,
    name: overrides.name ?? 'Fixture request',
    method: 'GET',
    url: 'https://openheaders.io/fixture',
    headers: [],
    params: [],
    body: { type: 'none' },
    auth: { type: 'none' },
    ...overrides,
  };
}

const mqttRequest: MqttRequest = {
  schemaVersion: 5,
  uid: 'mqttreq1',
  path: 'api-requests/probe-mqttreq1',
  name: 'Probe MQTT',
  url: 'ws://openheaders.io/mqtt',
  topic: '',
  payload: '',
  topics: [],
  savedMessages: [],
  userProperties: [],
};

// Mutable so a test can simulate the fixture step's request being
// deleted. Defaults to the request the workflow fixture's step points
// at, so the non-deletion cases render with no validity error.
let requestsState: {
  requests: Request[];
  graphqlRequests: GraphqlRequest[];
  mqttRequests: MqttRequest[];
  collectionTrees: unknown[];
  isReady: boolean;
} = {
  requests: [makeRequest()],
  graphqlRequests: [],
  mqttRequests: [],
  collectionTrees: [],
  isReady: true,
};

vi.mock('@openheaders/ui/shared/hooks/readers/useRequests', () => ({
  useRequests: () => requestsState,
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useEnvironments', () => ({
  useEnvironments: () => ({ activeEnvironmentId: null, environments: [], isReady: true }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveCache', () => ({
  useLiveWorkflowCache: () => ({ runs: [], isReady: true, reload: vi.fn() }),
}));

// Importing after vi.mock so the mocked hook modules resolve first.
const { default: LiveWorkflowEditor } = await import('@openheaders/ui/workbench/components/live/LiveWorkflowEditor');
const { AwarenessIdentityProvider } = await import('@openheaders/ui/shared/awareness');
const { resolveWorkbenchIdentity } = await import('@/host/surface-identity-resolvers');
const testIdentity = resolveWorkbenchIdentity();

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  unseatThePerson();
  requestsState = {
    requests: [makeRequest()],
    graphqlRequests: [],
    mqttRequests: [],
    collectionTrees: [],
    isReady: true,
  };
  workflowState = workflowFixture;
  updateWorkflowMock.mockClear();
  createWorkflowMock.mockClear();
  refreshNowMock.mockClear();
  pauseWrite.press.mockClear();
});

// Motion off: jsdom never ends an animation, and a popover that closed would stay drawn.
function renderEditor(requestOpeners?: StepRequestOpeners) {
  return render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <InAShownWorkspace>
            <LiveWorkflowEditor
              mode="edit"
              mayRun
              mayStop
              mayPauseSchedule
              workflowUid={workflowState.uid}
              requestOpeners={requestOpeners}
            />
          </InAShownWorkspace>
        </AwarenessIdentityProvider>
      </App>
    </ConfigProvider>,
  );
}

/** Open a step in the view's panel, as a click on its node does. */
function openStep(stepId: string): void {
  fireEvent.click(screen.getByTestId(`wf-graph-node-${stepId}`));
}

/** Close the open step: the panel shows the workflow again. */
function closeStep(): void {
  fireEvent.click(screen.getByTestId('wf-panel-close'));
}

type StepTabId = 'setup' | 'flow' | 'settings' | 'last-run';
/** A call's tabs; a session step has them all but Settings. */
const STEP_TAB_IDS: StepTabId[] = ['setup', 'flow', 'settings', 'last-run'];

/** Open a tab of the open step's panel. */
function openStepTab(tab: StepTabId): void {
  fireEvent.click(screen.getByTestId(`wf-step-tab-${tab}`));
}

/** The open tab of the open step's panel. */
function openTab(): string | undefined {
  return STEP_TAB_IDS.find(
    (tab) => screen.queryByTestId(`wf-step-tab-${tab}`)?.getAttribute('aria-selected') === 'true',
  );
}

/** A press on a section's caret: it opens where it was shut, and shuts where it was open. */
function pressCaret(cardTestId: string): void {
  const caret = screen.getByTestId(cardTestId).querySelector('.oh-wf-caret');
  if (caret === null) throw new Error(`${cardTestId} has no caret`);
  fireEvent.click(caret);
}

/** Whether a section of the panel is shut down to its one line. */
function isShut(cardTestId: string): boolean {
  return screen.getByTestId(cardTestId).getAttribute('data-shut') === 'true';
}

/** The cards in the panel, by test id, in the order they are drawn. */
function cardsShown(): string[] {
  return Array.from(screen.getByTestId('wf-panel').querySelectorAll('section.oh-wf-card')).map(
    (card) => card.getAttribute('data-testid') ?? '',
  );
}

/** The name the open step's Setup says, the step standing at that place among the workflow's. */
function stepNameAt(index: number): string | undefined {
  return screen.getByTestId(`wf-step-${index}-name-kind`).querySelector<HTMLInputElement>('input.oh-wf-step-name')
    ?.value;
}

/** The header's Run. */
function runButton(): HTMLElement {
  return screen.getByTestId('wf-run');
}

/** Add a call with nothing picked: the graph's "+ Step", then the picker's Call. */
function addCallStep(): void {
  fireEvent.click(screen.getByTestId('wf-graph-add-step'));
  fireEvent.click(screen.getByTestId('wf-step-picker-kind-call'));
}

/** A workflow never saved, as "New workflow" opens it — or on the steps a seeding door hands it. */
function renderNewWorkflow(
  props: { seedSteps?: WorkflowSeedStep[]; registerSaveRef?: (save: () => void) => void; mayAddSample?: boolean } = {},
) {
  return render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <InAShownWorkspace>
            <LiveWorkflowEditor mode="create" mayRun onCreated={vi.fn()} {...props} />
          </InAShownWorkspace>
        </AwarenessIdentityProvider>
      </App>
    </ConfigProvider>,
  );
}

/** Begin a workflow that holds no step with a call: the start's "Add step", then the picker's Call. */
function beginWithCall(): void {
  fireEvent.click(screen.getByTestId('wf-start-add-step'));
  fireEvent.click(screen.getByTestId('wf-step-picker-kind-call'));
}

/**
 * Run with a graph pane that has a size and reports it as it is
 * observed, as a browser's does — jsdom's own observer never reports, and
 * what is drawn over the pane waits for its size.
 */
function withSizedPane(run: () => void): void {
  class ReportingResizeObserver implements ResizeObserver {
    private readonly report: ResizeObserverCallback;
    constructor(report: ResizeObserverCallback) {
      this.report = report;
    }
    observe(): void {
      this.report([], this);
    }
    unobserve(): void {}
    disconnect(): void {}
  }
  // The observer alone is put back: the setup's own globals stay for the cases after this one.
  const observer = globalThis.ResizeObserver;
  vi.stubGlobal('ResizeObserver', ReportingResizeObserver);
  const rect = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));
  try {
    run();
  } finally {
    rect.mockRestore();
    vi.stubGlobal('ResizeObserver', observer);
  }
}

describe('LiveWorkflowEditor — show-but-disable', () => {
  it('renders the "Run independent steps in parallel" Switch as disabled + unchecked', () => {
    renderEditor();

    const parallelSwitch = screen.getByRole('switch', { name: /Run independent steps in parallel/i });
    // AntD Switch disables both the native button and the ARIA state.
    expect(parallelSwitch).toHaveProperty('disabled', true);
    expect(parallelSwitch.getAttribute('aria-checked')).toBe('false');
  });
});

describe('LiveWorkflowEditor — deleted-request validity', () => {
  it('no validity error while the step request still exists', () => {
    const { container } = renderEditor();
    openStep('only');
    expect(container.querySelector('[data-step-card="only"]')).not.toBeNull();
    expect(container.querySelector('.ant-select-status-error')).toBeNull();
  });

  it('flags the step when its backing request was deleted', () => {
    // Request gone from the store, registry hydrated (`isReady`).
    requestsState = { requests: [], graphqlRequests: [], mqttRequests: [], collectionTrees: [], isReady: true };
    const { container } = renderEditor();
    openStep('only');
    expect(container.querySelector('.ant-select-status-error')).not.toBeNull();
  });

  it('does not flag the step while the request store is still loading', () => {
    // Empty requests but NOT ready — a cold store must not false-flag.
    requestsState = { requests: [], graphqlRequests: [], mqttRequests: [], collectionTrees: [], isReady: false };
    const { container } = renderEditor();
    openStep('only');
    expect(container.querySelector('[data-step-card="only"]')).not.toBeNull();
    expect(container.querySelector('.ant-select-status-error')).toBeNull();
  });
});

// ── A workflow with steps this build does not know ────────────────
//
// The workflow runs plan, Laws — "A workflow with a step this build
// does not know is read-only here": it is neither edited nor run, and
// it can still be switched off.

describe('LiveWorkflowEditor — a workflow that needs a newer version', () => {
  const BANNER = 'This workflow has steps that need a newer version of OpenHeaders. Update to edit or run it.';
  const STEP = 'This step needs a newer version of OpenHeaders.';

  function renderNeedsUpdate(requestOpeners?: StepRequestOpeners) {
    workflowState = needsUpdateFixture;
    requestsState = { ...requestsState, requests: [makeRequest({ uid: 'reqfixt1' })] };
    return renderEditor(requestOpeners);
  }

  it('says so once, above the view', () => {
    renderNeedsUpdate();
    expect(screen.getAllByText(BANNER)).toHaveLength(1);
  });

  it('shows no banner on a workflow whose every step it knows', () => {
    renderEditor();
    expect(screen.queryByText(BANNER)).toBeNull();
  });

  it('shows each unknown step with the sentence and its raw action, and no request to pick', () => {
    const { container } = renderNeedsUpdate();

    for (const [stepId, action] of [
      ['probe', 'watch'],
      ['status', 'verify'],
    ]) {
      openStep(stepId);
      const cards = Array.from(container.querySelectorAll('[data-step-card]'));
      expect(cards.map((card) => card.getAttribute('data-step-card'))).toEqual([stepId]);
      const [card] = cards;
      expect(card.hasAttribute('data-step-needs-update')).toBe(true);
      expect(card.textContent).toContain(STEP);
      expect(card.textContent).toContain(action);
      expect(card.querySelector('.ant-select')).toBeNull();
      expect(card.querySelector('input')).toBeNull();
    }
  });

  it('takes no edit: the call step and Run are off, and no step can be added', () => {
    const openers: StepRequestOpeners = { http: vi.fn(), graphql: vi.fn(), mqtt: vi.fn() };
    const { container } = renderNeedsUpdate(openers);
    openStep('reboot');

    // Every control that edits the step is off, on each of its tabs. What
    // only moves about or explains is not: the close, a tab, a section's
    // caret, a row that opens another step, the button that opens the
    // step's request, an (i).
    const callCard = container.querySelector('[data-step-card="reboot"]');
    for (const tab of STEP_TAB_IDS) {
      openStepTab(tab);
      // A section with nothing set starts shut; its fields are in the page once it is opened.
      for (const caret of callCard?.querySelectorAll('.oh-wf-card[data-shut="true"] .oh-wf-caret') ?? []) {
        fireEvent.click(caret);
      }
      const controls = Array.from(
        callCard?.querySelectorAll(
          'input, button:not([data-testid="wf-panel-close"]):not(.oh-wf-tab):not(.oh-wf-mini-step)' +
            ':not([data-testid$="-open-request"]):not(.oh-info-trigger):not(.oh-wf-caret)',
        ) ?? [],
      );
      expect(controls.length).toBeGreaterThan(0);
      for (const control of controls) expect(control).toHaveProperty('disabled', true);
      expect(screen.getByTestId(`wf-step-tab-${tab}`)).toHaveProperty('disabled', false);
      for (const row of callCard?.querySelectorAll('.oh-wf-mini-step') ?? []) {
        expect(row).toHaveProperty('disabled', false);
      }
    }
    expect(screen.getByTestId('wf-panel-close')).toHaveProperty('disabled', false);
    openStepTab('setup');
    fireEvent.click(screen.getByRole('button', { name: 'Open request' }));
    expect(openers.http).toHaveBeenCalledWith('reqfixt1', 'Fixture request', 'GET');
    expect(screen.queryByRole('button', { name: /Step$/ })).toBeNull();
    expect(runButton()).toHaveProperty('disabled', true);
  });

  it('can still be switched off, and the save writes that alone', async () => {
    renderNeedsUpdate();

    const enabled = screen.getByRole('switch', { name: 'Workflow enabled' });
    expect(enabled).toHaveProperty('disabled', false);
    fireEvent.click(enabled);
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));

    await waitFor(() => expect(updateWorkflowMock).toHaveBeenCalledTimes(1));
    expect(updateWorkflowMock).toHaveBeenCalledWith('wfdevice', { enabled: false });
  });

  it('draws the unknown steps on the graph with no edit gesture, each marked as one that cannot run', () => {
    const { container } = renderNeedsUpdate();

    const nodes = Array.from(container.querySelectorAll('[data-needs-update]'));
    expect(nodes.map((node) => node.textContent)).toEqual([
      `probe${STEP}watchCannot run here`,
      `status${STEP}verifyCannot run here`,
    ]);
    expect(screen.getByTestId('wf-graph-run-probe').getAttribute('data-run-state')).toBe('cannot-run');
    expect(screen.getByTestId('wf-graph-run-reboot').getAttribute('data-run-state')).toBe('not-run');
    expect(screen.queryByTestId('wf-graph-connect-reboot')).toBeNull();
  });
});

describe('LiveWorkflowEditor — one view', () => {
  it('shows the graph beside the workflow, with no switch between views', () => {
    renderEditor();

    expect(screen.getByTestId('wf-graph-node-only')).toBeTruthy();
    // The panel shows the workflow: its cards, and no line that says so.
    expect(screen.getByTestId('wf-panel').querySelector('[data-step-card]')).toBeNull();
    expect(screen.getByTestId('wf-steps-add')).toBeTruthy();
    expect(screen.getByTestId('wf-panel').textContent).not.toContain('No step selected');
    expect(screen.queryByText('Preview')).toBeNull();
    expect(screen.queryByText('Editor')).toBeNull();
  });

  it('a click on a node opens that step in the panel, and closing it shows the workflow again', () => {
    const { container } = renderEditor();
    expect(container.querySelector('[data-step-card]')).toBeNull();

    openStep('only');
    expect(container.querySelector('[data-step-card="only"]')).not.toBeNull();
    expect(stepNameAt(0)).toBe('only');
    expect(screen.getByTestId('wf-graph-node-only').getAttribute('data-selected')).toBe('true');
    expect(screen.queryByRole('switch', { name: /Run independent steps in parallel/i })).toBeNull();

    closeStep();
    expect(container.querySelector('[data-step-card]')).toBeNull();
    expect(screen.getByTestId('wf-graph-node-only').hasAttribute('data-selected')).toBe(false);
    expect(screen.getByRole('switch', { name: /Run independent steps in parallel/i })).toBeTruthy();
  });

  it('a click on the empty canvas deselects the step', () => {
    const { container } = renderEditor();
    openStep('only');

    fireEvent.click(screen.getByTestId('wf-graph-pane'));

    expect(container.querySelector('[data-step-card]')).toBeNull();
  });

  it('a step added on the graph opens in the panel', () => {
    const { container } = renderEditor();

    addCallStep();

    expect(container.querySelector('[data-step-card="step2"]')).not.toBeNull();
    expect(stepNameAt(1)).toBe('step2');
  });

  it('Duplicate puts a copy of the open step last and opens it', () => {
    const { container } = renderEditor();
    openStep('only');

    fireEvent.click(screen.getByTestId('wf-step-duplicate'));

    expect(container.querySelector('[data-step-card="only-copy"]')).not.toBeNull();
    expect(stepNameAt(1)).toBe('only-copy');
    expect(screen.getByTestId('wf-graph-node-only-copy').getAttribute('data-selected')).toBe('true');
  });

  it('deleting the open step from its card closes it', () => {
    const { container } = renderEditor();
    addCallStep();

    const card = container.querySelector('[data-step-card="step2"]');
    const remove = card?.querySelector<HTMLButtonElement>('button.ant-btn-dangerous');
    if (!remove) throw new Error('the open step has no delete button');
    fireEvent.click(remove);

    expect(container.querySelector('[data-step-card]')).toBeNull();
    expect(screen.queryByTestId('wf-graph-node-step2')).toBeNull();
  });
});

// ── A step's tabs ─────────────────────────────────────────────────
//
// The workflow runs plan, Decisions log, S35: the step panel's cards on
// four tabs — Setup, Flow, Data, Last run — the same on every kind; the
// view holds the open one from step to step; a tab whose card holds an
// error wears a dot; a step of an action no build knows has none.

describe('LiveWorkflowEditor — a step’s tabs', () => {
  const kindsFixture: LiveWorkflow = v.parse(LiveWorkflowSchema, {
    ...workflowFixture,
    uid: 'wfdevice',
    name: 'Reboot',
    steps: [
      {
        uid: 'stplistn',
        id: 'probe',
        action: 'listen',
        sessionRequestUid: 'mqttreq1',
        timeoutMs: 10_000,
        captures: [],
      },
      { uid: 'stpcall0', id: 'reboot', requestUid: 'reqfixt1', captures: [] },
      { uid: 'stpsend0', id: 'ping', action: 'send', on: 'probe', captures: [] },
      {
        uid: 'stpexpct',
        id: 'status',
        action: 'expect',
        on: 'probe',
        after: 'reboot',
        match: [
          { kind: 'equals', uid: 'crtstate', extractor: { kind: 'json-path', path: '$.state' }, value: 'rebooting' },
        ],
        timeoutMs: 10_000,
        captures: [],
      },
    ],
  });

  function renderKinds() {
    workflowState = kindsFixture;
    requestsState = { ...requestsState, requests: [makeRequest({ uid: 'reqfixt1' })], mqttRequests: [mqttRequest] };
    return renderEditor();
  }

  const FLOW = (index: number) => [
    `wf-step-${index}-deps`,
    `wf-step-${index}-required-by`,
    `wf-step-${index}-runif`,
    `wf-step-${index}-priority`,
  ];

  it('a step opens on Setup, and its head is one row: the four tabs, then its copy, its removal and the close', () => {
    renderEditor();
    openStep('only');

    const tabs = within(screen.getByTestId('wf-step-tabs')).getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Setup', 'Flow', 'Settings', 'Last run']);
    expect(openTab()).toBe('setup');

    const head = screen.getByTestId('wf-panel').querySelector('.oh-wf-step-head');
    const row = screen.getByTestId('wf-step-tabs').parentElement;
    expect(Array.from(head?.children ?? [])).toEqual([row]);
    expect(row?.firstElementChild).toBe(screen.getByTestId('wf-step-tabs'));
    // After the tabs, three buttons that say what they do by name, not by a word in the row.
    const acts = Array.from(row?.lastElementChild?.querySelectorAll('button') ?? []);
    expect(acts).toEqual([
      screen.getByTestId('wf-step-duplicate'),
      screen.getByTestId('wf-step-delete'),
      screen.getByTestId('wf-panel-close'),
    ]);
    expect(acts.map((button) => button.getAttribute('aria-label'))).toEqual([
      'Duplicate',
      'Delete',
      'Close step and show the workflow',
    ]);
    expect(head?.textContent).toBe('SetupFlowSettingsLast run');
  });

  it('the first card of Setup holds the step’s name and its kind', () => {
    renderEditor();
    openStep('only');
    const card = screen.getByTestId('wf-step-0-name-kind');

    expect(Array.from(card.querySelectorAll('.oh-wf-label')).map((label) => label.textContent)).toEqual([
      'Step name',
      'Step kind',
    ]);
    expect(stepNameAt(0)).toBe('only');
    expect(within(card).getByTestId('wf-step-0-action').textContent).toContain('Call');
    expect(card.querySelector('[data-field-path="steps.0.id"] input')).not.toBeNull();
  });

  it('a name two steps share marks the field and dots the Setup tab', () => {
    const { container } = renderEditor();
    addCallStep();
    const name = container.querySelector<HTMLInputElement>('input.oh-wf-step-name');
    if (name === null) throw new Error('the open step has no name field');

    fireEvent.change(name, { target: { value: 'only' } });

    expect(name.className).toContain('ant-input-status-error');
    expect(screen.getByTestId('wf-step-tab-setup').getAttribute('data-error')).toBe('true');
    // The dot stays while another tab is open: the name is not in the page then.
    openStepTab('flow');
    expect(container.querySelector('input.oh-wf-step-name')).toBeNull();
    expect(screen.getByTestId('wf-step-tab-setup').getAttribute('data-error')).toBe('true');
  });

  it('a call’s cards are on their tabs, and only the open tab’s are in the page', () => {
    renderEditor();
    openStep('only');

    // Setup: what the step does, then what it keeps and reads, then its note.
    expect(cardsShown()).toEqual([
      'wf-step-0-name-kind',
      'wf-step-0-request',
      'wf-step-0-criteria',
      'wf-step-0-captures',
      'wf-step-0-uses',
      'wf-step-0-description',
    ]);
    openStepTab('flow');
    expect(cardsShown()).toEqual(FLOW(0));
    openStepTab('settings');
    expect(cardsShown()).toEqual(['wf-step-0-poll', 'wf-step-0-retry', 'wf-step-0-timeout-section']);
    openStepTab('last-run');
    expect(cardsShown()).toEqual(['wf-step-last-run']);
    openStepTab('setup');
    expect(cardsShown().slice(0, 2)).toEqual(['wf-step-0-name-kind', 'wf-step-0-request']);
  });

  it.each<[string, number, string[]]>([
    ['probe', 0, ['wf-step-0-name-kind', 'wf-step-0-connection', 'wf-step-0-uses', 'wf-step-0-description']],
    [
      'ping',
      2,
      ['wf-step-2-name-kind', 'wf-step-2-send', 'wf-step-2-captures', 'wf-step-2-uses', 'wf-step-2-description'],
    ],
    [
      'status',
      3,
      [
        'wf-step-3-name-kind',
        'wf-step-3-expect',
        'wf-step-3-match',
        'wf-step-3-captures',
        'wf-step-3-uses',
        'wf-step-3-description',
      ],
    ],
  ])('the session step %s has three tabs — no Settings — and its own sections on Setup', (stepId, index, setup) => {
    renderKinds();
    openStep(stepId);

    const tabs = within(screen.getByTestId('wf-step-tabs')).getAllByRole('tab');
    expect(tabs.map((tab) => tab.textContent)).toEqual(['Setup', 'Flow', 'Last run']);
    expect(cardsShown()).toEqual(setup);
    openStepTab('flow');
    expect(cardsShown()).toEqual(FLOW(index));
    openStepTab('last-run');
    expect(cardsShown()).toEqual(['wf-step-last-run']);
  });

  it('Settings held from a call shows Setup on a session step, and is Settings again on the next call', () => {
    renderKinds();
    openStep('reboot');
    openStepTab('settings');

    openStep('status');
    expect(openTab()).toBe('setup');
    expect(cardsShown().slice(0, 2)).toEqual(['wf-step-3-name-kind', 'wf-step-3-expect']);

    openStep('reboot');
    expect(openTab()).toBe('settings');
  });

  it('a step’s description is the last card of its Setup: a field of several lines, the step’s own', () => {
    renderEditor();
    addCallStep();
    const field = (index: number): HTMLTextAreaElement => {
      const textarea = screen.getByTestId(`wf-step-${index}-description`).querySelector('textarea');
      if (textarea === null) throw new Error('the step has no description field');
      return textarea;
    };
    // Its caret and its title alone: a note needs no mark to say what it is.
    expect(screen.getByTestId('wf-step-1-description').textContent).toBe('▶Description');

    fireEvent.change(field(1), { target: { value: 'Asks the device\nto restart' } });
    expect(field(1).value).toBe('Asks the device\nto restart');

    // The other step's is its own; this one's is there when the step is opened again.
    openStep('only');
    expect(field(0).value).toBe('');
    openStep('step2');
    expect(field(1).value).toBe('Asks the device\nto restart');
  });

  it('the workflow’s description is the last card of its Overview, under the field path it had in the head', () => {
    renderEditor();
    const cards = cardsShown();
    const card = screen.getByTestId('wf-description');

    expect(cards.at(-1)).toBe('wf-description');
    expect(cards.at(-2)).toBe('wf-panel-policy');
    expect(card.textContent).toBe('▶Description');
    expect(card.querySelector('[data-field-path="description"] textarea')).not.toBeNull();
    // Neither head holds a description any more.
    expect(
      screen.getByTestId('wf-panel').querySelector('.oh-wf-step-head textarea, .oh-wf-step-head input'),
    ).toBeNull();
  });

  it('the view holds the open tab from step to step, and through a close', () => {
    renderKinds();
    openStep('reboot');
    openStepTab('flow');

    openStep('status');
    expect(openTab()).toBe('flow');
    expect(cardsShown()).toEqual(FLOW(3));

    // A row of the open step's own card is a door to another step.
    fireEvent.click(within(screen.getByTestId('wf-step-3-dep-ping')).getAllByRole('button')[0]);
    expect(screen.getByTestId('wf-panel').querySelector('[data-step-card]')?.getAttribute('data-step-card')).toBe(
      'ping',
    );
    expect(openTab()).toBe('flow');

    closeStep();
    openStep('probe');
    expect(openTab()).toBe('flow');
    expect(cardsShown()).toEqual(FLOW(0));
  });

  it('a copy of a step opens on the tab that was open', () => {
    renderEditor();
    openStep('only');
    openStepTab('settings');

    fireEvent.click(screen.getByTestId('wf-step-duplicate'));

    expect(openTab()).toBe('settings');
    expect(cardsShown()).toEqual(['wf-step-1-poll', 'wf-step-1-retry', 'wf-step-1-timeout-section']);
  });

  it('a step the picker adds opens on Setup, whatever tab was open, and Setup is the tab held from there', () => {
    renderEditor();
    openStep('only');
    openStepTab('settings');

    // From the graph's "+ Step".
    addCallStep();
    expect(openTab()).toBe('setup');
    expect(cardsShown().slice(0, 2)).toEqual(['wf-step-1-name-kind', 'wf-step-1-request']);
    openStep('only');
    expect(openTab()).toBe('setup');

    // From the Steps card of the workflow's panel.
    openStepTab('flow');
    closeStep();
    fireEvent.click(screen.getByTestId('wf-steps-add'));
    fireEvent.click(screen.getByTestId('wf-step-picker-kind-call'));
    expect(openTab()).toBe('setup');
    expect(cardsShown().slice(0, 2)).toEqual(['wf-step-2-name-kind', 'wf-step-2-request']);
  });

  it('a tab whose card holds an error wears a dot, the others none', () => {
    // The step's request is gone: its picker, on Setup, says so.
    requestsState = { requests: [], graphqlRequests: [], mqttRequests: [], collectionTrees: [], isReady: true };
    const { container } = renderEditor();
    openStep('only');

    expect(STEP_TAB_IDS.filter((tab) => screen.getByTestId(`wf-step-tab-${tab}`).hasAttribute('data-error'))).toEqual([
      'setup',
    ]);
    expect(screen.getByTestId('wf-step-tab-setup').querySelector('.oh-wf-tab-dot')).not.toBeNull();
    expect(screen.getByTestId('wf-step-tab-flow').querySelector('.oh-wf-tab-dot')).toBeNull();
    // The dot stays while another tab is open, where the error is not in the page.
    openStepTab('flow');
    expect(container.querySelector('.ant-select-status-error')).toBeNull();
    expect(screen.getByTestId('wf-step-tab-setup').getAttribute('data-error')).toBe('true');
  });

  it('an error of a Flow card dots Flow, and is in the page once Flow is open', () => {
    workflowState = {
      ...workflowFixture,
      steps: [
        {
          ...workflowFixture.steps[0],
          runIf: { all: [{ kind: 'status', uid: 'gate0001', stepId: 'ghost', match: '2xx' }] },
        },
      ],
    };
    renderEditor();
    openStep('only');

    expect(STEP_TAB_IDS.filter((tab) => screen.getByTestId(`wf-step-tab-${tab}`).hasAttribute('data-error'))).toEqual([
      'flow',
    ]);
    expect(screen.queryByTestId('wf-step-0-runif')).toBeNull();
    openStepTab('flow');
    expect(screen.getByTestId('wf-step-0-runif')).toBeTruthy();
  });

  it('a step with no error has no dot', () => {
    renderEditor();
    openStep('only');

    expect(screen.getByTestId('wf-step-tabs').querySelector('.oh-wf-tab-dot')).toBeNull();
  });

  it('a step of an action no build knows has no tabs, and leaves the held tab as it was', () => {
    workflowState = needsUpdateFixture;
    requestsState = { ...requestsState, requests: [makeRequest({ uid: 'reqfixt1' })] };
    renderEditor();
    openStep('reboot');
    openStepTab('flow');

    openStep('probe');
    expect(screen.queryByTestId('wf-step-tabs')).toBeNull();
    // Its one page: the last run, then the step's one sentence.
    expect(cardsShown()).toEqual(['wf-step-last-run', '']);

    openStep('reboot');
    expect(openTab()).toBe('flow');
  });
});

// ── A section's caret ─────────────────────────────────────────────
//
// The workflow runs plan, Decisions log, S39: a caret before a section's
// title shuts it down to one line and opens it again; what a caret was
// left at is the device's, one word for a section on every step.

describe('LiveWorkflowEditor — a section’s caret', () => {
  const slot = UI.workflowSectionFolds;
  let kept: Map<string, unknown>;
  let installed: HostStorage | null;

  beforeEach(() => {
    kept = new Map();
    installed = getHostStorage();
    setHostStorage({
      get: async (spec) => kept.get(spec.key) as never,
      getMany: async () => ({}) as never,
      set: async (spec, value) => {
        kept.set(spec.key, value);
      },
      setMany: async () => undefined,
      remove: async () => undefined,
      getValidated: async () => null,
      getValidatedArray: async () => [],
      subscribe: () => () => undefined,
    });
  });

  afterEach(() => {
    if (installed !== null) setHostStorage(installed);
  });

  const shutLine = (cardTestId: string) =>
    screen.getByTestId(cardTestId).querySelector('.oh-wf-card-summary')?.textContent;

  it('a section with nothing set starts shut and says "Off"; one that holds something is open', () => {
    renderEditor();
    openStep('only');
    expect(isShut('wf-step-0-request')).toBe(false);
    expect(isShut('wf-step-0-captures')).toBe(false);

    openStepTab('settings');
    for (const section of ['wf-step-0-poll', 'wf-step-0-retry', 'wf-step-0-timeout-section']) {
      expect(isShut(section)).toBe(true);
      expect(shutLine(section)).toBe('Off');
    }
    openStepTab('flow');
    expect(isShut('wf-step-0-priority')).toBe(true);
    expect(isShut('wf-step-0-deps')).toBe(false);
  });

  it('a section emptied while it is open stays open, and starts shut the next time it is drawn', () => {
    workflowState = { ...workflowFixture, steps: [{ ...workflowFixture.steps[0], timeoutMs: 5000 }] };
    renderEditor();
    openStep('only');
    openStepTab('settings');
    // The section's own Clear, at its head: its field has a clear of its own.
    const head = () => {
      const found = screen.getByTestId('wf-step-0-timeout-section').querySelector<HTMLElement>('.oh-wf-card-head');
      if (found === null) throw new Error('no head');
      return found;
    };
    expect(isShut('wf-step-0-timeout-section')).toBe(false);

    fireEvent.click(within(head()).getByRole('button', { name: 'Clear' }));

    expect(isShut('wf-step-0-timeout-section')).toBe(false);
    expect(within(head()).queryByRole('button', { name: 'Clear' })).toBeNull();

    openStepTab('flow');
    openStepTab('settings');
    expect(isShut('wf-step-0-timeout-section')).toBe(true);
    expect(shutLine('wf-step-0-timeout-section')).toBe('Off');
  });

  it('a shut section is its title and what it holds; its action and its content are out of the page', () => {
    renderEditor();
    openStep('only');
    const captures = screen.getByTestId('wf-step-0-captures');
    expect(within(captures).getByRole('button', { name: 'Add capture' })).toBeTruthy();

    pressCaret('wf-step-0-captures');

    expect(captures.textContent).toBe('▶Capturesi1 capture');
    expect(within(captures).queryByRole('button', { name: 'Add capture' })).toBeNull();
    expect(within(captures).getByRole('button', { name: 'Captures' }).getAttribute('aria-expanded')).toBe('false');
    // The heading keeps its name, and the mark that says what the section is stays.
    expect(within(captures).getByRole('heading', { name: 'Captures' })).toBeTruthy();
    expect(within(captures).getByRole('button', { name: 'About Captures' })).toBeTruthy();

    pressCaret('wf-step-0-captures');
    expect(within(captures).getByRole('button', { name: 'Add capture' })).toBeTruthy();
  });

  it('the whole head row folds a section; its mark and its action keep their own press', () => {
    renderEditor();
    openStep('only');
    const captures = screen.getByTestId('wf-step-0-captures');
    const part = (selector: string): HTMLElement => {
      const found = captures.querySelector<HTMLElement>(selector);
      if (found === null) throw new Error(`no ${selector}`);
      return found;
    };

    fireEvent.click(part('.oh-wf-card-head'));
    expect(isShut('wf-step-0-captures')).toBe(true);

    fireEvent.click(part('.oh-wf-card-summary'));
    expect(isShut('wf-step-0-captures')).toBe(false);

    fireEvent.click(within(captures).getByRole('button', { name: 'About Captures' }));
    expect(isShut('wf-step-0-captures')).toBe(false);
    fireEvent.click(within(captures).getByRole('button', { name: 'Add capture' }));
    expect(isShut('wf-step-0-captures')).toBe(false);
  });

  it('a caret is left as it was pressed on every step, and the device keeps it by section', async () => {
    renderEditor();
    addCallStep();
    pressCaret('wf-step-1-request');
    expect(isShut('wf-step-1-request')).toBe(true);
    await waitFor(() => expect(kept.get(slot.key)).toEqual({ request: false }));

    openStep('only');
    expect(isShut('wf-step-0-request')).toBe(true);
    expect(shutLine('wf-step-0-request')).toBe('GET Fixture request');

    // Opening a section that is unset is kept too: it is open on the other step.
    openStepTab('settings');
    pressCaret('wf-step-0-poll');
    await waitFor(() => expect(kept.get(slot.key)).toEqual({ request: false, poll: true }));
    openStep('step2');
    expect(isShut('wf-step-1-poll')).toBe(false);
    expect(isShut('wf-step-1-retry')).toBe(true);
  });

  it('what the device keeps is how the sections stand as the view mounts', async () => {
    kept.set(slot.key, { steps: false, captures: false, timeout: true });

    renderEditor();

    await waitFor(() => expect(isShut('wf-steps')).toBe(true));
    expect(shutLine('wf-steps')).toBe('1 step');
    openStep('only');
    expect(isShut('wf-step-0-captures')).toBe(true);
    openStepTab('settings');
    expect(isShut('wf-step-0-timeout-section')).toBe(false);
    expect(isShut('wf-step-0-poll')).toBe(true);
  });

  it('a shut section that holds an error wears a dot; open, its field says it', () => {
    // The step's request is gone: its picker says so.
    requestsState = { requests: [], graphqlRequests: [], mqttRequests: [], collectionTrees: [], isReady: true };
    renderEditor();
    openStep('only');
    const request = screen.getByTestId('wf-step-0-request');
    expect(request.querySelector('.oh-wf-tab-dot')).toBeNull();

    pressCaret('wf-step-0-request');

    expect(request.getAttribute('data-error')).toBe('true');
    expect(request.querySelector('.oh-wf-tab-dot')).not.toBeNull();
    expect(screen.getByTestId('wf-step-0-criteria').querySelector('.oh-wf-tab-dot')).toBeNull();
  });

  it('every section of the Overview folds; a step’s name and kind do not', () => {
    renderEditor();
    const carets = () =>
      Array.from(screen.getByTestId('wf-panel').querySelectorAll('section.oh-wf-card')).map((card) => [
        card.getAttribute('data-testid'),
        card.querySelector('.oh-wf-caret') !== null,
      ]);

    expect(carets().every(([, folds]) => folds === true)).toBe(true);
    expect(carets().map(([testId]) => testId)).toContain('wf-panel-policy');

    openStep('only');
    const [nameAndKind, ...sections] = carets();
    expect(nameAndKind).toEqual(['wf-step-0-name-kind', false]);
    expect(sections.every(([, folds]) => folds === true)).toBe(true);
  });
});

// ── Undo and redo ─────────────────────────────────────────────────
//
// The workflow runs plan, Decisions log, S31: one history of the draft a
// tab, two buttons in the graph's row of controls, and a shortcut that
// acts in the view but not in a field that takes typing.

describe('LiveWorkflowEditor — undo and redo', () => {
  const editorTree = () => (
    <App>
      <AwarenessIdentityProvider value={testIdentity}>
        <InAShownWorkspace>
          <LiveWorkflowEditor mode="edit" mayRun mayStop mayPauseSchedule workflowUid={workflowState.uid} />
        </InAShownWorkspace>
      </AwarenessIdentityProvider>
    </App>
  );
  const undoButton = (): HTMLElement => screen.getByTestId('wf-graph-undo');
  const redoButton = (): HTMLElement => screen.getByTestId('wf-graph-redo');
  const saveButton = (): HTMLElement => screen.getByRole('button', { name: /Save/ });
  const addStep = addCallStep;

  it('both buttons are off until there is an edit to take back', () => {
    renderEditor();

    expect(undoButton()).toHaveProperty('disabled', true);
    expect(redoButton()).toHaveProperty('disabled', true);
  });

  it('a step added is taken back and brought back, and the step open before is open again', () => {
    const { container } = renderEditor();
    addStep();
    expect(undoButton()).toHaveProperty('disabled', false);

    fireEvent.click(undoButton());
    expect(screen.queryByTestId('wf-graph-node-step2')).toBeNull();
    expect(container.querySelector('[data-step-card]')).toBeNull();
    expect(undoButton()).toHaveProperty('disabled', true);

    fireEvent.click(redoButton());
    expect(screen.getByTestId('wf-graph-node-step2')).toBeTruthy();
    expect(container.querySelector('[data-step-card="step2"]')).not.toBeNull();
    expect(redoButton()).toHaveProperty('disabled', true);
  });

  it('an undo back to what is saved reads as saved by itself', () => {
    renderEditor();
    expect(saveButton()).toHaveProperty('disabled', true);

    addStep();
    expect(saveButton()).toHaveProperty('disabled', false);

    fireEvent.click(undoButton());
    expect(saveButton()).toHaveProperty('disabled', true);
  });

  it('an edit of the panel is in the same history as one of the graph', () => {
    renderEditor();
    fireEvent.click(screen.getByRole('switch', { name: 'Workflow enabled' }));
    addStep();

    fireEvent.click(undoButton());
    expect(screen.queryByTestId('wf-graph-node-step2')).toBeNull();
    expect(screen.getByRole('switch', { name: 'Workflow enabled' }).getAttribute('aria-checked')).toBe('false');

    fireEvent.click(undoButton());
    expect(screen.getByRole('switch', { name: 'Workflow enabled' }).getAttribute('aria-checked')).toBe('true');
  });

  it('the shortcut takes an edit back and brings it back, with either platform’s redo', () => {
    renderEditor();
    addStep();
    const pane = screen.getByTestId('wf-graph-pane');

    fireEvent.keyDown(pane, { key: 'z', code: 'KeyZ', metaKey: true });
    expect(screen.queryByTestId('wf-graph-node-step2')).toBeNull();

    fireEvent.keyDown(pane, { key: 'z', code: 'KeyZ', metaKey: true, shiftKey: true });
    expect(screen.getByTestId('wf-graph-node-step2')).toBeTruthy();

    fireEvent.keyDown(pane, { key: 'z', code: 'KeyZ', ctrlKey: true });
    expect(screen.queryByTestId('wf-graph-node-step2')).toBeNull();

    fireEvent.keyDown(pane, { key: 'y', code: 'KeyY', ctrlKey: true });
    expect(screen.getByTestId('wf-graph-node-step2')).toBeTruthy();
  });

  it('in a field that takes typing the shortcut is the field’s own', () => {
    renderEditor();
    const description = screen.getByTestId('wf-description').querySelector('textarea');
    if (description === null) throw new Error('the workflow has no description field');

    fireEvent.change(description, { target: { value: 'Reboots the device' } });
    fireEvent.keyDown(description, { key: 'z', code: 'KeyZ', metaKey: true });
    expect(description.value).toBe('Reboots the device');
    expect(undoButton()).toHaveProperty('disabled', false);

    fireEvent.keyDown(screen.getByTestId('wf-graph-pane'), { key: 'z', code: 'KeyZ', metaKey: true });
    expect(description.value).toBe('');
  });

  it('a save keeps the history: its echo holds what the draft holds', async () => {
    const view = render(editorTree());
    fireEvent.click(screen.getByRole('switch', { name: 'Workflow enabled' }));
    expect(saveButton()).toHaveProperty('disabled', false);

    workflowState = { ...workflowFixture, enabled: false };
    view.rerender(editorTree());

    await waitFor(() => expect(saveButton()).toHaveProperty('disabled', true));
    expect(undoButton()).toHaveProperty('disabled', false);
    fireEvent.click(undoButton());
    expect(screen.getByRole('switch', { name: 'Workflow enabled' }).getAttribute('aria-checked')).toBe('true');
    expect(saveButton()).toHaveProperty('disabled', false);
  });

  it('a change taken from outside empties the history', async () => {
    const view = render(editorTree());
    addStep();
    fireEvent.click(undoButton());
    expect(redoButton()).toHaveProperty('disabled', false);

    workflowState = { ...workflowFixture, enabled: false };
    view.rerender(editorTree());

    await waitFor(() =>
      expect(screen.getByRole('switch', { name: 'Workflow enabled' }).getAttribute('aria-checked')).toBe('false'),
    );
    expect(undoButton()).toHaveProperty('disabled', true);
    expect(redoButton()).toHaveProperty('disabled', true);
  });

  it('a draft never saved has its history too', () => {
    renderNewWorkflow();
    expect(undoButton()).toHaveProperty('disabled', true);

    beginWithCall();
    expect(screen.getByTestId('wf-graph-node-step1')).toBeTruthy();
    fireEvent.click(undoButton());

    expect(screen.queryByTestId('wf-graph-node-step1')).toBeNull();
    expect(redoButton()).toHaveProperty('disabled', false);
  });

  it('a workflow that needs a newer version has it for its one edit', () => {
    workflowState = needsUpdateFixture;
    renderEditor();
    fireEvent.click(screen.getByRole('switch', { name: 'Workflow enabled' }));

    fireEvent.click(undoButton());

    expect(screen.getByRole('switch', { name: 'Workflow enabled' }).getAttribute('aria-checked')).toBe('true');
  });
});

// ── The minimap and the start mark ────────────────────────────────
//
// The workflow runs plan, Decisions log, S31: from two steps up the
// whole graph sits small in the graph's corner, a rectangle a step in
// its state's colour, and a press there moves the view; a step that
// waits on no other wears a bar on its top edge.

describe('LiveWorkflowEditor — the minimap and the start mark', () => {
  const addStep = addCallStep;

  it('a workflow of one step has no minimap; the second step brings it', () => {
    renderEditor();
    expect(screen.queryByTestId('wf-graph-minimap')).toBeNull();

    addStep();

    expect(screen.getByTestId('wf-graph-minimap')).toBeTruthy();
    expect(screen.getByTestId('wf-graph-minimap-node-only').getAttribute('data-run-state')).toBe('idle');
    expect(screen.getByTestId('wf-graph-minimap-node-step2').getAttribute('data-run-state')).toBe('idle');
  });

  it('a step of the minimap wears the state its node wears', () => {
    workflowState = needsUpdateFixture;
    renderEditor();

    for (const stepId of ['probe', 'reboot', 'status']) {
      expect(screen.getByTestId(`wf-graph-minimap-node-${stepId}`).getAttribute('data-run-state')).toBe(
        screen.getByTestId(`wf-graph-run-${stepId}`).getAttribute('data-run-state'),
      );
    }
    expect(screen.getByTestId('wf-graph-minimap-node-probe').getAttribute('data-run-state')).toBe('cannot-run');
  });

  it('a press on the minimap puts the pressed point of the graph at the middle of the pane', () => {
    Element.prototype.setPointerCapture = vi.fn();
    renderEditor();
    addStep();
    const minimap = screen.getByTestId('wf-graph-minimap');
    const drawing = minimap.querySelector('svg');
    const pane = screen.getByTestId('wf-graph-pane');
    const canvas = pane.firstElementChild;
    if (drawing === null || !(canvas instanceof HTMLElement)) throw new Error('the graph did not mount');
    // Two steps, one under the other: a graph 256 wide and 284 tall, in a drawing 112 by 71.
    vi.spyOn(drawing, 'getBoundingClientRect').mockReturnValue(new DOMRect(1000, 500, 112, 71));
    vi.spyOn(pane, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 800, 600));

    // The drawing's middle is the graph's middle.
    fireEvent.pointerDown(minimap, { button: 0, pointerId: 1, clientX: 1056, clientY: 535.5 });
    expect(canvas.style.transform).toBe('translate(272px, 158px) scale(1)');

    // Held and moved to the drawing's top edge: the graph's top is at the pane's middle.
    fireEvent.pointerMove(minimap, { pointerId: 1, clientX: 1056, clientY: 500 });
    expect(canvas.style.transform).toBe('translate(272px, 300px) scale(1)');

    // Let go: a move no longer pans.
    fireEvent.pointerUp(minimap, { pointerId: 1 });
    fireEvent.pointerMove(minimap, { pointerId: 1, clientX: 1056, clientY: 571 });
    expect(canvas.style.transform).toBe('translate(272px, 300px) scale(1)');
  });

  it('the minimap outlines what the pane shows, from the graph’s first mount', () => {
    withSizedPane(() => {
      workflowState = needsUpdateFixture;
      renderEditor();

      const view = screen.getByTestId('wf-graph-minimap-view');
      expect(Number(view.getAttribute('width'))).toBeGreaterThan(0);
      expect(Number(view.getAttribute('height'))).toBeGreaterThan(0);
    });
  });

  it('the minimap’s world holds the graph and what the pane shows, and takes the view in as a press moves it', () => {
    Element.prototype.setPointerCapture = vi.fn();
    withSizedPane(() => {
      renderEditor();
      addStep();
      const minimap = screen.getByTestId('wf-graph-minimap');
      const canvas = screen.getByTestId('wf-graph-pane').firstElementChild;
      if (!(canvas instanceof HTMLElement)) throw new Error('the graph did not mount');
      const viewBox = () => minimap.querySelector('svg')?.getAttribute('viewBox');

      // The graph is 256 by 284 from its origin; a pane 800 by 600 first shows it from 272 left of it.
      expect(canvas.style.transform).toBe('translate(272px, 0px) scale(1)');
      expect(viewBox()).toBe('-272 0 800 600');

      // The drawing is 800 by 600 too: the point pressed is 100, 100 into that world. The view now
      // starts 572 left of and 200 above the graph, and the map takes it in with the press still held.
      fireEvent.pointerDown(minimap, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
      expect(canvas.style.transform).toBe('translate(572px, 200px) scale(1)');
      expect(viewBox()).toBe('-572 -200 828 600');

      fireEvent.pointerUp(minimap, { pointerId: 1 });
      expect(viewBox()).toBe('-572 -200 828 600');
    });
  });

  it('a drag of the minimap moves the view by what the pointer travels, in the scale of its press', () => {
    Element.prototype.setPointerCapture = vi.fn();
    withSizedPane(() => {
      renderEditor();
      addStep();
      const minimap = screen.getByTestId('wf-graph-minimap');
      const canvas = screen.getByTestId('wf-graph-pane').firstElementChild;
      if (!(canvas instanceof HTMLElement)) throw new Error('the graph did not mount');
      const viewBox = () => minimap.querySelector('svg')?.getAttribute('viewBox');

      // The drawing's middle is the view's own: a press there moves nothing, and the map is drawn one to one.
      fireEvent.pointerDown(minimap, { button: 0, pointerId: 1, clientX: 400, clientY: 300 });
      expect(canvas.style.transform).toBe('translate(272px, 0px) scale(1)');
      expect(viewBox()).toBe('-272 0 800 600');

      // 300 to the left: the view starts 572 left of the graph and ends 28 short of its right edge,
      // and the map holds both — it is drawn smaller, with the press still held.
      fireEvent.pointerMove(minimap, { pointerId: 1, clientX: 100, clientY: 300 });
      expect(canvas.style.transform).toBe('translate(572px, 0px) scale(1)');
      expect(viewBox()).toBe('-572 0 828 600');

      // As far again: the view moves 300 more, as the press read it, whatever the map is drawn at now.
      fireEvent.pointerMove(minimap, { pointerId: 1, clientX: -200, clientY: 300 });
      expect(canvas.style.transform).toBe('translate(872px, 0px) scale(1)');
      expect(viewBox()).toBe('-872 0 1128 600');

      // Let go: a move no longer pans.
      fireEvent.pointerUp(minimap, { pointerId: 1 });
      fireEvent.pointerMove(minimap, { pointerId: 1, clientX: 400, clientY: 300 });
      expect(canvas.style.transform).toBe('translate(872px, 0px) scale(1)');
    });
  });

  it('zooming out stops where the graph is half its fitted size; Re-center draws it fitted', () => {
    withSizedPane(() => {
      renderEditor();
      addStep();
      const canvas = screen.getByTestId('wf-graph-pane').firstElementChild;
      if (!(canvas instanceof HTMLElement)) throw new Error('the graph did not mount');
      const scale = () => Number(/scale\(([^)]+)\)/.exec(canvas.style.transform)?.[1]);
      const zoomOut = screen.getByTestId('wf-graph-zoom-out');

      // 256 by 284 in a pane 800 by 600 fits at 2, drawn at the app's scale of 1: the stop is 0.5.
      // A press zooms by 1.2: three leave 0.5787, the fourth would pass the stop.
      for (let press = 0; press < 3; press++) fireEvent.click(zoomOut);
      expect(scale()).toBeCloseTo(1 / 1.2 ** 3, 10);
      fireEvent.click(zoomOut);
      expect(scale()).toBe(0.5);
      fireEvent.click(zoomOut);
      expect(scale()).toBe(0.5);

      fireEvent.click(screen.getByTestId('wf-graph-zoom-in'));
      expect(scale()).toBe(0.6);

      fireEvent.click(screen.getByTestId('wf-graph-fit'));
      expect(scale()).toBe(1);
    });
  });

  it('Re-center fits the graph above the controls of the pane’s foot', () => {
    withSizedPane(() => {
      renderEditor();
      addStep();
      const canvas = screen.getByTestId('wf-graph-pane').firstElementChild;
      if (!(canvas instanceof HTMLElement)) throw new Error('the graph did not mount');

      fireEvent.click(screen.getByTestId('wf-graph-fit'));

      // 256 by 284 at 1 in a pane 800 by 600: centred across, (800 − 256) / 2 = 272. The foot keeps a band
      // of 28 — the middle group's 8 + 30, 6 clear, less the 16 the fit's own pad leaves there — so the
      // graph stands in 572: (572 − 284) / 2 = 144, where the whole pane's middle would be 158.
      expect(canvas.style.transform).toBe('translate(272px, 144px) scale(1)');
    });
  });

  it('a pinch zooms at ten times a wheel’s rate', () => {
    renderEditor();
    const pane = screen.getByTestId('wf-graph-pane');
    const canvas = pane.firstElementChild;
    if (!(canvas instanceof HTMLElement)) throw new Error('the graph did not mount');
    const scale = () => Number(/scale\(([^)]+)\)/.exec(canvas.style.transform)?.[1]);

    // Four units of travel: 0.006 by the wheel, 0.06 as a pinch — the browser hands a pinch over with the control key.
    fireEvent.wheel(pane, { deltaY: -4 });
    expect(scale()).toBeCloseTo(Math.exp(0.006), 10);

    fireEvent.wheel(pane, { deltaY: -4, ctrlKey: true });
    expect(scale()).toBeCloseTo(Math.exp(0.066), 10);
  });

  it('the minimap grows under the pointer and returns when it leaves', () => {
    renderEditor();
    addStep();
    const minimap = screen.getByTestId('wf-graph-minimap');
    expect(minimap.style.width).toBe('72px');
    expect(minimap.style.height).toBe('48px');

    fireEvent.pointerEnter(minimap);
    expect(minimap.style.width).toBe('192px');
    expect(minimap.style.height).toBe('128px');

    fireEvent.pointerLeave(minimap);
    expect(minimap.style.width).toBe('72px');
  });

  it('zoom in stands over zoom out at the map’s left; with no map they have the corner to themselves', () => {
    renderEditor();
    const zoomIds = ['wf-graph-zoom-in', 'wf-graph-zoom-out'];
    const zoomGroup = (): HTMLElement | null => screen.getByTestId('wf-graph-zoom-in').parentElement;
    const draftGroup = (): HTMLElement | null => screen.getByTestId('wf-graph-undo').parentElement;

    // One step: no map. The group's holder is the corner's own box.
    expect(zoomIds.every((id) => zoomGroup()?.contains(screen.getByTestId(id)))).toBe(true);
    expect(Array.from(zoomGroup()?.children ?? [])).toEqual(zoomIds.map((id) => screen.getByTestId(id)));
    // One over the other, where the foot's other groups are rows.
    expect([zoomGroup()?.style.flexDirection, draftGroup()?.style.flexDirection]).toEqual(['column', 'row']);
    expect([zoomGroup()?.parentElement?.style.right, zoomGroup()?.parentElement?.style.bottom]).toEqual([
      '12px',
      '8px',
    ]);
    expect(draftGroup()?.contains(screen.getByTestId('wf-graph-zoom-in'))).toBe(false);

    addStep();

    // The map is there: the group is what stands before it, in the map's own corner.
    const beside = screen.getByTestId('wf-graph-minimap').previousElementSibling;
    expect(zoomIds.every((id) => beside?.contains(screen.getByTestId(id)))).toBe(true);
    expect(beside?.contains(screen.getByTestId('wf-graph-fit'))).toBe(false);
  });

  it('Re-center and Auto-arrange are one group in the middle of the pane’s foot, a size up', () => {
    renderEditor();
    const fit = screen.getByTestId('wf-graph-fit');
    const arrange = screen.getByTestId('wf-graph-auto-arrange');
    const group = fit.parentElement;

    expect(Array.from(group?.children ?? [])).toEqual([fit, arrange]);
    expect([group?.parentElement?.style.left, group?.parentElement?.style.bottom]).toEqual(['50%', '8px']);
    expect(group?.parentElement?.style.transform).toBe('translateX(-50%)');
    // 28 a side where the foot's other controls are the small button's 24.
    for (const button of [fit, arrange]) expect([button.style.width, button.style.height]).toEqual(['28px', '28px']);
    expect(screen.getByTestId('wf-graph-undo').style.width).toBe('');
  });

  it('a workflow that takes no move has Re-center alone in the middle', () => {
    workflowState = needsUpdateFixture;
    renderEditor();

    expect(screen.getByTestId('wf-graph-fit').parentElement?.childElementCount).toBe(1);
  });

  it('undo, redo and the legend’s button are one group at the left; redo’s mark is undo’s, mirrored', () => {
    renderEditor();
    const undo = screen.getByTestId('wf-graph-undo');
    const redo = screen.getByTestId('wf-graph-redo');
    const group = undo.parentElement;

    expect(Array.from(group?.children ?? [])).toEqual([undo, redo, screen.getByTestId('wf-graph-legend-toggle')]);
    expect([group?.parentElement?.style.left, group?.parentElement?.style.bottom]).toEqual(['12px', '8px']);

    // Undo wears the app's rollback mark — the commit tool's —, redo the same drawing facing forward:
    // every x of the one is 16 less the other's, and the half-turn sweeps the other way.
    expect(undo.querySelector('path')?.getAttribute('d')).toBe('M5.5 3 2.5 6l3 3M2.5 6H10a3.5 3.5 0 0 1 0 7H5.5');
    expect(redo.querySelector('path')?.getAttribute('d')).toBe('M10.5 3 13.5 6l-3 3M13.5 6H6a3.5 3.5 0 0 0 0 7h4.5');
  });

  it('the grown minimap stays grown while the pointer goes from it onto the zoom group', () => {
    renderEditor();
    addStep();
    const minimap = screen.getByTestId('wf-graph-minimap');
    const zoomIn = screen.getByTestId('wf-graph-zoom-in');

    // A pointer that comes to the group first leaves the map as it is.
    fireEvent.pointerEnter(zoomIn);
    expect(minimap.style.width).toBe('72px');

    fireEvent.pointerEnter(minimap);
    expect(minimap.style.width).toBe('192px');

    fireEvent.pointerLeave(minimap, { relatedTarget: zoomIn });
    expect(minimap.style.width).toBe('192px');

    fireEvent.pointerLeave(zoomIn);
    expect(minimap.style.width).toBe('72px');
  });

  it('a step that waits on no other wears the start bar; a step that waits on one does not', () => {
    renderEditor();
    addStep();

    expect(screen.getByTestId('wf-graph-start-only')).toBeTruthy();
    expect(screen.queryByTestId('wf-graph-start-step2')).toBeNull();
  });

  it('a node’s header holds its request kind’s code badge, its name and its kind; a step that names no request has no badge', () => {
    renderEditor();
    addStep();

    expect(screen.getByTestId('wf-graph-node-only').textContent).toBe('HTTPonlyCallGET Fixture requestcaptures v');
    expect(screen.getByTestId('wf-graph-node-step2').textContent).toBe('step2CallNo request selected');
  });

  /** The legend's cards in order, each its subject over its rows: a row's caps, then what the gesture does. */
  const legendCards = async (): Promise<Array<{ subject: string | null; rows: Array<string | null> }>> => {
    fireEvent.mouseEnter(screen.getByTestId('wf-graph-legend-toggle'));
    const legend = await screen.findByTestId('wf-graph-legend');
    return within(legend)
      .getAllByTestId(/^wf-graph-legend-card-/)
      .map((card) => ({
        subject: within(card).getByTestId(/^wf-graph-legend-subject-/).textContent,
        rows: within(card)
          .getAllByTestId(/^wf-graph-legend-row-/)
          .map((row) => row.textContent),
      }));
  };

  it('the legend is three cards — a step, a connection, the view — each row a gesture’s cap and what it does', async () => {
    renderEditor();

    expect(await legendCards()).toEqual([
      { subject: 'A step', rows: ['Clickopens it', 'Right-clickits actions', 'Dragmoves it'] },
      { subject: 'A connection', rows: ['Dragthe ring: connects', '⌫deletes what is selected'] },
      { subject: 'The view', rows: ['Dragthe ground: pans', 'ScrollorPinchzooms'] },
    ]);
    const legend = screen.getByTestId('wf-graph-legend');
    expect(legend.firstElementChild?.textContent).toBe('Shortcuts');
    // Undo and redo stand at the foot, each chord one cap.
    const foot = within(legend).getByTestId('wf-graph-legend-foot');
    expect(foot.textContent).toMatch(/^.+Undo.+Redo$/);
    expect(foot.querySelectorAll('kbd')).toHaveLength(2);
    // A gesture is drawn as a cap as a key is: eight on the cards, two at the foot.
    expect(legend.querySelectorAll('kbd')).toHaveLength(10);
  });

  it('the legend names the minimap once there is one', async () => {
    renderEditor();
    addStep();

    expect((await legendCards())[2].rows[0]).toBe('Dragthe ground or the map: pans');
  });

  it('a workflow that takes no edit has no card and no row for what it cannot do', async () => {
    workflowState = needsUpdateFixture;
    renderEditor();

    expect(await legendCards()).toEqual([
      { subject: 'A step', rows: ['Clickopens it'] },
      { subject: 'The view', rows: [expect.stringMatching(/pans$/), 'ScrollorPinchzooms'] },
    ]);
  });
});

// ── The step picker ───────────────────────────────────────────────
//
// The workflow runs plan, Decisions log, S31: every "add a step" door
// opens a search over the step kinds and the saved requests; a request
// taken is a call on it — a listen, for one that opens a session.

describe('LiveWorkflowEditor — the step picker', () => {
  afterEach(() => {
    unregisterCapability('workflowSessionAuthoring');
  });

  const openPicker = (): void => {
    fireEvent.click(screen.getByTestId('wf-graph-add-step'));
  };
  const search = (): HTMLElement => screen.getByTestId('wf-step-picker-search');
  const rows = (): Array<string | null> =>
    Array.from(screen.getByTestId('wf-step-picker').querySelectorAll('.oh-wf-picker-row')).map((row) =>
      row.getAttribute('data-testid'),
    );
  /** A kind's word: its row's own text, ahead of what the kind acts on. */
  const kindWord = (action: string): string | null | undefined =>
    screen.getByTestId(`wf-step-picker-kind-${action}`).firstChild?.textContent;
  /** The request kinds a kind's row names, in the order drawn. */
  const kindTakes = (action: string): Array<string | null> =>
    Array.from(screen.getByTestId(`wf-step-picker-kinds-${action}`).children).map((kind) => kind.textContent);
  /** The greyed ones among them, by test id. */
  const soonOf = (action: string): Array<string | null> =>
    Array.from(screen.getByTestId(`wf-step-picker-kinds-${action}`).querySelectorAll('.oh-wf-picker-kind--soon')).map(
      (kind) => kind.getAttribute('data-testid'),
    );

  it('"+ Step" opens the picker over a call and the saved requests, and adds no step by itself', () => {
    renderEditor();
    openPicker();

    expect(rows()).toEqual(['wf-step-picker-kind-call', 'wf-step-picker-request-reqtestfxt']);
    expect(kindWord('call')).toBe('Call');
    expect(screen.getByTestId('wf-step-picker-request-reqtestfxt').textContent).toBe('GETFixture request');
    expect(screen.queryByTestId('wf-graph-node-step2')).toBeNull();
  });

  // S88: a kind's row says what it acts on.
  it('a kind says at its right the request kinds it takes today, then greyed the ones to come', () => {
    registerCapability('workflowSessionAuthoring', () => true);
    renderEditor();
    openPicker();

    expect(kindTakes('call')).toEqual(['HTTP', 'GQL', 'gRPC']);
    expect(kindTakes('listen')).toEqual(['MQTT', 'WS', 'S.IO', 'GQL', 'gRPC']);
    expect(kindTakes('send')).toEqual(['MQTT', 'WS', 'S.IO', 'gRPC']);
    expect(kindTakes('expect')).toEqual(['MQTT', 'WS', 'S.IO', 'GQL', 'gRPC']);
    expect(soonOf('call')).toEqual(['wf-step-picker-soon-call-grpc']);
    expect(soonOf('send')).toEqual([
      'wf-step-picker-soon-send-websocket',
      'wf-step-picker-soon-send-socketio',
      'wf-step-picker-soon-send-grpc',
    ]);
  });

  it('a search for a request kind’s code lists the kinds of step that take it today', () => {
    registerCapability('workflowSessionAuthoring', () => true);
    requestsState = { ...requestsState, mqttRequests: [mqttRequest] };
    renderEditor();
    openPicker();
    fireEvent.change(search(), { target: { value: 'mqtt' } });

    expect(rows()).toEqual([
      'wf-step-picker-kind-listen',
      'wf-step-picker-kind-send',
      'wf-step-picker-kind-expect',
      'wf-step-picker-request-mqttreq1',
    ]);

    fireEvent.change(search(), { target: { value: 'grpc' } });
    expect(rows()).toEqual([]);
  });

  it('where session steps are authored it offers the four kinds, and the requests a listen opens', () => {
    registerCapability('workflowSessionAuthoring', () => true);
    requestsState = { ...requestsState, mqttRequests: [mqttRequest] };
    renderEditor();
    openPicker();

    expect(rows()).toEqual([
      'wf-step-picker-kind-call',
      'wf-step-picker-kind-listen',
      'wf-step-picker-kind-send',
      'wf-step-picker-kind-expect',
      'wf-step-picker-request-reqtestfxt',
      'wf-step-picker-request-mqttreq1',
    ]);
    expect(kindWord('expect')).toBe('Wait');
  });

  it('lists no request a listen opens where session steps are not authored', () => {
    requestsState = { ...requestsState, mqttRequests: [mqttRequest] };
    renderEditor();
    openPicker();

    expect(rows()).toEqual(['wf-step-picker-kind-call', 'wf-step-picker-request-reqtestfxt']);
  });

  it('a request taken is a call on it, named after it, and open in the panel', () => {
    const { container } = renderEditor();
    openPicker();

    fireEvent.click(screen.getByTestId('wf-step-picker-request-reqtestfxt'));

    expect(screen.queryByTestId('wf-step-picker')).toBeNull();
    expect(screen.getByTestId('wf-graph-node-fixture-request').getAttribute('data-selected')).toBe('true');
    expect(container.querySelector('[data-step-card="fixture-request"]')?.getAttribute('data-step-action')).toBe(
      'call',
    );
    expect(screen.getByTestId('wf-graph-node-fixture-request').textContent).toContain('Fixture request');
  });

  it('a session request taken is a listen on it', () => {
    registerCapability('workflowSessionAuthoring', () => true);
    requestsState = { ...requestsState, mqttRequests: [mqttRequest] };
    const { container } = renderEditor();
    openPicker();

    fireEvent.click(screen.getByTestId('wf-step-picker-request-mqttreq1'));

    expect(container.querySelector('[data-step-card="probe-mqtt"]')?.getAttribute('data-step-action')).toBe('listen');
    expect(screen.getByTestId('wf-step-1-session-request').textContent).toContain('Probe MQTT');
  });

  it('a search narrows the rows whatever the case, and Enter takes the first', () => {
    renderEditor();
    openPicker();

    fireEvent.change(search(), { target: { value: 'FIXTURE' } });
    expect(rows()).toEqual(['wf-step-picker-request-reqtestfxt']);
    expect(screen.getByTestId('wf-step-picker-request-reqtestfxt').getAttribute('data-first')).toBe('true');

    fireEvent.keyDown(search(), { key: 'Enter', code: 'Enter', keyCode: 13 });

    expect(screen.getByTestId('wf-graph-node-fixture-request')).toBeTruthy();
  });

  it('opened again while the last one still fades, it is a picker of its own: its search empty and focused', () => {
    // Motion on: a picker that closed is still in the page, as it is in a browser until its fade ends.
    render(
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <LiveWorkflowEditor mode="edit" mayRun mayStop mayPauseSchedule workflowUid={workflowState.uid} />
        </AwarenessIdentityProvider>
      </App>,
    );
    openPicker();
    fireEvent.change(search(), { target: { value: 'fixture' } });
    fireEvent.keyDown(search(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(screen.getByTestId('wf-graph-node-fixture-request')).toBeTruthy();

    openPicker();

    expect(search()).toHaveProperty('value', '');
    expect(rows()).toEqual(['wf-step-picker-kind-call', 'wf-step-picker-request-reqtestfxt']);
    expect(document.activeElement).toBe(search());
  });

  it('with nothing typed Enter takes a call', () => {
    renderEditor();
    openPicker();

    fireEvent.keyDown(search(), { key: 'Enter', code: 'Enter', keyCode: 13 });

    expect(screen.getByTestId('wf-graph-node-step2')).toBeTruthy();
  });

  it('a search that matches nothing says so, and Enter takes nothing', () => {
    renderEditor();
    openPicker();

    fireEvent.change(search(), { target: { value: 'no such thing' } });
    expect(rows()).toEqual([]);
    expect(screen.getByTestId('wf-step-picker-empty').textContent).toBe('No match');

    fireEvent.keyDown(search(), { key: 'Enter', code: 'Enter', keyCode: 13 });
    expect(screen.getAllByTestId(/^wf-graph-node-/)).toHaveLength(1);
  });

  it('Esc closes it with no step added', () => {
    renderEditor();
    openPicker();

    fireEvent.keyDown(search(), { key: 'Escape', code: 'Escape' });

    expect(screen.queryByTestId('wf-step-picker')).toBeNull();
    expect(screen.getAllByTestId(/^wf-graph-node-/)).toHaveLength(1);
  });

  it('a key typed in its search is no gesture of the graph: ⌫ removes no step, and the shortcut undoes nothing', () => {
    renderEditor();
    addCallStep();
    openPicker();

    fireEvent.keyDown(search(), { key: 'Backspace', code: 'Backspace' });
    fireEvent.keyDown(screen.getByTestId('wf-step-picker-kind-call'), { key: 'z', code: 'KeyZ', metaKey: true });

    expect(screen.getByTestId('wf-graph-node-step2')).toBeTruthy();
  });

  it('the Steps card’s Add step opens the same picker', () => {
    renderEditor();

    fireEvent.click(screen.getByTestId('wf-steps-add'));
    expect(rows()).toEqual(['wf-step-picker-kind-call', 'wf-step-picker-request-reqtestfxt']);
    fireEvent.click(screen.getByTestId('wf-step-picker-kind-call'));

    expect(stepNameAt(1)).toBe('step2');
  });

  it('a right-click on the canvas opens the picker where the pointer is, with no menu between', () => {
    renderEditor();

    fireEvent.contextMenu(screen.getByTestId('wf-graph-pane'), { clientX: 120, clientY: 90 });

    expect(screen.queryByTestId('wf-graph-context-menu')).toBeNull();
    expect(screen.queryByTestId('wf-graph-node-step2')).toBeNull();
    fireEvent.click(screen.getByTestId('wf-step-picker-kind-call'));
    expect(screen.getByTestId('wf-graph-node-step2').getAttribute('data-selected')).toBe('true');
  });

  it('a step added is one undo', () => {
    renderEditor();
    openPicker();
    fireEvent.click(screen.getByTestId('wf-step-picker-request-reqtestfxt'));

    fireEvent.click(screen.getByTestId('wf-graph-undo'));

    expect(screen.queryByTestId('wf-graph-node-fixture-request')).toBeNull();
    expect(screen.getByTestId('wf-graph-undo')).toHaveProperty('disabled', true);
  });
});

// ── The bar of the selected step, and a node's menu ───────────────
//
// The workflow runs plan, Decisions log, S31: Duplicate, Add step
// after, Open request and Delete in a bar by the selected node and in a
// node's right-click menu; a read-only workflow keeps Open request
// alone.

describe('LiveWorkflowEditor — the bar of the selected step', () => {
  const BAR = [
    'wf-graph-bar-duplicate-step',
    'wf-graph-bar-add-step-after',
    'wf-graph-bar-open-request',
    'wf-graph-bar-delete-step',
  ];
  const makeOpeners = (): StepRequestOpeners => ({ http: vi.fn(), graphql: vi.fn(), mqtt: vi.fn() });
  const barButtons = (): Array<string | null> =>
    Array.from(screen.getByTestId('wf-graph-bar').querySelectorAll('button')).map((button) =>
      button.getAttribute('data-testid'),
    );
  const menuRows = (): Array<string | null> =>
    Array.from(screen.getByTestId('wf-graph-context-menu').querySelectorAll('button')).map((button) =>
      button.getAttribute('data-testid'),
    );
  const renderReadOnly = (openers?: StepRequestOpeners) => {
    workflowState = needsUpdateFixture;
    requestsState = { ...requestsState, requests: [makeRequest({ uid: 'reqfixt1' })] };
    return renderEditor(openers);
  };

  it('shows by the selected node with its four actions, each named, and goes with the selection', () => {
    withSizedPane(() => {
      renderEditor(makeOpeners());
      expect(screen.queryByTestId('wf-graph-bar')).toBeNull();

      openStep('only');
      expect(barButtons()).toEqual(BAR);
      expect(BAR.map((id) => screen.getByTestId(id).getAttribute('aria-label'))).toEqual([
        'Duplicate',
        'Add step after',
        'Open request',
        'Delete step',
      ]);

      closeStep();
      expect(screen.queryByTestId('wf-graph-bar')).toBeNull();
    });
  });

  it('sits under a node at the pane’s top, at its left, clear of the connect ring and of the node’s middle', () => {
    withSizedPane(() => {
      renderEditor(makeOpeners());
      openStep('only');

      // One step in a pane 800 wide: its node at 296, 24, its middle at 400. The bar is 98
      // wide, ends 18 short of the middle, and starts 12 under the node.
      const bar = screen.getByTestId('wf-graph-bar');
      expect(bar.style.left).toBe('284px');
      expect(bar.style.top).toBe('118px');
    });
  });

  it('the last step cannot be deleted, and a step that names no saved request has Open request off', () => {
    withSizedPane(() => {
      renderEditor(makeOpeners());
      openStep('only');
      expect(screen.getByTestId('wf-graph-bar-delete-step')).toHaveProperty('disabled', true);
      expect(screen.getByTestId('wf-graph-bar-open-request')).toHaveProperty('disabled', false);

      addCallStep();
      expect(screen.getByTestId('wf-graph-node-step2').getAttribute('data-selected')).toBe('true');
      expect(screen.getByTestId('wf-graph-bar-delete-step')).toHaveProperty('disabled', false);
      expect(screen.getByTestId('wf-graph-bar-open-request')).toHaveProperty('disabled', true);
    });
  });

  it('Duplicate copies the step and opens the copy; one undo takes the copy back', () => {
    withSizedPane(() => {
      const { container } = renderEditor(makeOpeners());
      openStep('only');

      fireEvent.click(screen.getByTestId('wf-graph-bar-duplicate-step'));
      expect(container.querySelector('[data-step-card="only-copy"]')).not.toBeNull();
      expect(screen.getByTestId('wf-graph-node-only-copy').getAttribute('data-selected')).toBe('true');

      fireEvent.click(screen.getByTestId('wf-graph-undo'));
      expect(screen.queryByTestId('wf-graph-node-only-copy')).toBeNull();
    });
  });

  it('Delete removes the step and its bar; one undo brings the step back', () => {
    withSizedPane(() => {
      renderEditor(makeOpeners());
      addCallStep();

      fireEvent.click(screen.getByTestId('wf-graph-bar-delete-step'));
      expect(screen.queryByTestId('wf-graph-node-step2')).toBeNull();
      expect(screen.queryByTestId('wf-graph-bar')).toBeNull();

      fireEvent.click(screen.getByTestId('wf-graph-undo'));
      expect(screen.getByTestId('wf-graph-node-step2')).toBeTruthy();
    });
  });

  it('Open request opens the tab of the request the step names', () => {
    withSizedPane(() => {
      const openers = makeOpeners();
      renderEditor(openers);
      openStep('only');

      fireEvent.click(screen.getByTestId('wf-graph-bar-open-request'));

      expect(openers.http).toHaveBeenCalledWith('reqtestfxt', 'Fixture request', 'GET');
    });
  });

  it('Add step after opens the picker, and the step taken waits on the selected one alone', () => {
    withSizedPane(() => {
      renderEditor(makeOpeners());
      addCallStep();
      openStep('only');

      fireEvent.click(screen.getByTestId('wf-graph-bar-add-step-after'));
      expect(screen.queryByTestId('wf-graph-node-step3')).toBeNull();
      fireEvent.click(screen.getByTestId('wf-step-picker-kind-call'));

      expect(screen.getByTestId('wf-graph-node-step3').getAttribute('data-selected')).toBe('true');
      expect(screen.getByTestId('wf-graph-edge-only-step3')).toBeTruthy();
      expect(screen.queryByTestId('wf-graph-edge-step2-step3')).toBeNull();
    });
  });

  it('a surface that opens no request’s tab has no Open request', () => {
    withSizedPane(() => {
      renderEditor();
      openStep('only');

      expect(barButtons()).toEqual(BAR.filter((id) => id !== 'wf-graph-bar-open-request'));
    });
  });

  it('a read-only workflow keeps Open request alone, and a step with nothing to open has no bar', () => {
    withSizedPane(() => {
      const openers = makeOpeners();
      renderReadOnly(openers);

      openStep('reboot');
      expect(barButtons()).toEqual(['wf-graph-bar-open-request']);
      fireEvent.click(screen.getByTestId('wf-graph-bar-open-request'));
      expect(openers.http).toHaveBeenCalledWith('reqfixt1', 'Fixture request', 'GET');

      openStep('probe');
      expect(screen.queryByTestId('wf-graph-bar')).toBeNull();
    });
  });

  it('a right-click on a node selects it and offers the step’s rename, then the bar’s four', () => {
    const openers = makeOpeners();
    renderEditor(openers);

    fireEvent.contextMenu(screen.getByTestId('wf-graph-node-only'));

    expect(screen.getByTestId('wf-graph-node-only').getAttribute('data-selected')).toBe('true');
    expect(menuRows()).toEqual([
      'wf-graph-menu-rename-step',
      'wf-graph-menu-duplicate-step',
      'wf-graph-menu-add-step-after',
      'wf-graph-menu-open-request',
      'wf-graph-menu-delete-step',
    ]);
    expect(screen.getByTestId('wf-graph-context-menu').textContent).toBe(
      'Rename stepDuplicateAdd step afterOpen requestDelete step⌫',
    );

    fireEvent.click(screen.getByTestId('wf-graph-menu-duplicate-step'));
    expect(screen.queryByTestId('wf-graph-context-menu')).toBeNull();
    expect(screen.getByTestId('wf-graph-node-only-copy').getAttribute('data-selected')).toBe('true');
  });

  it('the menu’s Rename step opens the step’s panel on Setup, where its name is, focused and selected', () => {
    const { container } = renderEditor();
    addCallStep();
    openStepTab('flow');
    const nameField = (): HTMLInputElement => {
      const field = container.querySelector<HTMLInputElement>('input.oh-wf-step-name');
      if (field === null) throw new Error('the open step has no name field');
      return field;
    };

    fireEvent.contextMenu(screen.getByTestId('wf-graph-node-only'));
    fireEvent.click(screen.getByTestId('wf-graph-menu-rename-step'));

    expect(container.querySelector('[data-step-card="only"]')).not.toBeNull();
    expect(openTab()).toBe('setup');
    expect(document.activeElement).toBe(nameField());
    // The name is "only": all four letters are selected.
    expect([nameField().selectionStart, nameField().selectionEnd]).toEqual([0, 4]);

    // Asked again on the step that is open, after focus has gone elsewhere: the name takes it back.
    nameField().blur();
    fireEvent.contextMenu(screen.getByTestId('wf-graph-node-only'));
    fireEvent.click(screen.getByTestId('wf-graph-menu-rename-step'));
    expect(document.activeElement).toBe(nameField());

    // A step opened by its node after that takes no focus: the ask was answered once.
    openStep('step2');
    openStep('only');
    expect(document.activeElement).not.toBe(nameField());
  });

  it('a copy is bound to no step: it waits on none, and a run starts at it', () => {
    withSizedPane(() => {
      renderEditor(makeOpeners());
      addCallStep();
      expect(screen.getByTestId('wf-graph-edge-only-step2')).toBeTruthy();

      fireEvent.click(screen.getByTestId('wf-graph-bar-duplicate-step'));

      expect(screen.getByTestId('wf-graph-node-step2-copy').getAttribute('data-selected')).toBe('true');
      expect(screen.queryByTestId('wf-graph-edge-only-step2-copy')).toBeNull();
      expect(screen.queryByTestId('wf-graph-edge-step2-step2-copy')).toBeNull();
      expect(screen.getByTestId('wf-graph-start-step2-copy')).toBeTruthy();
    });
  });

  it('the menu’s Add step after opens the picker at the bar, and the step taken waits on that node', () => {
    withSizedPane(() => {
      renderEditor(makeOpeners());
      addCallStep();

      fireEvent.contextMenu(screen.getByTestId('wf-graph-node-only'));
      fireEvent.click(screen.getByTestId('wf-graph-menu-add-step-after'));
      fireEvent.click(screen.getByTestId('wf-step-picker-kind-call'));

      expect(screen.getByTestId('wf-graph-edge-only-step3')).toBeTruthy();
      expect(screen.queryByTestId('wf-graph-edge-step2-step3')).toBeNull();
    });
  });

  it('a menu opens toward the pane’s middle: from its far half it hangs from that side, and the pane cuts none', () => {
    withSizedPane(() => {
      renderEditor();
      const node = screen.getByTestId('wf-graph-node-only');
      const edges = (): string[] => {
        const { style } = screen.getByTestId('wf-graph-context-menu');
        return [style.left, style.top, style.right, style.bottom];
      };

      // The pane is 800 by 600.
      fireEvent.contextMenu(node, { clientX: 120, clientY: 90 });
      expect(edges()).toEqual(['120px', '90px', '', '']);

      fireEvent.contextMenu(node, { clientX: 700, clientY: 500 });
      expect(edges()).toEqual(['', '', '100px', '100px']);
    });
  });

  it('on a read-only workflow a node’s menu holds Open request alone, and a step with nothing to open has none', () => {
    const openers = makeOpeners();
    renderReadOnly(openers);

    fireEvent.contextMenu(screen.getByTestId('wf-graph-node-reboot'));
    expect(menuRows()).toEqual(['wf-graph-menu-open-request']);
    fireEvent.click(screen.getByTestId('wf-graph-menu-open-request'));
    expect(openers.http).toHaveBeenCalledWith('reqfixt1', 'Fixture request', 'GET');

    fireEvent.contextMenu(screen.getByTestId('wf-graph-node-probe'));
    expect(screen.queryByTestId('wf-graph-context-menu')).toBeNull();
  });
});

// ── Moving the nodes ──────────────────────────────────────────────
//
// The workflow runs plan, Decisions log, S31: a node is dragged by its
// body and snaps to 8; the first move keeps every node where it stands
// and a step added after lands under its parent; Auto-arrange returns
// to the computed layout. A move is an entry of the draft's history,
// and its place is this device's, never the workflow's.

describe('LiveWorkflowEditor — moving the nodes', () => {
  const node = (stepId: string): HTMLElement => screen.getByTestId(`wf-graph-node-${stepId}`);
  const placeOf = (stepId: string): [string, string] => [node(stepId).style.left, node(stepId).style.top];
  const arrangeButton = (): HTMLElement => screen.getByTestId('wf-graph-auto-arrange');
  const undoButton = (): HTMLElement => screen.getByTestId('wf-graph-undo');
  const redoButton = (): HTMLElement => screen.getByTestId('wf-graph-redo');
  const saveButton = (): HTMLElement => screen.getByRole('button', { name: /Save/ });

  /** A press on a node's body, the pointer moved by `dx`, `dy`, and let go — with the click a browser sends after. */
  const dragNode = (stepId: string, dx: number, dy: number): void => {
    const el = node(stepId);
    fireEvent.pointerDown(el, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(el, { pointerId: 1, buttons: 1, clientX: 100 + dx, clientY: 100 + dy });
    fireEvent.pointerUp(el, { pointerId: 1, clientX: 100 + dx, clientY: 100 + dy });
    fireEvent.click(el);
  };

  beforeEach(() => {
    Element.prototype.setPointerCapture = vi.fn();
  });

  it('a node dragged by its body follows the pointer, snapped to 8, and its line follows', () => {
    renderEditor();
    addCallStep();
    // Two steps, one under the other.
    expect(placeOf('only')).toEqual(['24px', '24px']);
    expect(placeOf('step2')).toEqual(['24px', '178px']);

    const step2 = node('step2');
    fireEvent.pointerDown(step2, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(step2, { pointerId: 1, buttons: 1, clientX: 400, clientY: 100 });

    // 324, 178 on the 8-unit grid.
    expect(placeOf('step2')).toEqual(['328px', '176px']);
    expect(step2.getAttribute('data-moving')).toBe('true');
    // Out of its parent's lower edge, across 36 above the step, into its top: square turns.
    expect(screen.getByTestId('wf-graph-edge-only-step2').getAttribute('d')).toBe(
      'M 128 106 L 128 130 Q 128 140 138 140 L 422 140 Q 432 140 432 150 L 432 170',
    );

    fireEvent.pointerUp(step2, { pointerId: 1, clientX: 400, clientY: 100 });
    expect(placeOf('step2')).toEqual(['328px', '176px']);
    expect(step2.getAttribute('data-moving')).toBeNull();
    expect(placeOf('only')).toEqual(['24px', '24px']);
  });

  it('a press that does not move selects; a press that moves leaves the selection as it was', () => {
    renderEditor();
    addCallStep();
    expect(node('step2').getAttribute('data-selected')).toBe('true');

    // Inside a click's give: no move, and the click selects.
    const only = node('only');
    fireEvent.pointerDown(only, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(only, { pointerId: 1, buttons: 1, clientX: 102, clientY: 101 });
    fireEvent.pointerUp(only, { pointerId: 1, clientX: 102, clientY: 101 });
    fireEvent.click(only);
    expect(placeOf('only')).toEqual(['24px', '24px']);
    expect(only.getAttribute('data-selected')).toBe('true');
    expect(arrangeButton()).toHaveProperty('disabled', true);

    dragNode('step2', 300, 0);
    expect(placeOf('step2')).toEqual(['328px', '176px']);
    expect(node('step2').getAttribute('data-selected')).toBeNull();
    expect(only.getAttribute('data-selected')).toBe('true');

    // The next press of the moved node is a click again.
    fireEvent.click(node('step2'));
    expect(node('step2').getAttribute('data-selected')).toBe('true');
  });

  it('a press whose release was lost ends at the next move with no button held: the node goes back, nothing is kept', () => {
    renderEditor();
    const only = node('only');
    fireEvent.pointerDown(only, { button: 0, pointerId: 1, clientX: 100, clientY: 100 });
    fireEvent.pointerMove(only, { pointerId: 1, buttons: 1, clientX: 300, clientY: 100 });
    expect(only.getAttribute('data-moving')).toBe('true');

    // The pointer comes back over the node with nothing held.
    fireEvent.pointerMove(only, { pointerId: 1, buttons: 0, clientX: 320, clientY: 140 });
    expect(only.getAttribute('data-moving')).toBeNull();
    expect(placeOf('only')).toEqual(['24px', '24px']);

    fireEvent.pointerMove(only, { pointerId: 1, buttons: 0, clientX: 500, clientY: 300 });
    expect(placeOf('only')).toEqual(['24px', '24px']);
    expect(undoButton()).toHaveProperty('disabled', true);
    expect(arrangeButton()).toHaveProperty('disabled', true);
  });

  it('a move leaves the workflow as saved as it was, and is one entry of the draft’s history', () => {
    renderEditor();
    expect(saveButton()).toHaveProperty('disabled', true);

    dragNode('only', 100, 50);
    expect(placeOf('only')).toEqual(['128px', '72px']);
    expect(saveButton()).toHaveProperty('disabled', true);
    expect(undoButton()).toHaveProperty('disabled', false);

    fireEvent.click(undoButton());
    expect(placeOf('only')).toEqual(['24px', '24px']);
    expect(undoButton()).toHaveProperty('disabled', true);

    fireEvent.click(redoButton());
    expect(placeOf('only')).toEqual(['128px', '72px']);
    expect(saveButton()).toHaveProperty('disabled', true);
  });

  it('a move and an edit are taken back in the order they were made', () => {
    renderEditor();
    dragNode('only', 100, 50);
    addCallStep();
    dragNode('step2', 0, 100);
    // Added under its parent at 128, 226; moved 100 down, on the grid.
    expect(placeOf('step2')).toEqual(['128px', '328px']);

    fireEvent.click(undoButton());
    expect(placeOf('step2')).toEqual(['128px', '226px']);

    fireEvent.click(undoButton());
    expect(screen.queryByTestId('wf-graph-node-step2')).toBeNull();
    expect(placeOf('only')).toEqual(['128px', '72px']);

    fireEvent.click(undoButton());
    expect(placeOf('only')).toEqual(['24px', '24px']);
  });

  it('the first move keeps every node where it stands; a step added then lands under its parent', () => {
    renderEditor();
    addCallStep();
    addCallStep();
    expect(placeOf('step3')).toEqual(['24px', '332px']);

    dragNode('step2', 300, 0);
    expect(placeOf('only')).toEqual(['24px', '24px']);
    expect(placeOf('step3')).toEqual(['24px', '332px']);

    // Added last: it waits on the step before it, and lands a layer's gap under that one.
    addCallStep();
    expect(placeOf('step4')).toEqual(['24px', '486px']);
    expect(placeOf('step2')).toEqual(['328px', '176px']);
  });

  it('Auto-arrange is off until a node is moved, returns the computed layout, and is one undo', () => {
    renderEditor();
    addCallStep();
    expect(arrangeButton()).toHaveProperty('disabled', true);
    expect(arrangeButton().getAttribute('aria-label')).toBe('Auto-arrange');

    dragNode('step2', 300, 0);
    expect(arrangeButton()).toHaveProperty('disabled', false);

    fireEvent.click(arrangeButton());
    expect(placeOf('step2')).toEqual(['24px', '178px']);
    expect(arrangeButton()).toHaveProperty('disabled', true);

    fireEvent.click(undoButton());
    expect(placeOf('step2')).toEqual(['328px', '176px']);
    expect(arrangeButton()).toHaveProperty('disabled', false);
  });

  it('the minimap draws a moved step where it stands, off the origin too', () => {
    renderEditor();
    addCallStep();

    dragNode('step2', -200, 0);

    // 24 − 200 on the grid; the map's box starts a pad left of it.
    expect(placeOf('step2')).toEqual(['-176px', '176px']);
    expect(screen.getByTestId('wf-graph-minimap-node-step2').getAttribute('x')).toBe('-176');
    expect(screen.getByTestId('wf-graph-minimap').querySelector('svg')?.getAttribute('viewBox')).toBe('-200 0 456 282');
  });

  it('a workflow that takes no edit takes no move, and has no Auto-arrange', () => {
    workflowState = needsUpdateFixture;
    renderEditor();
    const before = placeOf('reboot');

    dragNode('reboot', 300, 0);

    expect(placeOf('reboot')).toEqual(before);
    expect(screen.queryByTestId('wf-graph-auto-arrange')).toBeNull();
  });

  it('a draft never saved is arranged too', () => {
    renderNewWorkflow();
    beginWithCall();

    dragNode('step1', 100, 50);

    expect(placeOf('step1')).toEqual(['128px', '72px']);
    fireEvent.click(undoButton());
    expect(placeOf('step1')).toEqual(['24px', '24px']);
  });

  describe('on the device', () => {
    const slot = wsKeys('ws-places').workflowNodePlaces;
    let kept: Map<string, unknown>;
    let installed: HostStorage | null;

    beforeEach(() => {
      kept = new Map();
      installed = getHostStorage();
      setHostStorage({
        get: async (spec) => kept.get(spec.key) as never,
        getMany: async () => ({}) as never,
        set: async (spec, value) => {
          kept.set(spec.key, value);
        },
        setMany: async () => undefined,
        remove: async () => undefined,
        getValidated: async () => null,
        getValidatedArray: async () => [],
        subscribe: () => () => undefined,
      });
    });

    afterEach(() => {
      if (installed !== null) setHostStorage(installed);
    });

    const renderScoped = () =>
      render(
        <ConfigProvider theme={{ token: { motion: false } }}>
          <App>
            <AwarenessIdentityProvider value={testIdentity}>
              <EditingScopeWorkspaceProvider workspaceId="ws-places">
                <LiveWorkflowEditor mode="edit" mayRun mayStop mayPauseSchedule workflowUid={workflowState.uid} />
              </EditingScopeWorkspaceProvider>
            </AwarenessIdentityProvider>
          </App>
        </ConfigProvider>,
      );

    it('the places kept for the workflow are drawn as its editor mounts, and are no undo', async () => {
      kept.set(slot.key, { [workflowFixture.uid]: { stponly0: { x: 400, y: 80 } } });

      renderScoped();

      await waitFor(() => expect(placeOf('only')).toEqual(['400px', '80px']));
      expect(undoButton()).toHaveProperty('disabled', true);
      expect(arrangeButton()).toHaveProperty('disabled', false);
    });

    it('a move, its undo and Auto-arrange are each written there, by step uid', async () => {
      renderScoped();
      // The read that comes before any write.
      await act(async () => {});

      dragNode('only', 100, 50);
      await waitFor(() =>
        expect(kept.get(slot.key)).toEqual({ [workflowFixture.uid]: { stponly0: { x: 128, y: 72 } } }),
      );

      fireEvent.click(undoButton());
      await waitFor(() => expect(kept.get(slot.key)).toEqual({}));

      fireEvent.click(redoButton());
      await waitFor(() =>
        expect(kept.get(slot.key)).toEqual({ [workflowFixture.uid]: { stponly0: { x: 128, y: 72 } } }),
      );

      fireEvent.click(arrangeButton());
      await waitFor(() => expect(kept.get(slot.key)).toEqual({}));
    });
  });
});

describe('LiveWorkflowEditor — a run in the view', () => {
  it('a saved workflow with no run says so in its panel', () => {
    renderEditor();

    expect(screen.getByTestId('wf-run-empty').textContent).toBe('No run in this session yet. Press Run to start one.');
  });

  it('the header’s button is named Run, and its press carries an id of its own for the run', async () => {
    renderEditor();
    expect(screen.getByRole('button', { name: (name) => name.endsWith('Run') })).toBe(runButton());
    fireEvent.click(runButton());

    await waitFor(() => expect(refreshNowMock).toHaveBeenCalledTimes(1));
    expect(refreshNowMock).toHaveBeenCalledWith('wftestfxt', null, expect.stringMatching(/.+/));
  });

  it('where the host stops a run, Run reads Stop from its press to its answer, and a stopped run raises no toast', async () => {
    registerCapability('workflowRunStop', () => true);
    try {
      let answer: (value: { success: boolean }) => void = () => undefined;
      refreshNowMock.mockImplementationOnce(
        () =>
          new Promise<{ success: boolean }>((resolve) => {
            answer = resolve;
          }),
      );
      renderEditor();
      // Each face's word holds the other's width, so the button keeps one.
      expect(runButton().querySelector('.oh-wf-held-label')?.getAttribute('data-other')).toBe('Stop');
      fireEvent.click(runButton());

      const stop = await screen.findByTestId('wf-stop');
      expect(stop.textContent).toBe('Stop');
      expect(stop.querySelector('.oh-wf-held-label')?.getAttribute('data-other')).toBe('Run');
      expect(screen.queryByTestId('wf-run')).toBeNull();

      const stopped = { success: false, stopped: true };
      await act(async () => answer(stopped));
      expect(runButton()).toHaveProperty('disabled', false);
      expect(screen.queryByTestId('wf-stop')).toBeNull();
      expect(screen.queryByText(/Run passed|Run failed/)).toBeNull();
    } finally {
      unregisterCapability('workflowRunStop');
    }
  });

  it('a workflow that needs a newer version shows which steps cannot run', () => {
    workflowState = needsUpdateFixture;
    renderEditor();

    expect(screen.getByTestId('wf-run-row-probe').getAttribute('data-run-state')).toBe('cannot-run');
    expect(screen.getByTestId('wf-run-row-reboot').getAttribute('data-run-state')).toBe('not-run');
    expect(screen.getByTestId('wf-run-row-status').getAttribute('data-run-state')).toBe('cannot-run');
  });
});

// ── The header as the screen's toolbar ────────────────────────────
//
// The workflows redesign, Screen layout: after the name, one phrase for
// the run the view shows; then when the workflow runs, in a word that
// lists the kinds of schedule and sets one in place; then Run.

describe('LiveWorkflowEditor — the header is the toolbar', () => {
  it('says when the workflow runs in a word, and a kind picked under it is the draft’s, the open step staying', () => {
    renderEditor();
    const schedule = screen.getByTestId('wf-header-schedule');
    expect(schedule.textContent).toBe('Manual');

    openStep('only');
    fireEvent.click(schedule);
    expect(screen.getByTestId('wf-schedule-kind-manual').getAttribute('data-checked')).toBe('true');
    fireEvent.click(screen.getByTestId('wf-schedule-kind-interval'));

    expect(schedule.textContent).toBe('Every 5 min');
    expect(screen.getByTestId('wf-graph-node-only').getAttribute('data-selected')).toBe('true');
    expect(screen.queryByTestId('wf-panel-policy')).toBeNull();
  });

  it('a press of that word from History leaves the panel on History', () => {
    renderEditor();
    fireEvent.click(screen.getByTestId('wf-panel-tab-history'));

    fireEvent.click(screen.getByTestId('wf-header-schedule'));

    expect(screen.getByTestId('wf-schedule-kind-manual')).toBeTruthy();
    expect(screen.getByTestId('wf-panel-tab-history').getAttribute('aria-selected')).toBe('true');
  });

  const waitInput = () => {
    const field = screen.getByTestId('wf-wait-between-calls');
    return (field.tagName === 'INPUT' ? field : field.querySelector('input')) as HTMLInputElement;
  };

  it('the workflow’s Settings hold nothing of when it runs: their one field is the wait between calls', () => {
    renderEditor();

    expect(within(screen.getByTestId('wf-panel-policy')).getAllByRole('combobox')).toEqual([waitInput()]);
  });

  it('a wait between calls typed in Settings is saved with the workflow', async () => {
    renderEditor();

    fireEvent.change(waitInput(), { target: { value: '2 s' } });
    fireEvent.blur(waitInput());
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));

    await waitFor(() => expect(updateWorkflowMock).toHaveBeenCalledTimes(1));
    expect(updateWorkflowMock.mock.calls[0][1]).toMatchObject({ waitBetweenCallsMs: 2_000 });
  });

  it('says nothing of a run before one was seen', () => {
    renderEditor();

    expect(screen.queryByTestId('wf-header-status')).toBeNull();
  });

  it('a workflow whose schedule a person paused wears "Paused" after its name; one nobody paused wears no tag', () => {
    renderEditor();
    expect(screen.queryByTestId('wf-header-paused')).toBeNull();
    cleanup();

    workflowState = { ...workflowFixture, schedulePausedAt: Date.now() - 2 * 3_600_000 };
    renderEditor();
    expect(screen.getByTestId('wf-header-paused').textContent).toBe('Paused');
  });

  const renderInWorkspace = () =>
    render(
      <ConfigProvider theme={{ token: { motion: false } }}>
        <App>
          <AwarenessIdentityProvider value={testIdentity}>
            <EditingScopeWorkspaceProvider workspaceId="ws-toolbar">
              <LiveWorkflowEditor mode="edit" mayRun mayStop mayPauseSchedule workflowUid={workflowState.uid} />
            </EditingScopeWorkspaceProvider>
          </AwarenessIdentityProvider>
        </App>
      </ConfigProvider>,
    );

  it('the schedule’s list opens with Pause schedule: a press pauses the saved workflow at once, and saves no draft', async () => {
    renderInWorkspace();
    fireEvent.click(screen.getByTestId('wf-header-schedule'));
    expect(screen.getByTestId('wf-schedule-pause').textContent).toBe('Pause schedule');

    await act(async () => {
      fireEvent.click(screen.getByTestId('wf-schedule-pause'));
    });

    expect(pauseWrite.press).toHaveBeenCalledTimes(1);
    expect(pauseWrite.press).toHaveBeenCalledWith(workflowFixture.uid, true, {
      workspaceId: 'ws-toolbar',
      surfaceId: 'workbench',
    });
    expect(updateWorkflowMock).not.toHaveBeenCalled();
  });

  it('a paused workflow’s list opens with Resume schedule and when it was paused: a press resumes it', async () => {
    workflowState = { ...workflowFixture, schedulePausedAt: Date.now() - 2 * 3_600_000 };
    renderInWorkspace();
    fireEvent.click(screen.getByTestId('wf-header-schedule'));
    expect(screen.getByTestId('wf-schedule-pause').textContent).toBe('Resume schedulepaused · 2h ago');

    await act(async () => {
      fireEvent.click(screen.getByTestId('wf-schedule-pause'));
    });

    expect(pauseWrite.press).toHaveBeenCalledWith(workflowFixture.uid, false, {
      workspaceId: 'ws-toolbar',
      surfaceId: 'workbench',
    });
  });

  it('a draft never saved has no pause in its schedule’s list', () => {
    render(
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <LiveWorkflowEditor mode="create" mayRun onCreated={vi.fn()} />
        </AwarenessIdentityProvider>
      </App>,
    );
    fireEvent.click(screen.getByTestId('wf-header-schedule'));

    expect(screen.getByTestId('wf-schedule-kind-manual')).toBeTruthy();
    expect(screen.queryByTestId('wf-schedule-pause')).toBeNull();
  });

  it('a draft never saved has Run in view, off, with an (i) that says a save comes first', async () => {
    render(
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <LiveWorkflowEditor mode="create" mayRun onCreated={vi.fn()} />
        </AwarenessIdentityProvider>
      </App>,
    );

    expect(runButton()).toHaveProperty('disabled', true);
    expect(screen.getByTestId('wf-header-schedule').textContent).toBe('Manual');
    fireEvent.click(screen.getByRole('button', { name: 'About Run' }));
    expect(await screen.findByText('Save the workflow to run it.')).toBeTruthy();
  });

  it('a draft never saved has run nowhere: its panel has its settings, no environments and no History', () => {
    render(
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <LiveWorkflowEditor mode="create" mayRun onCreated={vi.fn()} />
        </AwarenessIdentityProvider>
      </App>,
    );

    expect(screen.getByTestId('wf-panel-policy')).toBeTruthy();
    expect(screen.queryByTestId('wf-run-status-strip')).toBeNull();
    expect(screen.queryByTestId('wf-panel-tab-history')).toBeNull();
  });
});

// ── The graph's own controls rest dim ─────────────────────────────
//
// The workflow runs plan, Decisions log, S88: what stands over the graph
// rests dim, as the selected step's bar does (S41) — the groups along the
// pane's foot, the map, the button that adds a step — and is whole under
// the pointer, and while what it opened is open (the editor stylesheet's
// one rule, by this class).

describe('LiveWorkflowEditor — the graph’s own controls', () => {
  const resting = (testId: string): boolean => screen.getByTestId(testId).closest('.oh-wf-graph-chrome') !== null;

  it('rest dim: the three groups of the foot and “Add Step”, which is whole while its picker is open', () => {
    renderEditor();
    const add = screen.getByTestId('wf-graph-add-step');

    expect(add.textContent).toBe('Add Step');
    expect(resting('wf-graph-add-step')).toBe(true);
    expect(resting('wf-graph-undo')).toBe(true);
    expect(resting('wf-graph-fit')).toBe(true);
    expect(resting('wf-graph-zoom-in')).toBe(true);
    expect(add.getAttribute('data-open')).toBeNull();

    fireEvent.click(add);
    expect(add.getAttribute('data-open')).toBe('true');
  });

  it('the selected step’s bar keeps its own rest: its group is dimmed once, by the bar', () => {
    withSizedPane(() => {
      renderEditor();
      openStep('only');

      const bar = screen.getByTestId('wf-graph-bar');
      expect(bar.className).toContain('oh-wf-graph-bar');
      expect(bar.querySelector('.oh-wf-graph-chrome')).toBeNull();
    });
  });
});

// ── A new workflow's start ────────────────────────────────────────
//
// The workflow runs plan, Decisions log, S88: a new workflow opens with
// no step, and its graph offers the ways to begin — the step picker, or
// steps made from a collection's requests.

describe('LiveWorkflowEditor — a new workflow’s start', () => {
  const notesTrees = [
    {
      uid: 'colnotes1',
      name: 'Notes sample',
      tree: [
        { type: 'request', uid: 'reqnote01', name: 'List notes', path: 'requests/notes/list-reqnote01', method: 'GET' },
        {
          type: 'folder',
          uid: 'fldnotes1',
          name: 'Writes',
          path: 'requests/notes/writes-fldnotes1',
          children: [
            {
              type: 'request',
              uid: 'reqnote02',
              name: 'Create a note',
              path: 'requests/notes/writes-fldnotes1/create-reqnote02',
              method: 'POST',
            },
          ],
        },
        { type: 'grpc-request', uid: 'grpcnote1', name: 'GetNote', path: 'requests/notes/get-grpcnote1' },
      ],
    },
    { uid: 'colempty1', name: 'Streams only', tree: [] },
  ];
  const withNotes = (): void => {
    requestsState = {
      ...requestsState,
      requests: [
        makeRequest({ uid: 'reqnote01', name: 'List notes' }),
        makeRequest({ uid: 'reqnote02', name: 'Create a note', method: 'POST' }),
      ],
      collectionTrees: notesTrees,
    };
  };

  it('opens with no step: the graph offers the ways to begin, and the Steps card says there is none', () => {
    renderNewWorkflow();

    expect(screen.queryByTestId('wf-graph-node-step1')).toBeNull();
    expect(screen.getByTestId('wf-start')).toBeTruthy();
    expect(screen.getByTestId('wf-start-add-step').textContent).toContain('Add step');
    expect(screen.getByTestId('wf-start-from-collection').textContent).toContain('From a collection');
    expect(screen.getByTestId('wf-steps-none').textContent).toBe('No step yet.');
  });

  it('“Add step” opens the picker; the step taken is the first, and the start is gone until it is undone', () => {
    renderNewWorkflow();
    fireEvent.click(screen.getByTestId('wf-start-add-step'));
    expect(screen.getByTestId('wf-step-picker')).toBeTruthy();

    fireEvent.click(screen.getByTestId('wf-step-picker-kind-call'));

    expect(screen.getByTestId('wf-graph-node-step1')).toBeTruthy();
    expect(screen.queryByTestId('wf-start')).toBeNull();
    expect(screen.queryByTestId('wf-steps-none')).toBeNull();

    fireEvent.click(screen.getByTestId('wf-graph-undo'));
    expect(screen.getByTestId('wf-start')).toBeTruthy();
  });

  it('shows the first steps as a first view does, whatever the empty graph was zoomed to', () => {
    withSizedPane(() => {
      renderNewWorkflow();
      const canvas = screen.getByTestId('wf-graph-pane').firstElementChild;
      if (!(canvas instanceof HTMLElement)) throw new Error('the graph did not mount');
      fireEvent.click(screen.getByTestId('wf-graph-zoom-in'));
      expect(canvas.style.transform).not.toBe('translate(272px, 0px) scale(1)');

      beginWithCall();

      // One step is 256 wide with its margins: a pane of 800 shows it from 272 left of it, at the top.
      expect(canvas.style.transform).toBe('translate(272px, 0px) scale(1)');
    });
  });

  it('“From a collection” lists the containers a step can be made from, and stages a step for each request ticked', async () => {
    withNotes();
    renderNewWorkflow();
    fireEvent.click(screen.getByTestId('wf-start-from-collection'));

    expect(await screen.findByTestId('wf-start-container-colnotes1')).toBeTruthy();
    expect(screen.getByTestId('wf-start-container-fldnotes1').textContent).toBe('Writes');
    expect(screen.queryByTestId('wf-start-container-colempty1')).toBeNull();

    fireEvent.click(screen.getByTestId('wf-start-container-colnotes1'));
    const confirm = await screen.findByTestId('wf-from-requests-create');
    expect(confirm.textContent).toBe('Add 2 steps');
    expect(screen.queryByTestId('wf-from-requests-node-grpcnote1')).toBeNull();
    fireEvent.click(confirm);

    await waitFor(() => expect(screen.getByTestId('wf-graph-node-step2')).toBeTruthy());
    expect(screen.getByTestId('wf-graph-node-step1').textContent).toContain('List notes');
    expect(screen.getByTestId('wf-graph-node-step2').textContent).toContain('Create a note');
    expect(screen.queryByTestId('wf-start')).toBeNull();
  });

  it('with no saved request “From a collection” is off and says so', () => {
    requestsState = { requests: [], graphqlRequests: [], mqttRequests: [], collectionTrees: [], isReady: true };
    renderNewWorkflow();

    const row = screen.getByTestId('wf-start-from-collection');
    expect(row).toHaveProperty('disabled', true);
    expect(row.textContent).toContain('No saved request yet');
  });

  it('a save with no step says to add one, and makes no workflow', async () => {
    let save: (() => void) | undefined;
    renderNewWorkflow({
      registerSaveRef: (fn) => {
        save = fn;
      },
    });

    act(() => save?.());

    expect(await screen.findByText('Add a step before saving.')).toBeTruthy();
    expect(createWorkflowMock).not.toHaveBeenCalled();
  });

  it('a workflow opened on a seeding door’s steps has them, and no start', () => {
    renderNewWorkflow({
      seedSteps: [{ requestUid: 'reqtestfxt', requestName: 'Fixture request', method: 'GET' }],
    });

    expect(screen.getByTestId('wf-graph-node-step1').textContent).toContain('Fixture request');
    expect(screen.getByTestId('wf-graph-node-step1').textContent).toContain('capture1');
    expect(screen.queryByTestId('wf-start')).toBeNull();
  });

  it('a saved workflow has no start: it always holds a step', () => {
    renderEditor();

    expect(screen.queryByTestId('wf-start')).toBeNull();
  });

  // The third start: an example on the sample collection, whose two
  // requests written for a workflow read the steps before them.
  describe('the example', () => {
    const sampleTrees = [
      {
        uid: 'colsmpl01',
        name: 'Notes sample',
        tree: [
          {
            type: 'request',
            uid: 'reqsign01',
            name: 'Sign in',
            path: 'requests/notes/sign-in-reqsign01',
            method: 'POST',
          },
          {
            type: 'folder',
            uid: 'fldwflow1',
            name: 'Notes in a workflow',
            path: 'requests/notes/workflow-fldwflow1',
            children: [
              {
                type: 'request',
                uid: 'reqmake01',
                name: 'Create a note to read back',
                path: 'requests/notes/workflow-fldwflow1/create-reqmake01',
                method: 'POST',
              },
              {
                type: 'request',
                uid: 'reqread01',
                name: 'Read the created note',
                path: 'requests/notes/workflow-fldwflow1/read-reqread01',
                method: 'GET',
              },
            ],
          },
          {
            type: 'mqtt-request',
            uid: 'mqttreq1',
            name: 'Note events by topic',
            path: 'requests/notes/topics-mqttreq1',
          },
        ],
      },
    ];
    const withSample = (): void => {
      requestsState = {
        ...requestsState,
        requests: [
          makeRequest({ uid: 'reqsign01', name: 'Sign in', method: 'POST' }),
          makeRequest({ uid: 'reqmake01', name: 'Create a note to read back', method: 'POST' }),
          makeRequest({ uid: 'reqread01', name: 'Read the created note' }),
        ],
        mqttRequests: [{ ...mqttRequest, name: 'Note events by topic' }],
        collectionTrees: sampleTrees,
      };
    };
    const nodeIds = (): Array<string | null> =>
      Array.from(document.querySelectorAll('[data-testid^="wf-graph-node-"]')).map((node) =>
        node.getAttribute('data-testid'),
      );

    afterEach(() => {
      unregisterCapability('workflowSessionAuthoring');
    });

    it('is offered on the sample the workspace holds, and its press makes the workflow’s steps', async () => {
      withSample();
      renderNewWorkflow();

      const row = screen.getByTestId('wf-start-example');
      expect(row.textContent).toContain('Example: Create a note, then read it back');
      fireEvent.click(row);

      await waitFor(() => expect(screen.queryByTestId('wf-start')).toBeNull());
      expect(nodeIds()).toEqual(['wf-graph-node-signIn', 'wf-graph-node-createNote', 'wf-graph-node-readNote']);
      expect(screen.getByTestId('wf-graph-node-createNote').textContent).toContain('Create a note to read back');
      expect(screen.getByTestId('wf-graph-edge-signIn-createNote')).toBeTruthy();
    });

    it('holds a listen and a wait where session steps are authored', async () => {
      registerCapability('workflowSessionAuthoring', () => true);
      withSample();
      renderNewWorkflow();
      fireEvent.click(screen.getByTestId('wf-start-example'));

      await waitFor(() => expect(screen.queryByTestId('wf-start')).toBeNull());
      expect(nodeIds().sort()).toEqual(
        [
          'wf-graph-node-createNote',
          'wf-graph-node-events',
          'wf-graph-node-noteEvent',
          'wf-graph-node-readNote',
          'wf-graph-node-signIn',
        ].sort(),
      );
    });

    it('says it adds the sample collection where the workspace holds none and the person may add it', () => {
      renderNewWorkflow({ mayAddSample: true });

      expect(screen.getByTestId('wf-start-example').textContent).toContain(
        'Adds the sample collection, then its steps',
      );
    });

    it('is not offered where the workspace holds no sample and the person may not add one', () => {
      renderNewWorkflow({ mayAddSample: false });

      expect(screen.queryByTestId('wf-start-example')).toBeNull();
    });
  });
});

// ── A surface that runs no workflow ───────────────────────────────
//
// The workflow runs plan, Decisions log, S5 and S15: a surface with no
// realm that runs a workflow — the web host's public view — declares
// so, and every other surface — the cases above, with nothing declared —
// stays as it was.

describe('LiveWorkflowEditor — on a surface that runs no workflow', () => {
  const SENTENCE = 'Workflows do not run in a public view.';

  function renderUnavailable() {
    registerCapability('workflowRunUnavailable', () => true);
    return renderEditor();
  }

  afterEach(() => unregisterCapability('workflowRunUnavailable'));

  it('Run is in view, off, and a press starts no run', () => {
    renderUnavailable();

    expect(runButton()).toHaveProperty('disabled', true);
    fireEvent.click(runButton());
    expect(refreshNowMock).not.toHaveBeenCalled();
  });

  it('an (i) beside Run says where a workflow runs', async () => {
    renderUnavailable();
    fireEvent.click(screen.getByRole('button', { name: 'About Run' }));

    expect(await screen.findByText(SENTENCE)).toBeTruthy();
  });

  it('the workflow’s panel shows no run and has no History', () => {
    renderUnavailable();

    expect(screen.getByTestId('wf-graph-node-only')).toBeTruthy();
    expect(screen.queryByTestId('wf-run-empty')).toBeNull();
    expect(screen.getByTestId('wf-panel').textContent).not.toContain('Last run');
    expect(screen.queryByTestId('wf-panel-tab-history')).toBeNull();
  });

  it('with nothing declared there is no (i) and Run is on', () => {
    renderEditor();

    expect(screen.queryByRole('button', { name: 'About Run' })).toBeNull();
    expect(runButton()).toHaveProperty('disabled', false);
  });
});

// ── A workflow that holds session steps ───────────────────────────
//
// The workflow runs plan, Decisions log, S10 and S16: a workflow whose
// steps are `listen`, `send` and `expect` is edited on every surface,
// and run where the host declares that it runs session steps. It is
// scheduled and its captures are exposed like any other's (S86).
// Listen, Send and Expect are offered in a step's type selector only
// where the surface declares that it authors them.

describe('LiveWorkflowEditor — a workflow that holds session steps', () => {
  const NEEDS_UPDATE = 'This workflow has steps that need a newer version of OpenHeaders. Update to edit or run it.';
  const STEP_NEEDS_UPDATE = 'This step needs a newer version of OpenHeaders.';
  const RUNS_ELSEWHERE = 'A workflow with session steps runs in the Workbench tab.';

  const sessionFixture: LiveWorkflow = v.parse(LiveWorkflowSchema, {
    ...workflowFixture,
    uid: 'wfdevice',
    name: 'Reboot',
    steps: [
      {
        uid: 'stplistn',
        id: 'probe',
        action: 'listen',
        sessionRequestUid: 'mqttreq1',
        timeoutMs: 10_000,
        captures: [],
      },
      { uid: 'stpcall0', id: 'reboot', requestUid: 'reqfixt1', captures: [] },
      {
        uid: 'stpexpct',
        id: 'status',
        action: 'expect',
        on: 'probe',
        after: 'reboot',
        address: 'devices/dev-1/status',
        match: [
          { kind: 'equals', uid: 'crtstate', extractor: { kind: 'json-path', path: '$.state' }, value: 'rebooting' },
        ],
        timeoutMs: 10_000,
        captures: [],
      },
    ],
  });

  function renderWorkflow(workflow: LiveWorkflow) {
    workflowState = workflow;
    requestsState = { ...requestsState, requests: [makeRequest({ uid: 'reqfixt1' })], mqttRequests: [mqttRequest] };
    return renderEditor();
  }

  afterEach(() => {
    unregisterCapability('workflowSessionSteps');
    unregisterCapability('workflowSessionAuthoring');
    unregisterCapability('mqttPageSession');
  });

  it('runs on a press where the host runs session steps, under no banner', async () => {
    registerCapability('workflowSessionSteps', () => true);
    // A host that runs session steps says how it opens the session: here, in the page.
    registerCapability('mqttPageSession', () => true);
    const { container } = renderWorkflow(sessionFixture);

    expect(container.querySelector('[data-workflow-needs-update]')).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Run' })).toBeNull();
    expect(runButton()).toHaveProperty('disabled', false);
    fireEvent.click(runButton());
    await waitFor(() => expect(refreshNowMock).toHaveBeenCalledTimes(1));
  });

  it('its panel shows no run yet, not a refusal', () => {
    registerCapability('workflowSessionSteps', () => true);
    renderWorkflow(sessionFixture);

    expect(screen.getByTestId('wf-run-empty')).toBeTruthy();
  });

  it('is edited: each step opens to the card of its action, and a step can be added', () => {
    const { container } = renderWorkflow(sessionFixture);

    for (const [stepId, action] of [
      ['probe', 'listen'],
      ['reboot', 'call'],
      ['status', 'expect'],
    ]) {
      openStep(stepId);
      const cards = Array.from(container.querySelectorAll('[data-step-card]'));
      expect(cards.map((card) => [card.getAttribute('data-step-card'), card.getAttribute('data-step-action')])).toEqual(
        [[stepId, action]],
      );
      expect(container.querySelector('[data-step-needs-update]')).toBeNull();
    }
    expect(screen.getByTestId<HTMLInputElement>('wf-step-2-address').value).toBe('devices/dev-1/status');
    expect(screen.getByTestId<HTMLInputElement>('wf-step-2-address').disabled).toBe(false);
    openStep('probe');
    expect(screen.getByTestId('wf-step-0-session-request').textContent).toContain('Probe MQTT');
    expect(screen.getByRole('button', { name: /Step$/ })).toHaveProperty('disabled', false);
  });

  it('an edit of a session step is saved with the whole workflow', async () => {
    renderWorkflow(sessionFixture);
    openStep('status');

    fireEvent.change(screen.getByTestId('wf-step-2-address'), { target: { value: 'devices/+/status' } });
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));

    await waitFor(() => expect(updateWorkflowMock).toHaveBeenCalledTimes(1));
    const [, patch] = updateWorkflowMock.mock.calls[0] as [string, Pick<LiveWorkflow, 'steps' | 'refresh'>];
    expect(patch.steps[2]).toEqual({ ...sessionFixture.steps[2], address: 'devices/+/status' });
    expect(patch.steps[0]).toEqual(sessionFixture.steps[0]);
    expect(patch.refresh).toEqual({ kind: 'manual' });
    // A wait the edit left alone is not named: a workflow that never set one gains no field.
    expect(patch).not.toHaveProperty('waitBetweenCallsMs');
  });

  it('a step’s id is typed in place: its field stays, and keeps the focus, as each letter lands', () => {
    const { container } = renderWorkflow(sessionFixture);
    openStep('probe');
    const idField = (): HTMLInputElement => {
      const input = container.querySelector<HTMLInputElement>('[data-field-path="steps.0.id"] input');
      if (input === null) throw new Error('the first step has no id field');
      return input;
    };

    const field = idField();
    field.focus();
    fireEvent.change(field, { target: { value: 'probe2' } });

    expect(idField()).toBe(field);
    expect(document.activeElement).toBe(field);
    expect(field.value).toBe('probe2');
    // The renamed step stays open, and the rename follows into the step that is on it.
    expect(container.querySelector('[data-step-card="probe2"]')).not.toBeNull();
    openStep('status');
    expect(screen.getByTestId('wf-step-2-on').textContent).toContain('probe2');
  });

  it('its environments read as any workflow’s: the never-run line and the binding count', () => {
    renderWorkflow(sessionFixture);

    expect(screen.getByTestId('wf-env-none').textContent).toBe(
      'No environment (active)never run for this env — press Run to populate',
    );
    expect(screen.getByTestId('wf-env-bound').textContent).toBe('bound: 0 variables');
  });

  it('a workflow of calls keeps its binding count and its never-run line, on the active environment’s row', () => {
    const { container } = renderEditor();

    expect(container.textContent).toContain('never run for this env — press Run to populate');
    expect(container.textContent).toContain('bound:');
    expect(screen.getByTestId('wf-env-none').textContent).toBe(
      'No environment (active)never run for this env — press Run to populate',
    );
    expect(screen.getByTestId('wf-env-bound').textContent).toBe('bound: 0 variables');
  });

  it('a save with a step that has nothing picked names the step and stores nothing', async () => {
    renderWorkflow(sessionFixture);

    addCallStep();
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));

    expect(await screen.findByText('Step "step4" has nothing picked yet.')).toBeTruthy();
    expect(updateWorkflowMock).not.toHaveBeenCalled();
  });

  const capturing = (): LiveWorkflow => ({
    ...sessionFixture,
    steps: sessionFixture.steps.map((step) =>
      step.id === 'reboot'
        ? { ...step, captures: [{ uid: 'capcmd00', name: 'commandId', extractor: { kind: 'whole-body' } }] }
        : step.id === 'status'
          ? { ...step, captures: [{ uid: 'capstate', name: 'state', extractor: { kind: 'whole-body' } }] }
          : step,
    ),
  });

  it('is like any other: a call’s capture and an expect’s carry the exposure row, and its schedule is set', () => {
    renderWorkflow(capturing());

    expect(screen.getByTestId('wf-header-schedule').textContent).toBe('Manual');
    expect(screen.getByTestId('wf-header-schedule')).toHaveProperty('disabled', false);
    expect(screen.queryByRole('button', { name: 'About Runs' })).toBeNull();
    expect(screen.queryByTestId('wf-form-session-verdict')).toBeNull();
    openStep('reboot');
    expect(screen.getByRole('switch', { name: 'Expose capture commandId as live variable' })).toBeTruthy();
    openStep('status');
    expect(
      screen.getByRole('switch', { name: 'Expose capture state as live variable' }).getAttribute('aria-checked'),
    ).toBe('false');
  });

  it('an expect’s capture switched on is a live variable at the save, bound to the step and the capture', async () => {
    renderWorkflow(capturing());
    openStep('status');

    fireEvent.click(screen.getByRole('switch', { name: 'Expose capture state as live variable' }));
    fireEvent.click(screen.getByRole('button', { name: /Save/ }));

    await waitFor(() => expect(createVariableMock).toHaveBeenCalledTimes(1));
    expect(createVariableMock.mock.calls[0][0]).toMatchObject({
      name: 'state',
      workflowUid: 'wfdevice',
      stepId: 'status',
      captureName: 'state',
    });
  });

  it('a workflow of calls keeps its policy open and its exposure rows', () => {
    renderEditor();

    expect(screen.getByTestId('wf-header-schedule')).toHaveProperty('disabled', false);
    expect(screen.queryByTestId('wf-form-session-verdict')).toBeNull();
    openStep('only');
    expect(screen.getByRole('switch', { name: 'Expose capture v as live variable' })).toBeTruthy();
  });

  it('a workflow with an action no build knows is still not run', () => {
    registerCapability('workflowSessionSteps', () => true);
    renderWorkflow(needsUpdateFixture);

    expect(screen.getAllByText(NEEDS_UPDATE)).toHaveLength(1);
    expect(runButton()).toHaveProperty('disabled', true);
    expect(screen.getByTestId('wf-run-row-probe').getAttribute('data-run-state')).toBe('cannot-run');
  });

  it('where the host runs no session step, Run is off with an (i) that names the surface that runs it', async () => {
    const { container } = renderWorkflow(sessionFixture);

    expect(container.querySelector('[data-workflow-needs-update]')).toBeNull();
    expect(runButton()).toHaveProperty('disabled', true);
    fireEvent.click(runButton());
    expect(refreshNowMock).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'About Run' }));
    expect(await screen.findByText(RUNS_ELSEWHERE)).toBeTruthy();
  });

  it('there its panel shows no run yet, not a refusal', () => {
    renderWorkflow(sessionFixture);

    expect(screen.getByTestId('wf-run-empty')).toBeTruthy();
  });

  it('its node says its protocol and its kind, what it acts on, and what arms it or uses it', () => {
    const { container } = renderWorkflow(sessionFixture);

    expect(container.querySelector('[data-needs-update]')).toBeNull();
    // The header first — the kind's code badge, the name, the kind's word — then the lines under it.
    expect(screen.getByTestId('wf-graph-node-probe').textContent).toBe('MQTTprobeListenProbe MQTTused by status');
    expect(screen.getByTestId('wf-graph-node-status').textContent).toBe(
      'MQTTstatusWaitdevices/dev-1/statuson probe · after reboot',
    );
    expect(screen.getByTestId('wf-graph-armed-status').textContent).toBe('on probe · after reboot');
    expect(screen.queryByTestId('wf-graph-armed-probe')).toBeNull();
  });

  it('a node no run has reached wears the empty ring and has no last line', () => {
    renderWorkflow(sessionFixture);

    expect(screen.getByTestId('wf-graph-run-probe').getAttribute('data-run-state')).toBe('idle');
    expect(screen.queryByTestId('wf-graph-result-probe')).toBeNull();
  });

  it('a session step’s captures are on its node, unexposed while no live variable reads them', () => {
    const capturing: LiveWorkflow = {
      ...sessionFixture,
      steps: sessionFixture.steps.map((step) =>
        step.id === 'status'
          ? { ...step, captures: [{ uid: 'capstate', name: 'state', extractor: { kind: 'whole-body' } }] }
          : step,
      ),
    };
    renderWorkflow(capturing);

    expect(screen.getByTestId('wf-graph-node-status').textContent).toBe(
      'MQTTstatusWaitdevices/dev-1/statuson probe · after reboot · captures state',
    );
    expect(screen.getByTestId('wf-graph-node-status').querySelector('[data-lv-published]')).toBeNull();
  });

  it('a step of an action no build knows still needs a newer version, beside a session step that does not', () => {
    registerCapability('workflowSessionSteps', () => true);
    const mixed: LiveWorkflow = v.parse(LiveWorkflowSchema, {
      ...sessionFixture,
      steps: [sessionFixture.steps[0], { uid: 'stpclose', id: 'hangup', action: 'close', on: 'probe' }],
    });
    const { container } = renderWorkflow(mixed);

    expect(screen.getAllByText(NEEDS_UPDATE)).toHaveLength(1);
    expect(runButton()).toHaveProperty('disabled', true);
    expect(screen.getByTestId('wf-run-row-probe').getAttribute('data-run-state')).toBe('not-run');
    expect(screen.getByTestId('wf-run-row-hangup').getAttribute('data-run-state')).toBe('cannot-run');
    openStep('probe');
    expect(container.querySelector('[data-step-needs-update]')).toBeNull();
    openStep('hangup');
    const cards = Array.from(container.querySelectorAll('[data-step-needs-update]'));
    expect(cards.map((card) => card.getAttribute('data-step-card'))).toEqual(['hangup']);
    // Its head names it and its raw action, where a step this build knows has its tabs; its one card says the sentence.
    expect(cards[0].querySelector('.oh-wf-step-head')?.textContent).toBe('hangupclose');
    expect(screen.queryByTestId('wf-step-tabs')).toBeNull();
    expect(cards[0].textContent).toContain(STEP_NEEDS_UPDATE);
  });

  it('a step’s type selector offers a call alone until the surface authors session steps', () => {
    renderEditor();
    openStep('only');

    const combobox = within(screen.getByTestId('wf-step-0-action')).getByRole('combobox');
    fireEvent.mouseDown(combobox);
    fireEvent.click(combobox);
    expect(screen.queryByText('Listen')).toBeNull();
  });

  it('where it does, picking Listen makes the step one and moves nothing else of the workflow', () => {
    registerCapability('workflowSessionAuthoring', () => true);
    const { container } = renderEditor();
    openStep('only');

    const combobox = within(screen.getByTestId('wf-step-0-action')).getByRole('combobox');
    fireEvent.mouseDown(combobox);
    fireEvent.click(combobox);
    fireEvent.click(screen.getByText('Listen', { selector: '.ant-select-item-option-content' }));

    expect(container.querySelector('[data-step-card="only"]')?.getAttribute('data-step-action')).toBe('listen');
    expect(screen.getByTestId('wf-step-0-session-request').textContent).toContain('Select an MQTT request');
    closeStep();
    expect(screen.queryByTestId('wf-form-session-verdict')).toBeNull();
    expect(screen.getByTestId('wf-header-schedule')).toHaveProperty('disabled', false);
  });
});

// After Save, where Run can run the workflow, the place button says where
// a run opens its connections on this device. A pick is the device's.

describe('LiveWorkflowEditor — the place button', () => {
  const slot = wsKeys('ws-places').executionPlaces;
  let kept: Map<string, unknown>;
  let installed: HostStorage | null;

  beforeEach(async () => {
    kept = new Map();
    installed = getHostStorage();
    setHostStorage({
      get: async (spec) => kept.get(spec.key) as never,
      getMany: async () => ({}) as never,
      set: async (spec, value) => {
        kept.set(spec.key, value);
      },
      setMany: async () => undefined,
      remove: async () => undefined,
      getValidated: async () => null,
      getValidatedArray: async () => [],
      subscribe: () => () => undefined,
    });
    // This block keeps a storage of its own: the person is seated into it too.
    await seatAPersonWhoMaySave();
  });

  afterEach(() => {
    if (installed !== null) setHostStorage(installed);
  });

  const renderScoped = () =>
    render(
      <ConfigProvider theme={{ token: { motion: false } }}>
        <App>
          <AwarenessIdentityProvider value={testIdentity}>
            <EditingScopeWorkspaceProvider workspaceId="ws-places">
              <LiveWorkflowEditor mode="edit" mayRun mayStop mayPauseSchedule workflowUid={workflowState.uid} />
            </EditingScopeWorkspaceProvider>
          </AwarenessIdentityProvider>
        </App>
      </ConfigProvider>,
    );

  const placeButton = (): HTMLElement => screen.getByTestId('execution-place-chip');

  it('says where a run opens its connections, its picker titled Run workflow on', async () => {
    renderScoped();

    expect(placeButton().getAttribute('data-place')).toBe('here');
    expect(placeButton().getAttribute('data-state')).toBe('ready');
    expect(runButton()).toHaveProperty('disabled', false);

    fireEvent.click(placeButton());
    expect((await screen.findByTestId('execution-place-popover')).textContent).toContain('Run workflow on');
  });

  it('a pick kept for a place that is down holds Run off under the hint; Reset is kept at once and is no edit', async () => {
    kept.set(slot.key, { [workflowFixture.uid]: 'desktop-app' });
    renderScoped();

    await waitFor(() => expect(runButton()).toHaveProperty('disabled', true));
    expect(placeButton().getAttribute('data-state')).toBe('unsupported');

    fireEvent.mouseEnter(runButton().parentElement as HTMLElement);
    const hint = await screen.findByTestId('execution-place-hint');
    expect(hint.textContent).toContain('This workflow is set to run on the desktop app.');
    expect(hint.textContent).toContain(
      'This workflow is set to run on the desktop app, which cannot run it from here yet.',
    );

    fireEvent.click(screen.getByTestId('execution-place-hint-choose'));
    fireEvent.click(await screen.findByTestId('execution-place-reset'));

    await waitFor(() => expect(kept.get(slot.key)).toEqual({}));
    await waitFor(() => expect(runButton()).toHaveProperty('disabled', false));
    expect(screen.getByRole('button', { name: /Saved$/ })).toHaveProperty('disabled', true);
    expect(updateWorkflowMock).not.toHaveBeenCalled();
  });

  it('is not shown where Run cannot run the workflow: a surface that runs none, a draft never saved', () => {
    registerCapability('workflowRunUnavailable', () => true);
    try {
      renderScoped();
      expect(screen.queryByTestId('execution-place-chip')).toBeNull();
    } finally {
      unregisterCapability('workflowRunUnavailable');
      cleanup();
    }

    render(
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <LiveWorkflowEditor mode="create" mayRun onCreated={vi.fn()} />
        </AwarenessIdentityProvider>
      </App>,
    );
    expect(screen.queryByTestId('execution-place-chip')).toBeNull();
  });
});

// What the header carries by what the person holds: the tab's opener
// hands in whether they may run a workflow, whether they may stop a run
// and whether they may pause its schedule.

describe('LiveWorkflowEditor — the header, by what the person holds', () => {
  const NEITHER = { mayRun: false, mayStop: false, mayPauseSchedule: false };
  const renderAs = (answers: { mayRun: boolean; mayStop: boolean; mayPauseSchedule: boolean }) =>
    render(
      <ConfigProvider theme={{ token: { motion: false } }}>
        <App>
          <AwarenessIdentityProvider value={testIdentity}>
            <EditingScopeWorkspaceProvider workspaceId="ws-held">
              <LiveWorkflowEditor mode="edit" {...answers} workflowUid={workflowState.uid} />
            </EditingScopeWorkspaceProvider>
          </AwarenessIdentityProvider>
        </App>
      </ConfigProvider>,
    );

  it('who may run a workflow and not pause its schedule has Run and the place button, and no Pause schedule', () => {
    renderAs({ mayRun: true, mayStop: true, mayPauseSchedule: false });

    expect(runButton()).toHaveProperty('disabled', false);
    expect(screen.getByTestId('execution-place-chip')).toBeTruthy();
    fireEvent.click(screen.getByTestId('wf-header-schedule'));
    expect(screen.getByTestId('wf-schedule-kind-manual')).toBeTruthy();
    expect(screen.queryByTestId('wf-schedule-pause')).toBeNull();
  });

  it('who may not run a workflow has no Run, no place button and no press that starts a run; the schedule’s word stays', () => {
    renderAs(NEITHER);

    expect(screen.getByTestId('wf-header-schedule').textContent).toBe('Manual');
    expect(screen.queryByTestId('wf-run')).toBeNull();
    expect(screen.queryByTestId('wf-stop')).toBeNull();
    expect(screen.queryByTestId('execution-place-chip')).toBeNull();
    expect(refreshNowMock).not.toHaveBeenCalled();
  });

  it('where the surface runs no workflow, who may not run one has no (i) that says where it runs', () => {
    registerCapability('workflowRunUnavailable', () => true);
    try {
      renderAs(NEITHER);

      expect(screen.getByTestId('wf-header-schedule')).toBeTruthy();
      expect(screen.queryByTestId('wf-run')).toBeNull();
      expect(screen.queryByRole('button', { name: 'About Run' })).toBeNull();
    } finally {
      unregisterCapability('workflowRunUnavailable');
    }
  });

  it('who may pause a schedule and not run a workflow has Pause schedule, which pauses at once, and no Run', async () => {
    renderAs({ mayRun: false, mayStop: false, mayPauseSchedule: true });
    fireEvent.click(screen.getByTestId('wf-header-schedule'));

    await act(async () => {
      fireEvent.click(screen.getByTestId('wf-schedule-pause'));
    });

    expect(pauseWrite.press).toHaveBeenCalledWith(workflowFixture.uid, true, {
      workspaceId: 'ws-held',
      surfaceId: 'workbench',
    });
    expect(screen.queryByTestId('wf-run')).toBeNull();
  });

  it('a paused workflow still wears "Paused" for who may not resume it, with no Resume schedule in its list', () => {
    workflowState = { ...workflowFixture, schedulePausedAt: Date.now() - 2 * 3_600_000 };
    renderAs(NEITHER);

    expect(screen.getByTestId('wf-header-paused').textContent).toBe('Paused');
    fireEvent.click(screen.getByTestId('wf-header-schedule'));
    expect(screen.getByTestId('wf-schedule-kind-manual')).toBeTruthy();
    expect(screen.queryByTestId('wf-schedule-pause')).toBeNull();
  });

  it('a draft never saved has no Run and no (i) about one for who may not run a workflow', () => {
    render(
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <LiveWorkflowEditor mode="create" mayRun={false} onCreated={vi.fn()} />
        </AwarenessIdentityProvider>
      </App>,
    );

    expect(screen.getByTestId('wf-header-schedule').textContent).toBe('Manual');
    expect(screen.queryByTestId('wf-run')).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Run' })).toBeNull();
  });
});
