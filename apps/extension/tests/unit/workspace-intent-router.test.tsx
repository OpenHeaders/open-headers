/**
 * `useWorkspaceIntentRouter` — the two intents a launch surface sends:
 * `open-tool-window` (front an area of the workbench) and
 * `create-live-workflow` (a new workflow's draft).
 *
 * The hook is rendered with every opener a spy; the bridge's
 * `workspace-intent` stream is held so a case can send one warm, and the
 * address is set before the mount for a cold one.
 */

import type { WorkspaceIntent } from '@openheaders/core/workspace-intent';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

type IntentHandler = (payload: { intent: WorkspaceIntent }) => void;

const { mockCall, mockSubscribe } = vi.hoisted(() => ({
  mockCall: vi.fn(),
  mockSubscribe: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: {
      call: mockCall,
      subscribe: mockSubscribe,
      broadcast: vi.fn(),
      presence: vi.fn(),
    },
  };
});

import { useWorkspaceIntentRouter } from '@openheaders/ui/workbench/hooks/useWorkspaceIntentRouter';

type RouterOptions = Parameters<typeof useWorkspaceIntentRouter>[0];

let sendWarm: IntentHandler | null = null;

function makeOptions(overrides: Partial<RouterOptions> = {}): RouterOptions {
  return {
    isStatusLoaded: true,
    onIntentDispatch: vi.fn(),
    openCreateTab: vi.fn(),
    openEditTab: vi.fn(),
    openDocs: vi.fn(),
    openNotifications: vi.fn(),
    openToolWindow: vi.fn(),
    openWhatsNew: vi.fn(),
    openReportIssue: vi.fn(),
    openSettings: vi.fn(),
    openWorkspaceManager: vi.fn(),
    openEnvironmentEdit: vi.fn(),
    openCreateEnvironment: vi.fn(),
    openWorkspaceVariables: vi.fn(),
    openVault: vi.fn(),
    openCollectionVariables: vi.fn(),
    openRequestCollectionVariables: vi.fn(),
    openTemplateCollectionVariables: vi.fn(),
    openRequestEditTab: vi.fn(),
    openMockEdit: vi.fn(),
    openLiveVariables: vi.fn(),
    openLiveVariableEdit: vi.fn(),
    openLiveWorkflowEdit: vi.fn(),
    openCreateLiveVariable: vi.fn(),
    openCreateLiveWorkflow: vi.fn(),
    openCreateApiRequest: vi.fn(),
    openExportModal: vi.fn(),
    openImportModal: vi.fn(),
    openMigrateModal: vi.fn(),
    ...overrides,
  };
}

function mount(options: RouterOptions) {
  return renderHook((props: RouterOptions) => useWorkspaceIntentRouter(props), { initialProps: options });
}

function warm(intent: WorkspaceIntent): void {
  expect(sendWarm).not.toBeNull();
  act(() => sendWarm?.({ intent }));
}

beforeEach(() => {
  sendWarm = null;
  mockCall.mockReset();
  mockSubscribe.mockReset();
  mockSubscribe.mockImplementation((type: string, handler: IntentHandler) => {
    if (type === 'workspace-intent') sendWarm = handler;
    return vi.fn();
  });
  window.location.hash = '';
});

afterEach(() => {
  window.location.hash = '';
});

describe('open-tool-window', () => {
  it.each(['http-rules', 'api-requests', 'workflows'] as const)('a cold address fronts %s', (id) => {
    window.location.hash = `#/tool-window/${id}`;
    const options = makeOptions();
    mount(options);
    expect(options.openToolWindow).toHaveBeenCalledExactlyOnceWith(id);
  });

  it('a cold address under a workspace binding fronts the window all the same', () => {
    window.location.hash = '#/ws/ws-abc123/tool-window/api-requests';
    const options = makeOptions();
    mount(options);
    expect(options.openToolWindow).toHaveBeenCalledExactlyOnceWith('api-requests');
  });

  it('does not wait for the workspace to load — cold or warm', () => {
    window.location.hash = '#/tool-window/http-rules';
    const options = makeOptions({ isStatusLoaded: false });
    mount(options);
    expect(options.openToolWindow).toHaveBeenCalledExactlyOnceWith('http-rules');

    warm({ kind: 'open-tool-window', window: 'workflows' });
    expect(options.openToolWindow).toHaveBeenCalledTimes(2);
    expect(options.openToolWindow).toHaveBeenLastCalledWith('workflows');
  });

  it('is not run a second time when the workspace loads after it', () => {
    window.location.hash = '#/tool-window/http-rules';
    const options = makeOptions({ isStatusLoaded: false });
    const { rerender } = mount(options);
    rerender({ ...options, isStatusLoaded: true });
    expect(options.openToolWindow).toHaveBeenCalledTimes(1);
  });

  it('a warm one says what it is before it fronts the window, and opens nothing else', () => {
    const order: string[] = [];
    const options = makeOptions({
      onIntentDispatch: vi.fn(() => order.push('dispatch')),
      openToolWindow: vi.fn(() => order.push('front')),
    });
    mount(options);
    // The mount's own empty address is an `open-workspace`, said once.
    expect(order).toEqual(['dispatch']);
    order.length = 0;
    warm({ kind: 'open-tool-window', window: 'api-requests' });
    expect(order).toEqual(['dispatch', 'front']);
    expect(options.onIntentDispatch).toHaveBeenLastCalledWith({ kind: 'open-tool-window', window: 'api-requests' });
    expect(options.openNotifications).not.toHaveBeenCalled();
    expect(options.openCreateLiveWorkflow).not.toHaveBeenCalled();
    expect(options.openCreateApiRequest).not.toHaveBeenCalled();
  });

  it('an address naming a window outside the list fronts nothing', () => {
    window.location.hash = '#/tool-window/terminal';
    const options = makeOptions();
    mount(options);
    expect(options.openToolWindow).not.toHaveBeenCalled();
  });
});

describe('create-live-workflow', () => {
  it('a cold address opens one draft once the workspace is loaded', () => {
    window.location.hash = '#/create-live-workflow';
    const options = makeOptions();
    mount(options);
    expect(options.openCreateLiveWorkflow).toHaveBeenCalledExactlyOnceWith();
  });

  it('a cold address waits for the workspace, then opens one draft', () => {
    window.location.hash = '#/create-live-workflow';
    const options = makeOptions({ isStatusLoaded: false });
    const { rerender } = mount(options);
    expect(options.openCreateLiveWorkflow).not.toHaveBeenCalled();

    rerender({ ...options, isStatusLoaded: true });
    expect(options.openCreateLiveWorkflow).toHaveBeenCalledExactlyOnceWith();

    rerender({ ...options, isStatusLoaded: true });
    expect(options.openCreateLiveWorkflow).toHaveBeenCalledTimes(1);
  });

  it('a warm one waits for the workspace too', () => {
    const options = makeOptions({ isStatusLoaded: false });
    const { rerender } = mount(options);
    warm({ kind: 'create-live-workflow' });
    expect(options.openCreateLiveWorkflow).not.toHaveBeenCalled();

    rerender({ ...options, isStatusLoaded: true });
    expect(options.openCreateLiveWorkflow).toHaveBeenCalledExactlyOnceWith();
  });

  it('a warm one on a loaded workspace opens a draft at once, and each ask opens its own', () => {
    const options = makeOptions();
    mount(options);
    warm({ kind: 'create-live-workflow' });
    warm({ kind: 'create-live-workflow' });
    expect(options.openCreateLiveWorkflow).toHaveBeenCalledTimes(2);
    expect(options.openCreateLiveVariable).not.toHaveBeenCalled();
    expect(options.openLiveWorkflowEdit).not.toHaveBeenCalled();
    expect(options.openToolWindow).not.toHaveBeenCalled();
  });
});

describe('open-mock', () => {
  it('a cold address shows the mock’s tab, at the route it names', () => {
    window.location.hash = '#/mock/mock0001/route009';
    const options = makeOptions();
    mount(options);
    expect(options.openMockEdit).toHaveBeenCalledExactlyOnceWith('mock0001', 'Mock', false, 'route009');
  });

  it('a cold address with no route shows the mock’s tab as it stands', () => {
    window.location.hash = '#/ws/ws-abc123/mock/mock0001';
    const options = makeOptions();
    mount(options);
    expect(options.openMockEdit).toHaveBeenCalledExactlyOnceWith('mock0001', 'Mock', false, undefined);
  });

  it('a warm one waits for the workspace, then shows the tab once', () => {
    const options = makeOptions({ isStatusLoaded: false });
    const { rerender } = mount(options);
    warm({ kind: 'open-mock', uid: 'mock0001', routeUid: 'route009' });
    expect(options.openMockEdit).not.toHaveBeenCalled();

    rerender({ ...options, isStatusLoaded: true });
    expect(options.openMockEdit).toHaveBeenCalledExactlyOnceWith('mock0001', 'Mock', false, 'route009');

    rerender({ ...options, isStatusLoaded: true });
    expect(options.openMockEdit).toHaveBeenCalledTimes(1);
    expect(options.openRequestEditTab).not.toHaveBeenCalled();
  });
});
