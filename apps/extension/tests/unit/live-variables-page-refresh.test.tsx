// @vitest-environment jsdom
/**
 * The Live Variables page's row Refresh — it runs the variable's
 * workflow, from a tab.
 * Pins:
 *   - it is drawn on a row for who may run a workflow, and a press runs
 *     that variable's workflow in the active environment;
 *   - it is absent for who may not, the row, its Edit and its Delete
 *     staying;
 *   - it goes when the answer is lost;
 *   - it is absent for everyone where the surface runs no workflow.
 */

// The page's header reads the keyboard settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import type { LiveVariable } from '@openheaders/core/types';
import { buildEmptyLiveVariable } from '@openheaders/core/utils';
import LiveVariablesEditor from '@openheaders/ui/workbench/components/variables/LiveVariablesEditor';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, describe, expect, it, vi } from 'vitest';

const TOKEN: LiveVariable = {
  schemaVersion: 5,
  uid: 'lvr00001',
  path: 'live-variables/token-lvr00001',
  ...buildEmptyLiveVariable({ name: 'token', workflowUid: 'wfl00001', stepId: 'step1', captureName: 'token' }),
};

const { refreshNow } = vi.hoisted(() => ({
  refreshNow: vi.fn(async (_workflowUid: string, _environmentId: string | null) => ({ success: true })),
}));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveVariables', () => ({
  useLiveVariables: () => ({ variables: [TOKEN], deleteVariable: vi.fn() }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: [], refreshNow }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveCache', () => ({
  useAllLiveCaches: () => ({ byWorkflowUid: {} }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useEnvironments', () => ({
  useEnvironments: () => ({ activeEnvironmentId: 'envstage' }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  unregisterCapability('workflowRunUnavailable');
});

const page = (mayRefresh: boolean) => (
  <App>
    <LiveVariablesEditor onEditBinding={() => undefined} mayDelete mayRefresh={mayRefresh} />
  </App>
);

// Each by its own label: a lookup by role walks the whole page.
const refresh = (): HTMLElement | null => screen.queryByLabelText('Refresh token');
const edit = (): HTMLElement | null => screen.queryByLabelText('Edit token');
const remove = (): HTMLElement | null => screen.queryByLabelText('Delete token');

describe("the Live Variables page's row Refresh", () => {
  it("is on the row for who may run a workflow, and a press runs that variable's workflow", () => {
    render(page(true));

    fireEvent.click(screen.getByLabelText('Refresh token'));

    expect(refreshNow).toHaveBeenCalledTimes(1);
    expect(refreshNow).toHaveBeenCalledWith(TOKEN.workflowUid, 'envstage');
  });

  it('is absent for who may not, the row, its Edit and its Delete staying', () => {
    render(page(false));

    expect(screen.getByText('token')).toBeTruthy();
    expect(edit()).toBeTruthy();
    expect(remove()).toBeTruthy();
    expect(refresh()).toBeNull();
    expect(refreshNow).not.toHaveBeenCalled();
  });

  it('goes when the answer is lost', () => {
    const { rerender } = render(page(true));
    expect(refresh()).toBeTruthy();

    rerender(page(false));

    expect(edit()).toBeTruthy();
    expect(refresh()).toBeNull();
  });

  it('is absent for everyone where the surface runs no workflow', () => {
    registerCapability('workflowRunUnavailable', () => true);
    render(page(true));

    expect(edit()).toBeTruthy();
    expect(refresh()).toBeNull();
  });
});
