// @vitest-environment jsdom
/**
 * The workbench page's script host — the session hooks' `oh.*`
 * servicing off the renderer scope the editor publishes: variables
 * and vault entries through the execution's variable scope the ledger
 * hands in (the published scope's resolver for a hook without one),
 * `variables.set` through the workspace write client under the page
 * host's surface id — the written row then taken by the published
 * scope and by the execution's own, so a new name written twice is one
 * row — a `vault.get` ref no entry answers off the
 * workspace's OAuth token store (a credentialRef's access token),
 * `sendRequest` through the
 * bridge's `executeRequest`, `session.send` into the page-local
 * active-session registry as a SCRIPT-origin write; the host answers
 * `null` where the manifest declares no sandbox page (Firefox). A
 * refusal the host means is answered in its own words; anything else
 * thrown under a call is let through as it was thrown.
 */

import type { ScriptVariableScope } from '@openheaders/core/scripts';
import type { Variable } from '@openheaders/core/types';
import type { SessionScriptInput } from '@openheaders/oracle/live/request-exec/script-hooks';
import { ScriptHostRefusal } from '@openheaders/oracle/live/script-host/refusal';
import type { RoomScriptRuns, RoomScriptRunsDeps } from '@openheaders/oracle/live/script-host/room-runs';
import { ROOM_FRAME_TEST_ID } from '@openheaders/oracle-host-browser/live/room-frame-link';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => ({
  bridgeCall: vi.fn(async (..._args: unknown[]): Promise<unknown> => ({ success: false, error: 'not under test' })),
  varSet: vi.fn(async (..._args: unknown[]): Promise<unknown> => ({ ok: true })),
  sessionSend: vi.fn(async (..._args: unknown[]): Promise<unknown> => ({ success: true })),
  sessionPublish: vi.fn(async (..._args: unknown[]): Promise<unknown> => ({ success: true })),
  tokenBundle: vi.fn(async (..._args: unknown[]): Promise<unknown> => null),
  roomRun: vi.fn((..._args: unknown[]): void => undefined),
  manifest: { sandbox: { pages: ['sandbox.html'] } } as { sandbox?: { pages?: string[] } },
}));

vi.mock('@openheaders/core/bridge', () => ({
  hostBridge: { call: (...args: unknown[]) => h.bridgeCall(...args) },
}));
vi.mock('@openheaders/oracle/entity/oauth-token-store', () => ({
  getTokenBundle: (...args: unknown[]) => h.tokenBundle(...args),
}));
vi.mock('@openheaders/ui/shared/sync/workspace-variables-write-client', () => ({
  applyWorkspaceVarSet: (...args: unknown[]) => h.varSet(...args),
}));
vi.mock('@openheaders/oracle/live/ws-exec/session-plane', () => ({
  sendActiveWsSessionMessage: (...args: unknown[]) => h.sessionSend(...args),
}));
vi.mock('@openheaders/oracle/live/mqtt-exec/session-plane', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/oracle/live/mqtt-exec/session-plane')>();
  return {
    scriptPublishToWire: actual.scriptPublishToWire,
    publishActiveMqttMessage: (...args: unknown[]) => h.sessionPublish(...args),
  };
});
// The real runs in rooms, with what each host asks of them recorded.
vi.mock('@openheaders/oracle/live/script-host/room-runs', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@openheaders/oracle/live/script-host/room-runs')>();
  return {
    ...actual,
    createRoomScriptRuns: (deps: RoomScriptRunsDeps): RoomScriptRuns => {
      const runs = actual.createRoomScriptRuns(deps);
      return {
        ...runs,
        runScript: (opts) => {
          h.roomRun(opts);
          return runs.runScript(opts);
        },
      };
    },
  };
});
vi.mock('@/types/browser', () => ({
  getBrowserAPI: () => ({
    runtime: { getManifest: () => h.manifest, getURL: (p: string) => `chrome-extension://x/${p}` },
  }),
}));

import {
  getPageRunScriptHost,
  getPageScriptHost,
  handlePageScriptHostRequest,
  type PageScriptScope,
  pageScriptHostAvailable,
  setPageScriptScope,
} from '@/host/page-script-host';

const envelope = { executionId: 'e1', rpcId: 'r1' };

/** The workspace rows the published scope holds — the ones it was built with, then the ones it took. */
let workspaceRows: Variable[];

/** The row half of a published scope over `workspaceRows`, as the Connect's resolver keeps it. */
function workspaceLayer(): Pick<PageScriptScope, 'findWorkspaceVariable' | 'takeWorkspaceVariable'> {
  return {
    findWorkspaceVariable: (name) => workspaceRows.find((row) => row.name === name),
    takeWorkspaceVariable: (variable) => {
      workspaceRows = [...workspaceRows.filter((row) => row.uid !== variable.uid), variable];
    },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  h.manifest = { sandbox: { pages: ['sandbox.html'] } };
  workspaceRows = [{ uid: 'var00001', name: 'token', value: 'old', type: 'default' }];
  setPageScriptScope({
    workspaceId: 'ws1',
    // The renderer resolver's walk — a string vault entry answers under
    // its namespace, as `{{vault.api_key}}` would.
    resolveVariable: (name) =>
      name === 'base' ? 'https://api.openheaders.io' : name === 'vault.api_key' ? 'k-1' : null,
    ...workspaceLayer(),
    vault: {
      schemaVersion: 5,
      secrets: [
        { uid: 'sec00001', kind: 'string', name: 'api_key', value: 'k-1' },
        { uid: 'sec00002', kind: 'totp', name: 'otp', seed: 'JBSWY3DP', algorithm: 'SHA1', digits: 6, period: 30 },
      ],
    },
    packages: [{ name: 'util', source: 'module.exports = {};' }],
  });
});

describe('availability', () => {
  it('answers a host where the manifest declares the sandbox page, null where it does not', () => {
    expect(pageScriptHostAvailable()).toBe(true);
    expect(getPageScriptHost()?.mode).toBe('safe');
    h.manifest = {};
    expect(pageScriptHostAvailable()).toBe(false);
    expect(getPageScriptHost()).toBeNull();
  });
});

describe('the oh.* host RPCs', () => {
  it('variables.get resolves through the scope, null when unset', async () => {
    const hit = await handlePageScriptHostRequest({ ...envelope, op: 'variables.get', name: 'base' });
    expect(hit).toEqual({ ...envelope, ok: true, value: 'https://api.openheaders.io' });
    const miss = await handlePageScriptHostRequest({ ...envelope, op: 'variables.get', name: 'nope' });
    expect(miss).toMatchObject({ ok: true, value: null });
  });

  it('variables.set writes the workspace scope keeping an existing row uid, under the page host surface', async () => {
    const reply = await handlePageScriptHostRequest({ ...envelope, op: 'variables.set', name: 'token', value: 'new' });
    expect(reply).toMatchObject({ ok: true, value: null });
    expect(h.varSet).toHaveBeenCalledWith(
      { variable: { uid: 'var00001', name: 'token', value: 'new', type: 'default' } },
      { workspaceId: 'ws1', surfaceId: 'page-script-host' },
    );
    h.varSet.mockResolvedValueOnce({ ok: false, reason: 'other', message: 'rejected' });
    const refused = await handlePageScriptHostRequest({ ...envelope, op: 'variables.set', name: 'x', value: '1' });
    expect(refused).toMatchObject({ ok: false, error: 'oh.variables.set: rejected' });
  });

  it('the published scope takes the written row, and a refused write gives it none', async () => {
    await handlePageScriptHostRequest({ ...envelope, op: 'variables.set', name: 'token', value: 'new' });
    expect(workspaceRows).toEqual([{ uid: 'var00001', name: 'token', value: 'new', type: 'default' }]);
    h.varSet.mockResolvedValueOnce({ ok: false, reason: 'other', message: 'rejected' });
    await handlePageScriptHostRequest({ ...envelope, op: 'variables.set', name: 'fresh', value: '1' });
    expect(workspaceRows).toHaveLength(1);
  });

  it('a new name written twice is one row — the second write finds the row the first one made', async () => {
    await handlePageScriptHostRequest({ ...envelope, op: 'variables.set', name: 'fresh', value: '1' });
    await handlePageScriptHostRequest({ ...envelope, op: 'variables.set', name: 'fresh', value: '2' });
    const [first, second] = h.varSet.mock.calls.map(([input]) => (input as { variable: Variable }).variable);
    expect(first).toMatchObject({ name: 'fresh', value: '1', type: 'default' });
    expect(second).toEqual({ ...first, value: '2' });
    expect(workspaceRows.filter((row) => row.name === 'fresh')).toEqual([second]);
  });

  it("an execution's own scope takes the written row too, after the write and never for a refused one", async () => {
    const taken: Variable[] = [];
    const scope: ScriptVariableScope = {
      readVariable: async () => null,
      takeWorkspaceVariable: (variable) => {
        taken.push(variable);
      },
    };
    await handlePageScriptHostRequest({ ...envelope, op: 'variables.set', name: 'token', value: 'new' }, scope);
    expect(taken).toEqual([{ uid: 'var00001', name: 'token', value: 'new', type: 'default' }]);
    h.varSet.mockResolvedValueOnce({ ok: false, reason: 'other', message: 'rejected' });
    await handlePageScriptHostRequest({ ...envelope, op: 'variables.set', name: 'token', value: 'x' }, scope);
    expect(taken).toHaveLength(1);
  });

  it('vault.get answers a string secret without touching the token store', async () => {
    expect(await handlePageScriptHostRequest({ ...envelope, op: 'vault.get', ref: 'api_key' })).toMatchObject({
      value: 'k-1',
    });
    expect(h.tokenBundle).not.toHaveBeenCalled();
  });

  it("vault.get reads any other ref as an OAuth credential off the workspace's token store — its access token", async () => {
    h.tokenBundle.mockResolvedValueOnce({ accessToken: 'at-1', tokenType: 'Bearer', obtainedAt: 1 });
    expect(await handlePageScriptHostRequest({ ...envelope, op: 'vault.get', ref: 'github-oauth' })).toMatchObject({
      value: 'at-1',
    });
    expect(h.tokenBundle).toHaveBeenCalledWith('github-oauth', 'ws1');
    // The published scope answers no code for the TOTP entry here, and
    // no bundle sits under its name either.
    expect(await handlePageScriptHostRequest({ ...envelope, op: 'vault.get', ref: 'otp' })).toMatchObject({
      value: null,
    });
    expect(h.tokenBundle).toHaveBeenLastCalledWith('otp', 'ws1');
  });

  it("an execution's scope answers variables.get and vault.get ahead of the published scope — a TOTP code included", async () => {
    const reads: string[] = [];
    const scope: ScriptVariableScope = {
      readVariable: async (reference) => {
        reads.push(reference);
        return reference === 'live.token' ? 'lt-9' : reference === 'vault.otp' ? '492817' : null;
      },
      takeWorkspaceVariable: () => {},
    };
    expect(
      await handlePageScriptHostRequest({ ...envelope, op: 'variables.get', name: 'live.token' }, scope),
    ).toMatchObject({ value: 'lt-9' });
    // The published scope would answer `base`; the execution's scope rules.
    expect(await handlePageScriptHostRequest({ ...envelope, op: 'variables.get', name: 'base' }, scope)).toMatchObject({
      value: null,
    });
    expect(await handlePageScriptHostRequest({ ...envelope, op: 'vault.get', ref: 'otp' }, scope)).toMatchObject({
      value: '492817',
    });
    expect(h.tokenBundle).not.toHaveBeenCalled();
    h.tokenBundle.mockResolvedValueOnce({ accessToken: 'at-2', tokenType: 'Bearer', obtainedAt: 1 });
    expect(
      await handlePageScriptHostRequest({ ...envelope, op: 'vault.get', ref: 'github-oauth' }, scope),
    ).toMatchObject({ value: 'at-2' });
    expect(reads).toEqual(['live.token', 'base', 'vault.otp', 'vault.github-oauth']);
  });

  it('vault.get answers null for an OAuth ref when the scope names no workspace — nothing to read', async () => {
    setPageScriptScope({
      workspaceId: null,
      resolveVariable: () => null,
      ...workspaceLayer(),
      vault: { schemaVersion: 5, secrets: [] },
      packages: [],
    });
    expect(await handlePageScriptHostRequest({ ...envelope, op: 'vault.get', ref: 'github-oauth' })).toMatchObject({
      value: null,
    });
    expect(h.tokenBundle).not.toHaveBeenCalled();
  });

  it('sendRequest dispatches a draft through the bridge and projects the snapshot', async () => {
    h.bridgeCall.mockResolvedValueOnce({
      success: true,
      snapshot: {
        status: 201,
        statusText: 'Created',
        url: 'https://api.openheaders.io/v1/items',
        headers: [{ key: 'content-type', value: 'application/json' }],
        body: '{"id":1}',
        durationMs: 7,
      },
    });
    const reply = await handlePageScriptHostRequest({
      ...envelope,
      op: 'sendRequest',
      request: {
        method: 'POST',
        url: 'https://api.openheaders.io/v1/items',
        headers: [],
        params: [],
        pathParams: [],
        body: { type: 'none' },
      },
    });
    expect(reply).toMatchObject({
      ok: true,
      value: { status: 201, statusText: 'Created', body: '{"id":1}', durationMs: 7 },
    });
    const [channel, payload] = h.bridgeCall.mock.calls[0] as [string, { draft: { method: string; url: string } }];
    expect(channel).toBe('executeRequest');
    expect(payload.draft).toMatchObject({
      method: 'POST',
      url: 'https://api.openheaders.io/v1/items',
      auth: { type: 'none' },
    });
  });

  it('session.send routes into the page-local session registry as a script-origin write', async () => {
    const reply = await handlePageScriptHostRequest({
      ...envelope,
      op: 'session.send',
      sessionId: 'send-1',
      messageText: 'pong',
    });
    expect(reply).toMatchObject({ ok: true, value: { success: true } });
    expect(h.sessionSend).toHaveBeenCalledWith('send-1', 'pong', undefined, undefined, 'script');
  });

  it('session.publish routes into the page-local MQTT registry as a script-origin publish, rows given identities', async () => {
    const reply = await handlePageScriptHostRequest({
      ...envelope,
      op: 'session.publish',
      sessionId: 'send-2',
      message: {
        topic: 'probe/ack',
        payload: 'ok',
        qos: 1,
        properties: { userProperties: [{ key: 'k', value: 'v' }] },
      },
    });
    expect(reply).toMatchObject({ ok: true, value: { success: true } });
    const [sendId, wire, origin] = h.sessionPublish.mock.calls[0] as [
      string,
      {
        topic: string;
        payload: string;
        qos: number;
        properties: { userProperties: Array<{ uid: string; key: string; value: string }> };
      },
      string,
    ];
    expect(sendId).toBe('send-2');
    expect(origin).toBe('script');
    expect(wire).toMatchObject({ topic: 'probe/ack', payload: 'ok', qos: 1 });
    expect(wire.properties.userProperties[0]).toMatchObject({ key: 'k', value: 'v' });
    expect(typeof wire.properties.userProperties[0]?.uid).toBe('string');
  });

  it('answers a write with no workspace to write to in its own words', async () => {
    setPageScriptScope({
      workspaceId: null,
      resolveVariable: () => null,
      ...workspaceLayer(),
      vault: { schemaVersion: 5, secrets: [] },
      packages: [],
    });
    const reply = await handlePageScriptHostRequest({ ...envelope, op: 'variables.set', name: 'x', value: '1' });
    expect(reply).toMatchObject({ ok: false, error: 'oh.variables.set: no workspace to write to' });
  });
});

describe('a refusal this host means, and an accident inside it', () => {
  /** What a store that broke under a call throws: nothing a script may read. */
  const ACCIDENT = new Error('the workspace database connection is closing');

  /** A scope that reads nothing and takes any row. */
  const quietScope: ScriptVariableScope = { readVariable: async () => null, takeWorkspaceVariable: () => {} };

  const draft = {
    method: 'GET' as const,
    url: 'https://api.openheaders.io/v1/items',
    headers: [],
    params: [],
    pathParams: [],
    body: { type: 'none' as const },
  };

  it('answers an empty name in its own words, and writes nothing', async () => {
    const reply = await handlePageScriptHostRequest({ ...envelope, op: 'variables.set', name: ' \t', value: 'x' });
    expect(reply).toEqual({ ...envelope, ok: false, error: 'oh.variables.set: empty variable name' });
    expect(h.varSet).not.toHaveBeenCalled();
  });

  const accidents: Array<[string, () => Promise<unknown>]> = [
    [
      "a read whose scope's resolution throws",
      () =>
        handlePageScriptHostRequest(
          { ...envelope, op: 'variables.get', name: 'region' },
          { ...quietScope, readVariable: () => Promise.reject(ACCIDENT) },
        ),
    ],
    [
      'a vault read whose token store throws',
      () => {
        h.tokenBundle.mockRejectedValueOnce(ACCIDENT);
        return handlePageScriptHostRequest({ ...envelope, op: 'vault.get', ref: 'github-oauth' });
      },
    ],
    [
      'a write whose write client throws',
      () => {
        h.varSet.mockRejectedValueOnce(ACCIDENT);
        return handlePageScriptHostRequest({ ...envelope, op: 'variables.set', name: 'token', value: 'x' });
      },
    ],
    [
      'a write whose scope cannot take the row it wrote',
      () =>
        handlePageScriptHostRequest(
          { ...envelope, op: 'variables.set', name: 'token', value: 'x' },
          {
            ...quietScope,
            takeWorkspaceVariable: () => {
              throw ACCIDENT;
            },
          },
        ),
    ],
    [
      'a send whose bridge throws',
      () => {
        h.bridgeCall.mockRejectedValueOnce(ACCIDENT);
        return handlePageScriptHostRequest({ ...envelope, op: 'sendRequest', request: draft });
      },
    ],
    [
      'a write into a session whose plane throws',
      () => {
        h.sessionSend.mockRejectedValueOnce(ACCIDENT);
        return handlePageScriptHostRequest({
          ...envelope,
          op: 'session.send',
          sessionId: 'send-1',
          messageText: 'pong',
        });
      },
    ],
  ];

  it.each(accidents)('lets %s through as it was thrown, and answers nothing', async (_what, call) => {
    await expect(call()).rejects.toBe(ACCIDENT);
  });

  it('lets a send the worker answered as not sent through as an accident: no refusal of this host', async () => {
    h.bridgeCall.mockResolvedValueOnce({
      success: false,
      error: "Cannot read properties of undefined (reading 'url')",
    });
    const thrown: unknown = await handlePageScriptHostRequest({ ...envelope, op: 'sendRequest', request: draft }).catch(
      (accident: unknown) => accident,
    );
    expect(thrown).toBeInstanceOf(Error);
    expect(thrown).not.toBeInstanceOf(ScriptHostRefusal);
    expect(String(thrown)).toContain("Cannot read properties of undefined (reading 'url')");
  });
});

describe("the rooms' frame", () => {
  it('mounts the manifest sandbox page hidden in the document on the first hook run', async () => {
    // No frame loads in jsdom, so the rooms' frame never says it
    // listens; a run through a frame and its worker is the room unit's
    // pinned contract, and the built extension's — this pin stops at
    // the mount.
    const host = getPageScriptHost();
    if (host === null) throw new Error('host unavailable');
    void host.run({
      kind: 'ws-on-message',
      source: `console.log(oh.message.text);`,
      sessionId: 'send-iframe',
      hook: {
        kind: 'ws-on-message',
        message: { direction: 'down', text: 'hi', dataBase64: 'aGk=', binary: false, index: 0 },
      },
    });
    const iframe = await vi.waitFor(() => {
      const el = document.querySelector<HTMLIFrameElement>(`iframe[data-testid="${ROOM_FRAME_TEST_ID}"]`);
      if (el === null) throw new Error('iframe not mounted yet');
      return el;
    });
    expect(iframe.src).toBe('chrome-extension://x/sandbox.html');
    expect(iframe.hidden).toBe(true);
    expect(iframe.getAttribute('sandbox')).toBe('allow-scripts');
    expect(document.querySelectorAll(`iframe[data-testid="${ROOM_FRAME_TEST_ID}"]`)).toHaveLength(1);
    host.endSession('send-iframe');
  });
});

describe("a workflow run's script host", () => {
  const scope: ScriptVariableScope = { readVariable: async () => null, takeWorkspaceVariable: () => {} };
  const input: SessionScriptInput = {
    kind: 'ws-on-message',
    source: `oh.test('seen', () => {});`,
    sessionId: 'run-1',
    hook: {
      kind: 'ws-on-message',
      message: { direction: 'down', text: 'hi', dataBase64: 'aGk=', binary: false, index: 0 },
    },
    scope,
  };

  it("asks the rooms for the run's tier and hands each hook its session's scope; an editor's host asks for neither", () => {
    const run = getPageRunScriptHost();
    const editor = getPageScriptHost();
    if (run === null || editor === null) throw new Error('host unavailable');
    expect(run.mode).toBe('safe');

    void run.run(input);
    expect(h.roomRun).toHaveBeenLastCalledWith({
      kind: input.kind,
      source: input.source,
      sessionId: 'run-1',
      hook: input.hook,
      hostContext: 'chain',
      scope,
    });

    void editor.run({ ...input, sessionId: 'send-1' });
    expect(h.roomRun).toHaveBeenLastCalledWith({
      kind: input.kind,
      source: input.source,
      sessionId: 'send-1',
      hook: input.hook,
    });
    run.endSession('run-1');
    editor.endSession('send-1');
  });

  it('is null where the manifest declares no sandbox page', () => {
    h.manifest = {};
    expect(getPageRunScriptHost()).toBeNull();
  });
});
