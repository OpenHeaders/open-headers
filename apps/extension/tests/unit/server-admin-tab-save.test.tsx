/**
 * The Administration tab's one Save — the drafts of its pages are one
 * tab's unsaved work. Mounted with the Members and the Access page side
 * by side under the tab's models, on a browser joined to a team's
 * server whose workspace the person owns.
 *
 * Pins:
 *   - the tab is told it holds unsaved work while any draft does, and
 *     told it holds none once the last is put back;
 *   - a page's Save reads Save while another page's draft is unsaved;
 *   - one press writes every draft, each by its own call, and says once
 *     how it ended;
 *   - the save handed to the tab — the keyboard's and the close
 *     prompt's — writes them too;
 *   - where one draft is refused the other lands: what landed is no
 *     longer unsaved, what did not stays, and the refusal is said;
 *   - the members are read at the Members page's first showing, not
 *     before, and read again each time the page is shown again.
 */

import type { WorkspaceMembersListResult } from '@openheaders/core/capabilities';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import {
  clearIdentitySnapshot,
  refreshIdentitySnapshotFromHostStorage,
  setWorkspaceOrgsProvider,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// The header row names the save shortcut, read from the settings registry: the schema is imported for its effect.
import '@openheaders/ui/workbench/settings/schema';

const { shown, mockUpdate } = vi.hoisted(() => ({
  shown: { workspaces: [] as ExtensionWorkspace[] },
  mockUpdate: vi.fn(),
}));

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn(() => new Promise(() => undefined)),
    subscribe: vi.fn(() => () => undefined),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

// The Access page reads the shown workspace and writes its visibility through the workspaces reader: both are the rig's.
vi.mock('@openheaders/ui/shared/hooks/readers/useWorkspaces', () => ({
  useWorkspaces: () => ({ workspaces: shown.workspaces, updateWorkspace: mockUpdate }),
}));

import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { PRESS_ACTS } from '@openheaders/ui/shared/permissions/press-acts';
import AdministrationModels from '@openheaders/ui/workbench/components/server-admin/tab-save/AdministrationModels';
import type { TabSaveGate } from '@openheaders/ui/workbench/components/server-admin/tab-save/held-draft';
import WorkspaceAccessSection from '@openheaders/ui/workbench/components/server-admin/WorkspaceAccessSection';
import WorkspaceMembersSection from '@openheaders/ui/workbench/components/server-admin/WorkspaceMembersSection';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { OpenServerAdminProvider } from '@openheaders/ui/workbench/hooks/OpenServerAdminContext';
import { installBackingStorage } from '../helpers/chrome-storage-backing';
import '../helpers/resize-observer';
import {
  seedBrowserJoinedToTheTeam,
  settled,
  TEAM_ORG,
  TEAM_WORKSPACE,
  theWorkerKeeps,
  workspaceOf,
  workspaceOrgsOf,
} from '../helpers/said-acts';

window.matchMedia = ((query: string) => ({
  matches: false,
  media: query,
  onchange: null,
  addListener: () => undefined,
  removeListener: () => undefined,
  addEventListener: () => undefined,
  removeEventListener: () => undefined,
  dispatchEvent: () => false,
})) as typeof window.matchMedia;

const WORKSPACE: ExtensionWorkspace = { ...workspaceOf(TEAM_WORKSPACE, TEAM_ORG.id), name: 'Team A', kind: 'team' };

const AN_OWNERS: readonly WorkspaceAct[] = ['workspace:read', 'member:manage', ...PRESS_ACTS['workspace.visibility']];

const mockList = vi.fn<() => Promise<WorkspaceMembersListResult>>();
const mockGrant = vi.fn();
const mockRevoke = vi.fn();

const THE_LIST: WorkspaceMembersListResult = {
  ok: true,
  callerRole: 'owner',
  members: [
    { userId: 'u-owner', displayName: 'John Doe', email: 'john.doe@openheaders.io', kind: 'user', role: 'owner' },
    { userId: 'u-editor', displayName: 'Jane Doe', email: 'jane.doe@openheaders.io', kind: 'user', role: 'editor' },
  ],
  candidates: [],
};

/** The list once Jane is a viewer: what a read after the grant says. */
const WITH_JANE_A_VIEWER: WorkspaceMembersListResult = {
  ...THE_LIST,
  members: THE_LIST.members?.map((member) => (member.userId === 'u-editor' ? { ...member, role: 'viewer' } : member)),
};

/** Both pages under one tab's models, as two pages of one tab share them. */
async function bothPages(gate: TabSaveGate = {}): Promise<void> {
  shown.workspaces = [WORKSPACE];
  await theWorkerKeeps(AN_OWNERS);
  await refreshIdentitySnapshotFromHostStorage();
  render(
    <AntApp>
      <EditingScopeWorkspaceProvider workspaceId={TEAM_WORKSPACE}>
        <OpenServerAdminProvider openServerAdmin={() => undefined}>
          <AdministrationModels section="members" admitted={false} {...gate}>
            <WorkspaceMembersSection />
            <WorkspaceAccessSection />
          </AdministrationModels>
        </OpenServerAdminProvider>
      </EditingScopeWorkspaceProvider>
    </AntApp>,
  );
  await act(settled);
}

/** A page's own Save, in its header row. */
function saveOf(page: 'members' | 'access'): HTMLButtonElement {
  const buttons = screen
    .getByTestId(`administration-page-${page}`)
    .querySelectorAll('.rules-editor-header-actions button');
  const save = [...buttons].find((button) => /^Saved?$/.test(button.textContent ?? ''));
  if (!(save instanceof HTMLButtonElement)) throw new Error(`the ${page} page has no Save`);
  return save;
}

function radioOf(choice: string): HTMLInputElement {
  const input = screen.getByTestId(`workspace-access-choice-${choice}`);
  if (!(input instanceof HTMLInputElement)) throw new Error(`no radio for ${choice}`);
  return input;
}

/** Opens Jane's role box and presses the role named. */
async function makeJane(role: string): Promise<void> {
  const box = screen.getByTestId('workspace-members-role-u-editor');
  fireEvent.mouseDown(box.querySelector('.ant-select-selector') ?? box);
  const option = await waitFor(() => {
    const found = [...document.querySelectorAll<HTMLElement>('.ant-select-item-option')].find(
      (each) => each.textContent === role,
    );
    if (found === undefined) throw new Error(`no option ${role}`);
    return found;
  });
  fireEvent.click(option);
}

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  setCurrentHost('extension');
  mockUpdate.mockReset();
  mockUpdate.mockResolvedValue({ success: true });
  mockList.mockReset();
  mockGrant.mockReset();
  mockRevoke.mockReset();
  mockList.mockResolvedValue(THE_LIST);
  mockGrant.mockResolvedValue({ ok: true });
  registerCapability('workspaceMembers', () => ({ list: mockList, grant: mockGrant, revoke: mockRevoke }));
  const record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
});

afterEach(() => {
  cleanup();
  unregisterCapability('workspaceMembers');
  clearIdentitySnapshot();
  vi.restoreAllMocks();
});

describe('the Administration tab’s one Save', () => {
  it('tells the tab it holds unsaved work while any draft does, and none once the last is put back', async () => {
    const onDirtyChange = vi.fn<(dirty: boolean) => void>();
    await bothPages({ onDirtyChange });
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);

    await makeJane('Viewer');
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(radioOf('internal'));
    await makeJane('Editor');
    // The Access page's choice is still unsaved.
    expect(onDirtyChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(radioOf('private'));
    expect(onDirtyChange).toHaveBeenLastCalledWith(false);
  });

  it('lights a page’s Save while another page’s draft is unsaved', async () => {
    await bothPages();
    expect(saveOf('members').textContent).toBe('Saved');
    expect(saveOf('access').textContent).toBe('Saved');

    fireEvent.click(radioOf('internal'));
    expect(saveOf('access').textContent).toBe('Save');
    expect(saveOf('members').textContent).toBe('Save');
    expect(saveOf('members').disabled).toBe(false);
    // The dot stands on the choice alone: no member's line is unsaved.
    const members = within(screen.getByTestId('administration-page-members'));
    expect(members.queryByTestId('oh-setting-unsaved-dot')).toBeNull();
  });

  it('writes every draft at one press, each by its own call, and says once how it ended', async () => {
    await bothPages();
    await makeJane('Viewer');
    fireEvent.click(radioOf('internal'));
    mockList.mockResolvedValue(WITH_JANE_A_VIEWER);

    fireEvent.click(saveOf('access'));
    await waitFor(() => expect(mockGrant).toHaveBeenCalledWith(TEAM_WORKSPACE, 'u-editor', 'viewer'));
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith(TEAM_WORKSPACE, { visibility: 'internal' }));
    await waitFor(() => expect(saveOf('members').textContent).toBe('Saved'));
    expect(saveOf('access').textContent).toBe('Saved');
    expect(screen.queryByTestId('oh-setting-unsaved-dot')).toBeNull();
    // The message is drawn a moment after the drafts settle.
    await screen.findByText('Changes saved.');
    expect(screen.getAllByText('Changes saved.')).toHaveLength(1);
    expect(mockGrant).toHaveBeenCalledTimes(1);
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it('hands the tab its save, as an editor does: the keyboard’s and the close prompt’s write every draft', async () => {
    const registerSaveRef = vi.fn<(save: () => void) => () => void>(() => () => {});
    await bothPages({ registerSaveRef });
    await makeJane('Viewer');
    fireEvent.click(radioOf('internal'));
    mockList.mockResolvedValue(WITH_JANE_A_VIEWER);

    await waitFor(() => expect(registerSaveRef).toHaveBeenCalled());
    registerSaveRef.mock.calls.at(-1)?.[0]();
    await waitFor(() => expect(mockGrant).toHaveBeenCalledWith(TEAM_WORKSPACE, 'u-editor', 'viewer'));
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith(TEAM_WORKSPACE, { visibility: 'internal' }));
    expect(await screen.findByText('Changes saved.')).toBeTruthy();
  });

  it('lands one draft where the other is refused: what landed is saved, what did not stays, and it is said', async () => {
    mockGrant.mockResolvedValue({ ok: false, error: 'not an owner of this workspace' });
    await bothPages();
    await makeJane('Viewer');
    fireEvent.click(radioOf('internal'));

    fireEvent.click(saveOf('members'));
    expect(await screen.findByText('Some changes were not saved: not an owner of this workspace')).toBeTruthy();
    expect(mockUpdate).toHaveBeenCalledWith(TEAM_WORKSPACE, { visibility: 'internal' });
    // Jane's line is still unsaved; the choice landed.
    await waitFor(() => expect(screen.getAllByTestId('oh-setting-unsaved-dot')).toHaveLength(1));
    const members = within(screen.getByTestId('administration-page-members'));
    expect(members.getAllByTestId('oh-setting-unsaved-dot')).toHaveLength(1);
    expect(saveOf('access').textContent).toBe('Save');
  });

  it('reads the members at the page’s first showing, not before, and again each time it is shown again', async () => {
    shown.workspaces = [WORKSPACE];
    await theWorkerKeeps(AN_OWNERS);
    await refreshIdentitySnapshotFromHostStorage();
    const tab = (section: 'members' | 'access'): React.ReactElement => (
      <AntApp>
        <EditingScopeWorkspaceProvider workspaceId={TEAM_WORKSPACE}>
          <OpenServerAdminProvider openServerAdmin={() => undefined}>
            <AdministrationModels section={section} admitted={false}>
              {section === 'members' ? <WorkspaceMembersSection /> : <WorkspaceAccessSection />}
            </AdministrationModels>
          </OpenServerAdminProvider>
        </EditingScopeWorkspaceProvider>
      </AntApp>
    );
    const { rerender } = render(tab('access'));
    await act(settled);
    expect(mockList).not.toHaveBeenCalled();

    rerender(tab('members'));
    await act(settled);
    expect(mockList).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('workspace-members-row-u-editor')).toBeTruthy();

    // Made a viewer at the server while another page is shown: the page shown again says so.
    mockList.mockResolvedValue(WITH_JANE_A_VIEWER);
    rerender(tab('access'));
    await act(settled);
    expect(mockList).toHaveBeenCalledTimes(1);
    rerender(tab('members'));
    await act(settled);
    expect(mockList).toHaveBeenCalledTimes(2);
    await waitFor(() => expect(screen.getByTestId('workspace-members-role-u-editor').textContent).toBe('Viewer'));
  });
});
