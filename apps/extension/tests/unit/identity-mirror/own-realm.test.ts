/**
 * A page in a realm of its own — the two wires the identity feed lays
 * there (`own-realm`), read off what the page's mirror carries.
 *
 * Pins:
 *   - a page that declared no realm of its own hands in nothing, reads
 *     no kept word and asks for no workspace list;
 *   - a list not read yet is not handed in: the mirror carries no entry;
 *   - the list read, it is handed in and the mirror says what the
 *     workspace's server said, a workspace of the device's own Org left
 *     to the device;
 *   - the worker's write of the kept word and a workspace leaving the
 *     list each fill the mirror once more; a broadcast that leaves every
 *     workspace's Org as it was fills nothing;
 *   - the last reader's leaving ends both wires and withdraws the list.
 */

import { registerCapability, unregisterCapability } from '@openheaders/core/capabilities';
import {
  clearIdentitySnapshot,
  getIdentitySnapshot,
  hasAct,
  type IdentitySnapshot,
  refreshIdentitySnapshotFromHostStorage,
} from '@openheaders/core/identity';
import { OH } from '@openheaders/core/storage';
import { afterEach, beforeEach, describe, expect, it, type MockInstance, vi } from 'vitest';

const { subscribers, snapshotCalls } = vi.hoisted(() => ({
  subscribers: new Map<string, Array<(payload: unknown) => void>>(),
  snapshotCalls: { count: 0 },
}));

// The page's bridge: the workspace list's first read never answers, so
// the workspace mirror holds a list only once a broadcast carries one.
vi.mock('@openheaders/core/bridge', async (importActual) => ({
  ...(await importActual<typeof import('@openheaders/core/bridge')>()),
  hostBridge: {
    call: vi.fn(() => {
      snapshotCalls.count += 1;
      return new Promise(() => undefined);
    }),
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

import {
  disposeActiveExtensionWorkspaceSyncMirror,
  getActiveExtensionWorkspaceSyncMirror,
} from '@openheaders/ui/context';
import { subscribePageIdentityMirror } from '@openheaders/ui/shared/identity-mirror/feed';
import { extensionStorage } from '@/host/extension-storage';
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

const ON_THE_TEAMS = { workspaceId: TEAM_WORKSPACE };
const ON_ITS_OWN = { workspaceId: OWN_WORKSPACE };

let homeOrgId: string;
let storageReads: MockInstance<typeof extensionStorage.get>;
let leave: Array<() => void>;

function emit(type: string, payload: unknown): void {
  for (const handler of subscribers.get(type) ?? []) handler(payload);
}

/** The worker's broadcast of the list the page shows: the team's workspace and one of the device's own. */
function theListArrives(activeWorkspaceId: string = TEAM_WORKSPACE): void {
  emit(
    'syncBroadcast',
    workspaceListBroadcast(
      [workspaceOf(TEAM_WORKSPACE, TEAM_ORG.id), workspaceOf(OWN_WORKSPACE, homeOrgId)],
      activeWorkspaceId,
    ),
  );
}

function follow(): void {
  leave.push(subscribePageIdentityMirror(() => undefined));
}

function slotsRead(): string[] {
  return storageReads.mock.calls.map(([spec]) => spec.key);
}

/** How many times the mirror was filled from storage: a fill reads the person's record once. */
function fills(): number {
  return slotsRead().filter((key) => key === OH.syntheticIdentity.key).length;
}

function theMirror(): IdentitySnapshot {
  const snapshot = getIdentitySnapshot();
  if (snapshot === null) throw new Error('the mirror was not filled');
  return snapshot;
}

beforeEach(async () => {
  installBackingStorage();
  clearIdentitySnapshot();
  disposeActiveExtensionWorkspaceSyncMirror();
  subscribers.clear();
  snapshotCalls.count = 0;
  leave = [];
  homeOrgId = (await seedBrowserJoinedToTheTeam()).org.id;
  await theWorkerKeeps(A_READERS);
  storageReads = vi.spyOn(extensionStorage, 'get');
});

afterEach(() => {
  for (const stop of leave) stop();
  storageReads.mockRestore();
  unregisterCapability('pageIdentityRealm');
  clearIdentitySnapshot();
});

describe('a page that declared no realm of its own', () => {
  it('hands in nothing, reads no kept word and asks for no workspace list', async () => {
    follow();
    await settled();
    await theWorkerKeeps(A_RULE_EDITORS);
    await settled();

    expect(fills()).toBe(1);
    expect('saidActsByWorkspaceId' in theMirror()).toBe(false);
    expect(slotsRead()).not.toContain(OH.backendActs.key);
    expect(snapshotCalls.count).toBe(0);
  });
});

describe('a page in a realm of its own', () => {
  beforeEach(() => {
    registerCapability('pageIdentityRealm', () => true);
  });

  it('hands in no list it has not read: the mirror carries no entry', async () => {
    follow();
    await settled();

    expect(fills()).toBe(1);
    expect('saidActsByWorkspaceId' in theMirror()).toBe(false);
    expect(slotsRead()).not.toContain(OH.backendActs.key);
  });

  it("hands the list in once it is read, and the mirror says what the workspace's server said", async () => {
    follow();
    await settled();

    theListArrives();
    await settled();

    expect(fills()).toBe(2);
    expect(hasAct(theMirror(), 'workspace:read', ON_THE_TEAMS).allow).toBe(true);
    expect(hasAct(theMirror(), 'rule:update', ON_THE_TEAMS).allow).toBe(false);
    expect(theMirror().saidActsByWorkspaceId?.has(OWN_WORKSPACE)).toBe(false);
    expect(hasAct(theMirror(), 'rule:update', ON_ITS_OWN).allow).toBe(true);
  });

  it('folds a list already read into the first fill', async () => {
    getActiveExtensionWorkspaceSyncMirror();
    theListArrives();

    follow();
    await settled();

    expect(fills()).toBe(1);
    expect(hasAct(theMirror(), 'rule:update', ON_THE_TEAMS).allow).toBe(false);
  });

  it("fills the mirror once more at the worker's write of the kept word", async () => {
    follow();
    theListArrives();
    await settled();
    const before = fills();

    await theWorkerKeeps(A_RULE_EDITORS);
    await settled();

    expect(fills() - before).toBe(1);
    expect(hasAct(theMirror(), 'rule:update', ON_THE_TEAMS).allow).toBe(true);
  });

  it("fills nothing at a broadcast that leaves every workspace's Org as it was", async () => {
    follow();
    theListArrives();
    await settled();
    const before = fills();

    theListArrives(OWN_WORKSPACE);
    await settled();

    expect(fills() - before).toBe(0);
  });

  it('fills the mirror once more when a workspace leaves the list', async () => {
    follow();
    theListArrives();
    await settled();
    const before = fills();

    emit('workspaceEvicted', { workspaceId: TEAM_WORKSPACE });
    await settled();

    expect(fills() - before).toBe(1);
    expect(theMirror().saidActsByWorkspaceId?.has(TEAM_WORKSPACE)).toBe(false);
  });

  it("ends both wires and withdraws the list at the last reader's leaving", async () => {
    follow();
    theListArrives();
    await settled();
    for (const stop of leave.splice(0)) stop();
    const before = fills();

    await theWorkerKeeps(A_RULE_EDITORS);
    emit('workspaceEvicted', { workspaceId: OWN_WORKSPACE });
    await settled();

    expect(fills() - before).toBe(0);
    const refilled = await refreshIdentitySnapshotFromHostStorage();
    expect(refilled).not.toBeNull();
    expect(refilled !== null && 'saidActsByWorkspaceId' in refilled).toBe(false);
  });
});
