/**
 * The workbench page's gRPC invoke host — the bridge decorator that
 * answers a gRPC request's two exchanges IN the page realm: its call
 * (`executeGrpcRequest`) and its ask of the server for its own
 * definition (`reflectGrpcServer`). Both run their host-neutral spine
 * here over the editor's published scope and the delegating transport
 * toward the place the frame names; the spines and the transport are
 * stubbed so the suite pins the wiring alone.
 *
 * Pins that an ask gets what a call gets from this realm — the scope's
 * injected halves, the workspace, the transport toward the named
 * place, the Stop id, the answering host's stamp — and none of what is
 * a call's alone (a spec, a script host, a frame sink, the page's
 * script scope); that both answer the same honest sentences when the
 * realm cannot run them (no draft, no place, no editor scope, no
 * workspace); and that every other channel still reaches the bridge
 * underneath.
 */

import type { HostBridge } from '@openheaders/core/bridge';
import type { ExecutedGrpcReflection, ExecutedGrpcSnapshot, GrpcRequest } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  baseCalls: [] as unknown[][],
  installed: null as unknown,
  factory: null as unknown,
  transports: [] as { wire: unknown; workspaceId: string }[],
  asks: [] as { draft: unknown; options: Record<string, unknown> }[],
  invokes: [] as { draft: unknown; options: Record<string, unknown> }[],
  pageScriptScopes: [] as unknown[],
  leafHeld: async () => false,
}));

const STAMP = { kind: 'backend' as const, name: 'workbox' };
const TRANSPORT = { invoke: async () => Promise.reject(new Error('never dialed')), executedOn: () => STAMP };

vi.mock('@openheaders/core/bridge', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/core/bridge')>()),
  getHostBridge: () => ({
    call: async (...args: unknown[]) => {
      h.baseCalls.push(args);
      return { from: 'base' };
    },
    broadcast: () => {},
    subscribe: () => () => {},
    presence: {},
  }),
  setHostBridge: (bridge: unknown) => {
    h.installed = bridge;
  },
}));
vi.mock('@/host/delegated-grpc-wire', () => ({
  pageDelegatedGrpcWireFor: (backendId: string) => ({ toward: backendId }),
}));
vi.mock('@/host/page-script-host', () => ({
  getPageScriptHost: () => null,
  setPageScriptScope: (scope: unknown) => {
    h.pageScriptScopes.push(scope);
  },
}));
vi.mock('@openheaders/ui/workbench/components/grpc-request-editor/grpc-page-invoke', () => ({
  getGrpcPageInvokeFactory: () => h.factory,
}));
vi.mock('@openheaders/oracle/live/request-exec/leaf-hold', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/oracle/live/request-exec/leaf-hold')>()),
  readLeafHeld: h.leafHeld,
}));
vi.mock('@openheaders/oracle/live/grpc-exec/delegating-grpc-transport', () => ({
  createDelegatingGrpcTransport: (options: { wire: unknown; workspaceId: string }) => {
    h.transports.push(options);
    return TRANSPORT;
  },
}));
vi.mock('@openheaders/oracle/live/grpc-exec/reflect', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/oracle/live/grpc-exec/reflect')>()),
  reflectGrpcServer: async (draft: unknown, options: Record<string, unknown>): Promise<ExecutedGrpcReflection> => {
    h.asks.push({ draft, options });
    return { definition: { version: 'v1', services: [], files: [] }, failure: null, durationMs: 1 };
  },
}));
vi.mock('@openheaders/oracle/live/grpc-exec/execute', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/oracle/live/grpc-exec/execute')>();
  return {
    ...actual,
    executeGrpcInvoke: async (draft: unknown, options: Record<string, unknown>): Promise<ExecutedGrpcSnapshot> => {
      h.invokes.push({ draft, options });
      return { ...actual.errorGrpcSnapshot('stub'), error: null };
    },
  };
});

import '@/host/install-grpc-invoke-host';

const bridge = h.installed as HostBridge;

const DRAFT: GrpcRequest = {
  schemaVersion: 5,
  uid: 'grpc0001',
  path: 'requests/library-grpc0001',
  name: 'Ask',
  url: 'grpc.openheaders.io:443',
  tls: true,
  message: '{}',
  metadata: [],
};

/** The editor's scope as its factory hands it — every half a marker the suite can follow. */
const SCOPE = {
  resolve: () => '',
  prepare: () => null,
  takeWorkspaceVariable: () => {},
  referencesSecret: () => false,
  totp: { tracker: () => null, refusal: async () => null, record: () => {} },
  authChain: [],
  scriptChain: [],
  settingsChain: [],
  scripts: { of: 'this invoke' },
  workspaceId: 'ws-page' as string | null,
  spec: { uid: 'spec0001' },
};

const PLACE = { backendId: 'desk-1' };
const NO_PLACE = 'No connected place can open this call. Connect the desktop app or the workspace server.';

beforeEach(() => {
  h.baseCalls = [];
  h.transports = [];
  h.asks = [];
  h.invokes = [];
  h.pageScriptScopes = [];
  h.factory = async (draft: unknown, leafHeld: unknown) => {
    expect(draft).toBe(DRAFT);
    expect(leafHeld).toBe(h.leafHeld);
    return SCOPE;
  };
});

describe('the page gRPC host — an ask of the server', () => {
  it("runs the ask here over the editor's scope and the transport toward the named place, and stamps who answered", async () => {
    const result = await bridge.call('reflectGrpcServer', { draft: DRAFT, sendId: 'ask-1', executionPlace: PLACE });
    expect(result).toEqual({
      success: true,
      reflection: {
        definition: { version: 'v1', services: [], files: [] },
        failure: null,
        durationMs: 1,
        executedOn: STAMP,
      },
    });
    expect(h.transports).toEqual([{ wire: { toward: 'desk-1' }, workspaceId: 'ws-page' }]);
    const { draft, options } = h.asks[0];
    expect(draft).toBe(DRAFT);
    expect(options).toMatchObject({
      workspaceId: 'ws-page',
      environmentId: undefined,
      transport: TRANSPORT,
      sendId: 'ask-1',
      resolution: SCOPE.resolve,
      prepareResolution: SCOPE.prepare,
      referencesSecret: SCOPE.referencesSecret,
      totp: SCOPE.totp,
      authChain: SCOPE.authChain,
      settingsChain: SCOPE.settingsChain,
    });
    // Nothing that is a call's alone: no spec, no script host, no frame sink, no write half.
    for (const key of ['spec', 'scriptHost', 'emitStreamEvent', 'takeWorkspaceVariable']) {
      expect(options).not.toHaveProperty(key);
    }
    // An ask runs no hook — the page's script scope is not pointed at it.
    expect(h.pageScriptScopes).toEqual([]);
    expect(h.baseCalls).toEqual([]);
  });

  it('answers the honest sentence when this realm cannot ask: no draft, no place, no editor scope, no workspace', async () => {
    expect(await bridge.call('reflectGrpcServer', { grpcRequestUid: 'grpc0001', executionPlace: PLACE })).toEqual({
      success: false,
      error: 'The page-realm invoke host executes drafts only',
    });
    expect(await bridge.call('reflectGrpcServer', { draft: DRAFT })).toEqual({
      success: true,
      reflection: { definition: null, failure: { kind: 'failed', message: NO_PLACE }, durationMs: 0 },
    });
    h.factory = async () => ({ ...SCOPE, workspaceId: null });
    expect(await bridge.call('reflectGrpcServer', { draft: DRAFT, executionPlace: PLACE })).toMatchObject({
      success: true,
      reflection: { failure: { kind: 'failed', message: expect.stringMatching(/^No workspace is active/) } },
    });
    h.factory = null;
    expect(await bridge.call('reflectGrpcServer', { draft: DRAFT, executionPlace: PLACE })).toMatchObject({
      success: true,
      reflection: { failure: { kind: 'failed', message: expect.stringMatching(/^The editor scope is not ready/) } },
    });
    expect(h.asks).toEqual([]);
    expect(h.transports).toEqual([]);
  });

  it('a throw from the scope is success: false', async () => {
    h.factory = async () => {
      throw new Error('no scope');
    };
    expect(await bridge.call('reflectGrpcServer', { draft: DRAFT, executionPlace: PLACE })).toEqual({
      success: false,
      error: 'no scope',
    });
  });
});

describe('the page gRPC host — a call, beside it', () => {
  it('runs the call over the same scope and transport, with what is a call’s alone', async () => {
    const result = await bridge.call('executeGrpcRequest', { draft: DRAFT, sendId: 'call-1', executionPlace: PLACE });
    expect(result).toMatchObject({ success: true, snapshot: { error: null, executedOn: STAMP } });
    expect(h.transports).toEqual([{ wire: { toward: 'desk-1' }, workspaceId: 'ws-page' }]);
    expect(h.invokes[0].options).toMatchObject({
      workspaceId: 'ws-page',
      transport: TRANSPORT,
      spec: SCOPE.spec,
      sendId: 'call-1',
      resolution: SCOPE.resolve,
      takeWorkspaceVariable: SCOPE.takeWorkspaceVariable,
      scriptChain: SCOPE.scriptChain,
    });
    expect(h.invokes[0].options.emitStreamEvent).toBeTypeOf('function');
    expect(h.pageScriptScopes).toEqual([SCOPE.scripts]);
    // A frame that carries no kept definition hands the call none.
    expect(h.invokes[0].options).not.toHaveProperty('reflectedFiles');
  });

  it('hands the call the server’s kept definition the frame carries, beside the scope’s spec', async () => {
    const reflectedFiles = [{ name: 'library.proto', descriptorBase64: 'CgA=' }];
    await bridge.call('executeGrpcRequest', { draft: DRAFT, executionPlace: PLACE, reflectedFiles });
    // Which of the two stands is the executor's rule, not this host's.
    expect(h.invokes[0].options).toMatchObject({ spec: SCOPE.spec, reflectedFiles });
  });

  it('answers a call with no place the same sentence, as an error snapshot', async () => {
    expect(await bridge.call('executeGrpcRequest', { draft: DRAFT })).toMatchObject({
      success: true,
      snapshot: { error: NO_PLACE },
    });
    expect(h.invokes).toEqual([]);
  });
});

describe('the page gRPC host — everything else', () => {
  it('hands a channel that is not its own to the bridge underneath', async () => {
    expect(await bridge.call('getActiveWorkspaceId')).toEqual({ from: 'base' });
    expect(h.baseCalls).toEqual([['getActiveWorkspaceId']]);
  });
});
