/**
 * A joiner keeps what a backend's server says the person may do (the
 * Permissions plan, section 2), through the sync plane's own router: a
 * frame delivered on a wire is kept by that wire's record id, a WELCOME
 * that does not say the server tells acts clears it, and a closed wire
 * keeps it.
 *
 * The initiator is stubbed to capture what each wire hands it; the
 * connection manager, the plane's handlers, the slot and its writers run
 * for real over a fake socket and a host-storage fake.
 */

import {
  __clearBackendsForTests,
  refreshBackendsFromHostStorage,
  setBackendRunsMocks,
} from '@openheaders/core/backends';
import { HANDSHAKE_ROLES, SYNC_ACTS_TYPE, type SyncActsWholeMessage } from '@openheaders/core/protocol';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import type { BackendConnection } from '@openheaders/core/types';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

type OnTellsActs = (tells: boolean) => void;

const captured: Array<{ onTellsActs?: OnTellsActs }> = [];

vi.mock('../../../src/sync/client/sync-handshake-initiator', () => ({
  createSyncHandshakeInitiator: (config: { onTellsActs?: OnTellsActs }) => {
    captured.push(config);
    return { refreshFanOut: vi.fn(), reset: vi.fn(), start: vi.fn(), handles: () => false, handle: vi.fn() };
  },
}));

import { connectWebSocket, installBackendConnectionManager } from '../../../src/sync/client/backend-connection-manager';
import { installBackendSyncPlane } from '../../../src/sync/client/backend-sync-plane';
import { createFakeSockets, type FakeSockets, until } from './_fake-socket';
import { createHostStorageFake } from './_host-storage-fake';

const TEAM_SERVER = 'backend-team';
const DESKTOP_APP = 'backend-desktop';
const TEAM_SERVER_URL = 'wss://team.openheaders.io';
const DESKTOP_APP_URL = 'ws://127.0.0.1:8137';

function makeRecord(id: string, url: string): BackendConnection {
  return {
    id,
    label: '',
    url,
    authToken: 'oh_test-token',
    autoConnect: true,
    enabled: true,
    addedAt: '2026-12-01T00:00:00.000Z',
    lastConnectedAt: null,
  };
}

const WHOLE: SyncActsWholeMessage = {
  type: SYNC_ACTS_TYPE,
  whole: true,
  known: ['workspace:read', 'rule:update', 'user:read'],
  server: [],
  lists: [['workspace:read']],
  workspaces: { 'ws-docs': 0 },
};

const KEPT_WHOLE = { known: WHOLE.known, server: [], lists: [['workspace:read']], workspaces: { 'ws-docs': 0 } };

/** What the wire of the n-th record handed its initiator. */
function tellsActsOf(index: number): OnTellsActs {
  const said = captured[index]?.onTellsActs;
  if (!said) throw new Error('the wire handed the initiator no onTellsActs');
  return said;
}

async function expectKept(kept: Record<string, unknown>): Promise<void> {
  await vi.waitFor(async () => expect((await hostStorage.get(OH.backendActs)) ?? {}).toEqual(kept));
}

describe("a wire and what its backend's server says the person may do", () => {
  let sockets: FakeSockets;

  beforeAll(() => {
    installBackendSyncPlane({ role: HANDSHAKE_ROLES.EXTENSION, getAgent: () => '@openheaders/extension@0.0.0' });
  });

  beforeEach(async () => {
    captured.length = 0;
    sockets = createFakeSockets();
    const fake = createHostStorageFake();
    setHostStorage(fake);
    await fake.set(OH.backends, [makeRecord(TEAM_SERVER, TEAM_SERVER_URL), makeRecord(DESKTOP_APP, DESKTOP_APP_URL)]);
    await refreshBackendsFromHostStorage();
    installBackendConnectionManager({
      probeReachable: () => Promise.resolve(true),
      createSocket: sockets.createSocket,
      getReconnectDelayMs: () => 60_000,
      getMaxReconnectDelayMs: () => 60_000,
      getPingIntervalMs: () => 60_000,
    });
    await connectWebSocket();
    await until(() => sockets.opened.length === 2);
    for (const socket of sockets.opened) socket.fireOpen();
  });

  afterEach(async () => {
    // Retire the wires so the next test's reconcile starts clean.
    __clearBackendsForTests();
    await connectWebSocket();
  });

  it("a whole message delivered on a wire is kept under that wire's record id", async () => {
    sockets.at(TEAM_SERVER_URL).deliver(WHOLE);

    await expectKept({ [TEAM_SERVER]: KEPT_WHOLE });
  });

  it("a WELCOME that does not say the server tells acts clears that wire's entry and no other", async () => {
    sockets.at(TEAM_SERVER_URL).deliver(WHOLE);
    sockets.at(DESKTOP_APP_URL).deliver(WHOLE);
    await expectKept({ [TEAM_SERVER]: KEPT_WHOLE, [DESKTOP_APP]: KEPT_WHOLE });

    tellsActsOf(0)(false);

    await expectKept({ [DESKTOP_APP]: KEPT_WHOLE });
  });

  it('a WELCOME that says so leaves the entry for the whole message behind it to replace', async () => {
    sockets.at(TEAM_SERVER_URL).deliver(WHOLE);
    await expectKept({ [TEAM_SERVER]: KEPT_WHOLE });

    tellsActsOf(0)(true);
    sockets.at(TEAM_SERVER_URL).deliver({ ...WHOLE, server: ['user:read'] });

    await expectKept({ [TEAM_SERVER]: { ...KEPT_WHOLE, server: ['user:read'] } });
  });

  it('a closed wire keeps its entry, where its mock place goes with it', async () => {
    sockets.at(TEAM_SERVER_URL).deliver(WHOLE);
    await expectKept({ [TEAM_SERVER]: KEPT_WHOLE });
    await setBackendRunsMocks(TEAM_SERVER, true);

    sockets.at(TEAM_SERVER_URL).close();

    await vi.waitFor(async () => expect(await hostStorage.get(OH.backendMockPlaces)).toEqual({}));
    expect(await hostStorage.get(OH.backendActs)).toEqual({ [TEAM_SERVER]: KEPT_WHOLE });
  });
});
