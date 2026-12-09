// @vitest-environment jsdom
/**
 * The Live Variables page's row Delete — it writes at once, from a tab.
 * Pins:
 *   - it is drawn on a row for who may delete, and a press deletes that
 *     variable;
 *   - it is absent for who may not, the row and its Edit staying;
 *   - it goes when the answer is lost.
 */

// The page's header reads the keyboard settings off the registry.
import '@openheaders/ui/workbench/settings/schema';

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

const { deleteVariable } = vi.hoisted(() => ({ deleteVariable: vi.fn(async (_uid: string) => true) }));

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveVariables', () => ({
  useLiveVariables: () => ({ variables: [TOKEN], deleteVariable }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: [], refreshNow: vi.fn() }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useLiveCache', () => ({
  useAllLiveCaches: () => ({ byWorkflowUid: {} }),
}));
vi.mock('@openheaders/ui/shared/hooks/readers/useEnvironments', () => ({
  useEnvironments: () => ({ activeEnvironmentId: null }),
}));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const page = (mayDelete: boolean) => (
  <App>
    <LiveVariablesEditor onEditBinding={() => undefined} mayDelete={mayDelete} mayRefresh />
  </App>
);

// Each by its own label: a lookup by role walks the whole page.
const remove = (): HTMLElement | null => screen.queryByLabelText('Delete token');
const edit = (): HTMLElement | null => screen.queryByLabelText('Edit token');

describe("the Live Variables page's row Delete", () => {
  it('is on the row for who may delete, and a press deletes that variable', () => {
    render(page(true));

    fireEvent.click(screen.getByLabelText('Delete token'));

    expect(deleteVariable).toHaveBeenCalledTimes(1);
    expect(deleteVariable).toHaveBeenCalledWith(TOKEN.uid);
  });

  it('is absent for who may not, the row and its Edit staying', () => {
    render(page(false));

    expect(screen.getByText('token')).toBeTruthy();
    expect(edit()).toBeTruthy();
    expect(remove()).toBeNull();
  });

  it('goes when the answer is lost', () => {
    const { rerender } = render(page(true));
    expect(remove()).toBeTruthy();

    rerender(page(false));

    expect(edit()).toBeTruthy();
    expect(remove()).toBeNull();
  });
});
