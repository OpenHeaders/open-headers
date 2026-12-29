/**
 * The host-neutral gRPC reflection route over a fake host seam — what
 * every gRPC host inherits for an ask of the server, the call route's
 * laws where the two share them: the frame's place reaches the seam by
 * explicit backend id with the read workspace as the gate's subject,
 * and the lease's stamp lands on the answer; the pin rules verbatim;
 * uid over draft, a missing uid and a host with no workspace an
 * unasked ask, a throw past the gates `success: false`; the OAuth
 * renewal is the seam's. And where they part: an ask never asks the
 * seam for a script host and hands the exchange no spec and no frame
 * sink.
 */

import type { ExecutedGrpcReflection, GrpcRequest } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  activeWorkspaceId: 'ws-active' as string | null,
  slots: new Map<string, unknown[]>(),
  asks: [] as { request: unknown; options: Record<string, unknown> }[],
  refreshHooks: [] as { workspaceId: string | undefined; transport: unknown }[],
}));

vi.mock('../../../src/workspace/extension-workspace-store', () => ({
  peekActiveWorkspaceId: () => h.activeWorkspaceId,
}));
vi.mock('../../../src/storage', () => ({
  wsKeys: (workspaceId: string) => ({ grpcRequests: `${workspaceId}:grpcRequests` }),
  hostStorage: { getValidatedArray: async (key: string) => h.slots.get(key) ?? [] },
}));
vi.mock('../../../src/live/grpc-exec/reflect', async (importActual) => {
  const actual = await importActual<typeof import('../../../src/live/grpc-exec/reflect')>();
  return {
    ...actual,
    reflectGrpcServer: async (request: unknown, options: Record<string, unknown>): Promise<ExecutedGrpcReflection> => {
      h.asks.push({ request, options });
      return { definition: { version: 'v1', services: [], files: [] }, failure: null, durationMs: 1 };
    },
  };
});
vi.mock('../../../src/live/request-exec/oauth-refresh', () => ({
  buildRefreshOAuthHook: (workspaceId: string | undefined, transport: unknown) => {
    h.refreshHooks.push({ workspaceId, transport });
    return async () => null;
  },
}));

import type { GrpcTransport } from '../../../src/live/grpc-exec/transport';
import type { GrpcRouteHost } from '../../../src/live/grpc-route/host';
import { reflectGrpcServerRoute } from '../../../src/live/grpc-route/reflect-route';
import type { RequestTransport } from '../../../src/live/request-exec/transport';
import { ownTransportLease, type SessionTransportLease } from '../../../src/live/session-route/host';

const OWN: GrpcTransport = { invoke: () => Promise.reject(new Error('the own stack is never dialed here')) };
const REFRESH: RequestTransport = {
  send: async () => {
    throw new Error('the renewal leg is never dialed here');
  },
};
const STAMP = { kind: 'backend' as const, name: 'workbox' };

function grpcRequest(overrides: Partial<GrpcRequest> = {}): GrpcRequest {
  return {
    schemaVersion: 5,
    uid: 'grpc0001',
    path: 'requests/library-grpc0001',
    name: 'Ask',
    url: 'grpc.openheaders.io:443',
    tls: true,
    message: '{}',
    metadata: [],
    ...overrides,
  };
}

function fakeHost(): GrpcRouteHost & {
  leases: { placeBackendId: string | undefined; workspaceId: string }[];
  scriptAsks: number;
  refreshAsks: string[];
} {
  const host = {
    leases: [] as { placeBackendId: string | undefined; workspaceId: string }[],
    scriptAsks: 0,
    refreshAsks: [] as string[],
    transportFor(placeBackendId: string | undefined, workspaceId: string): SessionTransportLease<GrpcTransport> {
      host.leases.push({ placeBackendId, workspaceId });
      return placeBackendId !== undefined ? { transport: OWN, executedOn: () => STAMP } : ownTransportLease(OWN);
    },
    async resolveScriptHost() {
      host.scriptAsks += 1;
      return null;
    },
    refreshTransportFor(workspaceId: string): RequestTransport {
      host.refreshAsks.push(workspaceId);
      return REFRESH;
    },
    emitStreamEvent: () => {},
  };
  return host;
}

beforeEach(() => {
  h.activeWorkspaceId = 'ws-active';
  h.slots.clear();
  h.asks = [];
  h.refreshHooks = [];
});

describe('the gRPC reflection route — the host seam', () => {
  it("leases the host's own stack for a frame naming no place, hands the ask its Stop id and nothing of a call's", async () => {
    const host = fakeHost();
    const result = await reflectGrpcServerRoute({ draft: grpcRequest(), sendId: 's-1' }, host);
    expect(result.success).toBe(true);
    expect(result.reflection?.executedOn).toBeUndefined();
    expect(host.leases).toEqual([{ placeBackendId: undefined, workspaceId: 'ws-active' }]);
    expect(h.asks[0].options.transport).toBe(OWN);
    expect(h.asks[0].options.sendId).toBe('s-1');
    expect(Object.keys(h.asks[0].options).sort()).toEqual([
      'environmentId',
      'refreshOAuth',
      'sendId',
      'transport',
      'workspaceId',
    ]);
    // An ask runs no script: the seam is never asked for a script host.
    expect(host.scriptAsks).toBe(0);
  });

  it('hands the frame’s explicit place to the seam with the read workspace, and stamps who answered', async () => {
    const host = fakeHost();
    const own = await reflectGrpcServerRoute({ draft: grpcRequest(), executionPlace: { backendId: 'srv-1' } }, host);
    expect(own.reflection?.executedOn).toEqual(STAMP);
    await reflectGrpcServerRoute(
      { draft: grpcRequest(), executionPlace: { backendId: 'srv-1' }, workspaceId: 'ws-other' },
      host,
    );
    expect(host.leases).toEqual([
      { placeBackendId: 'srv-1', workspaceId: 'ws-active' },
      { placeBackendId: 'srv-1', workspaceId: 'ws-other' },
    ]);
  });

  it("renews OAuth through the seam's transport, keyed by the read workspace", async () => {
    const host = fakeHost();
    await reflectGrpcServerRoute({ draft: grpcRequest() }, host);
    await reflectGrpcServerRoute({ draft: grpcRequest(), workspaceId: 'ws-peer' }, host);
    expect(host.refreshAsks).toEqual(['ws-active', 'ws-peer']);
    expect(h.refreshHooks).toEqual([
      { workspaceId: undefined, transport: REFRESH },
      { workspaceId: 'ws-peer', transport: REFRESH },
    ]);
  });
});

describe('the gRPC reflection route — the pin rules and the load', () => {
  it('runs unpinned on the active workspace, pinned on a foreign one and on an explicit No-environment', async () => {
    const host = fakeHost();
    await reflectGrpcServerRoute({ draft: grpcRequest() }, host);
    await reflectGrpcServerRoute({ draft: grpcRequest(), workspaceId: 'ws-peer', environmentId: 'env-1' }, host);
    await reflectGrpcServerRoute({ draft: grpcRequest(), environmentId: null }, host);
    expect(h.asks.map((r) => [r.options.workspaceId, r.options.environmentId])).toEqual([
      [null, undefined],
      ['ws-peer', 'env-1'],
      ['ws-active', null],
    ]);
  });

  it('loads the stored entity by uid over a draft; a missing uid and a host with no workspace are unasked asks', async () => {
    const host = fakeHost();
    const stored = grpcRequest({ name: 'Stored' });
    h.slots.set('ws-active:grpcRequests', [stored]);
    await reflectGrpcServerRoute({ grpcRequestUid: 'grpc0001', draft: grpcRequest() }, host);
    expect(h.asks[0].request).toBe(stored);
    expect(await reflectGrpcServerRoute({ grpcRequestUid: 'grpc-none' }, host)).toEqual({
      success: true,
      reflection: {
        definition: null,
        failure: { kind: 'failed', message: 'gRPC request grpc-none not found' },
        durationMs: 0,
      },
    });
    h.activeWorkspaceId = null;
    expect(await reflectGrpcServerRoute({ draft: grpcRequest() }, host)).toMatchObject({
      success: true,
      reflection: { failure: { kind: 'failed', message: 'No active workspace' } },
    });
    expect(h.asks).toHaveLength(1);
  });

  it('answers success: false with no request and on a throw past the gates', async () => {
    const host = fakeHost();
    expect(await reflectGrpcServerRoute({}, host)).toEqual({
      success: false,
      error: 'No gRPC request or draft provided',
    });
    const throwing: GrpcRouteHost = {
      ...host,
      transportFor: () => {
        throw new Error('no lease');
      },
    };
    expect(await reflectGrpcServerRoute({ draft: grpcRequest() }, throwing)).toEqual({
      success: false,
      error: 'no lease',
    });
  });
});
