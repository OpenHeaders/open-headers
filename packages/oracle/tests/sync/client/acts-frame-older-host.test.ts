/**
 * A host built before any server told acts takes an `oh.sync.acts` frame
 * as nothing (the Permissions plan, section 2 — mixed versions are in
 * the field). Its router holds the three readers that build's sync plane
 * registered, in their order, and no reader of acts: the frame falls out
 * the bottom, nothing is kept, and the frame behind it is still read.
 *
 * The connection manager and the three readers run for real over a fake
 * socket and a host-storage fake.
 */

import { __clearBackendsForTests, refreshBackendsFromHostStorage } from '@openheaders/core/backends';
import { HANDSHAKE_ROLES, SYNC_ACTS_TYPE, type SyncActsWholeMessage } from '@openheaders/core/protocol';
import { hostStorage, OH, setHostStorage } from '@openheaders/core/storage';
import type { BackendConnection } from '@openheaders/core/types';
import { logger } from '@openheaders/core/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  connectWebSocket,
  installBackendConnectionManager,
  registerInboundFrameHandler,
} from '../../../src/sync/client/backend-connection-manager';
import { handleIncomingMutationFrame } from '../../../src/sync/client/mutation-receiver';
import { createSyncHandshakeInitiator } from '../../../src/sync/client/sync-handshake-initiator';
import { handleIncomingWorkspaceRetractFrame } from '../../../src/sync/client/workspace-retraction-receiver';
import { createFakeSockets, type FakeSockets, until } from './_fake-socket';
import { createHostStorageFake } from './_host-storage-fake';

const TEAM_SERVER_URL = 'wss://team.openheaders.io';

const TEAM_SERVER: BackendConnection = {
  id: 'backend-team',
  label: '',
  url: TEAM_SERVER_URL,
  authToken: 'oh_test-token',
  autoConnect: true,
  enabled: true,
  addedAt: '2026-12-01T00:00:00.000Z',
  lastConnectedAt: null,
};

const WHOLE: SyncActsWholeMessage = {
  type: SYNC_ACTS_TYPE,
  whole: true,
  known: ['workspace:read', 'rule:update', 'user:read'],
  server: [],
  lists: [['workspace:read']],
  workspaces: { 'ws-docs': 0 },
};

describe('an acts frame on a host with no reader of acts', () => {
  const cleanups: Array<() => void> = [];
  let sockets: FakeSockets;

  beforeEach(async () => {
    sockets = createFakeSockets();
    const fake = createHostStorageFake();
    setHostStorage(fake);
    await fake.set(OH.backends, [TEAM_SERVER]);
    await refreshBackendsFromHostStorage();
    installBackendConnectionManager({
      probeReachable: () => Promise.resolve(true),
      createSocket: sockets.createSocket,
      getReconnectDelayMs: () => 60_000,
      getMaxReconnectDelayMs: () => 60_000,
      getPingIntervalMs: () => 60_000,
    });
  });

  afterEach(async () => {
    for (const cleanup of cleanups.splice(0)) cleanup();
    vi.restoreAllMocks();
    __clearBackendsForTests();
    await connectWebSocket();
  });

  it('falls out the bottom of the router, keeps nothing, and the frame behind it is still read', async () => {
    const warn = vi.spyOn(logger, 'warn');
    const initiator = createSyncHandshakeInitiator({
      send: () => true,
      role: HANDSHAKE_ROLES.EXTENSION,
      getActiveWorkspaceId: () => 'ws-docs',
      getNodeId: () => 'node-john-doe',
      getAgent: () => '@openheaders/extension@0.0.0',
      readStateVector: async () => ({}),
      applySnapshot: async () => undefined,
      onSynced: async () => undefined,
    });
    const unclaimed: unknown[] = [];
    cleanups.push(
      registerInboundFrameHandler(async (frame) => {
        if (!initiator.handles(frame)) return false;
        await initiator.handle(frame);
        return true;
      }),
      registerInboundFrameHandler(handleIncomingMutationFrame),
      registerInboundFrameHandler(handleIncomingWorkspaceRetractFrame),
      registerInboundFrameHandler((frame) => {
        unclaimed.push(frame);
        return false;
      }),
    );

    await connectWebSocket();
    await until(() => sockets.opened.length === 1);
    const socket = sockets.at(TEAM_SERVER_URL);
    socket.fireOpen();

    socket.deliver(WHOLE);
    socket.deliver({ type: 'pong' });

    await until(() => unclaimed.length === 2);
    expect(unclaimed).toEqual([WHOLE, { type: 'pong' }]);
    expect(await hostStorage.get(OH.backendActs)).toBeUndefined();
    expect(warn.mock.calls.filter(([, message]) => message === 'inbound frame handler threw')).toEqual([]);
  });
});
