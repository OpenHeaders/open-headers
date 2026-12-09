/**
 * The Workspace Manager, mounted.
 *
 * A browser joined to a team's server, with the team's workspace and two
 * of the device's own. The person is seated by what the server said of
 * its workspace and of itself; the device's own place holds everything.
 *
 * Pins:
 *   - each row asks its OWN workspace: on a row whose workspace is only
 *     read there is no grip, no Edit and no Delete, and its colour and
 *     icon are shown with nothing to press — while the rows of the
 *     device's own workspaces keep every control;
 *   - an act a row at a time: the update brings the grip, Edit and the
 *     colour and icon; the delete brings Delete alone;
 *   - Switch, Members and Leave stay on every row;
 *   - New workspace and Duplicate are offered where some place takes a
 *     new workspace, a new workspace is made in such a place, and
 *     Duplicate's picker lists only those; Publish is offered only to a
 *     place whose server lets the person make one;
 *   - a drop moves the one workspace dropped, between its neighbours.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import {
  clearIdentitySnapshot,
  refreshIdentitySnapshotFromHostStorage,
  type ServerAct,
  setWorkspaceOrgsProvider,
  WORKSPACE_ACTS,
  type WorkspaceAct,
} from '@openheaders/core/identity';
import type { ExtensionWorkspace, SyntheticIdentityRecord } from '@openheaders/core/types';
import { DEFAULT_LOCALE, getTranslator } from '@openheaders/i18n';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

interface Dropped {
  active: { id: string };
  over: { id: string } | null;
}

const { dnd } = vi.hoisted(() => ({
  dnd: { drop: (_dropped: { active: { id: string }; over: { id: string } | null }): void => undefined },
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

// jsdom lays nothing out, so no pointer can be dragged over a row: the list's drop is handed to the page directly.
vi.mock('@dnd-kit/core', async (importActual) => ({
  ...(await importActual<typeof import('@dnd-kit/core')>()),
  DndContext: ({ onDragEnd, children }: { onDragEnd: (dropped: Dropped) => void; children: ReactNode }) => {
    dnd.drop = onDragEnd;
    return children;
  },
}));

import type { UseWorkspacesApi } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import WorkspaceManager from '@openheaders/ui/workbench/components/workspace/WorkspaceManager';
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

const t = getTranslator(DEFAULT_LOCALE);
const GRIP = t('workbench.workspace.dragToReorder');
const COLOR_AND_ICON = t('workbench.workspace.picker.triggerAria');
const EDIT = t('workbench.workspace.renameAria');
const DELETE = t('workbench.workspace.deleteAria');
const DUPLICATE = t('workbench.workspace.duplicateAria');
const PUBLISH = t('workbench.workspace.publishAria');
const MEMBERS = t('workbench.workspace.members.openAria');
const LEAVE = t('workbench.workspace.leaveAria');
const SWITCH = t('workbench.workspace.switch');
const NEW_WORKSPACE = t('workbench.workspace.newWorkspace');
const NAME_PLACEHOLDER = t('workbench.workspace.namePlaceholder');
const CREATE = t('workbench.workspace.createOk');

const OTHER_OWN_WORKSPACE = '01900000-aaaa-7000-8000-000000000003';

const A_SERVER_THAT_TAKES_ONE: readonly ServerAct[] = ['workspace:create'];
const NONE_OF_ITS_SERVER: readonly ServerAct[] = [];

let record: SyntheticIdentityRecord;
let workspaces: ExtensionWorkspace[];
let api: UseWorkspacesApi;
const createWorkspace = vi.fn<UseWorkspacesApi['createWorkspace']>();
const moveWorkspace = vi.fn<UseWorkspacesApi['moveWorkspace']>();

function apiOver(listed: ExtensionWorkspace[]): UseWorkspacesApi {
  return {
    workspaces: listed,
    activeWorkspaceId: OWN_WORKSPACE,
    activeWorkspace: listed.find((workspace) => workspace.id === OWN_WORKSPACE) ?? null,
    isReady: true,
    createWorkspace,
    renameWorkspace: vi.fn<UseWorkspacesApi['renameWorkspace']>(),
    updateWorkspace: vi.fn<UseWorkspacesApi['updateWorkspace']>(),
    deleteWorkspace: vi.fn<UseWorkspacesApi['deleteWorkspace']>(),
    duplicateWorkspace: vi.fn<UseWorkspacesApi['duplicateWorkspace']>(),
    setActiveWorkspace: vi.fn<UseWorkspacesApi['setActiveWorkspace']>(),
    moveWorkspace,
  };
}

/** The team's server said `acts` of its workspace and `ofItsServer` of itself, and the page is drawn. */
async function pageFor(acts: readonly WorkspaceAct[], ofItsServer: readonly ServerAct[]): Promise<void> {
  await theWorkerKeeps(acts, ofItsServer);
  await refreshIdentitySnapshotFromHostStorage();
  render(
    <AntApp>
      <WorkspaceManager api={api} activeWorkspaceId={OWN_WORKSPACE} onSwitch={() => undefined} />
    </AntApp>,
  );
  await act(settled);
}

const row = (workspaceId: string) => within(screen.getByTestId(`workspace-row-${workspaceId}`));
const has = (workspaceId: string, label: string): boolean => row(workspaceId).queryByLabelText(label) !== null;

/** The controls of a row that write its workspace, by the label each carries. */
function writesOn(workspaceId: string): string[] {
  return [GRIP, COLOR_AND_ICON, EDIT, DELETE].filter((label) => has(workspaceId, label));
}

/** The entries of the one open list of the Duplicate window, by the text each shows. */
function placesListed(): string[] {
  const list = screen.getByRole('combobox');
  fireEvent.mouseDown(list);
  fireEvent.click(list);
  return Array.from(document.querySelectorAll<HTMLElement>('.ant-select-item-option-content')).map(
    (entry) => entry.textContent ?? '',
  );
}

beforeAll(() => {
  // jsdom ships no observer for an open list to size itself with.
  class ResizeObserverStub implements ResizeObserver {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
  }
  vi.stubGlobal('ResizeObserver', ResizeObserverStub);
});

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  setCurrentHost('extension');
  createWorkspace.mockReset();
  moveWorkspace.mockReset();
  registerCapability('leaveWorkspace', () => Promise.resolve({ ok: true }));
  registerCapability('workspaceMembers', () => ({
    list: () => new Promise(() => undefined),
    grant: () => new Promise(() => undefined),
    revoke: () => new Promise(() => undefined),
  }));
  record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => new Map([...workspaceOrgsOf(record), [OTHER_OWN_WORKSPACE, record.org.id]]));
  workspaces = [
    { ...workspaceOf(OWN_WORKSPACE, record.org.id), name: 'My own' },
    { ...workspaceOf(OTHER_OWN_WORKSPACE, record.org.id), name: 'My drafts' },
    { ...workspaceOf(TEAM_WORKSPACE, TEAM_ORG.id), name: "The team's" },
  ];
  api = apiOver(workspaces);
});

afterEach(() => {
  cleanup();
  unregisterCapability('leaveWorkspace');
  unregisterCapability('workspaceMembers');
  setCurrentHost('extension');
  clearIdentitySnapshot();
});

describe('each row asks its own workspace', () => {
  it("a row whose workspace is only read carries no control that writes it; the device's own rows carry them all", async () => {
    await pageFor(A_READERS, NONE_OF_ITS_SERVER);

    expect(writesOn(TEAM_WORKSPACE)).toEqual([]);
    expect(writesOn(OWN_WORKSPACE)).toEqual([GRIP, COLOR_AND_ICON, EDIT, DELETE]);
    expect(writesOn(OTHER_OWN_WORKSPACE)).toEqual([GRIP, COLOR_AND_ICON, EDIT, DELETE]);
  });

  it('the update brings the grip, the colour and icon and Edit; not Delete', async () => {
    await pageFor(['workspace:read', 'workspace:update'], NONE_OF_ITS_SERVER);

    expect(writesOn(TEAM_WORKSPACE)).toEqual([GRIP, COLOR_AND_ICON, EDIT]);
  });

  it('the delete brings Delete alone', async () => {
    await pageFor(['workspace:read', 'workspace:delete'], NONE_OF_ITS_SERVER);

    expect(writesOn(TEAM_WORKSPACE)).toEqual([DELETE]);
  });

  it('who holds everything carries every control on every row', async () => {
    await pageFor(WORKSPACE_ACTS, A_SERVER_THAT_TAKES_ONE);

    expect(writesOn(TEAM_WORKSPACE)).toEqual([GRIP, COLOR_AND_ICON, EDIT, DELETE]);
    expect(writesOn(OWN_WORKSPACE)).toEqual([GRIP, COLOR_AND_ICON, EDIT, DELETE]);
  });

  it('Switch, Members and Leave stay on a row whose workspace is only read', async () => {
    await pageFor(A_READERS, NONE_OF_ITS_SERVER);

    expect(row(TEAM_WORKSPACE).queryByText(SWITCH)).not.toBeNull();
    expect(has(TEAM_WORKSPACE, MEMBERS)).toBe(true);
    expect(has(TEAM_WORKSPACE, LEAVE)).toBe(true);
  });
});

describe('what makes a new workspace is offered where some place takes one', () => {
  it("New workspace makes it in the device's own place where the team's server takes none", async () => {
    createWorkspace.mockResolvedValue(null);
    await pageFor(A_READERS, NONE_OF_ITS_SERVER);

    fireEvent.click(screen.getByText(NEW_WORKSPACE));
    await act(settled);
    fireEvent.change(screen.getByPlaceholderText(NAME_PLACEHOLDER), { target: { value: 'Billing API' } });
    fireEvent.click(screen.getByText(CREATE));
    await act(settled);

    expect(createWorkspace).toHaveBeenCalledTimes(1);
    expect(createWorkspace.mock.calls[0][0]).toMatchObject({ name: 'Billing API', orgId: record.org.id });
  });

  it("Duplicate's picker lists only the places that take one", async () => {
    await pageFor(A_READERS, NONE_OF_ITS_SERVER);

    fireEvent.click(row(TEAM_WORKSPACE).getByLabelText(DUPLICATE));
    await act(settled);

    expect(placesListed()).toHaveLength(1);
  });

  it("Duplicate's picker lists the team's place too where its server takes one", async () => {
    await pageFor(A_READERS, A_SERVER_THAT_TAKES_ONE);

    fireEvent.click(row(TEAM_WORKSPACE).getByLabelText(DUPLICATE));
    await act(settled);

    expect(placesListed()).toHaveLength(2);
  });

  it('Publish is offered only to a place whose server lets the person make a workspace', async () => {
    await pageFor(A_READERS, NONE_OF_ITS_SERVER);
    expect(has(OWN_WORKSPACE, PUBLISH)).toBe(false);
    cleanup();

    await pageFor(A_READERS, A_SERVER_THAT_TAKES_ONE);
    expect(has(OWN_WORKSPACE, PUBLISH)).toBe(true);
    expect(has(TEAM_WORKSPACE, PUBLISH)).toBe(false);
  });

  it('on a served tab whose server takes none, New workspace and Duplicate are not offered', async () => {
    setCurrentHost('web');
    await pageFor(A_READERS, NONE_OF_ITS_SERVER);

    expect(screen.queryByText(NEW_WORKSPACE)).toBeNull();
    expect(has(TEAM_WORKSPACE, DUPLICATE)).toBe(false);
    expect(has(OWN_WORKSPACE, DUPLICATE)).toBe(false);
  });

  it('on a served tab whose server takes one, both are offered', async () => {
    setCurrentHost('web');
    await pageFor(A_READERS, A_SERVER_THAT_TAKES_ONE);

    expect(screen.queryByText(NEW_WORKSPACE)).not.toBeNull();
    expect(has(TEAM_WORKSPACE, DUPLICATE)).toBe(true);
  });
});

describe('a drop on the list', () => {
  it('moves the one workspace dropped, between its neighbours of its own place', async () => {
    await pageFor(A_READERS, NONE_OF_ITS_SERVER);

    act(() => dnd.drop({ active: { id: OWN_WORKSPACE }, over: { id: TEAM_WORKSPACE } }));

    expect(moveWorkspace).toHaveBeenCalledTimes(1);
    expect(moveWorkspace).toHaveBeenCalledWith({ id: OWN_WORKSPACE, afterId: OTHER_OWN_WORKSPACE, beforeId: null });
  });

  it('writes nothing where the drop leaves the order as it was', async () => {
    await pageFor(A_READERS, NONE_OF_ITS_SERVER);

    act(() => dnd.drop({ active: { id: OTHER_OWN_WORKSPACE }, over: { id: TEAM_WORKSPACE } }));
    act(() => dnd.drop({ active: { id: OWN_WORKSPACE }, over: null }));

    expect(moveWorkspace).not.toHaveBeenCalled();
  });
});
