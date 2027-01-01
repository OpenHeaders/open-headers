/**
 * The host-neutral request route over a fake host seam — the laws
 * every send host inherits: the frame's place reaches the seam by
 * explicit backend id (absent = the host's own socket) with the read
 * workspace as the gate's subject; the pin rules verbatim (unpinned
 * on the active workspace, pinned on any other one and on an explicit
 * No-environment); a host without an active
 * workspace and no stated one answers an error snapshot; uid over
 * draft, a uid read in the run's own workspace and nowhere else, a
 * missing uid an error snapshot; a GraphQL Query compiles
 * ONCE into the same run; the live frames ride the seam's sink under
 * the caller's send id; the script gate asks the seam only when the
 * chain carries a script, by the read workspace and nothing else (who
 * asked is the seam's own fact, never the route's), and a resolved
 * runner rides the interactive pipeline with the mode stamped; a seam
 * without a runner keeps the step runner; the frame's run tells a send
 * it did not run (answered) from one that failed unexpectedly (thrown
 * as it was), and the channel words that failure `success: false`.
 */

import type { Request } from '@openheaders/core/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  activeWorkspaceId: 'ws-active' as string | null,
  /** Each workspace's own requests, by workspace id. */
  requestsOf: new Map<string, Request[]>(),
  activeMirror: [] as Request[],
  slots: new Map<string, unknown[]>(),
  chain: { pre: [] as unknown[], post: [] as unknown[] },
  stepRuns: [] as { request: Request; options: Record<string, unknown> }[],
  interactiveRuns: [] as { request: Request; options: Record<string, unknown> }[],
  refreshHooks: [] as { workspaceId: string | undefined; transport: unknown }[],
  /** What the step runner throws in place of answering, when a case sets one. */
  stepAccident: null as Error | null,
}));

vi.mock('../../../src/workspace/extension-workspace-store', () => ({
  peekActiveWorkspaceId: () => h.activeWorkspaceId,
}));
vi.mock('../../../src/entity/request-store', () => ({
  // The Active-bound mirror: what the route read before it read the run's own workspace.
  getRequest: (uid: string) => h.activeMirror.find((r) => r.uid === uid) ?? null,
  getRequestInWorkspace: (uid: string, workspaceId: string) =>
    h.requestsOf.get(workspaceId)?.find((r) => r.uid === uid) ?? null,
}));
vi.mock('../../../src/storage', () => ({
  wsKeys: (workspaceId: string) => ({ graphqlRequests: `${workspaceId}:graphqlRequests` }),
  hostStorage: { getValidatedArray: async (key: string) => h.slots.get(key) ?? [] },
}));
vi.mock('../../../src/live/request-exec/script-chain', () => ({
  collectScriptChain: () => h.chain,
}));
vi.mock('../../../src/live/request-exec/run-step-request', () => ({
  runStepRequest: async (request: Request, options: Record<string, unknown>) => {
    if (h.stepAccident !== null) throw h.stepAccident;
    h.stepRuns.push({ request, options });
    return { status: 200, error: null, url: request.url, scripts: null };
  },
}));
vi.mock('../../../src/live/request-exec/run-interactive-send', () => ({
  runInteractiveSend: async (request: Request, options: Record<string, unknown>) => {
    h.interactiveRuns.push({ request, options });
    return { status: 200, error: null, url: request.url, scripts: { mode: 'unset' } };
  },
}));
vi.mock('../../../src/live/request-exec/oauth-refresh', () => ({
  buildRefreshOAuthHook: (workspaceId: string | undefined, transport: unknown) => {
    h.refreshHooks.push({ workspaceId, transport });
    return async () => null;
  },
}));

import type { RequestTransport } from '../../../src/live/request-exec/transport';
import type { RequestRouteHost } from '../../../src/live/request-route/host';
import {
  executeGraphqlRequestRoute,
  executeRequestRoute,
  runExecuteRequest,
} from '../../../src/live/request-route/route';

const OWN: RequestTransport = {
  send: async () => {
    throw new Error('never dialed here');
  },
};
const PLACE: RequestTransport = {
  send: async () => {
    throw new Error('never dialed here');
  },
};

const REQUEST: Request = {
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

const GRAPHQL = {
  schemaVersion: 5,
  uid: 'gqrq0001',
  path: 'requests/viewer-gqrq0001',
  name: 'Viewer',
  url: 'https://api.openheaders.io/graphql',
  query: 'query Viewer { viewer { id } }',
  headers: [],
  auth: { type: 'inherit' as const },
};

function fakeHost(): RequestRouteHost & {
  asks: { placeBackendId: string | undefined; workspaceId: string }[];
  scriptAsks: { workspaceId: string }[];
  emitted: unknown[];
} {
  const host = {
    asks: [] as { placeBackendId: string | undefined; workspaceId: string }[],
    scriptAsks: [] as { workspaceId: string }[],
    emitted: [] as unknown[],
    transportFor(placeBackendId: string | undefined, workspaceId: string): RequestTransport {
      host.asks.push({ placeBackendId, workspaceId });
      return placeBackendId !== undefined ? PLACE : OWN;
    },
    async resolveScriptRunner(input: { workspaceId: string }) {
      host.scriptAsks.push(input);
      return {
        mode: 'safe' as const,
        runner: async () => ({ executionId: 'e', succeeded: true, assertions: [], consoleLog: [], durationMs: 0 }),
      };
    },
    emitStreamEvent: (event: unknown) => {
      host.emitted.push(event);
    },
  };
  return host;
}

beforeEach(() => {
  h.activeWorkspaceId = 'ws-active';
  h.requestsOf = new Map([['ws-active', [REQUEST]]]);
  h.activeMirror = [REQUEST];
  h.slots.clear();
  h.chain = { pre: [], post: [] };
  h.stepRuns = [];
  h.interactiveRuns = [];
  h.refreshHooks = [];
  h.stepAccident = null;
});

describe('the request route — the host seam', () => {
  it("takes the host's own transport for a frame naming no place, the place's otherwise, the read workspace as the gate subject", async () => {
    const host = fakeHost();
    await executeRequestRoute({ draft: REQUEST }, host);
    await executeRequestRoute(
      { draft: REQUEST, executionPlace: { backendId: 'srv-1' }, workspaceId: 'ws-other' },
      host,
    );
    await executeRequestRoute({ draft: REQUEST, executionPlace: { backendId: '' } }, host);
    expect(host.asks).toEqual([
      { placeBackendId: undefined, workspaceId: 'ws-active' },
      { placeBackendId: 'srv-1', workspaceId: 'ws-other' },
      { placeBackendId: undefined, workspaceId: 'ws-active' },
    ]);
    expect(h.stepRuns.map((r) => r.options.transport)).toEqual([OWN, PLACE, OWN]);
    // The OAuth renewal rides the send's own transport, keyed by the pinned workspace.
    expect(h.refreshHooks).toEqual([
      { workspaceId: undefined, transport: OWN },
      { workspaceId: 'ws-other', transport: PLACE },
      { workspaceId: undefined, transport: OWN },
    ]);
  });

  it('streams the live frames on the seam sink under the caller send id; no send id, no stream', async () => {
    const host = fakeHost();
    await executeRequestRoute({ draft: REQUEST, sendId: 'send-1' }, host);
    const stream = h.stepRuns[0].options.stream as { sendId: string; emitFrame: (e: unknown) => void };
    expect(stream.sendId).toBe('send-1');
    stream.emitFrame({ sendId: 'send-1', seq: 0 });
    expect(host.emitted).toEqual([{ sendId: 'send-1', seq: 0 }]);
    await executeRequestRoute({ draft: REQUEST }, host);
    expect(h.stepRuns[1].options.stream).toBeUndefined();
  });

  it("hands both runners the door's word that its asker sits on another device — never a field of the frame", async () => {
    const away: RequestRouteHost = { ...fakeHost(), offDevice: true };
    await executeRequestRoute({ draft: REQUEST }, away);
    await executeGraphqlRequestRoute({ draft: GRAPHQL }, away);
    h.chain = { pre: [{ source: 'oh.setHeader("X", "1")' }], post: [] };
    await executeRequestRoute({ draft: REQUEST }, away);
    expect(h.stepRuns.map((run) => run.options.offDevice)).toEqual([true, true]);
    expect(h.interactiveRuns.map((run) => run.options.offDevice)).toEqual([true]);

    // A door that says nothing is on this device, whatever the frame claims.
    h.chain = { pre: [], post: [] };
    h.stepRuns = [];
    await executeRequestRoute({ draft: REQUEST, offDevice: true }, fakeHost());
    expect(h.stepRuns.map((run) => run.options.offDevice)).toEqual([undefined]);
  });

  it("names the door's person as the owner of a streamed send on both runners — never a field of the frame", async () => {
    const forJohn: RequestRouteHost = { ...fakeHost(), actsFor: 'user-john-doe' };
    await executeRequestRoute({ draft: REQUEST, sendId: 'send-1' }, forJohn);
    h.chain = { pre: [{ source: 'oh.setHeader("X", "1")' }], post: [] };
    await executeRequestRoute({ draft: REQUEST, sendId: 'send-2' }, forJohn);
    expect((h.stepRuns[0].options.stream as { owner?: string }).owner).toBe('user-john-doe');
    expect((h.interactiveRuns[0].options.stream as { owner?: string }).owner).toBe('user-john-doe');

    // A door that names nobody runs the send as this host's own, whatever the frame claims.
    h.chain = { pre: [], post: [] };
    h.stepRuns = [];
    await executeRequestRoute({ draft: REQUEST, sendId: 'send-3', actsFor: 'user-jane-doe' }, fakeHost());
    expect((h.stepRuns[0].options.stream as { owner?: string }).owner).toBeUndefined();
  });
});

describe('the request route — the pin rules', () => {
  it('runs unpinned on the active workspace, pinned on a foreign one, pinned env-free on an explicit No environment', async () => {
    const host = fakeHost();
    await executeRequestRoute({ draft: REQUEST, environmentId: 'env-1' }, host);
    await executeRequestRoute({ draft: REQUEST, workspaceId: 'ws-peer' }, host);
    await executeRequestRoute({ draft: REQUEST, environmentId: null }, host);
    expect(h.stepRuns.map((r) => [r.options.workspaceId, r.options.environmentId])).toEqual([
      [null, 'env-1'],
      ['ws-peer', undefined],
      ['ws-active', null],
    ]);
  });

  it('a host with no active workspace and no stated one answers an error snapshot on both routes', async () => {
    h.activeWorkspaceId = null;
    const host = fakeHost();
    const send = await executeRequestRoute({ draft: REQUEST }, host);
    expect(send).toEqual({ success: true, snapshot: expect.objectContaining({ error: 'No active workspace' }) });
    const query = await executeGraphqlRequestRoute({ draft: GRAPHQL }, host);
    expect(query.snapshot?.error).toBe('No active workspace');
    expect(host.asks).toEqual([]);
    expect(h.stepRuns).toEqual([]);
  });
});

describe('the request route — the contract', () => {
  it('prefers the stored request over a draft; a missing uid is an error snapshot; no input is success: false', async () => {
    const host = fakeHost();
    await executeRequestRoute(
      { requestUid: 'req0001', draft: { ...REQUEST, url: 'https://draft.openheaders.io' } },
      host,
    );
    expect(h.stepRuns[0].request).toBe(REQUEST);
    const missing = await executeRequestRoute({ requestUid: 'nope' }, host);
    expect(missing.success).toBe(true);
    expect(missing.snapshot?.error).toBe('Request nope not found');
    expect(await executeRequestRoute({}, host)).toEqual({ success: false, error: 'No request or draft provided' });
  });

  it("reads a uid in the workspace the frame names — the active workspace's request is not found under another's name", async () => {
    const ofPeer: Request = { ...REQUEST, uid: 'reqpeer1', url: 'https://peer.openheaders.io/items' };
    h.requestsOf.set('ws-peer', [ofPeer]);
    const host = fakeHost();
    const crossed = await executeRequestRoute({ requestUid: 'req0001', workspaceId: 'ws-peer' }, host);
    expect(crossed).toEqual({
      success: true,
      snapshot: expect.objectContaining({ error: 'Request req0001 not found' }),
    });
    expect(h.stepRuns).toEqual([]);
    expect(host.asks).toEqual([]);
    await executeRequestRoute({ requestUid: 'reqpeer1', workspaceId: 'ws-peer' }, host);
    expect(h.stepRuns.map((r) => [r.request, r.options.workspaceId])).toEqual([[ofPeer, 'ws-peer']]);
  });

  it('reads a uid in the active workspace itself, not in a mirror still holding the one before a switch', async () => {
    h.activeWorkspaceId = 'ws-next';
    const host = fakeHost();
    const stale = await executeRequestRoute({ requestUid: 'req0001' }, host);
    expect(stale.snapshot?.error).toBe('Request req0001 not found');
    const named = await executeRequestRoute({ requestUid: 'req0001', workspaceId: 'ws-next' }, host);
    expect(named.snapshot?.error).toBe('Request req0001 not found');
    expect(h.stepRuns).toEqual([]);
  });

  it('a uid on a host with no active workspace and no stated one is read nowhere', async () => {
    h.activeWorkspaceId = null;
    const send = await executeRequestRoute({ requestUid: 'req0001' }, fakeHost());
    expect(send.snapshot?.error).toBe('No active workspace');
    expect(h.stepRuns).toEqual([]);
  });

  it('compiles a GraphQL Query once into the same run, by draft or by uid from the read workspace', async () => {
    const host = fakeHost();
    await executeGraphqlRequestRoute({ draft: GRAPHQL, sendId: 's-1' }, host);
    expect(h.stepRuns[0].request.method).toBe('POST');
    expect(h.stepRuns[0].request.uid).toBe('gqrq0001');
    h.slots.set('ws-peer:graphqlRequests', [GRAPHQL]);
    await executeGraphqlRequestRoute({ graphqlRequestUid: 'gqrq0001', workspaceId: 'ws-peer' }, host);
    expect(h.stepRuns[1].request.uid).toBe('gqrq0001');
    expect(h.stepRuns[1].options.workspaceId).toBe('ws-peer');
    const missing = await executeGraphqlRequestRoute({ graphqlRequestUid: 'nope' }, host);
    expect(missing.snapshot?.error).toBe('GraphQL request nope not found');
    expect(await executeGraphqlRequestRoute({}, host)).toEqual({
      success: false,
      error: 'No GraphQL request or draft provided',
    });
  });
});

describe('the request route — the script gate', () => {
  it('asks the seam only when the chain carries a script, by the read workspace alone, and stamps the mode on the interactive run', async () => {
    const host = fakeHost();
    await executeRequestRoute({ draft: REQUEST }, host);
    expect(host.scriptAsks).toEqual([]);
    expect(h.interactiveRuns).toEqual([]);
    h.chain = { pre: [{ source: 'oh.setHeader("X", "1")' }], post: [] };
    const local = await executeRequestRoute({ draft: REQUEST, sendId: 's-2' }, host);
    const pinned = await executeRequestRoute({ draft: REQUEST, workspaceId: 'ws-peer' }, host);
    expect(host.scriptAsks).toEqual([{ workspaceId: 'ws-active' }, { workspaceId: 'ws-peer' }]);
    expect(h.interactiveRuns).toHaveLength(2);
    expect(h.interactiveRuns[0].options.scriptRunner).toBeTypeOf('function');
    expect((h.interactiveRuns[0].options.stream as { sendId: string }).sendId).toBe('s-2');
    expect(local.snapshot?.scripts).toEqual({ mode: 'safe' });
    expect(pinned.snapshot?.scripts).toEqual({ mode: 'safe' });
    expect(h.stepRuns).toHaveLength(1);
  });

  it('a seam without a runner keeps the step runner even when the chain carries a script', async () => {
    const host = fakeHost();
    const bare: RequestRouteHost = { transportFor: host.transportFor, emitStreamEvent: host.emitStreamEvent };
    h.chain = { pre: [{ source: 'oh.setHeader("X", "1")' }], post: [] };
    const result = await executeRequestRoute({ draft: REQUEST }, bare);
    expect(h.interactiveRuns).toEqual([]);
    expect(h.stepRuns).toHaveLength(1);
    expect(result.snapshot?.scripts).toBeNull();
  });
});

describe('the request route — a send not run, and one that failed unexpectedly', () => {
  /** What a store that broke under a send throws: nothing a script may read. */
  const ACCIDENT = new Error('SQLITE_BUSY: /var/lib/openheaders/oracle.db is locked');

  it("the frame's run answers what the channel answers for a send that ran and for one it did not run", async () => {
    const host = fakeHost();
    expect(await runExecuteRequest({ draft: REQUEST }, host)).toEqual(
      await executeRequestRoute({ draft: REQUEST }, host),
    );
    expect(await runExecuteRequest({}, host)).toEqual({ success: false, error: 'No request or draft provided' });
    h.activeWorkspaceId = null;
    expect(await runExecuteRequest({ draft: REQUEST }, host)).toEqual({
      success: true,
      snapshot: expect.objectContaining({ error: 'No active workspace' }),
    });
  });

  it("the frame's run lets a failure under the send through as it was thrown, the run's own and the host seam's", async () => {
    h.stepAccident = ACCIDENT;
    await expect(runExecuteRequest({ draft: REQUEST }, fakeHost())).rejects.toBe(ACCIDENT);
    h.stepAccident = null;
    const broken: RequestRouteHost = {
      ...fakeHost(),
      transportFor: () => {
        throw ACCIDENT;
      },
    };
    await expect(runExecuteRequest({ draft: REQUEST }, broken)).rejects.toBe(ACCIDENT);
    expect(h.stepRuns).toEqual([]);
  });

  it("the channel words the same failure success: false in the throw's words, on both routes", async () => {
    h.stepAccident = ACCIDENT;
    const host = fakeHost();
    expect(await executeRequestRoute({ draft: REQUEST }, host)).toEqual({ success: false, error: ACCIDENT.message });
    expect(await executeGraphqlRequestRoute({ draft: GRAPHQL }, host)).toEqual({
      success: false,
      error: ACCIDENT.message,
    });
  });
});
