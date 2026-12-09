/**
 * Administration dock panel — one single-line nav row per
 * administration domain, a click opens that domain's tab and the row
 * whose tab is in front reads as selected; the tool-window registry exposes the
 * window ONLY once the admin-status probe answers `admin` (affordance
 * honesty — the server re-gates every call regardless); and the
 * zero-workspace admin posture drops the workspace-bound windows off
 * the hydrated workspace mirror while the role/system ones stay.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import {
  disposeActiveExtensionWorkspaceSyncMirror,
  getActiveExtensionWorkspaceSyncMirror,
} from '@openheaders/ui/context';
import ServerAdminPanel from '@openheaders/ui/workbench/components/server-admin/ServerAdminPanel';
import { visibleServerAdminSections } from '@openheaders/ui/workbench/components/server-admin/sections';
import {
  __resetServerAdminStatusForTests,
  getServerAdminStatus,
  getServerAdminStatusSettled,
  reprobeServerAdminStatus,
} from '@openheaders/ui/workbench/components/server-admin/use-server-admin-status';
import { availableToolWindows, isToolWindowTeased } from '@openheaders/ui/workbench/tool-windows';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { mockCall } = vi.hoisted(() => ({ mockCall: vi.fn() }));

vi.mock('@openheaders/core/bridge', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/core/bridge')>();
  return {
    ...actual,
    hostBridge: { call: mockCall, subscribe: vi.fn(() => () => {}), broadcast: vi.fn(), presence: vi.fn() },
  };
});

const PANEL_INFO = { title: 'Administration', summary: 'test' };

beforeEach(() => {
  __resetServerAdminStatusForTests();
  registerCapability('serverAdmin', () => true);
  disposeActiveExtensionWorkspaceSyncMirror();
  mockCall.mockReset();
});

afterEach(() => {
  unregisterCapability('serverAdmin');
  cleanup();
  vi.restoreAllMocks();
});

async function flushProbe(): Promise<void> {
  // The status store settles on the microtask queue; one await drains it.
  await Promise.resolve();
  await Promise.resolve();
}

describe('ServerAdminPanel', () => {
  it('renders one row per administration domain and opens the clicked section', () => {
    mockCall.mockResolvedValue({ admin: true });
    const onOpenSection = vi.fn();
    render(
      <ServerAdminPanel info={PANEL_INFO} activeSection={null} onClose={() => {}} onOpenSection={onOpenSection} />,
    );
    for (const def of visibleServerAdminSections()) {
      expect(screen.getByTestId(`server-admin-panel-${def.id}`)).toBeTruthy();
    }
    fireEvent.click(screen.getByTestId('server-admin-panel-devices'));
    expect(onOpenSection).toHaveBeenCalledWith('devices');
    fireEvent.click(screen.getByTestId('server-admin-panel-users'));
    expect(onOpenSection).toHaveBeenCalledWith('users');
  });

  it('a row is its name alone — what the domain covers stays in the (i)', () => {
    mockCall.mockResolvedValue({ admin: true });
    render(<ServerAdminPanel info={PANEL_INFO} activeSection={null} onClose={() => {}} onOpenSection={() => {}} />);
    expect(screen.getByTestId('server-admin-panel-users').textContent).toBe('Users');
    expect(screen.getByTestId('server-admin-panel-devices').textContent).toBe('Paired devices');
  });

  it('marks the row whose tab is in front, and no other', () => {
    mockCall.mockResolvedValue({ admin: true });
    render(<ServerAdminPanel info={PANEL_INFO} activeSection="audit" onClose={() => {}} onOpenSection={() => {}} />);
    expect(screen.getByTestId('server-admin-panel-audit').getAttribute('aria-current')).toBe('true');
    expect(screen.getByTestId('server-admin-panel-users').getAttribute('aria-current')).toBeNull();
  });
});

describe('availableToolWindows server-admin gating', () => {
  it('exposes the window only once the probe answers admin', async () => {
    mockCall.mockResolvedValue({ admin: true });
    // First read fires the probe and still reports the pre-answer state.
    expect(availableToolWindows().some((def) => def.id === 'server-admin')).toBe(false);
    await flushProbe();
    expect(availableToolWindows().some((def) => def.id === 'server-admin')).toBe(true);
  });

  it('keeps the window absent for a non-admin answer and a rejecting host', async () => {
    mockCall.mockResolvedValue({ admin: false });
    availableToolWindows();
    await flushProbe();
    expect(availableToolWindows().some((def) => def.id === 'server-admin')).toBe(false);

    __resetServerAdminStatusForTests();
    mockCall.mockRejectedValue(new Error('no daemon surface'));
    availableToolWindows();
    await flushProbe();
    expect(availableToolWindows().some((def) => def.id === 'server-admin')).toBe(false);
  });
});

describe('availableToolWindows server-admin without a serverAdmin plane', () => {
  it('keeps the tab as the desktop teaser and never dials the probe', () => {
    unregisterCapability('serverAdmin');
    const def = availableToolWindows().find((d) => d.id === 'server-admin');
    if (!def) throw new Error('server-admin window dropped');
    expect(isToolWindowTeased(def)).toBe(true);
    expect(mockCall).not.toHaveBeenCalledWith('oh.daemon.admin.status');
  });
});

describe('reprobeServerAdminStatus', () => {
  it('queues behind a stuck in-flight probe and re-asks the moment it settles', async () => {
    // A probe that raced the wire handshake hangs until its response
    // timeout; the handshake-completed reprobe must not be swallowed
    // by that stuck attempt.
    let rejectFirst: (err: Error) => void = () => {};
    let calls = 0;
    mockCall.mockImplementation(() => {
      calls += 1;
      if (calls === 1) {
        return new Promise((_resolve, reject) => {
          rejectFirst = reject;
        });
      }
      return Promise.resolve({ admin: true });
    });
    expect(getServerAdminStatus()).toBe('unknown'); // fires the stuck probe
    reprobeServerAdminStatus(); // the handshake completed while stuck — queued
    rejectFirst(new Error('daemon did not answer'));
    await flushProbe();
    await flushProbe();
    expect(getServerAdminStatusSettled()).toBe(true);
    expect(getServerAdminStatus()).toBe('admin');
  });
});

describe('availableToolWindows requiresWorkspace gating — the zero-workspace admin posture', () => {
  const WORKSPACE_BOUND = [
    'http-rules',
    'commit',
    'api-requests',
    'workflows',
    'variables',
    'spec-preview',
    'var-scope',
    'workflow-status',
    'git',
    'traffic-monitor',
    'activity',
  ];

  /** Route both probes: the admin status and the workspace mirror's
   *  bootstrap snapshot, seeded with the given workspace list. */
  function mockProbes(workspaces: Array<{ id: string; name: string }>): void {
    mockCall.mockImplementation((type: string) => {
      if (type === 'oh.sync.snapshotExtensionWorkspaces') {
        return Promise.resolve({
          entries: [{ workspaces, activeWorkspaceId: workspaces[0]?.id ?? null, orderKeys: {} }],
        });
      }
      return Promise.resolve({ admin: true });
    });
  }

  it('keeps every workspace-bound window while the mirror is unhydrated — a cold boot never drops surfaces', () => {
    mockProbes([]);
    const ids = availableToolWindows().map((def) => def.id);
    for (const id of WORKSPACE_BOUND) expect(ids).toContain(id);
  });

  it('drops the workspace-bound windows once the mirror hydrates empty; role/system windows stay', async () => {
    mockProbes([]);
    availableToolWindows(); // fires the admin probe and creates the mirror
    await getActiveExtensionWorkspaceSyncMirror().hydrated;
    await flushProbe();
    const ids = availableToolWindows().map((def) => def.id);
    for (const id of WORKSPACE_BOUND) expect(ids).not.toContain(id);
    expect(ids).toContain('server-admin');
    expect(ids).toContain('notifications');
    expect(ids).toContain('docs');
  });

  it('keeps the workspace-bound windows when the hydrated mirror holds a workspace', async () => {
    mockProbes([{ id: 'ws-1', name: 'Workspace' }]);
    availableToolWindows();
    await getActiveExtensionWorkspaceSyncMirror().hydrated;
    await flushProbe();
    const ids = availableToolWindows().map((def) => def.id);
    for (const id of WORKSPACE_BOUND) expect(ids).toContain(id);
  });
});
