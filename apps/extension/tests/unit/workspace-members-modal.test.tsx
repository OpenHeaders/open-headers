/**
 * WorkspaceMembersModal affordances (the access-foundation plan §8 F4),
 * mounted on a browser joined to a team's server. The person is seated
 * by what the server said they hold on the team's workspace.
 *
 * Pins:
 *   - who holds the members' act sees role selects + remove on exactly
 *     the rows the plane can touch (manual editor/viewer rows of
 *     directory principals) and the add picker; owner rows, the operator
 *     row, managed rows, and an unknown future role all render as
 *     immutable verbatim tags (the forward-tolerant decode law);
 *   - who does not hold it gets the read-only list;
 *   - the visibility switch asks the flip's two acts, and the public
 *     link's section the share's — each alone, whatever else is held;
 *   - the role's name the server's list carries decides none of it;
 *   - the last line leads to Settings › Roles and permissions wherever
 *     that page is there (a server speaks for the workspace the workbench
 *     SHOWS, whichever row's window this is) and a shell hands the way
 *     into Settings; a press closes the window first.
 */

import '@openheaders/ui/workbench/settings/categories';
import type { WorkspaceMembersListResult } from '@openheaders/core/capabilities';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import {
  clearIdentitySnapshot,
  refreshIdentitySnapshotFromHostStorage,
  setWorkspaceOrgsProvider,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import type { ExtensionWorkspace } from '@openheaders/core/types';
import { act, cleanup, render, screen } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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
import { PRESS_ACTS } from '@openheaders/ui/shared/permissions/press-acts';
import WorkspaceMembersModal from '@openheaders/ui/workbench/components/workspace/WorkspaceMembersModal';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { OpenSettingsProvider } from '@openheaders/ui/workbench/hooks/OpenSettingsContext';
import { installBackingStorage } from '../helpers/chrome-storage-backing';
import {
  A_READERS,
  OWN_WORKSPACE,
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

const WHO_MANAGES_MEMBERS: readonly WorkspaceAct[] = ['workspace:read', 'member:manage'];
const WHO_FLIPS_VISIBILITY: readonly WorkspaceAct[] = ['workspace:read', ...PRESS_ACTS['workspace.visibility']];
const WHO_ONLY_UPDATES: readonly WorkspaceAct[] = ['workspace:read', 'workspace:update'];
const WHO_SHARES: readonly WorkspaceAct[] = ['workspace:read', 'workspace:share'];

type Visibility = 'private' | 'internal' | 'public';

const mockList = vi.fn<() => Promise<WorkspaceMembersListResult>>();
const mockGrant = vi.fn();
const mockRevoke = vi.fn();
const onVisibilityChange = vi.fn<(visibility: Visibility) => Promise<boolean>>();

/** The server's list, as it answers whoever asks: the role's name it carries is the one given. */
function membersFixture(callerRole: string): WorkspaceMembersListResult {
  return {
    ok: true,
    callerRole,
    members: [
      { userId: 'op-1', displayName: 'Operator', email: null, kind: 'user', role: 'owner', operator: true },
      { userId: 'u-owner', displayName: 'Alice', email: 'alice@openheaders.io', kind: 'user', role: 'owner' },
      { userId: 'u-editor', displayName: 'Bob', email: 'bob@openheaders.io', kind: 'user', role: 'editor' },
      { userId: 'svc-1', displayName: 'CI deployer', email: null, kind: 'service', role: 'viewer' },
      {
        userId: 'u-idp',
        displayName: 'Dana',
        email: 'dana@openheaders.io',
        kind: 'user',
        role: 'viewer',
        origin: 'idp',
      },
      // A newer server's role value — verbatim tag, never a control.
      { userId: 'u-future', displayName: 'John Doe', email: null, kind: 'user', role: 'auditor' },
    ],
    candidates: [{ userId: 'u-new', displayName: 'Carol', email: 'carol@openheaders.io', kind: 'user' }],
  };
}

interface Shown {
  visibility?: string;
  /** Hand the window the write of the visibility, as the Workspace Manager does. */
  wired?: boolean;
}

/** The team's server said `acts` of its workspace, and the window is opened on it. */
async function windowFor(acts: readonly WorkspaceAct[], { visibility, wired = false }: Shown = {}): Promise<void> {
  await theWorkerKeeps(acts);
  await refreshIdentitySnapshotFromHostStorage();
  render(
    <AntApp>
      <WorkspaceMembersModal
        workspace={visibility === undefined ? WORKSPACE : { ...WORKSPACE, visibility }}
        onClose={() => undefined}
        {...(wired ? { onVisibilityChange } : {})}
      />
    </AntApp>,
  );
  await act(settled);
}

const ROLES_LINE = 'workspace-members-roles';
const pressed: string[] = [];

interface InTheWorkbench {
  /** The workspace the workbench shows. */
  shown: string;
  /** The row whose window this is. */
  of?: ExtensionWorkspace;
  /** Whether a shell hands the way into Settings. */
  opener?: boolean;
}

/** The window as the workbench mounts it, after the team's server said `acts` of its workspace. */
async function windowInTheWorkbench(
  acts: readonly WorkspaceAct[],
  { shown, of = WORKSPACE, opener = true }: InTheWorkbench,
): Promise<void> {
  await theWorkerKeeps(acts);
  await refreshIdentitySnapshotFromHostStorage();
  const modal = <WorkspaceMembersModal workspace={of} onClose={() => pressed.push('closed')} />;
  render(
    <AntApp>
      <EditingScopeWorkspaceProvider workspaceId={shown}>
        {opener ? (
          <OpenSettingsProvider openSettings={(target) => pressed.push(`settings:${target?.categoryId}`)}>
            {modal}
          </OpenSettingsProvider>
        ) : (
          modal
        )}
      </EditingScopeWorkspaceProvider>
    </AntApp>,
  );
  await act(settled);
}

const follows = (earlier: HTMLElement, later: HTMLElement): boolean =>
  (earlier.compareDocumentPosition(later) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

beforeEach(async () => {
  pressed.length = 0;
  installBackingStorage();
  clearIdentitySnapshot();
  setCurrentHost('extension');
  mockList.mockReset();
  mockGrant.mockReset();
  mockRevoke.mockReset();
  registerCapability('workspaceMembers', () => ({ list: mockList, grant: mockGrant, revoke: mockRevoke }));
  const record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
});

afterEach(() => {
  cleanup();
  unregisterCapability('workspaceMembers');
  unregisterCapability('workspacePublicShare');
  clearIdentitySnapshot();
  vi.restoreAllMocks();
});

describe('WorkspaceMembersModal', () => {
  it("who holds the members' act gets controls on exactly the touchable rows, plus the add picker", async () => {
    mockList.mockResolvedValue(membersFixture('editor'));
    await windowFor(WHO_MANAGES_MEMBERS);
    // Manual editor/viewer rows of directory principals are mutable —
    // the service account included (grantable is the F3 point).
    expect(await screen.findByTestId('workspace-members-role-u-editor')).toBeTruthy();
    expect(screen.getByTestId('workspace-members-role-svc-1')).toBeTruthy();
    expect(screen.getByTestId('workspace-members-remove-u-editor')).toBeTruthy();
    // Operator, owner, managed, and unknown-role rows are immutable.
    expect(screen.queryByTestId('workspace-members-role-op-1')).toBeNull();
    expect(screen.queryByTestId('workspace-members-role-u-owner')).toBeNull();
    expect(screen.queryByTestId('workspace-members-role-u-idp')).toBeNull();
    expect(screen.queryByTestId('workspace-members-role-u-future')).toBeNull();
    expect(screen.queryByTestId('workspace-members-remove-u-idp')).toBeNull();
    // The unknown role renders verbatim (forward-tolerant), the managed
    // row wears its tag, the operator row its label.
    expect(screen.getByText('auditor')).toBeTruthy();
    expect(screen.getByText('Managed')).toBeTruthy();
    expect(screen.getByText('Server operator')).toBeTruthy();
    expect(screen.getByText('Service')).toBeTruthy();
    expect(screen.getByTestId('workspace-members-add-select')).toBeTruthy();
    expect(screen.getByTestId('workspace-members-add-btn')).toBeTruthy();
  });

  it('who does not hold it gets the read-only list — no controls, no picker, the honest hint', async () => {
    mockList.mockResolvedValue(membersFixture('owner'));
    await windowFor(WHO_ONLY_UPDATES);
    expect(await screen.findByTestId('workspace-members-row-u-editor')).toBeTruthy();
    expect(screen.queryByTestId('workspace-members-role-u-editor')).toBeNull();
    expect(screen.queryByTestId('workspace-members-remove-u-editor')).toBeNull();
    expect(screen.queryByTestId('workspace-members-add-select')).toBeNull();
    expect(screen.getByText('Only a workspace owner can change members.')).toBeTruthy();
  });

  it("a refused list renders the server's error verbatim", async () => {
    mockList.mockResolvedValue({ ok: false, reason: 'not-granted', error: 'you hold no grant on this workspace' });
    await windowFor(A_READERS);
    expect(await screen.findByText('you hold no grant on this workspace')).toBeTruthy();
  });

  describe('visibility section (F5)', () => {
    it('renders nothing without the onVisibilityChange wiring', async () => {
      mockList.mockResolvedValue(membersFixture('owner'));
      await windowFor(WHO_FLIPS_VISIBILITY);
      await screen.findByTestId('workspace-members-row-u-editor');
      expect(screen.queryByTestId('workspace-members-visibility')).toBeNull();
    });

    it("who holds the flip's two acts gets the Private|Internal control with the matching hint", async () => {
      mockList.mockResolvedValue(membersFixture('editor'));
      await windowFor(WHO_FLIPS_VISIBILITY, { visibility: 'internal', wired: true });
      expect(await screen.findByTestId('workspace-members-visibility-segmented')).toBeTruthy();
      expect(
        screen.getByText('Every member of this server can view this workspace. Only members you add can edit.'),
      ).toBeTruthy();
    });

    it('who holds the update alone sees the current visibility as a static tag', async () => {
      mockList.mockResolvedValue(membersFixture('owner'));
      await windowFor(WHO_ONLY_UPDATES, { wired: true });
      await screen.findByTestId('workspace-members-row-u-editor');
      expect(screen.queryByTestId('workspace-members-visibility-segmented')).toBeNull();
      expect(screen.getByTestId('workspace-members-visibility-tag').textContent).toBe('Private');
      expect(screen.getByText('Only invited members can see this workspace.')).toBeTruthy();
    });

    it('an unknown visibility value renders verbatim as an immutable tag even for who holds the flip', async () => {
      mockList.mockResolvedValue(membersFixture('owner'));
      await windowFor(WHO_FLIPS_VISIBILITY, { visibility: 'public', wired: true });
      await screen.findByTestId('workspace-members-row-u-editor');
      expect(screen.queryByTestId('workspace-members-visibility-segmented')).toBeNull();
      expect(screen.getByTestId('workspace-members-visibility-tag').textContent).toBe('public');
    });
  });

  describe("the public link's section (F5b), on a host whose server answers the share", () => {
    beforeEach(() => {
      registerCapability('workspacePublicShare', () => ({
        status: () => Promise.resolve({ ok: true, enabled: true, publishedAt: null }),
        preview: () => new Promise(() => undefined),
        publish: () => new Promise(() => undefined),
        unpublish: () => new Promise(() => undefined),
      }));
    });

    it('is drawn for who holds the share, on a public workspace', async () => {
      mockList.mockResolvedValue(membersFixture('editor'));
      await windowFor(WHO_SHARES, { visibility: 'public', wired: true });
      expect(await screen.findByTestId('workspace-public-share')).toBeTruthy();
    });

    it('is not drawn for who holds everything of the list but the share', async () => {
      mockList.mockResolvedValue(membersFixture('owner'));
      await windowFor([...WHO_MANAGES_MEMBERS, ...PRESS_ACTS['workspace.visibility']], {
        visibility: 'public',
        wired: true,
      });
      await screen.findByTestId('workspace-members-row-u-editor');
      expect(screen.queryByTestId('workspace-public-share')).toBeNull();
    });
  });

  describe('the way to Roles and permissions', () => {
    it('is the last line under the add picker for who manages members, and a press closes the window, then opens the page', async () => {
      mockList.mockResolvedValue(membersFixture('owner'));
      await windowInTheWorkbench(WHO_MANAGES_MEMBERS, { shown: TEAM_WORKSPACE });
      const line = await screen.findByTestId(ROLES_LINE);
      expect(line.textContent).toBe('What each role may do: Roles and permissions');
      expect(follows(screen.getByTestId('workspace-members-add-btn'), line)).toBe(true);

      act(() => screen.getByTestId('workspace-members-roles-link').click());
      expect(pressed).toEqual(['closed', 'settings:backendRoles']);
    });

    it('is the last line under the hint for who only reads the list', async () => {
      mockList.mockResolvedValue(membersFixture('viewer'));
      await windowInTheWorkbench(A_READERS, { shown: TEAM_WORKSPACE });
      const line = await screen.findByTestId(ROLES_LINE);
      expect(follows(screen.getByText('Only a workspace owner can change members.'), line)).toBe(true);
    });

    it("is drawn in the window of another row than the shown workspace's", async () => {
      mockList.mockResolvedValue(membersFixture('viewer'));
      await windowInTheWorkbench(A_READERS, {
        shown: TEAM_WORKSPACE,
        of: { ...workspaceOf(OWN_WORKSPACE, TEAM_ORG.id), name: 'Another row' },
      });
      await screen.findByTestId('workspace-members-row-u-editor');
      expect(screen.getByTestId(ROLES_LINE)).toBeTruthy();
    });

    it('is absent where no server speaks for the shown workspace: the page is not there', async () => {
      mockList.mockResolvedValue(membersFixture('owner'));
      await windowInTheWorkbench(WHO_MANAGES_MEMBERS, { shown: OWN_WORKSPACE });
      await screen.findByTestId('workspace-members-row-u-editor');
      expect(screen.queryByTestId(ROLES_LINE)).toBeNull();
    });

    it('is absent where no shell hands the way into Settings', async () => {
      mockList.mockResolvedValue(membersFixture('owner'));
      await windowInTheWorkbench(WHO_MANAGES_MEMBERS, { shown: TEAM_WORKSPACE, opener: false });
      await screen.findByTestId('workspace-members-row-u-editor');
      expect(screen.queryByTestId(ROLES_LINE)).toBeNull();
    });
  });
});
