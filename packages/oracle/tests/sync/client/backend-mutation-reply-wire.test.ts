/**
 * A joiner reads its back end's answer to a write it sent, through the
 * sync plane's own router: a refusal delivered on a wire is handed to
 * the refusal sink with that wire's record id, and a yes tells nobody.
 *
 * The initiator is stubbed; the connection manager, the plane's handlers
 * and the receiver run for real over a fake socket and a host-storage
 * fake.
 */

import { __clearBackendsForTests, refreshBackendsFromHostStorage } from '@openheaders/core/backends';
import { HANDSHAKE_ROLES, SYNC_MUTATION_TYPE, type SyncMutationRefusal } from '@openheaders/core/protocol';
import { OH, setHostStorage } from '@openheaders/core/storage';
import type { BackendConnection } from '@openheaders/core/types';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../src/sync/client/sync-handshake-initiator', () => ({
  createSyncHandshakeInitiator: () => ({
    refreshFanOut: vi.fn(),
    reset: vi.fn(),
    start: vi.fn(),
    handles: () => false,
    handle: vi.fn(),
  }),
}));

import { connectWebSocket, installBackendConnectionManager } from '../../../src/sync/client/backend-connection-manager';
import { installBackendSyncPlane } from '../../../src/sync/client/backend-sync-plane';
import { setMutationReplyRefusalSink } from '../../../src/sync/client/mutation-reply-receiver';
import type { RefusedWrites } from '../../../src/sync/refusal/refused-writes';
import { createFakeSockets, type FakeSockets, until } from './_fake-socket';
import { createHostStorageFake } from './_host-storage-fake';

const TEAM_SERVER = 'backend-team';
const DESKTOP_APP = 'backend-desktop';
const TEAM_SERVER_URL = 'wss://team.openheaders.io';
const DESKTOP_APP_URL = 'ws://127.0.0.1:8137';

const REPLY = `${SYNC_MUTATION_TYPE}:response`;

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

const REFUSED: SyncMutationRefusal = {
  ok: false,
  code: 'permission-denied',
  scopeId: 'ws-docs',
  capability: 'workspace.write',
  workspaceId: 'ws-docs',
  reason: 'insufficient-workspace-role',
  mutationIds: ['rule-edit'],
};

describe("a wire and its back end's answer to a write the host sent", () => {
  let sockets: FakeSockets;
  let taken: RefusedWrites[][];

  beforeAll(() => {
    installBackendSyncPlane({ role: HANDSHAKE_ROLES.EXTENSION, getAgent: () => '@openheaders/extension@0.0.0' });
  });

  beforeEach(async () => {
    taken = [];
    setMutationReplyRefusalSink(async (refused) => {
      taken.push([...refused]);
    });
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
    setMutationReplyRefusalSink(null);
    // Retire the wires so the next test's reconcile starts clean.
    __clearBackendsForTests();
    await connectWebSocket();
  });

  it("a refusal delivered on a wire is handed on with that wire's record id", async () => {
    sockets.at(TEAM_SERVER_URL).deliver({ type: REPLY, payload: REFUSED });
    sockets.at(DESKTOP_APP_URL).deliver({ type: REPLY, payload: { ...REFUSED, mutationIds: ['rule-rename'] } });

    await vi.waitFor(() =>
      expect(taken).toEqual([
        [{ scopeId: 'ws-docs', mutationIds: ['rule-edit'], backendId: TEAM_SERVER }],
        [{ scopeId: 'ws-docs', mutationIds: ['rule-rename'], backendId: DESKTOP_APP }],
      ]),
    );
  });

  it('a yes tells nobody, and the refusal behind it is still handed on', async () => {
    sockets.at(TEAM_SERVER_URL).deliver({ type: REPLY, payload: { ok: true } });
    sockets.at(TEAM_SERVER_URL).deliver({ type: REPLY, payload: REFUSED });

    await vi.waitFor(() =>
      expect(taken).toEqual([[{ scopeId: 'ws-docs', mutationIds: ['rule-edit'], backendId: TEAM_SERVER }]]),
    );
  });
});
