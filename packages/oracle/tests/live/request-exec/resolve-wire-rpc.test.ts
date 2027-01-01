/**
 * The `resolveRequestWire` route's load — a uid names a request of the
 * workspace the frame resolves in (the one it states, else this host's
 * active one), never whichever the Active-bound mirror holds; the
 * resolve is pinned the way a send's is.
 */

import type { Request } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  activeWorkspaceId: 'ws-active' as string | null,
  requestsOf: new Map<string, Request[]>(),
  activeMirror: [] as Request[],
  resolves: [] as { request: Request; options: Record<string, unknown> }[],
}));

vi.mock('../../../src/workspace/extension-workspace-store', () => ({
  getActiveWorkspaceId: () => {
    if (h.activeWorkspaceId === null) throw new Error('WorkspaceStore: read before bootstrap');
    return h.activeWorkspaceId;
  },
  peekActiveWorkspaceId: () => h.activeWorkspaceId,
}));
vi.mock('../../../src/entity/request-store', () => ({
  getRequest: (uid: string) => h.activeMirror.find((r) => r.uid === uid) ?? null,
  getRequestInWorkspace: (uid: string, workspaceId: string) =>
    h.requestsOf.get(workspaceId)?.find((r) => r.uid === uid) ?? null,
}));
vi.mock('../../../src/live/request-exec/resolve-request', () => ({
  resolveRequest: async (request: Request, options: Record<string, unknown>) => {
    h.resolves.push({ request, options });
    return {
      resolved: { method: request.method, url: request.url, headers: [], body: null },
      secretManagerReferencesKept: [],
    };
  },
}));

import { handleResolveRequestWireRpc } from '../../../src/live/request-exec/resolve-wire-rpc';

const OF_ACTIVE: Request = {
  schemaVersion: 5,
  uid: 'req0001',
  path: 'requests/items-req0001',
  name: 'Items',
  method: 'GET',
  url: 'https://api.openheaders.io/items',
  headers: [],
  params: [],
  auth: { type: 'none' },
  body: { type: 'none' },
};
const OF_PEER: Request = { ...OF_ACTIVE, uid: 'reqpeer1', url: 'https://peer.openheaders.io/items' };

beforeEach(() => {
  h.activeWorkspaceId = 'ws-active';
  h.requestsOf = new Map([
    ['ws-active', [OF_ACTIVE]],
    ['ws-peer', [OF_PEER]],
  ]);
  h.activeMirror = [OF_ACTIVE];
  h.resolves = [];
});

describe('the resolveRequestWire route — a request named by its uid', () => {
  it('is read in the active workspace when the frame names none, and resolves unpinned', async () => {
    const result = await handleResolveRequestWireRpc({ requestUid: 'req0001' });
    expect(result.wire?.url).toBe('https://api.openheaders.io/items');
    expect(h.resolves).toEqual([{ request: OF_ACTIVE, options: { resolveSecretManager: false } }]);
  });

  it('is read in the workspace the frame names, and resolves pinned to it', async () => {
    const result = await handleResolveRequestWireRpc({ requestUid: 'reqpeer1', workspaceId: 'ws-peer' });
    expect(result.wire?.url).toBe('https://peer.openheaders.io/items');
    expect(h.resolves).toEqual([
      { request: OF_PEER, options: { workspaceId: 'ws-peer', resolveSecretManager: false } },
    ]);
  });

  it("is not found under another workspace's name — the active workspace's request is never resolved there", async () => {
    const result = await handleResolveRequestWireRpc({ requestUid: 'req0001', workspaceId: 'ws-peer' });
    expect(result).toEqual({ success: false, error: 'Request req0001 not found' });
    expect(h.resolves).toEqual([]);
  });

  it('is not found in a mirror still holding the workspace before a switch', async () => {
    h.activeWorkspaceId = 'ws-next';
    const result = await handleResolveRequestWireRpc({ requestUid: 'req0001' });
    expect(result).toEqual({ success: false, error: 'Request req0001 not found' });
    expect(h.resolves).toEqual([]);
  });

  it('a draft resolves as it did — no uid, no load', async () => {
    const result = await handleResolveRequestWireRpc({ draft: OF_PEER });
    expect(result.wire?.url).toBe('https://peer.openheaders.io/items');
    expect(h.resolves).toEqual([{ request: OF_PEER, options: { resolveSecretManager: false } }]);
  });
});
