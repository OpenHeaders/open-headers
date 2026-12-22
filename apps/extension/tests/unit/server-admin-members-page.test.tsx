/**
 * Administration › Workspace › Members — who is in the shown workspace
 * and the role each holds, mounted on a browser joined to a team's
 * server. The person is seated by what the server said they hold on the
 * team's workspace.
 *
 * Pins:
 *   - the page stands under the family's head, with how many it lists;
 *   - who holds the members' act gets a role's box and a removal on
 *     exactly the lines the page changes (manual editor and viewer lines
 *     of directory principals) and Add member in the header row; an
 *     owner's line, the operator's, a managed one and a newer server's
 *     role say the role as a word (the forward-tolerant decode law);
 *   - the line the server marks as the reader's own says "You";
 *   - who does not hold it reads the list and is told who changes it;
 *   - a role, a removal and an added member are each written at once by
 *     the server's own call, and the list is read again;
 *   - a refusal is said in the server's own words;
 *   - the line under the list leads to Roles and permissions.
 */

import type { WorkspaceMembersListResult } from '@openheaders/core/capabilities';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import {
  clearIdentitySnapshot,
  refreshIdentitySnapshotFromHostStorage,
  setWorkspaceOrgsProvider,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// The header row names the save shortcut, read from the settings registry: the schema is imported for its effect.
import '@openheaders/ui/workbench/settings/schema';

vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn(() => new Promise(() => undefined)),
    subscribe: vi.fn(() => () => undefined),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import WorkspaceMembersSection from '@openheaders/ui/workbench/components/server-admin/WorkspaceMembersSection';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { OpenServerAdminProvider } from '@openheaders/ui/workbench/hooks/OpenServerAdminContext';
import { installBackingStorage } from '../helpers/chrome-storage-backing';
import '../helpers/resize-observer';
import {
  A_READERS,
  seedBrowserJoinedToTheTeam,
  settled,
  TEAM_WORKSPACE,
  theWorkerKeeps,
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

const WHO_MANAGES_MEMBERS: readonly WorkspaceAct[] = ['workspace:read', 'member:manage'];

const mockList = vi.fn<() => Promise<WorkspaceMembersListResult>>();
const mockGrant = vi.fn();
const mockRevoke = vi.fn();
const opened: string[] = [];

const THE_LIST: WorkspaceMembersListResult = {
  ok: true,
  callerRole: 'owner',
  members: [
    { userId: 'op-1', displayName: 'Operator', email: null, kind: 'user', role: 'owner', operator: true },
    { userId: 'u-owner', displayName: 'John Doe', email: 'john.doe@openheaders.io', kind: 'user', role: 'owner' },
    { userId: 'u-editor', displayName: 'Jane Doe', email: 'jane.doe@openheaders.io', kind: 'user', role: 'editor' },
    { userId: 'svc-1', displayName: 'Deploy bot', email: null, kind: 'service', role: 'viewer' },
    {
      userId: 'u-idp',
      displayName: 'Judy Doe',
      email: 'judy.doe@openheaders.io',
      kind: 'user',
      role: 'viewer',
      origin: 'idp',
    },
    // A newer server's role: said as it stands, never a box.
    { userId: 'u-future', displayName: 'Jack Doe', email: null, kind: 'user', role: 'auditor' },
  ],
  candidates: [{ userId: 'u-new', displayName: 'Joan Doe', email: 'joan.doe@openheaders.io', kind: 'user' }],
};

/** The team's server said `acts` of its workspace, and the page is opened on it. */
async function pageFor(acts: readonly WorkspaceAct[]): Promise<void> {
  await theWorkerKeeps(acts);
  await refreshIdentitySnapshotFromHostStorage();
  render(
    <AntApp>
      <EditingScopeWorkspaceProvider workspaceId={TEAM_WORKSPACE}>
        <OpenServerAdminProvider
          openServerAdmin={(section) => {
            opened.push(section ?? 'none');
          }}
        >
          <WorkspaceMembersSection />
        </OpenServerAdminProvider>
      </EditingScopeWorkspaceProvider>
    </AntApp>,
  );
  await act(settled);
}

/** How many members the list draws: the table's head is a row of its own. */
const lines = (): number => document.querySelectorAll('[data-testid^=workspace-members-row-]').length;

/** Opens a line's role box and presses the role named. */
async function chooseRole(userId: string, role: string): Promise<void> {
  const box = screen.getByTestId(`workspace-members-role-${userId}`);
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
  opened.length = 0;
  installBackingStorage();
  clearIdentitySnapshot();
  setCurrentHost('extension');
  mockList.mockReset();
  mockGrant.mockReset();
  mockRevoke.mockReset();
  mockList.mockResolvedValue(THE_LIST);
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

describe('Administration Members page', () => {
  it('stands under the family’s head: where it is in the nav, its name, how many it lists and one sentence', async () => {
    await pageFor(WHO_MANAGES_MEMBERS);
    const page = screen.getByTestId('administration-page-members');
    expect(within(page).getByText('Workspace › Members')).toBeTruthy();
    expect(within(page).getByRole('heading', { level: 2 }).textContent).toBe('Members');
    expect(screen.getByTestId('administration-page-count').textContent).toBe('6');
    expect(within(page).getByText('Who is in this workspace, and the role each holds.')).toBeTruthy();
    expect(mockList).toHaveBeenCalledWith(TEAM_WORKSPACE);
  });

  it('gives who holds the members’ act a box and a removal on exactly the lines the page changes', async () => {
    await pageFor(WHO_MANAGES_MEMBERS);
    for (const userId of ['u-editor', 'svc-1']) {
      expect(screen.getByTestId(`workspace-members-role-${userId}`)).toBeTruthy();
      expect(screen.getByTestId(`workspace-members-remove-${userId}`)).toBeTruthy();
    }
    for (const userId of ['op-1', 'u-owner', 'u-idp', 'u-future']) {
      expect(screen.queryByTestId(`workspace-members-role-${userId}`)).toBeNull();
      expect(screen.queryByTestId(`workspace-members-remove-${userId}`)).toBeNull();
    }
    expect(screen.getByTestId('workspace-members-role-word-u-owner').textContent).toBe('Owner');
    expect(screen.getByTestId('workspace-members-role-word-u-idp').textContent).toBe('Viewer');
    expect(screen.getByTestId('workspace-members-role-word-u-future').textContent).toBe('auditor');
    expect(screen.getByTestId('workspace-members-add-open')).toBeTruthy();
  });

  it('says what stands out about a line: the operator, a service account, a managed role', async () => {
    await pageFor(WHO_MANAGES_MEMBERS);
    expect(within(screen.getByTestId('workspace-members-row-op-1')).getByText('Server operator')).toBeTruthy();
    expect(within(screen.getByTestId('workspace-members-row-svc-1')).getByText('Service account')).toBeTruthy();
    expect(within(screen.getByTestId('workspace-members-row-svc-1')).getByText('Signs in with a token')).toBeTruthy();
    expect(within(screen.getByTestId('workspace-members-row-u-idp')).getByText('Managed')).toBeTruthy();
    expect(
      within(screen.getByTestId('workspace-members-row-u-owner')).getByText('john.doe@openheaders.io'),
    ).toBeTruthy();
  });

  it('marks the line the server says is the reader’s own, and no line where it says none', async () => {
    await pageFor(WHO_MANAGES_MEMBERS);
    expect(screen.queryByText('You')).toBeNull();
    cleanup();

    mockList.mockResolvedValue({
      ...THE_LIST,
      members: THE_LIST.members?.map((member) => (member.userId === 'u-owner' ? { ...member, self: true } : member)),
    });
    await pageFor(WHO_MANAGES_MEMBERS);
    expect(within(screen.getByTestId('workspace-members-row-u-owner')).getByText('You')).toBeTruthy();
    expect(screen.getAllByText('You')).toHaveLength(1);
  });

  it('lets who does not hold the act read the list, and says who changes it', async () => {
    await pageFor(A_READERS);
    expect(lines()).toBe(6);
    expect(document.querySelector('[data-testid^=workspace-members-role-]:not([data-testid*=word])')).toBeNull();
    expect(document.querySelector('[data-testid^=workspace-members-remove-]')).toBeNull();
    expect(screen.queryByTestId('workspace-members-add-open')).toBeNull();
    expect(
      screen.getByText('Who is in this workspace, and the role each holds. Only a workspace owner can change members.'),
    ).toBeTruthy();
  });

  it('writes a role at once by the server’s own call, and reads the list again', async () => {
    mockGrant.mockResolvedValue({ ok: true });
    await pageFor(WHO_MANAGES_MEMBERS);
    await chooseRole('u-editor', 'Viewer');
    await waitFor(() => expect(mockGrant).toHaveBeenCalledWith(TEAM_WORKSPACE, 'u-editor', 'viewer'));
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(2));
    expect(await screen.findByText('Updated Jane Doe')).toBeTruthy();
  });

  it('says a refusal in the server’s own words, and reads nothing again', async () => {
    mockGrant.mockResolvedValue({ ok: false, error: 'not an owner of this workspace' });
    await pageFor(WHO_MANAGES_MEMBERS);
    await chooseRole('u-editor', 'Viewer');
    expect(await screen.findByText('not an owner of this workspace')).toBeTruthy();
    expect(mockList).toHaveBeenCalledTimes(1);
  });

  it('removes a member behind a confirm of its own, held shown while it asks', async () => {
    mockRevoke.mockResolvedValue({ ok: true });
    await pageFor(WHO_MANAGES_MEMBERS);
    const bin = screen.getByTestId('workspace-members-remove-svc-1');
    const actions = bin.closest('.oh-admin-row-actions');
    expect(actions?.getAttribute('data-held')).toBe('false');
    fireEvent.click(bin);
    expect(await screen.findByText('Remove Deploy bot from this workspace?')).toBeTruthy();
    expect(actions?.getAttribute('data-held')).toBe('true');
    expect(mockRevoke).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    await waitFor(() => expect(mockRevoke).toHaveBeenCalledWith(TEAM_WORKSPACE, 'svc-1'));
    await waitFor(() => expect(mockList).toHaveBeenCalledTimes(2));
  });

  it('adds one of the server’s people from the header row’s dialog, with the role chosen', async () => {
    mockGrant.mockResolvedValue({ ok: true });
    await pageFor(WHO_MANAGES_MEMBERS);
    fireEvent.click(screen.getByTestId('workspace-members-add-open'));
    const confirm = await screen.findByTestId('workspace-members-add-confirm');
    expect((confirm as HTMLButtonElement).disabled).toBe(true);
    expect(
      screen.getByText('Someone who is not on this server yet is added under Organization › Users first.'),
    ).toBeTruthy();

    const person = screen.getByTestId('workspace-members-add-person');
    fireEvent.mouseDown(person.querySelector('.ant-select-selector') ?? person);
    fireEvent.click(await screen.findByText('Joan Doe — joan.doe@openheaders.io'));
    // antd puts a Radio's test id on its input.
    fireEvent.click(screen.getByTestId('workspace-members-add-role-viewer'));
    fireEvent.click(confirm);
    await waitFor(() => expect(mockGrant).toHaveBeenCalledWith(TEAM_WORKSPACE, 'u-new', 'viewer'));
    expect(await screen.findByText('Added Joan Doe')).toBeTruthy();
  });

  it('narrows the list from its search, and says so when nothing matches', async () => {
    await pageFor(WHO_MANAGES_MEMBERS);
    const search = screen.getByTestId('workspace-members-search');
    fireEvent.change(search, { target: { value: 'jane' } });
    expect(lines()).toBe(1);
    expect(screen.getByTestId('administration-page-count').textContent).toBe('1 of 6');
    fireEvent.change(search, { target: { value: 'nobody' } });
    expect(screen.getByText('No member matches.')).toBeTruthy();
    fireEvent.click(screen.getByTestId('server-admin-clear-filters'));
    expect(lines()).toBe(6);
  });

  it('says why in the server’s own words where the list cannot be read', async () => {
    mockList.mockResolvedValue({ ok: false, error: 'no grant on this workspace' });
    await pageFor(A_READERS);
    expect(screen.getByTestId('workspace-members-failed').textContent).toBe('no grant on this workspace');
    expect(screen.queryByTestId('workspace-members-list')).toBeNull();
  });

  it('leads to Roles and permissions from the line under the list', async () => {
    await pageFor(A_READERS);
    fireEvent.click(screen.getByTestId('workspace-members-roles-link'));
    expect(opened).toEqual(['roles']);
  });
});
