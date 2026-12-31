/**
 * The web host's script runtime — the composition root: a signed tab
 * registers Safe alone into the host-neutral capability registry,
 * over the tab's runs in rooms behind the ledger every host's rooms
 * stand behind, the sandbox document asked for as a chunk of its own
 * and never at the install, with the shared `oh.*` servicing over the
 * tab's seam (an ad-hoc `oh.sendRequest` draft through the tab's own
 * Send route; the refresh leg through the tab's delegating transport,
 * keyed by the active workspace and honest without one); the runs and
 * the session ends reach the rooms; the public viewer registers
 * nothing.
 */

import type { ScriptRunGround } from '@openheaders/core/scripts';
import type { Request } from '@openheaders/core/types';
import type { RequestRouteHost } from '@openheaders/oracle/live/request-route/host';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  publicView: false,
  activeWorkspaceId: 'ws-tab' as string | null,
  /** What the tab's rooms were opened with, an entry each time. */
  roomDeps: [] as { answer: unknown; loadDocument: () => Promise<string> }[],
  runs: [] as { executionId: string; source: string; kind: string }[],
  ended: [] as string[],
  documentLoads: 0,
  routed: [] as { message: unknown; host: RequestRouteHost }[],
  /** What the route's run throws in place of answering, when a case sets one. */
  routeAccident: null as Error | null,
  transports: [] as { workspaceId: string }[],
  sent: [] as unknown[],
  handlerSeams: [] as Record<string, unknown>[],
  /** The host-local script mode slot, as the gate reads it. */
  scriptModes: undefined as Record<string, string> | undefined,
}));

vi.mock('@openheaders/oracle/storage', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@openheaders/oracle/storage')>()),
  hostStorage: { get: async () => h.scriptModes },
}));
vi.mock('@/host/public-view', () => ({ isPublicView: () => h.publicView }));
vi.mock('@openheaders/oracle/workspace/extension-workspace-store', () => ({
  peekActiveWorkspaceId: () => h.activeWorkspaceId,
}));
vi.mock('virtual:openheaders-script-sandbox', () => {
  h.documentLoads += 1;
  return { default: '<!DOCTYPE html><script>/* the frame */</script>' };
});
vi.mock('@/host/tab-room-runs', () => ({
  tabRoomRuns: (deps: { answer: unknown; loadDocument: () => Promise<string> }) => {
    h.roomDeps.push(deps);
    return {
      oneShot: async (request: { executionId: string; source: string; kind: string }) => {
        h.runs.push({ executionId: request.executionId, source: request.source, kind: request.kind });
        return { executionId: request.executionId, succeeded: true, assertions: [], consoleLog: [], durationMs: 1 };
      },
      hook: async (request: { executionId: string }) => ({
        executionId: request.executionId,
        succeeded: true,
        assertions: [],
        consoleLog: [],
        durationMs: 1,
      }),
      sessionEnded: (sessionId: string) => {
        h.ended.push(sessionId);
      },
      close: () => {},
    };
  },
}));
vi.mock('@openheaders/oracle/live/script-host/host-rpc', () => ({
  createScriptHostRequestHandler: (seam: Record<string, unknown>) => {
    h.handlerSeams.push(seam);
    return async () => ({ executionId: 'e1', rpcId: 'r1', ok: true, value: null });
  },
}));
vi.mock('@openheaders/oracle/live/request-route/route', () => ({
  // The frame's run: what a script's own send rides.
  runExecuteRequest: async (message: unknown, host: RequestRouteHost) => {
    h.routed.push({ message, host });
    if (h.routeAccident !== null) throw h.routeAccident;
    return { success: true };
  },
  // The channel's answers: what a person's Send rides (`tab-requests-rpc`).
  executeRequestRoute: async () => ({ success: true }),
  executeGraphqlRequestRoute: async () => ({ success: true }),
}));
vi.mock('@openheaders/oracle/live/request-exec/delegating-transport', () => ({
  createDelegatingRequestTransport: (options: { workspaceId: string }) => {
    h.transports.push(options);
    return {
      send: async (request: unknown) => {
        h.sent.push(request);
        return { status: 204, statusText: '', url: '', headers: [], body: '', bodyTruncated: false, bodyBytes: 0 };
      },
    };
  },
}));

// Each case does `vi.resetModules()` + a cold re-import of the whole
// install module graph (oracle, the host seams). That cold import can
// exceed the 5s default when the full suite saturates the machine, so
// give this file headroom.
vi.setConfig({ testTimeout: 30_000 });

// The registry is read through the SAME module instance the install
// module registered into — a fresh one after every `resetModules`.
async function registry() {
  return import('@openheaders/oracle/live/script-host/capability');
}

const DRAFT: Request = {
  schemaVersion: 5,
  uid: 'script-1',
  path: 'scripts/ad-hoc',
  name: 'script ad-hoc',
  method: 'GET',
  url: 'https://api.openheaders.io/ping',
  headers: [],
  params: [],
  auth: { type: 'none' },
  body: { type: 'none' },
};

const WIRE_REQUEST = { method: 'POST', url: 'https://auth.openheaders.io/token', headers: [], body: '' };

type Seam = {
  refreshTransport: { send: (request: unknown) => Promise<unknown> };
  sendRequest: (draft: Request, ground: ScriptRunGround | null) => Promise<unknown>;
};

describe('install-script-sandbox', () => {
  beforeEach(() => {
    vi.resetModules();
    h.publicView = false;
    h.activeWorkspaceId = 'ws-tab';
    h.roomDeps = [];
    h.runs = [];
    h.ended = [];
    h.documentLoads = 0;
    h.routed = [];
    h.routeAccident = null;
    h.transports = [];
    h.sent = [];
    h.handlerSeams = [];
    h.scriptModes = undefined;
  });

  it("registers Safe alone over the tab's rooms, the sandbox document a chunk asked for at a script and not at the install", async () => {
    await import('@/host/install-script-sandbox');
    const { getHostScriptCapability } = await registry();
    expect(h.roomDeps).toHaveLength(1);
    expect(h.roomDeps[0].answer).toBeTypeOf('function');
    expect(h.documentLoads).toBe(0);
    const safe = getHostScriptCapability('safe');
    expect(safe?.mode).toBe('safe');
    expect(getHostScriptCapability('developer')).toBeNull();
    const opts = {
      kind: 'pre-request' as const,
      source: 'oh.setHeader("X", "1")',
      request: {
        method: 'GET' as const,
        url: DRAFT.url,
        headers: [],
        params: [],
        pathParams: [],
        body: { type: 'none' as const },
      },
    };
    const result = await safe?.runScript(opts);
    safe?.endSession('s-1');
    expect(h.runs).toEqual([{ executionId: result?.executionId, source: opts.source, kind: 'pre-request' }]);
    expect(h.ended).toEqual(['s-1']);
    expect(await h.roomDeps[0].loadDocument()).toBe('<!DOCTYPE html><script>/* the frame */</script>');
    expect(h.documentLoads).toBe(1);
  });

  it('services oh.* over the tab seam — an ad-hoc send through the tab Send route, the refresh leg through the delegating transport', async () => {
    await import('@/host/install-script-sandbox');
    const seam = h.handlerSeams[0] as Seam;
    await seam.sendRequest(DRAFT, null);
    expect(h.routed).toHaveLength(1);
    expect(h.routed[0].message).toEqual({ draft: DRAFT });
    await seam.refreshTransport.send(WIRE_REQUEST);
    expect(h.transports.map((t) => t.workspaceId)).toEqual(['ws-tab']);
    expect(h.sent).toEqual([WIRE_REQUEST]);
    h.activeWorkspaceId = null;
    await expect(seam.refreshTransport.send(WIRE_REQUEST)).rejects.toThrow('No active workspace');
  });

  it("a script's own send asks the gate as a script — Safe even were a fuller room registered and chosen, which a person's Send would ride", async () => {
    await import('@/host/install-script-sandbox');
    const { webRequestRouteHost } = await import('@/host/tab-requests-rpc');
    const { setHostScriptCapabilities } = await registry();
    const room = (mode: 'safe' | 'developer') => ({
      mode,
      runScript: async () => ({ executionId: mode, succeeded: true, assertions: [], consoleLog: [], durationMs: 1 }),
      endSession: () => {},
    });
    setHostScriptCapabilities({ safe: room('safe'), developer: room('developer') });
    h.scriptModes = { 'ws-tab': 'developer' };

    await (h.handlerSeams[0] as Seam).sendRequest(DRAFT, null);
    const scriptSend = await h.routed[0].host.resolveScriptRunner?.({ workspaceId: 'ws-tab' });
    expect(scriptSend?.mode).toBe('safe');
    const ownSend = await webRequestRouteHost.resolveScriptRunner?.({ workspaceId: 'ws-tab' });
    expect(ownSend?.mode).toBe('developer');
  });

  it("a script's own send names the workspace its run stands in", async () => {
    await import('@/host/install-script-sandbox');
    await (h.handlerSeams[0] as Seam).sendRequest(DRAFT, { workspaceId: 'ws-other', actsFor: null });
    expect(h.routed.map((each) => each.message)).toEqual([{ draft: DRAFT, workspaceId: 'ws-other' }]);
  });

  it("a script's own send rides the route's run, so a failure under it reaches the servicing as it was thrown", async () => {
    await import('@/host/install-script-sandbox');
    h.routeAccident = new Error('the mirror of ws-tab could not be read');
    await expect((h.handlerSeams[0] as Seam).sendRequest(DRAFT, null)).rejects.toBe(h.routeAccident);
    expect(h.routed).toHaveLength(1);
  });

  it('the public viewer registers nothing', async () => {
    h.publicView = true;
    await import('@/host/install-script-sandbox');
    const { getHostScriptCapability } = await registry();
    expect(h.roomDeps).toEqual([]);
    expect(getHostScriptCapability('safe')).toBeNull();
  });
});
