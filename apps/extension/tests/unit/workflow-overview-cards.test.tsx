// @vitest-environment jsdom
/**
 * The last two cards of a workflow's own panel (the workflows redesign,
 * Workflow panel): Environments — how the last run left each
 * environment, the active one first — and Settings — whether the
 * workflow is enabled and how long it waits between calls. When it runs
 * is its header's
 * (`workflow-schedule-dropdown.test.tsx`).
 */

import type { LiveWorkflowRunSnapshot } from '@openheaders/core/bridge';
import type { Environment, RefreshPolicy } from '@openheaders/core/types';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type React from 'react';
import { useState } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  activeEnvironmentId: 'envstage' as string | null,
}));

function makeEnvironment(uid: string, name: string): Environment {
  return { schemaVersion: 5, uid, path: `environments/${name.toLowerCase()}-${uid}`, name, variables: [] };
}

vi.mock('@openheaders/ui/shared/hooks/readers/useEnvironments', () => ({
  useEnvironments: () => ({
    activeEnvironmentId: h.activeEnvironmentId,
    environments: [makeEnvironment('envstage', 'Staging'), makeEnvironment('envprod0', 'Production')],
    isReady: true,
  }),
}));

// The page's own fact of whether the workspace has a server: this one has none.
vi.mock('@openheaders/ui/workbench/execution-place/useWorkspaceServer', () => ({
  useWorkspaceServer: () => null,
}));

import WorkflowEnvironmentsCard from '@openheaders/ui/workbench/components/live/WorkflowEnvironmentsCard';
import WorkflowSettingsCard from '@openheaders/ui/workbench/components/live/WorkflowSettingsCard';

// The antd dropdown measures itself via rc-resize-observer; jsdom
// doesn't ship a ResizeObserver.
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

afterEach(() => {
  cleanup();
  h.activeEnvironmentId = 'envstage';
});

const MINUTE = 60_000;

function makeRun(overrides: Partial<LiveWorkflowRunSnapshot> = {}): LiveWorkflowRunSnapshot {
  return {
    workflowUid: 'wfcards1',
    environmentId: 'envstage',
    stepCaptures: {},
    extractedAt: Date.now() - 3 * MINUTE,
    expiresAt: null,
    stepResponseBytes: {},
    consecutiveFailures: 0,
    lastExtractorOk: true,
    circuit: {
      state: 'closed',
      consecutiveFailures: 0,
      consecutiveOpenings: 0,
      nextAttemptAt: null,
      halfOpenAttempts: 0,
      lastSuccessAt: null,
      lastErrorAt: null,
    },
    ...overrides,
  };
}

const MANUAL: RefreshPolicy = { kind: 'manual' };

describe('the Environments card', () => {
  it('lists the active environment first, then the others newest first, each with when it last ran', () => {
    render(
      <WorkflowEnvironmentsCard
        runs={[
          makeRun({ environmentId: null, extractedAt: Date.now() - 90 * MINUTE }),
          makeRun({ environmentId: 'envprod0', extractedAt: Date.now() - 10 * MINUTE }),
          makeRun(),
        ]}
        refresh={MANUAL}
        boundCount={2}
        verdictOnly={false}
      />,
    );

    const card = screen.getByTestId('wf-run-status-strip');
    const rows = Array.from(card.querySelectorAll('[data-testid^="wf-env-"].oh-wf-card-row'));
    expect(rows.map((row) => row.getAttribute('data-testid'))).toEqual([
      'wf-env-envstage',
      'wf-env-envprod0',
      'wf-env-none',
    ]);
    expect(rows[0].textContent).toBe('Staging (active)last 3m ago · runs manually');
    expect(rows[0].getAttribute('data-active')).toBe('true');
    expect(rows[1].textContent).toBe('Productionlast 10m ago · runs manually');
    expect(rows[2].textContent).toBe('No environmentlast 1h 30m ago · runs manually');
    expect(screen.getByTestId('wf-env-bound').textContent).toBe('bound: 2 variables');
  });

  it('shows the active environment before its first run, beside one that has run', () => {
    h.activeEnvironmentId = 'envprod0';
    render(<WorkflowEnvironmentsCard runs={[makeRun()]} refresh={MANUAL} boundCount={1} verdictOnly={false} />);

    expect(screen.getByTestId('wf-env-envprod0').textContent).toBe(
      'Production (active)never run for this env — press Run to populate',
    );
    expect(screen.getByTestId('wf-env-envstage').textContent).toBe('Staginglast 3m ago · runs manually');
  });

  it('says the row’s own sentence while the environment’s scheduled fires wait for the workflow’s place', () => {
    const every5m: RefreshPolicy = { kind: 'interval', seconds: 300 };
    const waiting = makeRun({
      extractedAt: Date.now() - 20 * MINUTE,
      expiresAt: Date.now() - 15 * MINUTE,
      placeWait: { since: Date.now() - 12 * MINUTE, place: 'desktop-app', reason: 'preference-unavailable' },
    });
    render(<WorkflowEnvironmentsCard runs={[waiting]} refresh={every5m} boundCount={1} verdictOnly={false} />);

    expect(screen.getByTestId('wf-env-envstage').textContent).toBe(
      'Staging (active)last 20m ago · Waiting 12m for the desktop app · not connected',
    );
    expect(screen.getByTestId('wf-env-wait').textContent).toBe('Waiting 12m for the desktop app · not connected');
  });

  it('promises no next run while a person paused the schedule: when it last ran, and nothing more', () => {
    const run = makeRun({ expiresAt: Date.now() + 2 * MINUTE });
    const every5m: RefreshPolicy = { kind: 'interval', seconds: 300 };
    const { rerender } = render(
      <WorkflowEnvironmentsCard runs={[run]} refresh={every5m} boundCount={1} verdictOnly={false} />,
    );
    expect(screen.getByTestId('wf-env-envstage').textContent).toContain('runs again in');

    rerender(
      <WorkflowEnvironmentsCard runs={[run]} refresh={every5m} boundCount={1} verdictOnly={false} schedulePaused />,
    );
    expect(screen.getByTestId('wf-env-envstage').textContent).toBe('Staging (active)last 3m ago');
  });

  it('says a person’s pause, with when, where the next run’s promise stood — in every environment’s row', () => {
    const every5m: RefreshPolicy = { kind: 'interval', seconds: 300 };
    h.activeEnvironmentId = 'envprod0';
    render(
      <WorkflowEnvironmentsCard
        runs={[makeRun({ expiresAt: Date.now() + 2 * MINUTE })]}
        refresh={every5m}
        boundCount={1}
        verdictOnly={false}
        schedulePaused
        schedulePausedAt={Date.now() - 120 * MINUTE}
      />,
    );

    expect(screen.getByTestId('wf-env-envstage').textContent).toBe('Staginglast 3m ago · paused · 2h ago');
    // The active environment has not run yet: its row says the pause after that.
    expect(screen.getByTestId('wf-env-envprod0').textContent).toBe(
      'Production (active)never run for this env — press Run to populate · paused · 2h ago',
    );
  });

  it('says who paused it, in every environment’s row, where the pause names a person', () => {
    const every5m: RefreshPolicy = { kind: 'interval', seconds: 300 };
    h.activeEnvironmentId = 'envprod0';
    render(
      <WorkflowEnvironmentsCard
        runs={[makeRun({ expiresAt: Date.now() + 2 * MINUTE })]}
        refresh={every5m}
        boundCount={1}
        verdictOnly={false}
        schedulePaused
        schedulePausedAt={Date.now() - 120 * MINUTE}
        schedulePausedBy="John Doe"
      />,
    );

    expect(screen.getByTestId('wf-env-envstage').textContent).toBe('Staginglast 3m ago · paused by John Doe · 2h ago');
    expect(screen.getByTestId('wf-env-envprod0').textContent).toBe(
      'Production (active)never run for this env — press Run to populate · paused by John Doe · 2h ago',
    );
  });

  it('a paused schedule waits for no place: the row says the pause, and nothing of a wait', () => {
    const every5m: RefreshPolicy = { kind: 'interval', seconds: 300 };
    const waiting = makeRun({
      extractedAt: Date.now() - 20 * MINUTE,
      expiresAt: Date.now() - 15 * MINUTE,
      placeWait: { since: Date.now() - 12 * MINUTE, place: 'desktop-app', reason: 'preference-unavailable' },
    });
    render(
      <WorkflowEnvironmentsCard
        runs={[waiting]}
        refresh={every5m}
        boundCount={1}
        verdictOnly={false}
        schedulePaused
        schedulePausedAt={Date.now() - 5 * MINUTE}
      />,
    );

    expect(screen.getByTestId('wf-env-envstage').textContent).toBe('Staging (active)last 20m ago · paused · 5m ago');
    expect(screen.queryByTestId('wf-env-wait')).toBeNull();
  });

  it('says when a scheduled workflow runs again, a circuit that backs off, the last error with its step, and a stale value', () => {
    const now = Date.now();
    render(
      <WorkflowEnvironmentsCard
        runs={[
          makeRun({
            expiresAt: now + 2 * MINUTE + 30_000,
            consecutiveFailures: 3,
            lastErrorMessage: 'HTTP 401',
            lastErrorStepId: 'login',
            definitionallyStale: true,
            circuit: {
              state: 'open',
              consecutiveFailures: 3,
              consecutiveOpenings: 1,
              nextAttemptAt: now + 12 * MINUTE - 5_000,
              halfOpenAttempts: 0,
              lastSuccessAt: null,
              lastErrorAt: now - MINUTE,
            },
          }),
        ]}
        refresh={{ kind: 'interval', seconds: 300 }}
        boundCount={1}
        verdictOnly={false}
      />,
    );

    expect(screen.getByTestId('wf-env-envstage').textContent).toBe(
      'Staging (active)last 3m ago · runs again in 2m · backing off · next attempt in 12m · HTTP 401 (login) · needs re-run',
    );
  });

  it('a workflow that gives a verdict says nothing of bindings, and its never-run line names no live variable', () => {
    render(<WorkflowEnvironmentsCard runs={[]} refresh={MANUAL} boundCount={0} verdictOnly />);

    expect(screen.queryByTestId('wf-env-bound')).toBeNull();
    expect(screen.getByTestId('wf-env-envstage').textContent).toBe('Staging (active)not run yet — press Run');
  });
});

const SettingsHarness: React.FC<{ holdsSession?: boolean; waitMs?: number }> = ({
  holdsSession = false,
  waitMs = 0,
}) => {
  const [enabled, setEnabled] = useState(true);
  const [wait, setWait] = useState(waitMs);
  return (
    <WorkflowSettingsCard
      enabled={enabled}
      onEnabledChange={setEnabled}
      waitBetweenCallsMs={wait}
      onWaitBetweenCallsChange={setWait}
      holdsSession={holdsSession}
    />
  );
};

const waitField = () => screen.getByTestId('wf-wait-between-calls');
const waitInput = () => {
  const field = waitField();
  return (field.tagName === 'INPUT' ? field : field.querySelector('input')) as HTMLInputElement;
};

describe('the Settings card', () => {
  it('holds both switches, the wait between calls, and nothing of when the workflow runs', () => {
    render(<SettingsHarness />);

    const card = screen.getByTestId('wf-panel-policy');
    expect(within(card).getByRole('heading', { name: 'Settings' })).toBeTruthy();
    expect(within(card).getAllByRole('combobox')).toEqual([waitInput()]);
    expect(within(card).getByRole('switch', { name: 'Workflow enabled' }).getAttribute('aria-checked')).toBe('true');
    expect(within(card).getByRole('switch', { name: 'Run independent steps in parallel' })).toHaveProperty(
      'disabled',
      true,
    );
    expect(screen.queryByTestId('wf-form-session-verdict')).toBeNull();
  });

  it('the Enabled switch says the workflow’s state in a word', () => {
    render(<SettingsHarness />);
    const card = screen.getByTestId('wf-panel-policy');
    expect(card.textContent).toContain('Enabled');

    fireEvent.click(within(card).getByRole('switch', { name: 'Workflow enabled' }));

    expect(card.textContent).toContain('Disabled');
  });

  it('the wait between calls says none until one is typed, and none again once cleared', () => {
    render(<SettingsHarness />);
    expect(waitField().textContent).toBe('None (default)');

    fireEvent.change(waitInput(), { target: { value: '2 s' } });
    fireEvent.blur(waitInput());
    expect(waitInput().value).toBe('2 s');

    fireEvent.change(waitInput(), { target: { value: '' } });
    fireEvent.blur(waitInput());
    expect(waitField().textContent).toBe('None (default)');
  });

  it('a workflow that waits between calls shows its wait', () => {
    render(<SettingsHarness waitMs={500} />);
    expect(waitInput().value).toBe('500 ms');
  });

  it('a workflow that holds a session step says what it gives at the card’s foot', () => {
    render(<SettingsHarness holdsSession />);

    expect(screen.getByTestId('wf-form-session-verdict').textContent).toBe(
      'A workflow with session steps gives a verdict; its captures are not exposed as live variables.',
    );
  });
});
