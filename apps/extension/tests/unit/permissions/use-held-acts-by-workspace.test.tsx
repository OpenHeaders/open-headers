/**
 * useHeldActsByWorkspace — the acts held on each of several workspaces,
 * on a mounted surface.
 *
 * Pins:
 *   - on a page in a realm of its own nothing is held until the page's
 *     workspace list is read, then each workspace answers for itself;
 *   - the reader follows the worker's write of the kept word;
 *   - it hands back the same object, and draws nothing again, until an
 *     answer changes;
 *   - a surface that hands in another list is answered for that list,
 *     and one that draws again with the same list gets the same object.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { clearIdentitySnapshot, type WorkspaceAct } from '@openheaders/core/identity';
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
import type { HeldActsByWorkspace } from '@openheaders/ui/shared/permissions/held-acts-by-workspace';
import { useHeldActsByWorkspace } from '@openheaders/ui/shared/permissions/useHeldActsByWorkspace';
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
let handed: HeldActsByWorkspace[];

const ASKED: readonly WorkspaceAct[] = ['workspace:read', 'rule:update', 'rule:create'];
const BOTH: readonly string[] = [TEAM_WORKSPACE, OWN_WORKSPACE];
const THE_TEAMS_ALONE: readonly string[] = [TEAM_WORKSPACE];

/** A surface: it reads once and draws, for the team's workspace and the device's own, the acts asked that are held. */
const Surface: FC<{ workspaceIds: readonly string[] }> = ({ workspaceIds }) => {
  const held = useHeldActsByWorkspace(workspaceIds);
  handed.push(held);
  const heldOn = (workspaceId: string): string => ASKED.filter(held.of(workspaceId).holds).join(' ');
  return (
    <>
      <span data-testid="team">{heldOn(TEAM_WORKSPACE)}</span>
      <span data-testid="own">{heldOn(OWN_WORKSPACE)}</span>
    </>
  );
};

const onTheTeams = (): string => screen.getByTestId('team').textContent ?? '';
const onItsOwn = (): string => screen.getByTestId('own').textContent ?? '';

function theListArrives(): void {
  const payload = workspaceListBroadcast(
    [workspaceOf(TEAM_WORKSPACE, TEAM_ORG.id), workspaceOf(OWN_WORKSPACE, record.org.id)],
    TEAM_WORKSPACE,
  );
  for (const handler of subscribers.get('syncBroadcast') ?? []) handler(payload);
}

async function reached(): Promise<void> {
  await act(settled);
}

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  disposeActiveExtensionWorkspaceSyncMirror();
  subscribers.clear();
  handed = [];
  record = await seedBrowserJoinedToTheTeam();
  await theWorkerKeeps(A_READERS);
  registerCapability('pageIdentityRealm', () => true);
});

afterEach(() => {
  cleanup();
  unregisterCapability('pageIdentityRealm');
  clearIdentitySnapshot();
});

describe('on a page in a realm of its own', () => {
  it("holds nothing until the page's workspace list is read, then each workspace answers for itself", async () => {
    render(<Surface workspaceIds={BOTH} />);
    await reached();
    expect(onTheTeams()).toBe('');
    expect(onItsOwn()).toBe('');

    act(theListArrives);

    await waitFor(() => expect(onTheTeams()).toBe('workspace:read'));
    expect(onItsOwn()).toBe(ASKED.join(' '));
  });

  it("follows the worker's write of the kept word", async () => {
    render(<Surface workspaceIds={BOTH} />);
    act(theListArrives);
    await waitFor(() => expect(onTheTeams()).toBe('workspace:read'));

    await act(() => theWorkerKeeps(A_RULE_EDITORS));

    await waitFor(() => expect(onTheTeams()).toBe('workspace:read rule:update'));
    expect(onItsOwn()).toBe(ASKED.join(' '));
  });

  it('hands back the same object and draws nothing again until an answer changes', async () => {
    render(<Surface workspaceIds={BOTH} />);
    act(theListArrives);
    await waitFor(() => expect(onTheTeams()).toBe('workspace:read'));
    await reached();
    const before = handed.length;
    const answers = handed.at(-1);

    await act(() => hostStorage.set(OH.syntheticIdentity, { ...record, org: { ...record.org, name: 'Work browser' } }));
    await reached();

    expect(handed.length - before).toBe(0);

    await act(() => theWorkerKeeps(A_RULE_EDITORS));
    await waitFor(() => expect(onTheTeams()).toBe('workspace:read rule:update'));

    expect(handed.length - before).toBe(1);
    expect(handed.at(-1)).not.toBe(answers);
  });

  it('hands back the same object when the surface draws again with the same list', async () => {
    const { rerender } = render(<Surface workspaceIds={BOTH} />);
    act(theListArrives);
    await waitFor(() => expect(onTheTeams()).toBe('workspace:read'));
    const answers = handed.at(-1);

    rerender(<Surface workspaceIds={BOTH} />);

    expect(handed.at(-1)).toBe(answers);
  });

  it('answers for another list when the surface hands one in', async () => {
    const { rerender } = render(<Surface workspaceIds={BOTH} />);
    act(theListArrives);
    await waitFor(() => expect(onItsOwn()).toBe(ASKED.join(' ')));

    rerender(<Surface workspaceIds={THE_TEAMS_ALONE} />);

    await waitFor(() => expect(onItsOwn()).toBe(''));
    expect(onTheTeams()).toBe('workspace:read');
  });
});
