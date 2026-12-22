/**
 * Administration for a member who does not administer the server — on a
 * host with the server-admin plane, joined to a team's server whose
 * probe answers that the reader is no administrator.
 *
 * Pins:
 *   - the reader is a member where the server speaks for the shown
 *     workspace, and no one where the shown workspace is the device's
 *     own: there the window is not offered at all;
 *   - the server's word can land after the page is drawn, and the reader
 *     follows it;
 *   - the panel holds the Workspace group alone, its three pages, and no
 *     row of the organization;
 *   - the `(i)` names the reader's own pages and none they have not.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import {
  clearIdentitySnapshot,
  refreshIdentitySnapshotFromHostStorage,
  setWorkspaceOrgsProvider,
} from '@openheaders/core/identity';
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn((type: string) =>
      type === 'oh.daemon.admin.status' ? Promise.resolve({ admin: false }) : new Promise(() => undefined),
    ),
    subscribe: vi.fn(() => () => undefined),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

import type { Translate } from '@openheaders/ui/context/LocaleContext';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { administrationInfo } from '@openheaders/ui/workbench/components/server-admin/administration-info';
import { administrationNav } from '@openheaders/ui/workbench/components/server-admin/administration-nav';
import { administrationOffered } from '@openheaders/ui/workbench/components/server-admin/administration-offered';
import { useAdministrationReader } from '@openheaders/ui/workbench/components/server-admin/administration-reader';
import ServerAdminPanel from '@openheaders/ui/workbench/components/server-admin/ServerAdminPanel';
import { __resetServerAdminStatusForTests } from '@openheaders/ui/workbench/components/server-admin/use-server-admin-status';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { installBackingStorage } from '../helpers/chrome-storage-backing';
import {
  A_READERS,
  everyFillEnded,
  OWN_WORKSPACE,
  seedBrowserJoinedToTheTeam,
  settled,
  TEAM_WORKSPACE,
  theWorkerKeeps,
  workspaceOrgsOf,
} from '../helpers/said-acts';

const MEMBER = { serverSpeaksForWorkspace: true, administrator: false };
const NO_ONE = { serverSpeaksForWorkspace: false, administrator: false };

const shows =
  (workspaceId: string): React.FC<{ children: React.ReactNode }> =>
  ({ children }) => <EditingScopeWorkspaceProvider workspaceId={workspaceId}>{children}</EditingScopeWorkspaceProvider>;

const asItsKey: Translate = (key) => key;

let handInTheWorkspaces: () => void;

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  __resetServerAdminStatusForTests();
  setCurrentHost('extension');
  registerCapability('serverAdmin', () => true);
  registerCapability('workspaceMembers', () => ({
    list: vi.fn(() => new Promise<never>(() => undefined)),
    grant: vi.fn(),
    revoke: vi.fn(),
  }));
  const record = await seedBrowserJoinedToTheTeam();
  handInTheWorkspaces = () => setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
  await theWorkerKeeps(A_READERS);
});

afterEach(async () => {
  cleanup();
  await everyFillEnded();
  unregisterCapability('serverAdmin');
  unregisterCapability('workspaceMembers');
  clearIdentitySnapshot();
});

describe('the reader of Administration who is a member and no administrator', () => {
  it('is a member where the server speaks for the shown workspace, and has the window', async () => {
    handInTheWorkspaces();
    await refreshIdentitySnapshotFromHostStorage();
    const hook = renderHook(() => useAdministrationReader(), { wrapper: shows(TEAM_WORKSPACE) });
    await act(settled);
    expect(hook.result.current).toEqual(MEMBER);
    expect(administrationOffered(hook.result.current)).toBe(true);
  });

  it('is no one where the shown workspace is the device’s own: the window is not offered', async () => {
    handInTheWorkspaces();
    await refreshIdentitySnapshotFromHostStorage();
    const hook = renderHook(() => useAdministrationReader(), { wrapper: shows(OWN_WORKSPACE) });
    await act(settled);
    expect(hook.result.current).toEqual(NO_ONE);
    expect(administrationOffered(hook.result.current)).toBe(false);
  });

  it('follows the server’s word when it lands after the page is drawn', async () => {
    await refreshIdentitySnapshotFromHostStorage();
    const hook = renderHook(() => useAdministrationReader(), { wrapper: shows(TEAM_WORKSPACE) });
    await act(settled);
    expect(hook.result.current).toEqual(NO_ONE);

    await act(async () => {
      handInTheWorkspaces();
      await refreshIdentitySnapshotFromHostStorage();
    });
    expect(hook.result.current).toEqual(MEMBER);
  });
});

describe('the Administration panel of a member who is no administrator', () => {
  it('holds the Workspace group alone: its three pages, and no row of the organization', async () => {
    handInTheWorkspaces();
    await refreshIdentitySnapshotFromHostStorage();
    render(<ServerAdminPanel activeSection="members" onClose={() => {}} onOpenSection={vi.fn()} />, {
      wrapper: shows(TEAM_WORKSPACE),
    });
    await act(settled);

    const group = screen.getByTestId('server-admin-panel-group-workspace');
    expect([...group.querySelectorAll('.rules-sidebar-item')].map((row) => row.textContent)).toEqual([
      'Members',
      'Access',
      'Roles and permissions',
    ]);
    expect(screen.getByTestId('server-admin-panel-members').getAttribute('aria-current')).toBe('true');
    expect(screen.queryByTestId('server-admin-panel-group-organization')).toBeNull();
    for (const id of ['users', 'devices', 'git', 'audit', 'server']) {
      expect(screen.queryByTestId(`server-admin-panel-${id}`)).toBeNull();
    }
  });
});

describe('the Administration panel’s (i)', () => {
  it('names a member’s own pages, each with its sentence, and none of the organization’s', () => {
    const info = administrationInfo(administrationNav(MEMBER), asItsKey);
    expect(info.summary).toBe('workbench.toolWindows.info.serverAdmin.workspaceSummary');
    expect(info.sections?.map((section) => section.heading)).toEqual(['workbench.serverAdmin.nav.workspaceGroup']);
    expect(info.sections?.[0].items.map((item) => [item.label, item.desc])).toEqual([
      ['workbench.serverAdmin.panel.members', 'workbench.serverAdmin.members.description'],
      ['workbench.serverAdmin.panel.access', 'workbench.serverAdmin.access.description'],
      ['workbench.settings.category.backendRoles.label', 'workbench.settings.category.backendRoles.description'],
    ]);
  });

  it('names both groups for an administrator on a server’s workspace, the organization’s sentence first', () => {
    const info = administrationInfo(
      administrationNav({ serverSpeaksForWorkspace: true, administrator: true }),
      asItsKey,
    );
    expect(info.summary).toBe('workbench.toolWindows.info.serverAdmin.summary');
    expect(info.sections?.map((section) => section.heading)).toEqual([
      'workbench.serverAdmin.nav.workspaceGroup',
      'workbench.serverAdmin.nav.organizationGroup',
    ]);
    expect(info.sections?.[1].items.map((item) => item.label)).toContain('workbench.serverAdmin.panel.users');
  });
});
