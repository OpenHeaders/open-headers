/**
 * Administration dock panel — its nav in sections that fold, one
 * single-line row a page: a click names that page and the row whose
 * page is in front reads as selected; on a host with no server-admin
 * plane every row of the organization is listed and the section's
 * heading says once that the desktop app runs them. The tool-window
 * registry exposes the
 * window ONLY once the admin-status probe answers `admin` where the
 * host has the plane (affordance honesty — the server re-gates every
 * call regardless), and whole where it has none; and the
 * zero-workspace admin posture drops the workspace-bound windows off
 * the hydrated workspace mirror while the role/system ones stay.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import {
  disposeActiveExtensionWorkspaceSyncMirror,
  getActiveExtensionWorkspaceSyncMirror,
} from '@openheaders/ui/context';
import {
  administrationNav,
  administrationTrail,
  isServerAdminSection,
} from '@openheaders/ui/workbench/components/server-admin/administration-nav';
import { administrationOffered } from '@openheaders/ui/workbench/components/server-admin/administration-offered';
import { __resetLedgerCountsForTests } from '@openheaders/ui/workbench/components/server-admin/devices/ledger-counts';
import ServerAdminPanel from '@openheaders/ui/workbench/components/server-admin/ServerAdminPanel';
import { visibleServerAdminSections } from '@openheaders/ui/workbench/components/server-admin/sections';
import {
  __resetServerAdminStatusForTests,
  getServerAdminStatus,
  getServerAdminStatusSettled,
  reprobeServerAdminStatus,
} from '@openheaders/ui/workbench/components/server-admin/use-server-admin-status';
import { hostToolWindows, isToolWindowTeased, offeredToolWindowIds } from '@openheaders/ui/workbench/tool-windows';
import type { AdministrationSection } from '@openheaders/ui/workbench/types';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { makeTokenRow } from '../helpers/token-row';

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
  __resetLedgerCountsForTests();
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

/** Route both probes: the admin status and the workspace mirror's bootstrap snapshot, with no workspace. */
function mockNoWorkspace(): void {
  mockCall.mockImplementation((type: string) => {
    if (type === 'oh.sync.snapshotExtensionWorkspaces') {
      return Promise.resolve({ entries: [{ workspaces: [], activeWorkspaceId: null, orderKeys: {} }] });
    }
    return Promise.resolve({ admin: true });
  });
}

function renderPanel(activeSection: AdministrationSection | null, onOpenSection = vi.fn()) {
  mockNoWorkspace();
  render(
    <ServerAdminPanel
      info={PANEL_INFO}
      activeSection={activeSection}
      onClose={() => {}}
      onOpenSection={onOpenSection}
    />,
  );
  return onOpenSection;
}

describe('ServerAdminPanel on a host with the server-admin plane', () => {
  it('renders one row per administration domain under the Organization section and names the clicked one', () => {
    const onOpenSection = renderPanel(null);
    const group = screen.getByTestId('server-admin-panel-group-organization');
    expect(screen.getByTestId('server-admin-panel-group-heading-organization').textContent).toBe('▶Organization');
    for (const def of visibleServerAdminSections()) {
      expect(group.contains(screen.getByTestId(`server-admin-panel-${def.id}`))).toBe(true);
    }
    fireEvent.click(screen.getByTestId('server-admin-panel-devices'));
    expect(onOpenSection).toHaveBeenCalledWith('devices');
    fireEvent.keyDown(screen.getByTestId('server-admin-panel-users'), { key: 'Enter' });
    expect(onOpenSection).toHaveBeenCalledWith('users');
  });

  it('a row is its name alone, a tree row’s own look — and nothing is marked as the desktop app’s', () => {
    renderPanel(null);
    const users = screen.getByTestId('server-admin-panel-users');
    expect(users.textContent).toBe('Users');
    expect(users.classList.contains('rules-sidebar-item')).toBe(true);
    expect(screen.getByTestId('server-admin-panel-devices-fold').textContent).toBe('Paired devices');
    expect(screen.queryByTestId('desktop-app-badge')).toBeNull();
  });

  it('folds Paired devices over its three lists, each a page one level in; its own row opens none', () => {
    const onOpenSection = renderPanel('sessions');
    const fold = screen.getByTestId('server-admin-panel-devices-fold');
    const pages = ['devices', 'sessions', 'ended'].map((id) => screen.getByTestId(`server-admin-panel-${id}`));
    expect(pages.map((page) => page.textContent)).toEqual(['Devices', 'Sign-in sessions', 'Revoked or expired']);
    expect(pages.map((page) => page.querySelectorAll('.rules-sidebar-item-guide').length)).toEqual([1, 1, 1]);
    expect(fold.getAttribute('aria-expanded')).toBe('true');
    expect(fold.classList.contains('selected')).toBe(false);
    expect(pages[1].classList.contains('selected')).toBe(true);
    fireEvent.click(pages[2]);
    expect(onOpenSection).toHaveBeenLastCalledWith('ended');

    fireEvent.click(fold);
    expect(fold.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('server-admin-panel-sessions')).toBeNull();
    fireEvent.keyDown(fold, { key: 'Enter' });
    expect(screen.getByTestId('server-admin-panel-sessions')).toBeTruthy();
    expect(onOpenSection).toHaveBeenCalledTimes(1);
  });

  it('says beside each list how many lines it holds, once the ledger has answered', async () => {
    renderPanel(null);
    expect(screen.queryByTestId('server-admin-panel-devices-count')).toBeNull();
    cleanup();
    mockCall.mockImplementation((type: string) =>
      type === 'oh.daemon.tokens.list'
        ? Promise.resolve({
            tokens: [
              makeTokenRow({ id: 'a' }),
              makeTokenRow({ id: 'b' }),
              makeTokenRow({ id: 'c', kind: 'session' }),
              makeTokenRow({ id: 'd', revokedAt: 5 }),
              makeTokenRow({ id: 'e', kind: 'session', expiresAt: 5 }),
              makeTokenRow({ id: 'f', revokedAt: 5 }),
            ],
          })
        : Promise.resolve({ entries: [{ workspaces: [], activeWorkspaceId: null, orderKeys: {} }] }),
    );
    render(<ServerAdminPanel info={PANEL_INFO} activeSection={null} onClose={() => {}} onOpenSection={vi.fn()} />);
    expect((await screen.findByTestId('server-admin-panel-devices-count')).textContent).toBe('2');
    expect(screen.getByTestId('server-admin-panel-sessions-count').textContent).toBe('1');
    expect(screen.getByTestId('server-admin-panel-ended-count').textContent).toBe('3');
  });

  it('marks the row whose page is in front, and no other', () => {
    renderPanel('audit');
    const audit = screen.getByTestId('server-admin-panel-audit');
    expect(audit.getAttribute('aria-current')).toBe('true');
    expect(audit.classList.contains('selected')).toBe(true);
    const users = screen.getByTestId('server-admin-panel-users');
    expect(users.getAttribute('aria-current')).toBeNull();
    expect(users.classList.contains('selected')).toBe(false);
  });

  it('the row that holds the keyboard is the cursor, in a tree’s own container — so it colours as a tree’s row does', () => {
    renderPanel('audit');
    const audit = screen.getByTestId('server-admin-panel-audit');
    const users = screen.getByTestId('server-admin-panel-users');
    expect(audit.closest('.rules-sidebar-content')).toBe(screen.getByRole('navigation'));
    expect(audit.classList.contains('focused')).toBe(false);

    fireEvent.focus(audit);
    expect(audit.className).toBe('rules-sidebar-item selected focused');

    // The cursor moves with the keyboard; the page in front stays marked.
    fireEvent.focus(users);
    expect(users.className).toBe('rules-sidebar-item focused');
    expect(audit.className).toBe('rules-sidebar-item selected');
  });

  it('a section folds at its heading, as every panel’s does, and opens again', () => {
    renderPanel(null);
    const heading = screen.getByTestId('server-admin-panel-group-heading-organization');
    expect(heading.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(heading);
    expect(heading.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('server-admin-panel-users')).toBeNull();
    fireEvent.click(heading);
    expect(screen.getByTestId('server-admin-panel-users')).toBeTruthy();
  });

  it('holds no Workspace section where no server speaks for the shown workspace', () => {
    renderPanel(null);
    expect(screen.queryByTestId('server-admin-panel-group-workspace')).toBeNull();
    expect(screen.queryByTestId('server-admin-panel-roles')).toBeNull();
  });
});

describe('ServerAdminPanel on a host with no server-admin plane', () => {
  beforeEach(() => {
    unregisterCapability('serverAdmin');
  });

  it('lists every domain the desktop app runs, says so once on the heading, and still names the clicked one', () => {
    const onOpenSection = renderPanel(null);
    for (const id of ['users', 'devices', 'git', 'audit']) {
      expect(
        screen.getByTestId(`server-admin-panel-${id}`).querySelector('[data-testid="desktop-app-badge"]'),
      ).toBeNull();
    }
    const marks = screen.getAllByTestId('desktop-app-badge');
    expect(marks).toHaveLength(1);
    expect(marks[0].textContent).toBe('Desktop app');
    expect(screen.getByTestId('server-admin-panel-group-heading-organization').contains(marks[0])).toBe(true);
    // The Server domain is a standalone server's alone: the desktop app has none to lead to.
    expect(screen.queryByTestId('server-admin-panel-server')).toBeNull();
    // Paired devices is one row here, its three lists being the desktop app's to open: no ledger is read.
    expect(screen.getByTestId('server-admin-panel-devices').textContent).toBe('Paired devices');
    expect(screen.queryByTestId('server-admin-panel-sessions')).toBeNull();
    expect(mockCall.mock.calls.some(([type]) => type === 'oh.daemon.tokens.list')).toBe(false);
    fireEvent.click(screen.getByTestId('server-admin-panel-git'));
    expect(onOpenSection).toHaveBeenCalledWith('git');
  });

  it('a press on the mark folds nothing: it is the heading’s own', () => {
    renderPanel(null);
    fireEvent.click(screen.getByTestId('desktop-app-badge'));
    expect(screen.getByTestId('server-admin-panel-group-heading-organization').getAttribute('aria-expanded')).toBe(
      'true',
    );
  });
});

describe('administrationNav', () => {
  it('leads with the Workspace group where a server speaks for the shown workspace', () => {
    const groups = administrationNav(true);
    expect(groups.map((group) => group.id)).toEqual(['workspace', 'organization']);
    expect(groups.map((group) => group.labelKey)).toEqual([
      'workbench.serverAdmin.nav.workspaceGroup',
      'workbench.serverAdmin.nav.organizationGroup',
    ]);
    expect(groups[0].rows.map((row) => row.id)).toEqual(['roles']);
    expect(groups[0].rows.every((row) => !row.gated)).toBe(true);
    expect(administrationNav(false).map((group) => group.id)).toEqual(['organization']);
  });

  it('a workspace page is never the desktop app’s alone: on a host with no plane only the organization’s rows are', () => {
    unregisterCapability('serverAdmin');
    const [workspace, organization] = administrationNav(true);
    expect(workspace.rows.map((row) => row.gated)).toEqual([false]);
    expect(organization.rows.map((row) => [row.id, row.gated])).toEqual([
      ['users', true],
      ['devices', true],
      ['git', true],
      ['audit', true],
    ]);
  });

  it('names every page for the trail', () => {
    expect(administrationTrail('roles')).toEqual(['workbench.settings.category.backendRoles.label']);
    expect(administrationTrail('audit')).toEqual(['workbench.serverAdmin.panel.audit']);
    expect(administrationTrail('ended')).toEqual([
      'workbench.serverAdmin.panel.devices',
      'workbench.serverAdmin.devices.countEnded',
    ]);
    expect(isServerAdminSection('sessions')).toBe(true);
    expect(isServerAdminSection('roles')).toBe(false);
    expect(isServerAdminSection('server')).toBe(true);
  });
});

describe('offeredToolWindowIds server-admin gating', () => {
  it('exposes the window only once the probe answers admin', async () => {
    mockCall.mockResolvedValue({ admin: true });
    // First read fires the probe and still reports the pre-answer state.
    expect(offeredToolWindowIds().has('server-admin')).toBe(false);
    // Not offered yet, and still the host's: a layout read now keeps its place.
    expect(hostToolWindows().some((def) => def.id === 'server-admin')).toBe(true);
    await flushProbe();
    expect(offeredToolWindowIds().has('server-admin')).toBe(true);
  });

  it('keeps the window absent for a non-admin answer and a rejecting host', async () => {
    mockCall.mockResolvedValue({ admin: false });
    offeredToolWindowIds();
    await flushProbe();
    expect(offeredToolWindowIds().has('server-admin')).toBe(false);

    __resetServerAdminStatusForTests();
    mockCall.mockRejectedValue(new Error('no daemon surface'));
    offeredToolWindowIds();
    await flushProbe();
    expect(offeredToolWindowIds().has('server-admin')).toBe(false);
  });
});

describe('offeredToolWindowIds server-admin without a serverAdmin plane', () => {
  it('keeps the window whole — its own nav, no teaser over it — and never dials the probe', () => {
    unregisterCapability('serverAdmin');
    const def = hostToolWindows().find((d) => d.id === 'server-admin');
    if (!def) throw new Error('server-admin window dropped');
    expect(isToolWindowTeased(def)).toBe(false);
    expect(administrationOffered()).toBe(true);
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

describe('offeredToolWindowIds requiresWorkspace gating — the zero-workspace admin posture', () => {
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
    const ids = [...offeredToolWindowIds()];
    for (const id of WORKSPACE_BOUND) expect(ids).toContain(id);
  });

  it('drops the workspace-bound windows once the mirror hydrates empty; role/system windows stay', async () => {
    mockProbes([]);
    offeredToolWindowIds(); // fires the admin probe and creates the mirror
    await getActiveExtensionWorkspaceSyncMirror().hydrated;
    await flushProbe();
    const ids = [...offeredToolWindowIds()];
    for (const id of WORKSPACE_BOUND) expect(ids).not.toContain(id);
    expect(ids).toContain('server-admin');
    expect(ids).toContain('notifications');
    expect(ids).toContain('docs');
  });

  it('keeps the workspace-bound windows when the hydrated mirror holds a workspace', async () => {
    mockProbes([{ id: 'ws-1', name: 'Workspace' }]);
    offeredToolWindowIds();
    await getActiveExtensionWorkspaceSyncMirror().hydrated;
    await flushProbe();
    const ids = [...offeredToolWindowIds()];
    for (const id of WORKSPACE_BOUND) expect(ids).toContain(id);
  });
});
