// @vitest-environment jsdom
/**
 * A live variable's tab, by what the person holds. Two of its controls
 * act outside Save: Refresh, which runs the variable's workflow, and the
 * override, applied and cleared at once. A new live variable's tab with
 * no workflow to bind to has a third, the road to a new workflow.
 *
 * Pins:
 *   - Refresh is drawn for who may run a workflow, and a press runs the
 *     variable's workflow; for who may not there is none, and no (i)
 *     about one;
 *   - who may write an override sets, applies and clears one; who may
 *     not has no way to set one, and reads one in force in fields that
 *     take no typing, with no Apply and no Clear;
 *   - Create a workflow is drawn for who may make one, where the
 *     workspace has none.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { LiveVariable, LiveWorkflow } from '@openheaders/core/types';
import { buildEmptyLiveVariable } from '@openheaders/core/utils';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App, ConfigProvider } from 'antd';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { InAShownWorkspace, seatAPersonWhoMaySave, unseatThePerson } from '../helpers/save-seating';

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

const WORKFLOW: LiveWorkflow = {
  schemaVersion: 5,
  uid: 'wfl00001',
  path: 'live-workflows/sign-in-wfl00001',
  name: 'Sign in',
  enabled: true,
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

const TOKEN: LiveVariable = {
  schemaVersion: 5,
  uid: 'lvr00001',
  path: 'live-variables/token-lvr00001',
  ...buildEmptyLiveVariable({ name: 'token', workflowUid: WORKFLOW.uid, stepId: 'signIn', captureName: 'token' }),
};

// Mutable so a case shows the variable overridden, or a workspace with no workflow.
let variableState: LiveVariable = TOKEN;
let workflowsState: LiveWorkflow[] = [WORKFLOW];
const refreshNow = vi.fn(async (..._args: unknown[]) => ({ success: true }));
const setOverride = vi.fn(async (..._args: unknown[]) => ({ success: true }));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveVariables', () => ({
  useLiveVariables: () => ({
    variables: [variableState],
    isReady: true,
    createVariable: vi.fn(),
    updateVariable: vi.fn(),
    deleteVariable: vi.fn(),
    setOverride,
  }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: workflowsState, isReady: true, refreshNow }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useEnvironments', () => ({
  useEnvironments: () => ({ activeEnvironmentId: null, environments: [], isReady: true }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveCache', () => ({
  useLiveWorkflowCache: () => ({ runs: [], isReady: true, reload: vi.fn() }),
}));

// Importing after vi.mock so the mocked hook modules resolve first.
const { default: LiveVariableEditor } = await import('@openheaders/ui/workbench/components/live/LiveVariableEditor');
const { AwarenessIdentityProvider } = await import('@openheaders/ui/shared/awareness');
const { resolveWorkbenchIdentity } = await import('@/host/surface-identity-resolvers');
const testIdentity = resolveWorkbenchIdentity();

beforeEach(seatAPersonWhoMaySave);

afterEach(() => {
  cleanup();
  unseatThePerson();
  variableState = TOKEN;
  workflowsState = [WORKFLOW];
  refreshNow.mockClear();
  setOverride.mockClear();
  unregisterCapability('workflowRunUnavailable');
});

function renderTab(answers: { mayRefresh: boolean; mayOverride: boolean }) {
  return render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <InAShownWorkspace>
            <LiveVariableEditor mode="edit" variableUid={TOKEN.uid} {...answers} />
          </InAShownWorkspace>
        </AwarenessIdentityProvider>
      </App>
    </ConfigProvider>,
  );
}

function renderNewTab(mayCreateWorkflow: boolean, onCreateWorkflow: () => void) {
  return render(
    <ConfigProvider theme={{ token: { motion: false } }}>
      <App>
        <AwarenessIdentityProvider value={testIdentity}>
          <InAShownWorkspace>
            <LiveVariableEditor
              mode="create"
              onCreated={() => undefined}
              onCreateWorkflow={onCreateWorkflow}
              mayCreateWorkflow={mayCreateWorkflow}
            />
          </InAShownWorkspace>
        </AwarenessIdentityProvider>
      </App>
    </ConfigProvider>,
  );
}

const EVERYTHING = { mayRefresh: true, mayOverride: true };
const NOTHING = { mayRefresh: false, mayOverride: false };

const title = (): HTMLElement => screen.getByText('{{live.token}}');
const refresh = (): HTMLElement | null => screen.queryByRole('button', { name: /Refresh$/ });
const setsOverride = (): HTMLElement | null => screen.queryByRole('button', { name: 'Set manual override' });
const applies = (): HTMLElement | null => screen.queryByRole('button', { name: 'Apply override' });
const clears = (): HTMLElement | null => screen.queryByRole('button', { name: 'Clear' });
const overrideValue = (): HTMLInputElement | null =>
  document.querySelector<HTMLInputElement>('[data-field-path="manualOverride.value"] input');

describe("a live variable's Refresh", () => {
  it("is in the header for who may run a workflow, and a press runs the variable's workflow", async () => {
    renderTab(EVERYTHING);

    const button = refresh();
    if (button === null) throw new Error('no Refresh in the header');
    await act(async () => {
      fireEvent.click(button);
    });

    expect(refreshNow).toHaveBeenCalledTimes(1);
    expect(refreshNow).toHaveBeenCalledWith(WORKFLOW.uid, null);
  });

  it('is absent for who may not run one, the variable still named in its header', () => {
    renderTab({ mayRefresh: false, mayOverride: true });

    expect(title()).toBeTruthy();
    expect(refresh()).toBeNull();
    expect(refreshNow).not.toHaveBeenCalled();
  });

  it('goes when the answer is lost', () => {
    const view = renderTab(EVERYTHING);
    expect(refresh()).toBeTruthy();

    view.rerender(
      <ConfigProvider theme={{ token: { motion: false } }}>
        <App>
          <AwarenessIdentityProvider value={testIdentity}>
            <InAShownWorkspace>
              <LiveVariableEditor mode="edit" variableUid={TOKEN.uid} {...NOTHING} />
            </InAShownWorkspace>
          </AwarenessIdentityProvider>
        </App>
      </ConfigProvider>,
    );

    expect(title()).toBeTruthy();
    expect(refresh()).toBeNull();
  });

  it('where the surface runs no workflow, who may run one has it off with an (i); who may not has neither', () => {
    registerCapability('workflowRunUnavailable', () => true);
    renderTab(EVERYTHING);
    expect(refresh()).toHaveProperty('disabled', true);
    expect(screen.getByRole('button', { name: 'About Run' })).toBeTruthy();
    cleanup();

    renderTab(NOTHING);
    expect(title()).toBeTruthy();
    expect(refresh()).toBeNull();
    expect(screen.queryByRole('button', { name: 'About Run' })).toBeNull();
  });
});

describe("a live variable's override", () => {
  it('is set, typed and applied at once by who may write one', async () => {
    renderTab(EVERYTHING);

    fireEvent.click(setsOverride() as HTMLElement);
    const field = overrideValue();
    if (field === null) throw new Error('no field for the override');
    fireEvent.change(field, { target: { value: 'typed by hand' } });
    await act(async () => {
      fireEvent.click(applies() as HTMLElement);
    });

    expect(setOverride).toHaveBeenCalledTimes(1);
    expect(setOverride).toHaveBeenCalledWith(TOKEN.uid, { value: 'typed by hand', until: undefined });
  });

  it('is cleared at once by who may write one', async () => {
    variableState = { ...TOKEN, manualOverride: { value: 'kept by hand' } };
    renderTab(EVERYTHING);

    expect(overrideValue()?.value).toBe('kept by hand');
    await act(async () => {
      fireEvent.click(clears() as HTMLElement);
    });

    expect(setOverride).toHaveBeenCalledWith(TOKEN.uid, null);
  });

  it('has no section at all for who may not write one, where none is in force', () => {
    renderTab({ mayRefresh: true, mayOverride: false });

    expect(title()).toBeTruthy();
    expect(setsOverride()).toBeNull();
    expect(screen.queryByText('Manual override')).toBeNull();
    expect(overrideValue()).toBeNull();
  });

  it('is read where one is in force by who may not write one: its value in a field that takes no typing, no Apply and no Clear', () => {
    variableState = { ...TOKEN, manualOverride: { value: 'kept by hand' } };
    renderTab({ mayRefresh: true, mayOverride: false });

    expect(screen.getByText('Manual override')).toBeTruthy();
    expect(overrideValue()?.value).toBe('kept by hand');
    expect(overrideValue()).toHaveProperty('disabled', true);
    expect(applies()).toBeNull();
    expect(clears()).toBeNull();
    expect(setOverride).not.toHaveBeenCalled();
  });
});

describe("a new live variable's tab with no workflow to bind to", () => {
  it('offers Create a workflow to who may make one, and a press opens it', () => {
    workflowsState = [];
    const created = vi.fn();
    renderNewTab(true, created);

    fireEvent.click(screen.getByRole('button', { name: /Create a workflow$/ }));

    expect(created).toHaveBeenCalledTimes(1);
  });

  it('offers who may not make one the empty list alone', () => {
    workflowsState = [];
    renderNewTab(false, vi.fn());

    expect(screen.getByText('Select a workflow')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Create a workflow$/ })).toBeNull();
  });
});
