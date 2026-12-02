import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { applyBackendActsMessage, clearBackendActs } from '../../src/backends';
import {
  clearIdentitySnapshot,
  ensureSyntheticIdentity,
  getIdentitySnapshot,
  hasAct,
  recordJoinedOrg,
  refreshIdentitySnapshotFromHostStorage,
  setWorkspaceOrgsProvider,
} from '../../src/identity';
import { subscribeIdentitySnapshot } from '../../src/identity/registry';
import { SYNC_ACTS_TYPE, type SyncActsChangeMessage, type SyncActsWholeMessage } from '../../src/protocol/acts';
import { hostStorage, setHostStorage } from '../../src/storage/host-storage';
import { OH } from '../../src/storage/keys';
import type { Org } from '../../src/types';
import { createHostStorageFake } from '../identity/_host-storage-fake';

const BACKEND_A = '01900000-0000-7000-8000-0000000000aa';
const BACKEND_B = '01900000-0000-7000-8000-0000000000bb';

const READS = ['workspace:read'];
const EDITS = ['workspace:read', 'rule:update'];

const WHOLE: SyncActsWholeMessage = {
  type: SYNC_ACTS_TYPE,
  whole: true,
  known: ['workspace:read', 'rule:update', 'user:read'],
  server: [],
  lists: [READS],
  workspaces: { 'ws-docs': 0 },
};

const PROMOTED: SyncActsChangeMessage = {
  type: SYNC_ACTS_TYPE,
  whole: false,
  lists: [EDITS],
  workspaces: { 'ws-docs': 0 },
};

const KEPT_WHOLE = { known: WHOLE.known, server: [], lists: [READS], workspaces: { 'ws-docs': 0 } };

describe('what each backend told this host the person may do', () => {
  beforeEach(() => {
    setHostStorage(createHostStorageFake());
  });

  it('keeps a whole message under the backend that sent it', async () => {
    await applyBackendActsMessage(BACKEND_A, WHOLE);

    expect(await hostStorage.get(OH.backendActs)).toEqual({ [BACKEND_A]: KEPT_WHOLE });
  });

  it("folds a change into that backend's entry and leaves the other backend's", async () => {
    await applyBackendActsMessage(BACKEND_A, WHOLE);
    await applyBackendActsMessage(BACKEND_B, WHOLE);

    await applyBackendActsMessage(BACKEND_A, PROMOTED);

    expect(await hostStorage.get(OH.backendActs)).toEqual({
      [BACKEND_A]: { ...KEPT_WHOLE, lists: [EDITS] },
      [BACKEND_B]: KEPT_WHOLE,
    });
  });

  it('writes nothing for a change when no whole message is kept', async () => {
    await applyBackendActsMessage(BACKEND_A, PROMOTED);

    expect(await hostStorage.get(OH.backendActs)).toBeUndefined();
  });

  it('writes nothing for a message that changes nothing', async () => {
    await applyBackendActsMessage(BACKEND_A, WHOLE);
    const before = await hostStorage.get(OH.backendActs);

    await applyBackendActsMessage(BACKEND_A, { ...WHOLE, lists: [[...READS]] });

    expect(await hostStorage.get(OH.backendActs)).toBe(before);
  });

  it('messages sent at once land in the order they were sent', async () => {
    await Promise.all([
      applyBackendActsMessage(BACKEND_A, WHOLE),
      applyBackendActsMessage(BACKEND_A, PROMOTED),
      applyBackendActsMessage(BACKEND_B, WHOLE),
    ]);

    expect(await hostStorage.get(OH.backendActs)).toEqual({
      [BACKEND_A]: { ...KEPT_WHOLE, lists: [EDITS] },
      [BACKEND_B]: KEPT_WHOLE,
    });
  });

  it('a clear drops exactly that backend', async () => {
    await applyBackendActsMessage(BACKEND_A, WHOLE);
    await applyBackendActsMessage(BACKEND_B, WHOLE);

    await clearBackendActs(BACKEND_A);

    expect(await hostStorage.get(OH.backendActs)).toEqual({ [BACKEND_B]: KEPT_WHOLE });
  });

  it('a clear of a backend that holds no entry writes nothing', async () => {
    await applyBackendActsMessage(BACKEND_B, WHOLE);
    const before = await hostStorage.get(OH.backendActs);

    await clearBackendActs(BACKEND_A);

    expect(await hostStorage.get(OH.backendActs)).toBe(before);
  });
});

describe("the host's own record after a back end's word is written", () => {
  const NOW = '2026-12-02T00:00:00.000Z';
  const TEAM_ORG: Org = {
    id: '01900000-0000-7000-8000-0000000000cc',
    name: 'openheaders.io',
    hostKind: 'daemon',
    isPrivate: false,
  };
  const ON_THE_TEAMS = { workspaceId: 'ws-docs' };
  const NOT_HELD = { allow: false, reason: 'insufficient-workspace-role' };

  let mirrorsInstalled: number;
  let stopCounting: () => void;

  beforeEach(async () => {
    clearIdentitySnapshot();
    setHostStorage(createHostStorageFake());
    await ensureSyntheticIdentity({ hostKind: 'browser', now: NOW });
    await hostStorage.set(OH.backends, [
      {
        id: BACKEND_A,
        label: '',
        url: 'wss://team.openheaders.io',
        authToken: '',
        autoConnect: true,
        enabled: true,
        addedAt: NOW,
        lastConnectedAt: null,
      },
    ]);
    await recordJoinedOrg(TEAM_ORG, BACKEND_A);
    setWorkspaceOrgsProvider(() => new Map([['ws-docs', TEAM_ORG.id]]));
    await refreshIdentitySnapshotFromHostStorage();
    mirrorsInstalled = 0;
    stopCounting = subscribeIdentitySnapshot(() => {
      mirrorsInstalled++;
    });
  });

  afterEach(() => {
    stopCounting();
    clearIdentitySnapshot();
  });

  it('follows a whole message at once, with no refresh asked by the caller', async () => {
    expect(hasAct(getIdentitySnapshot(), 'rule:update', ON_THE_TEAMS)).toEqual({ allow: true });

    await applyBackendActsMessage(BACKEND_A, WHOLE);

    expect(mirrorsInstalled).toBe(1);
    expect(hasAct(getIdentitySnapshot(), 'rule:update', ON_THE_TEAMS)).toEqual(NOT_HELD);
    expect(hasAct(getIdentitySnapshot(), 'workspace:read', ON_THE_TEAMS)).toEqual({ allow: true });
  });

  it('follows a change', async () => {
    await applyBackendActsMessage(BACKEND_A, WHOLE);

    await applyBackendActsMessage(BACKEND_A, PROMOTED);

    expect(mirrorsInstalled).toBe(2);
    expect(hasAct(getIdentitySnapshot(), 'rule:update', ON_THE_TEAMS)).toEqual({ allow: true });
  });

  it('follows a clear back to every act', async () => {
    await applyBackendActsMessage(BACKEND_A, WHOLE);

    await clearBackendActs(BACKEND_A);

    expect(mirrorsInstalled).toBe(2);
    expect(hasAct(getIdentitySnapshot(), 'rule:update', ON_THE_TEAMS)).toEqual({ allow: true });
  });

  it('is left as it stands by a message that changes nothing', async () => {
    await applyBackendActsMessage(BACKEND_A, WHOLE);
    const stood = getIdentitySnapshot();

    await applyBackendActsMessage(BACKEND_A, { ...WHOLE, lists: [[...READS]] });
    await applyBackendActsMessage(BACKEND_B, PROMOTED);
    await clearBackendActs(BACKEND_B);

    expect(mirrorsInstalled).toBe(1);
    expect(getIdentitySnapshot()).toBe(stood);
  });
});
