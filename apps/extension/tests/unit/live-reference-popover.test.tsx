// @vitest-environment jsdom
/**
 * The popover a `{{live.…}}` token opens on hover: it names the
 * workflow that fills the reference, says in one sentence where that
 * stands, and offers the one act that moves it — never a field to type
 * into, until "Override…" is pressed. Where the person may not override,
 * there is no "Override…", and an override is shown as any value is.
 * Where they may not run a workflow there is no Run and no Run again,
 * and where they may not make one, no Create workflow: the card still
 * names the workflow and says where its value stands.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { initialCircuitSnapshot, type LiveReferenceState } from '@openheaders/core/live';
import type { LiveVariable, LiveWorkflow, WorkflowRunCache } from '@openheaders/core/types';
import { LiveWorkflowsContext, type LiveWorkflowsContextValue } from '@openheaders/ui/context';
import type { LiveReference } from '@openheaders/ui/shared/hooks/variables/useLiveReference';
import LiveReferencePopover from '@openheaders/ui/workbench/components/template-input/LiveReferencePopover';
import {
  useVariablePopover,
  VariablePopoverProvider,
} from '@openheaders/ui/workbench/components/template-input/VariablePopoverHost';
import { type WorkflowOpeners, WorkflowOpenersProvider } from '@openheaders/ui/workbench/hooks/WorkflowOpenersContext';
import { VariableOffersProvider } from '@openheaders/ui/workbench/offers/VariableOffersContext';
import { type VariableOffers, variableOffersOf } from '@openheaders/ui/workbench/offers/variable-offers';
import '@openheaders/ui/workbench/settings/schema';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import type React from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { A_PERSON_WHO_ONLY_READS, aPersonWhoHolds } from '../helpers/held-acts';

const h = vi.hoisted(() => ({
  reference: null as LiveReference | null,
  // One object for every render: the field's resolver is rebuilt when it changes.
  references: {
    states: new Map(),
    registry: new Map(),
    activeEnvironmentId: null,
    activeEnvironmentName: null,
    isReady: true,
  },
  setLiveOverride: vi.fn(),
}));

vi.mock('@openheaders/ui/shared/hooks/variables/useLiveReference', () => ({
  useLiveReference: () => h.reference,
  useLiveReferences: () => h.references,
}));

vi.mock('@openheaders/ui/shared/hooks/mutators/useVariableMutator', () => ({
  useVariableMutator: () => ({ setLiveOverride: h.setLiveOverride }),
}));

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

const NOW = Date.now();

const VARIABLE: LiveVariable = {
  schemaVersion: 5,
  uid: 'lvtoken0',
  path: 'live-variables/access-token',
  name: 'accessToken',
  workflowUid: 'wfkeep00',
  stepId: 'signIn',
  captureName: 'token',
  enabled: true,
  published: true,
};

const WORKFLOW: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wfkeep00',
  path: 'live-workflows/keep-the-token-fresh',
  name: 'Keep the token fresh',
  enabled: true,
  published: true,
  refresh: { kind: 'manual' },
  steps: [
    {
      uid: 'stpsign0',
      id: 'signIn',
      requestUid: 'reqsign0',
      captures: [{ uid: 'captoken', name: 'token', extractor: { kind: 'whole-body' } }],
    },
  ],
};

const VALUE: LiveReferenceState = {
  kind: 'value',
  variable: VARIABLE,
  workflow: WORKFLOW,
  value: 'eyJ.fresh',
  overridden: false,
  expired: false,
  needsRerun: false,
  extractedAt: NOW - 120_000,
  expiresAt: null,
};

const RUN: WorkflowRunCache = {
  workflowUid: 'wfkeep00',
  environmentId: null,
  stepCaptures: { signIn: { token: 'eyJ.fresh' } },
  extractedAt: NOW,
  expiresAt: null,
  stepResponseBytes: {},
  consecutiveFailures: 0,
  lastExtractorOk: true,
  circuit: initialCircuitSnapshot(),
};

type RunAnswer = Awaited<ReturnType<LiveWorkflowsContextValue['refreshNow']>>;

const refreshNow = vi.fn<LiveWorkflowsContextValue['refreshNow']>();
const openers: WorkflowOpeners = { open: vi.fn(), create: vi.fn() };

/** `offers` left out mounts the card as on a surface that hands it no answers. */
function mount(
  state: LiveReferenceState,
  options: { openers?: WorkflowOpeners | null; environment?: string; offers?: VariableOffers } = {},
) {
  h.reference = {
    state,
    activeEnvironmentId: options.environment === undefined ? null : 'envstage',
    activeEnvironmentName: options.environment ?? null,
    isReady: true,
  };
  const anchor = document.createElement('span');
  document.body.appendChild(anchor);
  const onClose = vi.fn();
  const workflows: LiveWorkflowsContextValue = {
    workflows: [WORKFLOW],
    isReady: true,
    createWorkflow: () => Promise.resolve(null),
    updateWorkflow: () => Promise.resolve({ success: false, reason: 'other', error: 'unused' }),
    deleteWorkflow: () => Promise.resolve(false),
    refreshNow,
  };
  const card = (
    <LiveReferencePopover anchorEl={anchor} reference="live.accessToken" name="accessToken" onClose={onClose} />
  );
  const shell = options.openers === null ? null : (options.openers ?? openers);
  const opened = shell === null ? card : <WorkflowOpenersProvider openers={shell}>{card}</WorkflowOpenersProvider>;
  render(
    <App>
      <LiveWorkflowsContext.Provider value={workflows}>
        {options.offers === undefined ? (
          opened
        ) : (
          <VariableOffersProvider offers={options.offers}>{opened}</VariableOffersProvider>
        )}
      </LiveWorkflowsContext.Provider>
    </App>,
  );
  return { onClose };
}

const line = () => screen.getByTestId('oh-live-reference-line').textContent;
const field = () => document.querySelector<HTMLElement>('[data-variable-popover-root] [contenteditable="true"]');

beforeEach(() => {
  refreshNow.mockReset();
  refreshNow.mockResolvedValue({ success: true, run: RUN });
  h.setLiveOverride.mockReset();
  h.setLiveOverride.mockResolvedValue({ ok: true });
  vi.mocked(openers.open).mockClear();
  vi.mocked(openers.create).mockClear();
});

afterEach(() => {
  cleanup();
  unregisterCapability('workflowRunUnavailable');
});

describe('a name no workflow fills', () => {
  it('says so and offers a new workflow, with nothing to type into', () => {
    const { onClose } = mount({ kind: 'no-variable' });
    expect(line()).toBe('No workflow fills this yet.');
    expect(field()).toBeNull();
    expect(screen.queryByTestId('oh-live-reference-workflow')).toBeNull();
    fireEvent.click(screen.getByTestId('oh-live-reference-create'));
    expect(openers.create).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('offers no workflow on a surface that opens none', () => {
    mount({ kind: 'no-variable' }, { openers: null });
    expect(line()).toBe('No workflow fills this yet.');
    expect(screen.queryByTestId('oh-live-reference-create')).toBeNull();
  });
});

describe('a workflow that has not run', () => {
  const NOT_RUN: LiveReferenceState = { kind: 'not-run', variable: VARIABLE, workflow: WORKFLOW, ranElsewhere: false };

  it('names the workflow and its step, and runs it from the card', async () => {
    mount(NOT_RUN);
    expect(screen.getByTestId('oh-live-reference-workflow').textContent).toContain('Keep the token fresh');
    expect(screen.getByTestId('oh-live-reference-popover').textContent).toContain('step signIn');
    expect(line()).toBe('Not run yet.');
    expect(field()).toBeNull();

    const run = screen.getByTestId('oh-live-reference-run');
    expect(run.textContent).toBe('Run');
    await act(async () => {
      fireEvent.click(run);
    });
    expect(refreshNow).toHaveBeenCalledTimes(1);
    expect(refreshNow).toHaveBeenCalledWith('wfkeep00', null, expect.any(String));
  });

  it('opens the workflow from its name and closes', () => {
    const { onClose } = mount(NOT_RUN);
    fireEvent.click(screen.getByTestId('oh-live-reference-workflow'));
    expect(openers.open).toHaveBeenCalledWith('wfkeep00', 'Keep the token fresh');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('names the workflow without a link on a surface that opens none', () => {
    mount(NOT_RUN, { openers: null });
    const name = screen.getByTestId('oh-live-reference-workflow');
    expect(name.tagName).toBe('SPAN');
    expect(name.textContent).toBe('↻Keep the token fresh');
  });

  it('names the environment where another one holds a run', async () => {
    mount({ ...NOT_RUN, ranElsewhere: true }, { environment: 'staging' });
    expect(line()).toBe('Not run in staging yet.');
    await act(async () => {
      fireEvent.click(screen.getByTestId('oh-live-reference-run'));
    });
    expect(refreshNow).toHaveBeenCalledWith('wfkeep00', 'envstage', expect.any(String));
  });

  it('says running while its own press is out', async () => {
    let answer: (response: RunAnswer) => void = () => undefined;
    refreshNow.mockReturnValue(
      new Promise<RunAnswer>((resolve) => {
        answer = resolve;
      }),
    );
    mount(NOT_RUN);
    fireEvent.click(screen.getByTestId('oh-live-reference-run'));
    expect(line()).toBe('Running now.');
    expect(screen.getByTestId<HTMLButtonElement>('oh-live-reference-run').disabled).toBe(true);
    await act(async () => {
      answer({ success: true, run: RUN });
    });
    expect(line()).toBe('Not run yet.');
  });

  it('says why a run failed', async () => {
    refreshNow.mockResolvedValue({ success: false, error: 'no such workflow' });
    mount(NOT_RUN);
    await act(async () => {
      fireEvent.click(screen.getByTestId('oh-live-reference-run'));
    });
    expect(await screen.findByText(/no such workflow/)).toBeTruthy();
  });

  it('holds Run where the host runs no workflow', () => {
    registerCapability('workflowRunUnavailable', () => true);
    mount(NOT_RUN);
    expect(screen.getByTestId<HTMLButtonElement>('oh-live-reference-run').disabled).toBe(true);
  });
});

describe('a run that left no value', () => {
  it('names the step that failed and offers the run again', () => {
    mount({ kind: 'failed', variable: VARIABLE, workflow: WORKFLOW, stepId: 'signIn', message: 'ECONNREFUSED' });
    expect(line()).toBe('signIn failed, and the run ended there.');
    expect(screen.getByTestId('oh-live-reference-run').textContent).toBe('Run again');
    expect(field()).toBeNull();
  });

  it('says a failure with no step named', () => {
    mount({ kind: 'failed', variable: VARIABLE, workflow: WORKFLOW, stepId: null, message: null });
    expect(line()).toBe('The last run failed.');
  });

  it('offers no run where the run passed and the capture held nothing', () => {
    mount({ kind: 'no-value', variable: VARIABLE, workflow: WORKFLOW });
    expect(line()).toBe('The last run found no value for this capture.');
    expect(screen.queryByTestId('oh-live-reference-run')).toBeNull();
  });
});

describe('a reference a run cannot move', () => {
  it.each([
    ['variable-off', 'The variable is turned off.'],
    ['workflow-off', 'The workflow is turned off.'],
    ['workflow-unfinished', 'The workflow cannot run yet.'],
  ] as const)('%s: one sentence, the workflow named, no button', (cause, sentence) => {
    mount({ kind: 'idle', variable: VARIABLE, workflow: WORKFLOW, cause });
    expect(line()).toBe(sentence);
    expect(screen.getByTestId('oh-live-reference-workflow').textContent).toContain('Keep the token fresh');
    expect(screen.queryByTestId('oh-live-reference-run')).toBeNull();
    expect(field()).toBeNull();
  });

  it('says the workflow is gone and names none', () => {
    mount({ kind: 'idle', variable: VARIABLE, workflow: null, cause: 'workflow-missing' });
    expect(line()).toBe('The workflow that filled this is gone.');
    expect(screen.queryByTestId('oh-live-reference-workflow')).toBeNull();
  });
});

describe('a reference with a value', () => {
  it('keeps the value masked until it is shown, and says when it was made', () => {
    mount(VALUE);
    expect(screen.getByTestId('oh-live-reference-value').textContent).toBe('••••••••');
    fireEvent.click(screen.getByTestId('oh-live-reference-reveal'));
    expect(screen.getByTestId('oh-live-reference-value').textContent).toBe('eyJ.fresh');
    expect(line()).toMatch(/^last .+ ago$/);
    expect(screen.getByTestId('oh-live-reference-run').textContent).toBe('Run again');
    expect(field()).toBeNull();
  });

  it('says when the value expires', () => {
    mount({ ...VALUE, expiresAt: NOW + 3_480_000 });
    expect(line()).toMatch(/^last .+ ago · expires in .+$/);
  });

  it('marks a value whose workflow changed since, and one past its expiry', () => {
    mount({ ...VALUE, needsRerun: true });
    expect(line()).toMatch(/^needs re-run · last /);
    cleanup();
    mount({ ...VALUE, expired: true, expiresAt: NOW - 1_000 });
    expect(line()).toMatch(/^stale · last /);
  });

  it('takes a typed value only after Override, and keeps it on Save', async () => {
    const { onClose } = mount(VALUE);
    expect(screen.queryByTestId('oh-live-reference-save')).toBeNull();
    fireEvent.click(screen.getByTestId('oh-live-reference-override'));
    expect(screen.queryByTestId('oh-live-reference-value')).toBeNull();
    expect(screen.queryByTestId('oh-live-reference-run')).toBeNull();
    expect(screen.getByTestId<HTMLButtonElement>('oh-live-reference-save').disabled).toBe(true);

    const editable = field()!;
    editable.textContent = 'typed';
    fireEvent.input(editable);
    const save = screen.getByTestId<HTMLButtonElement>('oh-live-reference-save');
    expect(save.disabled).toBe(false);
    await act(async () => {
      fireEvent.click(save);
    });
    expect(h.setLiveOverride).toHaveBeenCalledWith('lvtoken0', { value: 'typed' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('a reference overridden by hand', () => {
  const OVERRIDDEN: LiveReferenceState = { ...VALUE, value: 'typed', overridden: true, extractedAt: null };

  it('says so, shows the override to edit, and offers no run', () => {
    mount(OVERRIDDEN);
    expect(line()).toBe('Overridden by hand. The workflow’s value is not used.');
    expect(field()?.textContent).toBe('typed');
    expect(screen.queryByTestId('oh-live-reference-run')).toBeNull();
    expect(screen.getByTestId<HTMLButtonElement>('oh-live-reference-save').disabled).toBe(true);
  });

  it('clears the override from the card', async () => {
    const { onClose } = mount(OVERRIDDEN);
    await act(async () => {
      fireEvent.click(screen.getByTestId('oh-live-reference-clear-override'));
    });
    expect(h.setLiveOverride).toHaveBeenCalledWith('lvtoken0', null);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

describe('a reference whose override the person may not write', () => {
  const A_READER = variableOffersOf(A_PERSON_WHO_ONLY_READS);
  const OVERRIDDEN: LiveReferenceState = { ...VALUE, value: 'typed', overridden: true, extractedAt: null };

  it('shows the value, with no "Override…"', () => {
    mount(VALUE, { offers: A_READER });
    expect(screen.getByTestId('oh-live-reference-value').textContent).toBe('••••••••');
    expect(screen.queryByTestId('oh-live-reference-override')).toBeNull();
    expect(field()).toBeNull();
  });

  it('shows an override as a value, masked, with nothing to type, save or clear', () => {
    mount(OVERRIDDEN, { offers: A_READER });
    expect(line()).toBe('Overridden by hand. The workflow’s value is not used.');
    expect(screen.getByTestId('oh-live-reference-value').textContent).toBe('••••••••');
    fireEvent.click(screen.getByTestId('oh-live-reference-reveal'));
    expect(screen.getByTestId('oh-live-reference-value').textContent).toBe('typed');
    expect(field()).toBeNull();
    expect(screen.queryByTestId('oh-live-reference-save')).toBeNull();
    expect(screen.queryByTestId('oh-live-reference-clear-override')).toBeNull();
  });

  it("is the person's again with a workflow's update alone", () => {
    mount(OVERRIDDEN, { offers: variableOffersOf(aPersonWhoHolds(['workspace:read', 'workflow:update'])) });
    expect(field()?.textContent).toBe('typed');
    expect(screen.getByTestId('oh-live-reference-clear-override')).toBeTruthy();
    cleanup();

    mount(VALUE, { offers: variableOffersOf(aPersonWhoHolds(['workspace:read', 'workflow:update'])) });
    expect(screen.getByTestId('oh-live-reference-override')).toBeTruthy();
  });
});

describe('a reference whose workflow the person may not run', () => {
  const A_READER = variableOffersOf(A_PERSON_WHO_ONLY_READS);
  const WHO_RUNS = variableOffersOf(aPersonWhoHolds(['workspace:read', 'workflow:run', 'workflow:update']));
  const NOT_RUN: LiveReferenceState = { kind: 'not-run', variable: VARIABLE, workflow: WORKFLOW, ranElsewhere: false };

  it('names the workflow of one that has not run and says so, with no Run', () => {
    mount(NOT_RUN, { offers: A_READER });
    expect(screen.getByTestId('oh-live-reference-workflow').textContent).toContain('Keep the token fresh');
    expect(line()).toBe('Not run yet.');
    expect(screen.queryByTestId('oh-live-reference-run')).toBeNull();
    expect(refreshNow).not.toHaveBeenCalled();
  });

  it('shows a value masked, with no Run again', () => {
    mount(VALUE, { offers: A_READER });
    expect(screen.getByTestId('oh-live-reference-value').textContent).toBe('••••••••');
    expect(screen.queryByTestId('oh-live-reference-run')).toBeNull();
  });

  it('says which step failed, with no Run again', () => {
    mount(
      { kind: 'failed', variable: VARIABLE, workflow: WORKFLOW, stepId: 'signIn', message: 'ECONNREFUSED' },
      { offers: A_READER },
    );
    expect(line()).toBe('signIn failed, and the run ended there.');
    expect(screen.queryByTestId('oh-live-reference-run')).toBeNull();
  });

  it('has no (i) about a run where the host runs no workflow', () => {
    registerCapability('workflowRunUnavailable', () => true);
    mount(NOT_RUN, { offers: A_READER });
    expect(line()).toBe('Not run yet.');
    expect(screen.queryByRole('button', { name: 'About Run' })).toBeNull();
  });

  it('is run from the card by who holds what a run writes', async () => {
    mount(NOT_RUN, { offers: WHO_RUNS });
    await act(async () => {
      fireEvent.click(screen.getByTestId('oh-live-reference-run'));
    });
    expect(refreshNow).toHaveBeenCalledWith('wfkeep00', null, expect.any(String));
  });

  it('is not run by who holds a run’s own act and not a workflow’s update, which a run also writes', () => {
    mount(NOT_RUN, { offers: variableOffersOf(aPersonWhoHolds(['workspace:read', 'workflow:run'])) });
    expect(screen.queryByTestId('oh-live-reference-run')).toBeNull();
  });
});

describe('a name no workflow fills, by what the person holds', () => {
  it('says so to a read-only member, with no Create workflow', () => {
    mount({ kind: 'no-variable' }, { offers: variableOffersOf(A_PERSON_WHO_ONLY_READS) });
    expect(line()).toBe('No workflow fills this yet.');
    expect(screen.queryByTestId('oh-live-reference-create')).toBeNull();
    expect(openers.create).not.toHaveBeenCalled();
  });

  it('offers a new workflow to who may make one', () => {
    mount(
      { kind: 'no-variable' },
      { offers: variableOffersOf(aPersonWhoHolds(['workspace:read', 'workflow:create', 'workflow:update'])) },
    );
    fireEvent.click(screen.getByTestId('oh-live-reference-create'));
    expect(openers.create).toHaveBeenCalledTimes(1);
  });
});

describe('the popover host', () => {
  const Opener: React.FC<{ reference: string }> = ({ reference }) => {
    const popover = useVariablePopover();
    return (
      <button
        type="button"
        data-testid="token"
        onClick={(event) => popover.open({ anchorEl: event.currentTarget, reference })}
      >
        {reference}
      </button>
    );
  };

  const openOn = (reference: string) => {
    h.reference = {
      state: { kind: 'no-variable' },
      activeEnvironmentId: null,
      activeEnvironmentName: null,
      isReady: true,
    };
    render(
      <App>
        <VariablePopoverProvider>
          <Opener reference={reference} />
        </VariablePopoverProvider>
      </App>,
    );
    fireEvent.click(screen.getByTestId('token'));
  };

  it('gives a live reference its own card', () => {
    openOn('live.accessToken');
    expect(screen.getByTestId('oh-live-reference-popover').textContent).toContain('{{live.accessToken}}');
  });

  it('keeps the variable card for every other reference', () => {
    openOn('accessToken');
    expect(screen.queryByTestId('oh-live-reference-popover')).toBeNull();
    expect(document.querySelector('[data-variable-popover-root]')).not.toBeNull();
  });
});
