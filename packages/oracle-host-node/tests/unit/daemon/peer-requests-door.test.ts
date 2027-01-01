/**
 * The door for other hosts states who asks through it — the peer plane
 * over its OWN handlers (nothing injected), with the three handlers'
 * run legs stood in so the door each was handed can be read: a send, a
 * GraphQL send and a gRPC call from a peer all arrive as another host's,
 * whichever workspace the frame names, name the peer's user as the
 * person they are run for, say whether the peer sits on another
 * device, and carry the peer's own sink.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  doors: [] as { channel: string; door: Record<string, unknown> }[],
}));

vi.mock('@openheaders/core/identity', () => ({
  getIdentitySnapshot: () => null,
  resolveDaemonPeerIdentitySnapshot: async () => ({ kind: 'fake-snapshot' }),
  hasCapability: () => ({ allow: true }),
  hasAct: () => ({ allow: true }),
  emitAuditEntry: () => {},
  listenToPeerSnapshotInputs: () => () => {},
}));
vi.mock('@openheaders/core/storage', () => ({
  hostStorage: { get: async () => ({ 'backend.allowRemotePeerExecute': true }) },
  OH: { settingsUser: 'oh.settingsUser' },
}));
vi.mock('@openheaders/oracle/workspace/extension-workspace-store', () => ({
  getActiveWorkspaceId: () => 'ws-active',
}));
vi.mock('../../../src/daemon/execute-request-rpc', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/daemon/execute-request-rpc')>()),
  handleExecuteRequestRpc: async (_message: unknown, door: Record<string, unknown>) => {
    h.doors.push({ channel: 'executeRequest', door });
    return { success: true };
  },
}));
vi.mock('../../../src/daemon/execute-graphql-request-rpc', () => ({
  handleExecuteGraphqlRequestRpc: async (_message: unknown, door: Record<string, unknown>) => {
    h.doors.push({ channel: 'executeGraphqlRequest', door });
    return { success: true };
  },
}));
vi.mock('../../../src/daemon/execute-grpc-request-rpc', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../src/daemon/execute-grpc-request-rpc')>()),
  handleExecuteGrpcRequestRpc: async (_message: unknown, door: Record<string, unknown>) => {
    h.doors.push({ channel: 'executeGrpcRequest', door });
    return { success: true };
  },
}));

import { createPeerRequestsRpc } from '../../../src/daemon/peer-requests-rpc';

const PEER = { userId: 'user-1' };
const CHANNELS = ['executeRequest', 'executeGraphqlRequest', 'executeGrpcRequest'] as const;
const FRAMES = [
  ['naming no workspace', {}],
  ["naming this host's active workspace", { workspaceId: 'ws-active' }],
  ['naming another workspace', { workspaceId: 'ws-other' }],
] as const;

beforeEach(() => {
  h.doors = [];
});

describe('the door for other hosts', () => {
  describe.each(CHANNELS)('%s', (channel) => {
    it.each(FRAMES)("hands the send on as another host's, %s", async (_name, frame) => {
      const rpc = createPeerRequestsRpc();
      await rpc.dispatch({ type: channel, draft: {}, ...frame }, PEER);
      expect(h.doors).toHaveLength(1);
      expect(h.doors[0].channel).toBe(channel);
      expect(h.doors[0].door.asker).toBe('other-host');
    });

    it.each(FRAMES)("names the peer's user as the person the send is run for, %s", async (_name, frame) => {
      const rpc = createPeerRequestsRpc();
      await rpc.dispatch({ type: channel, draft: {}, ...frame }, PEER);
      expect(h.doors[0].door.actsFor).toBe('user-1');
    });

    it('says a peer off loopback sits on another device, and one on loopback does not', async () => {
      const rpc = createPeerRequestsRpc();
      await rpc.dispatch({ type: channel, draft: {} }, PEER);
      await rpc.dispatch({ type: channel, draft: {} }, { userId: 'user-1', isLoopback: false });
      await rpc.dispatch({ type: channel, draft: {} }, { userId: 'user-1', isLoopback: true });
      expect(h.doors.map(({ door }) => door.offDevice)).toEqual([true, true, false]);
    });

    it("hands on the peer's own sink for the live frames", async () => {
      const rpc = createPeerRequestsRpc();
      await rpc.dispatch({ type: channel, draft: {} }, PEER);
      expect(h.doors[0].door.emitStreamEvent).toBeTypeOf('function');
    });
  });
});
