/**
 * The DevTools panel's toolbar lists, by what the person may write.
 *
 * Pins:
 *   - the workspace list is handed its Import only where an import is
 *     offered, and it opens the workbench's import;
 *   - the environment list is handed "Create new environment" only where
 *     an environment may be made, and it asks the workbench for one;
 *   - each follows its own answer;
 *   - what only opens a page of the workbench is handed to everyone.
 */

import { PanelEnvironmentSelector } from '@openheaders/ui/panel/components/PanelEnvironmentSelector';
import { PanelWorkspaceSelector } from '@openheaders/ui/panel/components/PanelWorkspaceSelector';
import { PanelOffersProvider } from '@openheaders/ui/panel/offers/PanelOffersContext';
import type { PanelOffers } from '@openheaders/ui/panel/offers/panel-offers';
import { SurfaceProvider } from '@openheaders/ui/shared/surface';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
// The selector's list is an antd menu, which asks for a ResizeObserver jsdom lacks.
import '../helpers/resize-observer';

interface EnvironmentListHandlers {
  onCreateEnvironment?: () => void;
  onOpenEnvironment?: (uid: string) => void;
  onOpenWorkspaceVariables?: () => void;
  onOpenVault?: () => void;
  onOpenLiveVariables?: () => void;
}

const { mockOpenWorkspace, workspaceList, environmentList } = vi.hoisted(() => {
  /** What the selector last handed its list for Import; `null` until the list is drawn. */
  const workspaceList: { onImport: (() => void) | null | undefined } = { onImport: null };
  /** What the panel's selector last handed the workbench's; `null` until it is drawn. */
  const environmentList: { handed: EnvironmentListHandlers | null } = { handed: null };
  return { mockOpenWorkspace: vi.fn(), workspaceList, environmentList };
});

const TEAM_WORKSPACE = { id: 'workspace-team', name: 'Team', orgId: 'org-team', icon: undefined, color: undefined };
const WORKSPACES_VALUE = {
  workspaces: [TEAM_WORKSPACE],
  activeWorkspaceId: TEAM_WORKSPACE.id,
  activeWorkspace: TEAM_WORKSPACE,
  setActiveWorkspace: () => {},
};

vi.mock('@openheaders/ui/shared/hooks/readers/useWorkspaces', () => ({ useWorkspaces: () => WORKSPACES_VALUE }));
vi.mock('@openheaders/ui/shared/hooks/useIdentitySnapshot', () => ({ useIdentitySnapshot: () => null }));
vi.mock('@openheaders/ui/shared/workspace-intent', () => ({ openWorkspace: mockOpenWorkspace }));
// Each list is a shared one; its stand-in keeps what the panel's selector hands it.
vi.mock('@openheaders/ui/shared/workspace-dropdown/WorkspaceDropdownBody', () => ({
  WorkspaceDropdownBody: ({ onImport }: { onImport?: () => void }) => {
    workspaceList.onImport = onImport;
    return null;
  },
}));
vi.mock('@openheaders/ui/workbench/components/shell/EnvironmentSelector', () => ({
  default: (handed: EnvironmentListHandlers) => {
    environmentList.handed = handed;
    return null;
  },
}));

const NOTHING: PanelOffers = {
  importDoor: false,
  createEnvironment: false,
  switchRule: false,
  createRule: false,
  addToMock: false,
};
const IMPORT_ALONE: PanelOffers = { ...NOTHING, importDoor: true };
const CREATE_ALONE: PanelOffers = { ...NOTHING, createEnvironment: true };

function draw(control: React.ReactNode, offers?: PanelOffers): void {
  render(
    <SurfaceProvider mode="devpanel">
      {offers ? <PanelOffersProvider offers={offers}>{control}</PanelOffersProvider> : control}
    </SurfaceProvider>,
  );
}

beforeEach(() => {
  mockOpenWorkspace.mockReset();
  mockOpenWorkspace.mockResolvedValue({ ok: true, tabId: 1, path: '' });
  workspaceList.onImport = null;
  environmentList.handed = null;
});

afterEach(cleanup);

describe("the panel's workspace list, by whether an import is offered", () => {
  async function openList(offers?: PanelOffers): Promise<void> {
    draw(<PanelWorkspaceSelector />, offers);
    fireEvent.click(screen.getByText('Team'));
    await waitFor(() => expect(workspaceList.onImport).not.toBeNull());
  }

  it('drawn under no provider hands the list its Import, which opens the import of the workbench', async () => {
    await openList();

    expect(workspaceList.onImport).toBeTypeOf('function');
    workspaceList.onImport?.();
    expect(mockOpenWorkspace).toHaveBeenCalledWith({ kind: 'open-import-modal' }, 'devpanel');
  });

  it('for a read-only member the list is handed no Import', async () => {
    await openList(NOTHING);

    expect(workspaceList.onImport).toBeUndefined();
  });

  it('who may import is handed it, whatever else they may not do', async () => {
    await openList(IMPORT_ALONE);

    expect(workspaceList.onImport).toBeTypeOf('function');
  });

  it('who may only make an environment is handed no Import', async () => {
    await openList(CREATE_ALONE);

    expect(workspaceList.onImport).toBeUndefined();
  });
});

describe("the panel's environment list, by whether an environment may be made", () => {
  function handedTo(offers?: PanelOffers): EnvironmentListHandlers {
    draw(<PanelEnvironmentSelector environments={[]} activeEnvironmentId={null} onSwitch={() => {}} />, offers);
    if (!environmentList.handed) throw new Error('the environment list was not drawn');
    return environmentList.handed;
  }

  it('drawn under no provider is handed "Create new environment", which asks the workbench for one', () => {
    const handed = handedTo();

    expect(handed.onCreateEnvironment).toBeTypeOf('function');
    handed.onCreateEnvironment?.();
    expect(mockOpenWorkspace).toHaveBeenCalledWith({ kind: 'create-environment' }, 'devpanel');
  });

  it('for a read-only member the list is handed no "Create new environment"', () => {
    expect(handedTo(NOTHING).onCreateEnvironment).toBeUndefined();
  });

  it('who may make an environment is handed it, whatever else they may not do', () => {
    expect(handedTo(CREATE_ALONE).onCreateEnvironment).toBeTypeOf('function');
  });

  it('who may only import is handed no "Create new environment"', () => {
    expect(handedTo(IMPORT_ALONE).onCreateEnvironment).toBeUndefined();
  });

  it('a read-only member is still handed every entry that only opens a page of the workbench', () => {
    const handed = handedTo(NOTHING);

    handed.onOpenEnvironment?.('env-1');
    handed.onOpenWorkspaceVariables?.();
    handed.onOpenVault?.();
    handed.onOpenLiveVariables?.();

    expect(mockOpenWorkspace.mock.calls).toEqual([
      [{ kind: 'edit-environment', uid: 'env-1' }, 'devpanel'],
      [{ kind: 'open-workspace-vars' }, 'devpanel'],
      [{ kind: 'open-vault' }, 'devpanel'],
      [{ kind: 'open-live-variables' }, 'devpanel'],
    ]);
  });
});
