/**
 * useHeldActs — every act of the shown workspace, on a mounted surface.
 *
 * Pins:
 *   - on a page in a realm of its own nothing is held until the page's
 *     workspace list is read, then it is what the workspace's server said;
 *   - the reader follows the worker's write of the kept word;
 *   - it hands back the same object, and draws nothing again, until an
 *     answer changes: a replace of the mirror that leaves every answer as
 *     it was costs the surface nothing;
 *   - while no workspace is shown nothing is held;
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
import type { HeldActs } from '@openheaders/ui/shared/permissions/held-acts';
import { useHeldActs } from '@openheaders/ui/shared/permissions/useHeldActs';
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
let handed: HeldActs[];

const ASKED: readonly WorkspaceAct[] = ['workspace:read', 'rule:update', 'rule:delete'];

/** A surface: it reads once and draws the acts it asks about that are held. */
const Surface: FC<{ workspaceId: string | null }> = ({ workspaceId }) => {
  const held = useHeldActs(workspaceId);
  handed.push(held);
  return <span data-testid="held">{ASKED.filter((asked) => held.holds(asked)).join(' ')}</span>;
};

const drawn = (): string => screen.getByTestId('held').textContent ?? '';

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

  it("holds nothing until the page's workspace list is read, then what the workspace's server said", async () => {
    render(<Surface workspaceId={TEAM_WORKSPACE} />);
    await reached();
    expect(drawn()).toBe('');

    act(theListArrives);

    await waitFor(() => expect(drawn()).toBe('workspace:read'));
  });

  it('holds every act where no back end speaks', async () => {
    render(<Surface workspaceId={OWN_WORKSPACE} />);
    act(theListArrives);

    await waitFor(() => expect(drawn()).toBe(ASKED.join(' ')));
  });

  it("follows the worker's write of the kept word", async () => {
    render(<Surface workspaceId={TEAM_WORKSPACE} />);
    act(theListArrives);
    await waitFor(() => expect(drawn()).toBe('workspace:read'));

    await act(() => theWorkerKeeps(A_RULE_EDITORS));

    await waitFor(() => expect(drawn()).toBe('workspace:read rule:update'));
  });

  it('hands back the same object and draws nothing again until an answer changes', async () => {
    render(<Surface workspaceId={TEAM_WORKSPACE} />);
    act(theListArrives);
    await waitFor(() => expect(drawn()).toBe('workspace:read'));
    await reached();
    const before = handed.length;
    const answers = handed.at(-1);

    await act(() => hostStorage.set(OH.syntheticIdentity, { ...record, org: { ...record.org, name: 'Work browser' } }));
    await reached();

    expect(handed.length - before).toBe(0);

    await act(() => theWorkerKeeps(A_RULE_EDITORS));
    await waitFor(() => expect(drawn()).toBe('workspace:read rule:update'));

    expect(handed.length - before).toBe(1);
    expect(handed.at(-1)).not.toBe(answers);
  });

  it('hands back the same object when the surface draws again for a reason of its own', async () => {
    const { rerender } = render(<Surface workspaceId={TEAM_WORKSPACE} />);
    act(theListArrives);
    await waitFor(() => expect(drawn()).toBe('workspace:read'));
    const answers = handed.at(-1);

    rerender(<Surface workspaceId={TEAM_WORKSPACE} />);

    expect(handed.at(-1)).toBe(answers);
  });

  it('holds nothing while no workspace is shown', async () => {
    render(<Surface workspaceId={null} />);
    act(theListArrives);
    await reached();

    expect(drawn()).toBe('');
  });
});

describe("on a page that shares its host's realm", () => {
  it("answers as the device's own where the host handed in no list", async () => {
    render(<Surface workspaceId={TEAM_WORKSPACE} />);

    await waitFor(() => expect(drawn()).toBe(ASKED.join(' ')));
  });

  it('answers what the server said where the host handed its list in', async () => {
    setWorkspaceOrgsProvider(
      () =>
        new Map([
          [TEAM_WORKSPACE, TEAM_ORG.id],
          [OWN_WORKSPACE, record.org.id],
        ]),
    );

    render(<Surface workspaceId={TEAM_WORKSPACE} />);

    await waitFor(() => expect(drawn()).toBe('workspace:read'));
  });
});
