/**
 * The live family's openers.
 *
 * A new workflow and a new live variable: every road to one ends in
 * these openers, so for a person who may not make one they go quiet
 * here — no tab whose Save would write nothing. Each follows its own
 * act, and what is already saved opens for everyone.
 */

import { useLiveOpeners } from '@openheaders/ui/workbench/hooks/tab-openers/live-openers';
import type { TabOpenerContext } from '@openheaders/ui/workbench/hooks/tab-openers/shared';
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

function openersOver(may: { mayCreateWorkflow: boolean; mayCreateLiveVariable: boolean }) {
  const context: TabOpenerContext = {
    allTabs: [],
    addTab: vi.fn(),
    switchTab: vi.fn(),
    updateTab: vi.fn(),
    setPendingRenameTabId: vi.fn(),
  };
  const { result } = renderHook(() => useLiveOpeners(may, context));
  return { context, openers: result.current };
}

describe('a new workflow', () => {
  it('opens a new tab for a person who may make a workflow', () => {
    const { context, openers } = openersOver({ mayCreateWorkflow: true, mayCreateLiveVariable: false });
    openers.openCreateLiveWorkflow();
    expect(context.addTab).toHaveBeenCalledTimes(1);
    expect(context.addTab).toHaveBeenCalledWith(expect.objectContaining({ mode: 'live-workflow-create' }));
  });

  it('goes quiet for a person who may not — no tab, named after a collection or not', () => {
    const { context, openers } = openersOver({ mayCreateWorkflow: false, mayCreateLiveVariable: true });
    openers.openCreateLiveWorkflow();
    openers.openCreateLiveWorkflow({ name: 'Checkout' });
    expect(context.addTab).not.toHaveBeenCalled();
    expect(context.setPendingRenameTabId).not.toHaveBeenCalled();
  });
});

describe('a new live variable', () => {
  it('opens a new tab for a person who may make a live variable', () => {
    const { context, openers } = openersOver({ mayCreateWorkflow: false, mayCreateLiveVariable: true });
    openers.openCreateLiveVariable();
    expect(context.addTab).toHaveBeenCalledTimes(1);
    expect(context.addTab).toHaveBeenCalledWith(expect.objectContaining({ mode: 'live-variable-create' }));
  });

  it('goes quiet for a person who may not — no tab', () => {
    const { context, openers } = openersOver({ mayCreateWorkflow: true, mayCreateLiveVariable: false });
    openers.openCreateLiveVariable();
    expect(context.addTab).not.toHaveBeenCalled();
    expect(context.setPendingRenameTabId).not.toHaveBeenCalled();
  });
});

describe('what is already saved', () => {
  it('opens for a person who may make neither', () => {
    const { context, openers } = openersOver({ mayCreateWorkflow: false, mayCreateLiveVariable: false });
    openers.openLiveVariables();
    openers.openLiveVariableEdit('lv000001', 'Session token');
    openers.openLiveWorkflowEdit('wf000001', 'Sign in');
    expect(context.addTab).toHaveBeenCalledWith(expect.objectContaining({ mode: 'live-vars' }));
    expect(context.addTab).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'live-variable-edit', liveVariableUid: 'lv000001' }),
    );
    expect(context.addTab).toHaveBeenCalledWith(
      expect.objectContaining({ mode: 'live-workflow-edit', liveWorkflowUid: 'wf000001' }),
    );
  });
});
