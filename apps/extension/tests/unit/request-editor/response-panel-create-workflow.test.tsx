// @vitest-environment jsdom
/**
 * ResponsePanel — the Create workflow action of a saved request's
 * response. Pins:
 *   - who may make a workflow is offered both entries, and Create new
 *     workflow hands the request on as a new workflow's first step;
 *   - who may not keeps the action with Attach to existing workflow
 *     alone — a step added there is a draft in that workflow's tab;
 *   - Create new workflow goes when the answer is lost, and is not
 *     offered where the panel is handed no answer.
 */

import '../../helpers/monaco-page';
import '../../helpers/resize-observer';

import ResponsePanel from '@openheaders/ui/workbench/components/request-editor/response/ResponsePanel';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { App } from 'antd';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/ui/shared/hooks/readers/useLiveWorkflows', () => ({
  useLiveWorkflows: () => ({ workflows: [{ uid: 'wf000001', name: 'Sign in' }] }),
}));

afterEach(cleanup);

type PanelProps = React.ComponentProps<typeof ResponsePanel>;

function panel(onExtractToWorkflow: PanelProps['onExtractToWorkflow'], answer: Pick<PanelProps, 'mayCreateWorkflow'>) {
  return (
    <App>
      <ResponsePanel
        response={null}
        sending={false}
        layout="vertical"
        onLayoutChange={() => undefined}
        onClear={() => undefined}
        onExtractToWorkflow={onExtractToWorkflow}
        {...answer}
      />
    </App>
  );
}

function openTheAction(): void {
  fireEvent.click(screen.getByText('Create workflow'));
}

describe("a response's Create workflow", () => {
  it('offers both entries to who may make a workflow, and hands the request on as a new one', () => {
    const onExtractToWorkflow = vi.fn();
    render(panel(onExtractToWorkflow, { mayCreateWorkflow: true }));
    openTheAction();

    expect(screen.getByText('Attach to existing workflow')).toBeTruthy();
    fireEvent.click(screen.getByText('Create new workflow'));
    expect(onExtractToWorkflow).toHaveBeenCalledWith('new');
  });

  it('keeps Attach to existing workflow alone for who may not make one', () => {
    render(panel(vi.fn(), { mayCreateWorkflow: false }));
    openTheAction();

    expect(screen.getByText('Attach to existing workflow')).toBeTruthy();
    expect(screen.queryByText('Create new workflow')).toBeNull();
  });

  it('takes Create new workflow away when the answer is lost while the menu is open', () => {
    const onExtractToWorkflow = vi.fn();
    const { rerender } = render(panel(onExtractToWorkflow, { mayCreateWorkflow: true }));
    openTheAction();
    expect(screen.getByText('Create new workflow')).toBeTruthy();

    rerender(panel(onExtractToWorkflow, { mayCreateWorkflow: false }));

    expect(screen.queryByText('Create new workflow')).toBeNull();
    expect(screen.getByText('Attach to existing workflow')).toBeTruthy();
  });

  it('does not offer Create new workflow where the panel is handed no answer', () => {
    render(panel(vi.fn(), {}));
    openTheAction();

    expect(screen.getByText('Attach to existing workflow')).toBeTruthy();
    expect(screen.queryByText('Create new workflow')).toBeNull();
  });
});
