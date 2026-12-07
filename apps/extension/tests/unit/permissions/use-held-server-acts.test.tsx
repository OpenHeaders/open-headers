/**
 * useHeldServerActs — the acts of a server held on every place a
 * workspace can live, on a mounted surface.
 *
 * Pins:
 *   - on a page in a realm of its own nothing is held until the page's
 *     workspace list is read, then the team's server holds what it said
 *     of itself and the device's own place holds every act;
 *   - the reader follows the worker's write of the kept word;
 *   - it hands back the same object, and draws nothing again, until an
 *     answer changes;
 *   - on a page that shares its host's realm it answers from the mirror
 *     as the host keeps it.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import { clearIdentitySnapshot, type ServerAct, setWorkspaceOrgsProvider } from '@openheaders/core/identity';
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
import type { HeldServerActs } from '@openheaders/ui/shared/permissions/held-server-acts';
import { useHeldServerActs } from '@openheaders/ui/shared/permissions/useHeldServerActs';
import { installBackingStorage } from '../../helpers/chrome-storage-backing';
import {
  A_READERS,
  everyFillEnded,
  OWN_WORKSPACE,
  seedBrowserJoinedToTheTeam,
  settled,
  TEAM_ORG,
  TEAM_WORKSPACE,
  theWorkerKeeps,
  workspaceListBroadcast,
  workspaceOf,
  workspaceOrgsOf,
} from '../../helpers/said-acts';

let record: SyntheticIdentityRecord;
let handed: HeldServerActs[];

const ASKED: readonly ServerAct[] = ['user:read', 'workspace:create'];

/** A surface: it reads once and draws, for the team's server and the device's own place, the acts asked that are held. */
const Surface: FC = () => {
  const held = useHeldServerActs();
  handed.push(held);
  const heldOn = (orgId: string): string => ASKED.filter((asked) => held.holds(asked, orgId)).join(' ');
  return (
    <>
      <span data-testid="team">{heldOn(TEAM_ORG.id)}</span>
      <span data-testid="own">{heldOn(record.org.id)}</span>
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
  await theWorkerKeeps(A_READERS, ['user:read']);
});

afterEach(async () => {
  cleanup();
  await everyFillEnded();
  unregisterCapability('pageIdentityRealm');
  clearIdentitySnapshot();
});

describe('on a page in a realm of its own', () => {
  beforeEach(() => {
    registerCapability('pageIdentityRealm', () => true);
  });

  it("holds nothing until the page's workspace list is read, then what each place's server said", async () => {
    render(<Surface />);
    await reached();
    expect(onTheTeams()).toBe('');
    expect(onItsOwn()).toBe('');

    act(theListArrives);

    await waitFor(() => expect(onTheTeams()).toBe('user:read'));
    expect(onItsOwn()).toBe(ASKED.join(' '));
  });

  it("follows the worker's write of the kept word", async () => {
    render(<Surface />);
    act(theListArrives);
    await waitFor(() => expect(onTheTeams()).toBe('user:read'));

    await act(() => theWorkerKeeps(A_READERS, ['user:read', 'workspace:create']));

    await waitFor(() => expect(onTheTeams()).toBe('user:read workspace:create'));
  });

  it('hands back the same object and draws nothing again until an answer changes', async () => {
    render(<Surface />);
    act(theListArrives);
    await waitFor(() => expect(onTheTeams()).toBe('user:read'));
    await reached();
    const before = handed.length;
    const answers = handed.at(-1);

    await act(() => hostStorage.set(OH.syntheticIdentity, { ...record, org: { ...record.org, name: 'Work browser' } }));
    await reached();

    expect(handed.length - before).toBe(0);

    await act(() => theWorkerKeeps(A_READERS, []));
    await waitFor(() => expect(onTheTeams()).toBe(''));

    expect(handed.length - before).toBe(1);
    expect(handed.at(-1)).not.toBe(answers);
  });

  it('hands back the same object when the surface draws again for a reason of its own', async () => {
    const { rerender } = render(<Surface />);
    act(theListArrives);
    await waitFor(() => expect(onTheTeams()).toBe('user:read'));
    const answers = handed.at(-1);

    rerender(<Surface />);

    expect(handed.at(-1)).toBe(answers);
  });
});

describe("on a page that shares its host's realm", () => {
  it("answers as the device's own for every place where the host handed in no list", async () => {
    render(<Surface />);

    await waitFor(() => expect(onTheTeams()).toBe(ASKED.join(' ')));
    expect(onItsOwn()).toBe(ASKED.join(' '));
  });

  it('answers what the server said of itself where the host handed its list in', async () => {
    setWorkspaceOrgsProvider(() => workspaceOrgsOf(record));

    render(<Surface />);

    await waitFor(() => expect(onTheTeams()).toBe('user:read'));
    expect(onItsOwn()).toBe(ASKED.join(' '));
  });
});
