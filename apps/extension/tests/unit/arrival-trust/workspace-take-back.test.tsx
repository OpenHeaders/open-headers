/**
 * A workspace's trust taken back, on the Workspace Manager — each row
 * reads its OWN workspace's record off this device: a workspace held as
 * a whole says "Not trusted" beside its name and carries no button; one
 * that is trusted carries "Stop trusting on this device", whose one
 * press asks the host to hold THAT row's workspace, with no question
 * first. Neither is drawn before the row's record is read. It is no act
 * of the workspace, so a row whose workspace is only read carries it
 * too, and a press the host does not keep says the trust's own sentence.
 */

import type { ArrivalTrustRecord } from '@openheaders/core/arrival-trust';
import { type HostBridge, setHostBridge } from '@openheaders/core/bridge';
import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import {
  clearIdentitySnapshot,
  refreshIdentitySnapshotFromHostStorage,
  setWorkspaceOrgsProvider,
} from '@openheaders/core/identity';
import { hostStorage, wsKeys } from '@openheaders/core/storage';
import type { ExtensionWorkspace, SyntheticIdentityRecord } from '@openheaders/core/types';
import type { UseWorkspacesApi } from '@openheaders/ui/shared/hooks/readers/useWorkspaces';
import { setCurrentHost } from '@openheaders/ui/shared/host-vocabulary';
import WorkspaceManager from '@openheaders/ui/workbench/components/workspace/WorkspaceManager';
import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { App as AntApp } from 'antd';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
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
} from '../../helpers/said-acts';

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

const STOP_TRUSTING = 'Stop trusting on this device';
const NOT_TRUSTED = 'Not trusted';
const FAILED = 'The choice could not be kept. Try again.';

const HELD: ArrivalTrustRecord = { workspaceHeld: true, heldCollections: [] };
const TRUSTED: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: [] };
const ONE_COLLECTION_HELD: ArrivalTrustRecord = { workspaceHeld: false, heldCollections: ['col00001'] };

let record: SyntheticIdentityRecord;
let workspaces: ExtensionWorkspace[];

function apiOver(listed: ExtensionWorkspace[]): UseWorkspacesApi {
  return {
    workspaces: listed,
    activeWorkspaceId: OWN_WORKSPACE,
    activeWorkspace: listed.find((workspace) => workspace.id === OWN_WORKSPACE) ?? null,
    isReady: true,
    createWorkspace: vi.fn<UseWorkspacesApi['createWorkspace']>(),
    renameWorkspace: vi.fn<UseWorkspacesApi['renameWorkspace']>(),
    updateWorkspace: vi.fn<UseWorkspacesApi['updateWorkspace']>(),
    deleteWorkspace: vi.fn<UseWorkspacesApi['deleteWorkspace']>(),
    duplicateWorkspace: vi.fn<UseWorkspacesApi['duplicateWorkspace']>(),
    setActiveWorkspace: vi.fn<UseWorkspacesApi['setActiveWorkspace']>(),
    moveWorkspace: vi.fn<UseWorkspacesApi['moveWorkspace']>(),
  };
}

/** The host's door as the page meets it: the trust's four channels are answered, every other call stays unanswered. */
function installBridge(answer: () => unknown): ReturnType<typeof vi.fn> {
  const asked = vi.fn((_type: string, _payload: unknown) => answer());
  const bridge: HostBridge = {
    call: async (type, ...args) =>
      (String(type).startsWith('oh.arrivalTrust.')
        ? asked(String(type), args[0])
        : new Promise(() => undefined)) as never,
    broadcast: () => {},
    subscribe: () => () => {},
    presence: () => () => {},
  };
  setHostBridge(bridge);
  return asked;
}

/** The page as drawn, not yet let to read anything. */
function drawPage(): void {
  render(
    <AntApp>
      <WorkspaceManager api={apiOver(workspaces)} activeWorkspaceId={OWN_WORKSPACE} onSwitch={() => undefined} />
    </AntApp>,
  );
}

async function pageRead(): Promise<void> {
  drawPage();
  await act(settled);
}

const row = (workspaceId: string) => within(screen.getByTestId(`workspace-row-${workspaceId}`));
const button = (workspaceId: string): HTMLElement | null => row(workspaceId).queryByLabelText(STOP_TRUSTING);
const mark = (workspaceId: string): string | null =>
  screen.queryByTestId(`workspace-not-trusted-${workspaceId}`)?.textContent ?? null;

function pressStopTrusting(workspaceId: string): void {
  const drawn = button(workspaceId);
  if (drawn === null) throw new Error(`row ${workspaceId} offers no take-back`);
  fireEvent.click(drawn);
}

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  setCurrentHost('extension');
  installBridge(() => ({ success: true }));
  registerCapability('leaveWorkspace', () => Promise.resolve({ ok: true }));
  record = await seedBrowserJoinedToTheTeam();
  setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));
  workspaces = [
    { ...workspaceOf(OWN_WORKSPACE, record.org.id), name: 'My own' },
    { ...workspaceOf(TEAM_WORKSPACE, TEAM_ORG.id), name: "The team's" },
  ];
  await theWorkerKeeps(A_READERS);
  await refreshIdentitySnapshotFromHostStorage();
});

afterEach(() => {
  cleanup();
  unregisterCapability('leaveWorkspace');
  clearIdentitySnapshot();
});

describe("a workspace's trust taken back", () => {
  it('a held workspace’s row says "Not trusted" and carries no button; a trusted one carries the button and no mark', async () => {
    await hostStorage.set(wsKeys(TEAM_WORKSPACE).arrivalTrust, HELD);
    await pageRead();

    expect(mark(TEAM_WORKSPACE)).toBe(NOT_TRUSTED);
    expect(button(TEAM_WORKSPACE)).toBeNull();
    expect(mark(OWN_WORKSPACE)).toBeNull();
    expect(button(OWN_WORKSPACE)).not.toBeNull();
  });

  it('says it in the warning tone, in the shape of the row’s other word', async () => {
    await hostStorage.set(wsKeys(OWN_WORKSPACE).arrivalTrust, HELD);
    await pageRead();

    const said = screen.getByTestId(`workspace-not-trusted-${OWN_WORKSPACE}`);
    const active = row(OWN_WORKSPACE).getByText('Active');
    expect(said.style.color).not.toBe('');
    expect(said.style.color).not.toBe(active.style.color);
    expect(said.style.borderColor).toBe(said.style.color);
    expect(said.style.padding).toBe(active.style.padding);
    expect(said.style.fontSize).toBe(active.style.fontSize);
  });

  it('draws neither before the row’s record is read', async () => {
    await hostStorage.set(wsKeys(TEAM_WORKSPACE).arrivalTrust, HELD);
    drawPage();

    expect(mark(TEAM_WORKSPACE)).toBeNull();
    expect(button(TEAM_WORKSPACE)).toBeNull();
    expect(button(OWN_WORKSPACE)).toBeNull();

    await act(settled);
    expect(mark(TEAM_WORKSPACE)).toBe(NOT_TRUSTED);
    expect(button(OWN_WORKSPACE)).not.toBeNull();
  });

  it('a workspace of which one collection alone is held is not marked, and keeps the button', async () => {
    await hostStorage.set(wsKeys(OWN_WORKSPACE).arrivalTrust, ONE_COLLECTION_HELD);
    await pageRead();

    expect(mark(OWN_WORKSPACE)).toBeNull();
    expect(button(OWN_WORKSPACE)).not.toBeNull();
  });

  it('a row whose workspace is only read carries the button', async () => {
    await pageRead();

    expect(button(TEAM_WORKSPACE)).not.toBeNull();
  });

  it("asks the host to hold that row's workspace, not the active one, once and with no question first", async () => {
    const asked = installBridge(() => ({ success: true }));
    await pageRead();

    pressStopTrusting(TEAM_WORKSPACE);
    await waitFor(() => expect(asked).toHaveBeenCalledTimes(1));

    expect(asked.mock.calls[0]).toEqual(['oh.arrivalTrust.holdWorkspace', { workspaceId: TEAM_WORKSPACE }]);
    await act(settled);
    expect(asked).toHaveBeenCalledTimes(1);
    expect(document.body.querySelector('.ant-modal')).toBeNull();
    expect(screen.queryByText(FAILED)).toBeNull();
  });

  it('once the host keeps the hold the row is marked and its button is gone; trusted again, the button is back', async () => {
    installBridge(() => {
      void hostStorage.set(wsKeys(TEAM_WORKSPACE).arrivalTrust, HELD);
      return { success: true };
    });
    await pageRead();

    pressStopTrusting(TEAM_WORKSPACE);
    await waitFor(() => expect(mark(TEAM_WORKSPACE)).toBe(NOT_TRUSTED));
    expect(button(TEAM_WORKSPACE)).toBeNull();
    expect(mark(OWN_WORKSPACE)).toBeNull();
    expect(button(OWN_WORKSPACE)).not.toBeNull();

    await act(async () => hostStorage.set(wsKeys(TEAM_WORKSPACE).arrivalTrust, TRUSTED));
    await waitFor(() => expect(mark(TEAM_WORKSPACE)).toBeNull());
    expect(button(TEAM_WORKSPACE)).not.toBeNull();
  });

  it("says the trust's own sentence, never the host's words, where the host refuses, and the row stays as it was", async () => {
    installBridge(() => ({ success: false, error: 'this host keeps no trust at arrival' }));
    await pageRead();

    pressStopTrusting(TEAM_WORKSPACE);

    expect(await screen.findByText(FAILED)).toBeTruthy();
    expect(screen.queryByText(/keeps no trust/)).toBeNull();
    expect(mark(TEAM_WORKSPACE)).toBeNull();
    expect(button(TEAM_WORKSPACE)).not.toBeNull();
  });

  it('says the same sentence where the call throws', async () => {
    installBridge(() => {
      throw new Error('no route');
    });
    await pageRead();

    pressStopTrusting(OWN_WORKSPACE);

    expect(await screen.findByText(FAILED)).toBeTruthy();
  });
});
