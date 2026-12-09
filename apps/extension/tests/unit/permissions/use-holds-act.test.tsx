/**
 * useHoldsAct — a reader of one act on one workspace, on a mounted page.
 *
 * Pins:
 *   - on a page in a realm of its own the answer is not known until the
 *     page's workspace list is read, then it is what the workspace's
 *     server said;
 *   - the reader follows the worker's write of the kept word;
 *   - it renders again only when its own answer changes: a replace of
 *     the mirror that leaves the answer as it was costs it nothing;
 *   - while no workspace is shown it answers not known;
 *   - on a page that shares its host's realm it answers from the mirror
 *     as the host keeps it.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { clearIdentitySnapshot, setWorkspaceOrgsProvider, type WorkspaceAct } from '@openheaders/core/identity';
import { hostStorage, OH } from '@openheaders/core/storage';
import type { SyntheticIdentityRecord } from '@openheaders/core/types';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import type { FC } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { subscribers } = vi.hoisted(() => ({
  subscribers: new Map<string, Array<(payload: unknown) => void>>(),
}));

// The page's bridge: the workspace list's first read never answers, so
// the workspace mirror holds a list only once a broadcast carries one.
vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn(() => new Promise(() => undefined)),
    subscribe: vi.fn((type: string, handler: (payload: unknown) => void) => {
      subscribers.set(type, [...(subscribers.get(type) ?? []), handler]);
      return () => {
        subscribers.set(
          type,
          (subscribers.get(type) ?? []).filter((h) => h !== handler),
        );
      };
    }),
    broadcast: vi.fn(),
    presence: vi.fn(),
  },
}));

import { disposeActiveExtensionWorkspaceSyncMirror } from '@openheaders/ui/context';
import { useHoldsAct } from '@openheaders/ui/shared/permissions/useHoldsAct';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import {
  A_READERS,
  A_RULE_EDITORS,
  OWN_WORKSPACE,
  seedBrowserJoinedToTheTeam,
  settled,
  TEAM_ORG,
  TEAM_WORKSPACE,
  theWorkerKeeps,
  workspaceListBroadcast,
  workspaceOf,
} from '../../helpers/said-acts';

let record: SyntheticIdentityRecord;
let renders: number;

/** What a reader draws: its answer, as a control that does would read it. */
const Holds: FC<{ act: WorkspaceAct; workspaceId: string | null }> = ({ act: asked, workspaceId }) => {
  renders += 1;
  return <span>{useHoldsAct(asked, workspaceId)}</span>;
};

function workspaceOrgs(): ReadonlyMap<string, string> {
  return new Map([
    [TEAM_WORKSPACE, TEAM_ORG.id],
    [OWN_WORKSPACE, record.org.id],
  ]);
}

/** The worker's broadcast of the list the page shows: the team's workspace and one of the device's own. */
function theListArrives(): void {
  const payload = workspaceListBroadcast(
    [workspaceOf(TEAM_WORKSPACE, TEAM_ORG.id), workspaceOf(OWN_WORKSPACE, record.org.id)],
    TEAM_WORKSPACE,
  );
  for (const handler of subscribers.get('syncBroadcast') ?? []) handler(payload);
}

/** Let a slot's change or a broadcast, and the fill it may start, reach the mounted reader. */
async function reached(): Promise<void> {
  await act(settled);
}

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  disposeActiveExtensionWorkspaceSyncMirror();
  subscribers.clear();
  renders = 0;
  record = await seedBrowserJoinedToTheTeam();
  await theWorkerKeeps(A_READERS);
});

afterEach(() => {
  cleanup();
  unregisterCapability('pageIdentityRealm');
  clearIdentitySnapshot();
});

describe('on a page in a realm of its own', () => {
  beforeEach(() => {
    registerCapability('pageIdentityRealm', () => true);
  });

  it("is not known until the page's workspace list is read, then says what the workspace's server said", async () => {
    render(<Holds act="rule:update" workspaceId={TEAM_WORKSPACE} />);
    await reached();
    expect(screen.getByText('unknown')).toBeTruthy();

    act(theListArrives);

    await waitFor(() => expect(screen.getByText('not-held')).toBeTruthy());
  });

  it('says held of an act the server said, and of every act where no back end speaks', async () => {
    render(
      <>
        <Holds act="workspace:read" workspaceId={TEAM_WORKSPACE} />
        <Holds act="workspace:delete" workspaceId={OWN_WORKSPACE} />
      </>,
    );
    act(theListArrives);

    await waitFor(() => expect(screen.getAllByText('held')).toHaveLength(2));
  });

  it("follows the worker's write of the kept word", async () => {
    render(<Holds act="rule:update" workspaceId={TEAM_WORKSPACE} />);
    act(theListArrives);
    await waitFor(() => expect(screen.getByText('not-held')).toBeTruthy());

    await act(() => theWorkerKeeps(A_RULE_EDITORS));

    await waitFor(() => expect(screen.getByText('held')).toBeTruthy());
  });

  it('renders again only when its own answer changes', async () => {
    render(<Holds act="rule:update" workspaceId={TEAM_WORKSPACE} />);
    act(theListArrives);
    await waitFor(() => expect(screen.getByText('not-held')).toBeTruthy());
    await reached();
    const before = renders;

    await act(() => hostStorage.set(OH.syntheticIdentity, { ...record, org: { ...record.org, name: 'Work browser' } }));
    await reached();

    expect(renders - before).toBe(0);

    await act(() => theWorkerKeeps(A_RULE_EDITORS));
    await waitFor(() => expect(screen.getByText('held')).toBeTruthy());

    expect(renders - before).toBe(1);
  });

  it('answers not known while no workspace is shown', async () => {
    render(<Holds act="workspace:read" workspaceId={null} />);
    act(theListArrives);
    await reached();

    expect(screen.getByText('unknown')).toBeTruthy();
  });
});

describe("on a page that shares its host's realm", () => {
  it("answers as the device's own where the host handed in no list", async () => {
    render(<Holds act="rule:update" workspaceId={TEAM_WORKSPACE} />);

    await waitFor(() => expect(screen.getByText('held')).toBeTruthy());
  });

  it('answers what the server said where the host handed its list in', async () => {
    setWorkspaceOrgsProvider(workspaceOrgs);

    render(<Holds act="rule:update" workspaceId={TEAM_WORKSPACE} />);

    await waitFor(() => expect(screen.getByText('not-held')).toBeTruthy());
  });
});
