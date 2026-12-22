/**
 * Administration dock panel — its nav in sections that fold, one
 * single-line row a page: a click names that page and the row whose
 * page is in front reads as selected; on a host with no server-admin
 * plane every row of the organization is listed and the section's
 * heading says once that the desktop app runs them. Who has which
 * group is the nav's own answer, a setup a line, and the tool-window
 * registry offers the window exactly where the nav holds a group
 * (affordance honesty — the server re-gates every call regardless); the
 * reader's administrator side follows the admin-status probe. And the
 * zero-workspace admin posture offers no workspace-bound window off the
 * hydrated workspace mirror while the role/system ones stay.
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
import {
  type AdministrationReader,
  useAdministrationReader,
} from '@openheaders/ui/workbench/components/server-admin/administration-reader';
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
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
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

/** The panel as an administrator reads it: the nav's rows stand once the probe has answered. */
async function renderPanel(activeSection: AdministrationSection | null, onOpenSection = vi.fn()) {
  mockNoWorkspace();
  render(<ServerAdminPanel activeSection={activeSection} onClose={() => {}} onOpenSection={onOpenSection} />);
  await act(flushProbe);
  return onOpenSection;
}

describe('ServerAdminPanel on a host with the server-admin plane', () => {
  it('renders one row per administration domain under the Organization section and names the clicked one', async () => {
    const onOpenSection = await renderPanel(null);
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

  it('a row is its name alone, a tree row’s own look — and nothing is marked as the desktop app’s', async () => {
    await renderPanel(null);
    const users = screen.getByTestId('server-admin-panel-users');
    expect(users.textContent).toBe('Users');
    expect(users.classList.contains('rules-sidebar-item')).toBe(true);
    expect(screen.getByTestId('server-admin-panel-devices-fold').textContent).toBe('Paired devices');
    expect(screen.queryByTestId('desktop-app-badge')).toBeNull();
  });

  it('folds Paired devices over its three lists, each a page one level in; its own row opens none', async () => {
    const onOpenSection = await renderPanel('sessions');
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
    await renderPanel(null);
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
    render(<ServerAdminPanel activeSection={null} onClose={() => {}} onOpenSection={vi.fn()} />);
    expect((await screen.findByTestId('server-admin-panel-devices-count')).textContent).toBe('2');
    expect(screen.getByTestId('server-admin-panel-sessions-count').textContent).toBe('1');
    expect(screen.getByTestId('server-admin-panel-ended-count').textContent).toBe('3');
  });

  it('marks the row whose page is in front, and no other', async () => {
    await renderPanel('audit');
    const audit = screen.getByTestId('server-admin-panel-audit');
    expect(audit.getAttribute('aria-current')).toBe('true');
    expect(audit.classList.contains('selected')).toBe(true);
    const users = screen.getByTestId('server-admin-panel-users');
    expect(users.getAttribute('aria-current')).toBeNull();
    expect(users.classList.contains('selected')).toBe(false);
  });

  it('the row that holds the keyboard is the cursor, in a tree’s own container — so it colours as a tree’s row does', async () => {
    await renderPanel('audit');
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

  it('a section folds at its heading, as every panel’s does, and opens again', async () => {
    await renderPanel(null);
    const heading = screen.getByTestId('server-admin-panel-group-heading-organization');
    expect(heading.getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(heading);
    expect(heading.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByTestId('server-admin-panel-users')).toBeNull();
    fireEvent.click(heading);
    expect(screen.getByTestId('server-admin-panel-users')).toBeTruthy();
  });

  it('holds no Workspace section where no server speaks for the shown workspace', async () => {
    await renderPanel(null);
    expect(screen.queryByTestId('server-admin-panel-group-workspace')).toBeNull();
    expect(screen.queryByTestId('server-admin-panel-roles')).toBeNull();
  });
});

describe('ServerAdminPanel on a host with no server-admin plane', () => {
  beforeEach(() => {
    unregisterCapability('serverAdmin');
  });

  it('lists every domain the desktop app runs, says so once on the heading, and still names the clicked one', async () => {
    const onOpenSection = await renderPanel(null);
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

  it('a press on the mark folds nothing: it is the heading’s own', async () => {
    await renderPanel(null);
    fireEvent.click(screen.getByTestId('desktop-app-badge'));
    expect(screen.getByTestId('server-admin-panel-group-heading-organization').getAttribute('aria-expanded')).toBe(
      'true',
    );
  });
});

/** The readers a nav is asked with. */
const ADMINISTRATOR: AdministrationReader = { serverSpeaksForWorkspace: false, administrator: true };
const ADMINISTRATOR_ON_A_SERVERS_WORKSPACE: AdministrationReader = {
  serverSpeaksForWorkspace: true,
  administrator: true,
};
const MEMBER: AdministrationReader = { serverSpeaksForWorkspace: true, administrator: false };
const NEITHER: AdministrationReader = { serverSpeaksForWorkspace: false, administrator: false };

describe('administrationNav', () => {
  it('leads with the Workspace group where a server speaks for the shown workspace', () => {
    const groups = administrationNav(ADMINISTRATOR_ON_A_SERVERS_WORKSPACE);
    expect(groups.map((group) => group.id)).toEqual(['workspace', 'organization']);
    expect(groups.map((group) => group.labelKey)).toEqual([
      'workbench.serverAdmin.nav.workspaceGroup',
      'workbench.serverAdmin.nav.organizationGroup',
    ]);
    expect(groups[0].rows.map((row) => row.id)).toEqual(['roles']);
    expect(groups[0].rows.every((row) => !row.gated)).toBe(true);
    expect(administrationNav(ADMINISTRATOR).map((group) => group.id)).toEqual(['organization']);
  });

  it('a workspace page is never the desktop app’s alone: on a host with no plane only the organization’s rows are', () => {
    unregisterCapability('serverAdmin');
    const [workspace, organization] = administrationNav(MEMBER);
    expect(workspace.rows.map((row) => row.gated)).toEqual([false]);
    expect(organization.rows.map((row) => [row.id, row.gated])).toEqual([
      ['users', true],
      ['devices', true],
      ['git', true],
      ['audit', true],
    ]);
  });

  it('every row carries the sentence that says what its page covers', () => {
    const rows = administrationNav(ADMINISTRATOR_ON_A_SERVERS_WORKSPACE).flatMap((group) =>
      group.rows.flatMap((row) => [row, ...(row.pages ?? [])]),
    );
    expect(rows.find((row) => row.id === 'roles')?.hintKey).toBe(
      'workbench.settings.category.backendRoles.description',
    );
    expect(rows.find((row) => row.id === 'users')?.hintKey).toBe('workbench.serverAdmin.panel.usersHint');
    expect(rows.find((row) => row.id === 'sessions')?.hintKey).toBe('workbench.serverAdmin.devices.sessionsHint');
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

describe('who has Administration, a setup a line', () => {
  const groupsOf = (reader: AdministrationReader) => administrationNav(reader).map((group) => group.id);
  const windowOffered = (reader: AdministrationReader) => offeredToolWindowIds(reader).has('server-admin');

  it('on a host with the server-admin plane: an administrator the server’s pages, every member the workspace’s', () => {
    expect(groupsOf(ADMINISTRATOR_ON_A_SERVERS_WORKSPACE)).toEqual(['workspace', 'organization']);
    expect(groupsOf(ADMINISTRATOR)).toEqual(['organization']);
    expect(groupsOf(MEMBER)).toEqual(['workspace']);
    expect(groupsOf(NEITHER)).toEqual([]);
  });

  it('on a host with no plane: the organization’s rows for everyone, each leading to the desktop app', () => {
    unregisterCapability('serverAdmin');
    expect(groupsOf(MEMBER)).toEqual(['workspace', 'organization']);
    expect(groupsOf(NEITHER)).toEqual(['organization']);
  });

  it('the window is offered exactly where the nav holds a group, so the panel is never empty', () => {
    for (const reader of [ADMINISTRATOR_ON_A_SERVERS_WORKSPACE, ADMINISTRATOR, MEMBER, NEITHER]) {
      expect(administrationOffered(reader)).toBe(administrationNav(reader).length > 0);
      expect(windowOffered(reader)).toBe(administrationOffered(reader));
    }
    expect(windowOffered(MEMBER)).toBe(true);
    expect(windowOffered(NEITHER)).toBe(false);
    // Not offered, and still the host's: a layout read now keeps its place.
    expect(hostToolWindows().some((def) => def.id === 'server-admin')).toBe(true);
  });

  it('with no plane the window is whole — its own nav, no teaser over it', () => {
    unregisterCapability('serverAdmin');
    const def = hostToolWindows().find((d) => d.id === 'server-admin');
    if (!def) throw new Error('server-admin window dropped');
    expect(isToolWindowTeased(def)).toBe(false);
    expect(windowOffered(NEITHER)).toBe(true);
  });
});

describe('useAdministrationReader — the probe’s side of the reader', () => {
  it('is an administrator only once the probe answers admin', async () => {
    mockCall.mockResolvedValue({ admin: true });
    const hook = renderHook(() => useAdministrationReader());
    // The first read fires the probe and still reports the pre-answer state.
    expect(hook.result.current).toEqual(NEITHER);
    await act(flushProbe);
    expect(hook.result.current).toEqual(ADMINISTRATOR);
  });

  it('is none for a non-admin answer and for a rejecting host', async () => {
    mockCall.mockResolvedValue({ admin: false });
    const refused = renderHook(() => useAdministrationReader());
    await act(flushProbe);
    expect(refused.result.current).toEqual(NEITHER);
    refused.unmount();

    __resetServerAdminStatusForTests();
    mockCall.mockRejectedValue(new Error('no daemon surface'));
    const rejected = renderHook(() => useAdministrationReader());
    await act(flushProbe);
    expect(rejected.result.current).toEqual(NEITHER);
  });

  it('never dials the probe where the host has no plane', () => {
    unregisterCapability('serverAdmin');
    const hook = renderHook(() => useAdministrationReader());
    expect(hook.result.current).toEqual(NEITHER);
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

  it('keeps every workspace-bound window while the mirror is unhydrated — a cold boot never drops surfaces', async () => {
    mockProbes([]);
    const ids = [...offeredToolWindowIds(ADMINISTRATOR)];
    for (const id of WORKSPACE_BOUND) expect(ids).toContain(id);
  });

  it('drops the workspace-bound windows once the mirror hydrates empty; role/system windows stay', async () => {
    mockProbes([]);
    offeredToolWindowIds(ADMINISTRATOR); // creates the mirror
    await getActiveExtensionWorkspaceSyncMirror().hydrated;
    await flushProbe();
    const ids = [...offeredToolWindowIds(ADMINISTRATOR)];
    for (const id of WORKSPACE_BOUND) expect(ids).not.toContain(id);
    expect(ids).toContain('server-admin');
    expect(ids).toContain('notifications');
    expect(ids).toContain('docs');
  });

  it('keeps the workspace-bound windows when the hydrated mirror holds a workspace', async () => {
    mockProbes([{ id: 'ws-1', name: 'Workspace' }]);
    offeredToolWindowIds(ADMINISTRATOR);
    await getActiveExtensionWorkspaceSyncMirror().hydrated;
    await flushProbe();
    const ids = [...offeredToolWindowIds(ADMINISTRATOR)];
    for (const id of WORKSPACE_BOUND) expect(ids).toContain(id);
  });
});
