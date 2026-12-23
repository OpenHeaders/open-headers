/**
 * Administration › Workspace › Access — who can see the shown workspace
 * besides its members, and its public link, mounted on a browser joined
 * to a team's server. The person is seated by what the server said they
 * hold on the team's workspace.
 *
 * Pins:
 *   - the page stands under the family's head;
 *   - who holds the flip's two acts gets every choice with its sentence,
 *     and a press changes the page's draft and waits for the header
 *     row's Save, under the unsaved dot, as a user's roles do on the
 *     Users page; the stored choice pressed again is no change; who may
 *     not flip it has no Save; Public is a choice only on a host
 *     with the public-link plane, and cannot be chosen where the server's
 *     operator has public links off;
 *   - who does not hold them reads the fact and is told who changes it;
 *     a stored word this host does not know is said as it stands;
 *   - the public link's card is drawn for who holds the share's act: no
 *     link while the workspace is not public, then what the server says —
 *     nothing shared yet, or the link with its update and its stop, at
 *     the address the host says; the card speaks of the stored choice,
 *     not of one wanted and not saved.
 */

import type { WorkspacePublicShareStatus } from '@openheaders/core/capabilities';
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
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// The header row names the save shortcut, read from the settings registry: the schema is imported for its effect.
import '@openheaders/ui/workbench/settings/schema';

const { shown, mockUpdate, links } = vi.hoisted(() => ({
  shown: { workspaces: [] as ExtensionWorkspace[] },
  mockUpdate: vi.fn(),
  links: { served: null as boolean | null },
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

// The page reads the shown workspace and writes its visibility through the workspaces reader: both are the rig's.
vi.mock('@openheaders/ui/shared/hooks/readers/useWorkspaces', () => ({
  useWorkspaces: () => ({ workspaces: shown.workspaces, updateWorkspace: mockUpdate }),
}));

// Whether the workspace's server serves public links is the rig's to say.
vi.mock('@openheaders/ui/shared/workspace-org/use-org-public-copies', () => ({
  useOrgServesPublicCopies: () => links.served,
}));

import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import { PRESS_ACTS } from '@openheaders/ui/shared/permissions/press-acts';
import AdministrationModels from '@openheaders/ui/workbench/components/server-admin/tab-save/AdministrationModels';
import WorkspaceAccessSection from '@openheaders/ui/workbench/components/server-admin/WorkspaceAccessSection';
import { EditingScopeWorkspaceProvider } from '@openheaders/ui/workbench/hooks/EditingScopeWorkspaceContext';
import { installBackingStorage } from '../helpers/chrome-storage-backing';
import '../helpers/resize-observer';
import {
  A_READERS,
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

const WHO_FLIPS_VISIBILITY: readonly WorkspaceAct[] = ['workspace:read', ...PRESS_ACTS['workspace.visibility']];
const WHO_FLIPS_AND_SHARES: readonly WorkspaceAct[] = [...WHO_FLIPS_VISIBILITY, 'workspace:share'];

const mockStatus = vi.fn<() => Promise<WorkspacePublicShareStatus>>();
const mockUnpublish = vi.fn();

function withThePublicLinkPlane(): void {
  registerCapability('workspacePublicShare', () => ({
    status: mockStatus,
    preview: vi.fn(),
    publish: vi.fn(),
    unpublish: mockUnpublish,
  }));
}

/** The team's server said `acts` of its workspace, which stores `visibility`, and the page is opened on it. */
async function pageFor(acts: readonly WorkspaceAct[], visibility?: string): Promise<void> {
  shown.workspaces = [visibility === undefined ? WORKSPACE : { ...WORKSPACE, visibility }];
  await theWorkerKeeps(acts);
  await refreshIdentitySnapshotFromHostStorage();
  render(
    <AntApp>
      <EditingScopeWorkspaceProvider workspaceId={TEAM_WORKSPACE}>
        <AdministrationModels section="access" admitted={false}>
          <WorkspaceAccessSection />
        </AdministrationModels>
      </EditingScopeWorkspaceProvider>
    </AntApp>,
  );
  await act(settled);
}

/** The editors' own Save, in the page's header row: it reads Saved at rest and Save with work pending. */
function saveButton(): HTMLButtonElement | null {
  const buttons = document.querySelectorAll('.rules-editor-header-actions button');
  const save = [...buttons].find((button) => /^Saved?$/.test(button.textContent ?? ''));
  return save instanceof HTMLButtonElement ? save : null;
}

/** A choice's radio: antd puts a Radio's test id on its input. */
function radioOf(choice: string): HTMLInputElement {
  const input = screen.getByTestId(`workspace-access-choice-${choice}`);
  if (!(input instanceof HTMLInputElement)) throw new Error(`no radio for ${choice}`);
  return input;
}

/** The whole of a choice: its radio, its name and its sentence. */
function choiceOf(choice: string): HTMLElement {
  const label = radioOf(choice).closest('label');
  if (label === null) throw new Error(`no label for ${choice}`);
  return label;
}

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  setCurrentHost('extension');
  links.served = null;
  mockUpdate.mockReset();
  mockUpdate.mockResolvedValue({ success: true });
  mockStatus.mockReset();
  mockUnpublish.mockReset();
  const record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
});

afterEach(() => {
  cleanup();
  unregisterCapability('workspacePublicShare');
  clearIdentitySnapshot();
  vi.restoreAllMocks();
});

describe('Administration Access page', () => {
  it('stands under the family’s head: where it is in the nav, its name and one sentence', async () => {
    await pageFor(WHO_FLIPS_VISIBILITY);
    const page = screen.getByTestId('administration-page-access');
    expect(within(page).getByText('Workspace › Access')).toBeTruthy();
    expect(within(page).getByRole('heading', { level: 2 }).textContent).toBe('Access');
    expect(within(page).getByText('Who can see this workspace besides its members.')).toBeTruthy();
    expect(screen.queryByTestId('administration-page-count')).toBeNull();
  });

  it('says every choice with its sentence to who may flip it, and reads none stored as Private', async () => {
    withThePublicLinkPlane();
    await pageFor(WHO_FLIPS_VISIBILITY);
    expect(radioOf('private').checked).toBe(true);
    expect(screen.getByText('Only invited members can see this workspace.')).toBeTruthy();
    expect(
      screen.getByText('Every member of this server can view this workspace. Only members you add can edit.'),
    ).toBeTruthy();
    expect(radioOf('public').disabled).toBe(false);
  });

  it('holds a choice for Save under the unsaved dot, and the stored one pressed again is no change', async () => {
    await pageFor(WHO_FLIPS_VISIBILITY);
    expect(saveButton()?.textContent).toBe('Saved');
    expect(saveButton()?.disabled).toBe(true);
    expect(screen.queryByTestId('oh-setting-unsaved-dot')).toBeNull();

    fireEvent.click(radioOf('internal'));
    expect(radioOf('internal').checked).toBe(true);
    expect(radioOf('private').checked).toBe(false);
    const dots = screen.getAllByTestId('oh-setting-unsaved-dot');
    expect(dots).toHaveLength(1);
    expect(dots[0].parentElement?.textContent).toBe('Internal');
    expect(saveButton()?.textContent).toBe('Save');
    expect(saveButton()?.disabled).toBe(false);
    expect(mockUpdate).not.toHaveBeenCalled();

    fireEvent.click(radioOf('private'));
    expect(radioOf('private').checked).toBe(true);
    expect(screen.queryByTestId('oh-setting-unsaved-dot')).toBeNull();
    expect(saveButton()?.textContent).toBe('Saved');
  });

  it('Save writes the choice, and says so once', async () => {
    await pageFor(WHO_FLIPS_VISIBILITY);
    fireEvent.click(radioOf('internal'));
    fireEvent.click(saveButton() as HTMLButtonElement);
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith(TEAM_WORKSPACE, { visibility: 'internal' }));
    expect(await screen.findByText('Changes saved.')).toBeTruthy();
    await waitFor(() => expect(saveButton()?.textContent).toBe('Saved'));
    expect(mockUpdate).toHaveBeenCalledTimes(1);
  });

  it('a choice that is not written stays unsaved, and it is said', async () => {
    mockUpdate.mockResolvedValue({ success: false });
    await pageFor(WHO_FLIPS_VISIBILITY);
    fireEvent.click(radioOf('internal'));
    fireEvent.click(saveButton() as HTMLButtonElement);
    expect(await screen.findByText(/^Some changes were not saved: /)).toBeTruthy();
    await waitFor(() => expect(saveButton()?.textContent).toBe('Save'));
    expect(screen.getAllByTestId('oh-setting-unsaved-dot')).toHaveLength(1);
  });

  it('keeps the public link’s card on the stored choice while Public is wanted and not saved', async () => {
    withThePublicLinkPlane();
    await pageFor(WHO_FLIPS_AND_SHARES);
    fireEvent.click(radioOf('public'));
    expect(radioOf('public').checked).toBe(true);
    const card = screen.getByTestId('workspace-public-share');
    expect(within(card).getByText('No link')).toBeTruthy();
    expect(mockStatus).not.toHaveBeenCalled();
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('offers Public only on a host with the public-link plane', async () => {
    await pageFor(WHO_FLIPS_VISIBILITY);
    expect(screen.getByTestId('workspace-access-choice-internal')).toBeTruthy();
    expect(screen.queryByTestId('workspace-access-choice-public')).toBeNull();
  });

  it('cannot choose Public where the server’s operator has public links off, and says so in its place', async () => {
    withThePublicLinkPlane();
    links.served = false;
    await pageFor(WHO_FLIPS_AND_SHARES);
    expect(radioOf('public').disabled).toBe(true);
    expect(within(choiceOf('public')).getByText('Public links are off on this server.')).toBeTruthy();
    expect(screen.queryByTestId('workspace-public-share')).toBeNull();
  });

  it('gives who may not flip it no Save', async () => {
    await pageFor(A_READERS);
    expect(screen.getByTestId('workspace-access-fact')).toBeTruthy();
    expect(saveButton()).toBeNull();
  });

  it('gives who may not flip it the fact and its sentence, and says who changes it', async () => {
    await pageFor(A_READERS, 'internal');
    expect(screen.queryByTestId('workspace-access-choices')).toBeNull();
    const fact = screen.getByTestId('workspace-access-fact');
    expect(within(fact).getByText('Internal')).toBeTruthy();
    expect(
      within(fact).getByText('Every member of this server can view this workspace. Only members you add can edit.'),
    ).toBeTruthy();
    expect(
      screen.getByText(
        'Who can see this workspace besides its members. Only a workspace owner can change who sees it.',
      ),
    ).toBeTruthy();
  });

  it('says a stored word this host does not know as it stands, never as a choice', async () => {
    await pageFor(WHO_FLIPS_VISIBILITY, 'public');
    expect(screen.queryByTestId('workspace-access-choices')).toBeNull();
    expect(within(screen.getByTestId('workspace-access-fact')).getByText('public')).toBeTruthy();
  });

  it('draws the public link’s card for who may share alone, and says a workspace that is not public has none', async () => {
    withThePublicLinkPlane();
    await pageFor(WHO_FLIPS_VISIBILITY);
    expect(screen.queryByTestId('workspace-public-share')).toBeNull();
    cleanup();

    await pageFor(WHO_FLIPS_AND_SHARES);
    const card = screen.getByTestId('workspace-public-share');
    expect(within(card).getByText('No link')).toBeTruthy();
    expect(within(card).getByText('A workspace that is not public has no link.')).toBeTruthy();
    expect(mockStatus).not.toHaveBeenCalled();
  });

  it('offers the first share on a public workspace with nothing shared yet', async () => {
    withThePublicLinkPlane();
    mockStatus.mockResolvedValue({ ok: true, enabled: true, publishedAt: null });
    await pageFor(WHO_FLIPS_AND_SHARES, 'public');
    const card = screen.getByTestId('workspace-public-share');
    expect(await within(card).findByText('Not shared yet')).toBeTruthy();
    expect(within(card).getByTestId('public-share-open-review')).toBeTruthy();
    expect(mockStatus).toHaveBeenCalledWith(TEAM_WORKSPACE);
  });

  it('shows a shared link with its update, and takes it down behind a confirm', async () => {
    withThePublicLinkPlane();
    mockStatus.mockResolvedValue({
      ok: true,
      enabled: true,
      publishedAt: '2026-12-22T14:05:00.000Z',
      path: '/public/7f3a9c21',
      address: 'http://team.openheaders.io:8140/public/7f3a9c21',
    });
    mockUnpublish.mockResolvedValue({ ok: true });
    await pageFor(WHO_FLIPS_AND_SHARES, 'public');
    const card = screen.getByTestId('workspace-public-share');
    expect(await within(card).findByText('Shared')).toBeTruthy();
    expect(within(card).getByTestId('public-share-url').textContent).toBe(
      'http://team.openheaders.io:8140/public/7f3a9c21',
    );
    expect(within(card).getByTestId('public-share-update')).toBeTruthy();

    fireEvent.click(within(card).getByTestId('public-share-stop'));
    expect(mockUnpublish).not.toHaveBeenCalled();
    const confirm = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('.ant-popconfirm .ant-btn-dangerous');
      if (found === null) throw new Error('no confirm');
      return found;
    });
    fireEvent.click(confirm);
    await waitFor(() => expect(mockUnpublish).toHaveBeenCalledWith(TEAM_WORKSPACE));
    await waitFor(() => expect(mockStatus).toHaveBeenCalledTimes(2));
  });

  it('says a link is shared, with its update and its stop and no address, where the host has none to say', async () => {
    withThePublicLinkPlane();
    mockStatus.mockResolvedValue({
      ok: true,
      enabled: true,
      publishedAt: '2026-12-22T14:05:00.000Z',
      path: '/public/7f3a9c21',
    });
    await pageFor(WHO_FLIPS_AND_SHARES, 'public');
    const card = screen.getByTestId('workspace-public-share');
    expect(await within(card).findByText('Shared')).toBeTruthy();
    expect(within(card).getByTestId('public-share-update')).toBeTruthy();
    expect(within(card).getByTestId('public-share-stop')).toBeTruthy();
    expect(within(card).queryByTestId('public-share-url')).toBeNull();
    expect(within(card).queryByTestId('public-share-open-review')).toBeNull();
  });
});
