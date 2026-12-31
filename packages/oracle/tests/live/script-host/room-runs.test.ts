/**
 * A host's scripts run in rooms — the host's side of every run, over
 * runs held by the case's hand: the id made here is the run's and the
 * result's; a run is open in the ledger from the moment it is handed
 * over until it is answered, with its tier and its variable scope, and
 * a call under any other run is refused without reaching the
 * servicing; what the servicing throws is let through, never worded
 * here, and noted in the host's log with the call's verb and its run,
 * nothing of what the call carried; no script is no run; the
 * workspace's packages ride each run;
 * a session's hook goes to its session's room and its end lets the
 * room go; the dispose lets every room go.
 */

import { setHostLogger } from '@openheaders/core/logger';
import type {
  HttpScriptExecution,
  ScriptExecutionRequest,
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptHostResponse,
  ScriptRunGround,
  ScriptVariableScope,
  SessionHookInput,
  SessionScriptExecution,
} from '@openheaders/core/scripts';
import { EXECUTION_ENDED_MESSAGE } from '@openheaders/core/scripts/execution-ledger';
import { beforeEach, describe, expect, it, vi } from 'vitest';

/** Every error the host's log was told, as one line each. */
const noted: string[] = [];

setHostLogger({
  debug: () => {},
  info: () => {},
  warn: () => {},
  error: (scope, ...args) => {
    noted.push([scope, ...args].join(' '));
  },
});

beforeEach(() => {
  noted.length = 0;
});

const cachedPackages = vi.fn(() => [{ name: 'cached', source: 'module.exports = { fromCache: true };' }]);

/** The packages of a workspace that is not the active one, by its id. */
const packagesOf = vi.fn((workspaceId: string) => [{ name: 'own', source: `module.exports = '${workspaceId}';` }]);

vi.mock('@openheaders/oracle/sync/service', () => ({
  getActiveCacheForRegistration: () => ({ getScriptPackages: cachedPackages }),
  getCacheForWorkspace: (_registration: unknown, workspaceId: string) => ({
    getScriptPackages: () => packagesOf(workspaceId),
  }),
}));

import { createRoomScriptRuns, type RoomAnswerer } from '../../../src/live/script-host/room-runs';

const snapshot = {
  method: 'GET' as const,
  url: 'https://api.openheaders.io/x',
  headers: [],
  params: [],
  pathParams: [],
  body: { type: 'none' as const },
};

const response = {
  status: 200,
  statusText: 'OK',
  url: 'https://api.openheaders.io/x',
  headers: [],
  body: '{"ok":true}',
  durationMs: 4,
};

const INBOUND: SessionHookInput = {
  kind: 'ws-on-message',
  message: { direction: 'down', text: 'hi', dataBase64: 'aGk=', binary: false, index: 0 },
};

const scope: ScriptVariableScope = { readVariable: async () => null, takeWorkspaceVariable: () => {} };

/** A run handed to the rooms and not yet answered. */
interface RunOut {
  request: ScriptExecutionRequest;
  answerWith(result?: Partial<ScriptExecutionResult>): void;
}

interface RigOptions {
  listScriptPackages?: () => Array<{ name: string; source: string }>;
  handleHostRequest?: (request: ScriptHostRequest, scope: ScriptVariableScope | null) => Promise<ScriptHostResponse>;
}

/** The rooms' runs held by hand: every run waits until the case answers it. */
function makeRig(options: RigOptions = {}) {
  const out: RunOut[] = [];
  const ended: string[] = [];
  const handled: Array<{
    request: ScriptHostRequest;
    scope: ScriptVariableScope | null;
    ground: ScriptRunGround | null;
  }> = [];
  let closed = 0;
  let opened = 0;
  let answer: RoomAnswerer | undefined;

  function handedOver(request: ScriptExecutionRequest): Promise<ScriptExecutionResult> {
    return new Promise((settle) => {
      out.push({
        request,
        answerWith: (result = {}) =>
          settle({
            executionId: request.executionId,
            succeeded: true,
            assertions: [],
            consoleLog: [],
            durationMs: 1,
            ...result,
          }),
      });
    });
  }

  const scripts = createRoomScriptRuns({
    openRuns(roomAnswer) {
      opened += 1;
      answer = roomAnswer;
      return {
        oneShot: (request: HttpScriptExecution) => handedOver(request),
        hook: (request: SessionScriptExecution) => handedOver(request),
        sessionEnded: (sessionId) => {
          ended.push(sessionId);
        },
        close: () => {
          closed += 1;
        },
      };
    },
    handleHostRequest:
      options.handleHostRequest ??
      (async (request, runScope, runGround) => {
        handled.push({ request, scope: runScope, ground: runGround });
        return { executionId: request.executionId, rpcId: request.rpcId, ok: true, value: 'answered' };
      }),
    ...(options.listScriptPackages !== undefined ? { listScriptPackages: options.listScriptPackages } : {}),
  });

  return {
    scripts,
    out,
    ended,
    handled,
    opened: () => opened,
    closed: () => closed,
    /** One call of a room, as the room states it: under the run's id. */
    call(request: ScriptHostRequest): Promise<ScriptHostResponse> {
      if (answer === undefined) throw new Error('the runs were not opened');
      return answer(request);
    },
  };
}

function ids(executionId: string) {
  return { executionId, rpcId: `${executionId}:1` };
}

describe("a host's scripts in rooms — the run", () => {
  it('opens the runs once, when it is made', () => {
    const rig = makeRig();
    expect(rig.opened()).toBe(1);
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot });
    void rig.scripts.runScript({ kind: 'pre-request', source: 'y;', request: snapshot });
    expect(rig.opened()).toBe(1);
  });

  it('hands a one-shot over under an id made here, with what the script reads, and answers its result', async () => {
    const rig = makeRig({ listScriptPackages: () => [] });
    const ran = rig.scripts.runScript({
      kind: 'post-response',
      source: 'oh.test("ok", () => {});',
      request: snapshot,
      response,
      timeoutMs: 1500,
    });
    expect(rig.out).toHaveLength(1);
    const handed = rig.out[0]?.request;
    expect(handed).toEqual({
      executionId: expect.stringMatching(/^exec-[0-9a-z]+-1$/),
      kind: 'post-response',
      source: 'oh.test("ok", () => {});',
      request: snapshot,
      response,
      timeoutMs: 1500,
      packages: undefined,
    });
    rig.out[0]?.answerWith({ durationMs: 7 });
    await expect(ran).resolves.toEqual({
      executionId: handed?.executionId,
      succeeded: true,
      assertions: [],
      consoleLog: [],
      durationMs: 7,
    });
  });

  it('gives every run an id of its own', () => {
    const rig = makeRig();
    for (const source of ['a;', 'b;', 'c;']) {
      void rig.scripts.runScript({ kind: 'pre-request', source, request: snapshot });
    }
    const made = rig.out.map((run) => run.request.executionId);
    expect(new Set(made).size).toBe(3);
  });

  it.each(['', '   ', '\n\t'])(
    'answers no script (%j) as a run that passed, and hands nothing over',
    async (source) => {
      const listScriptPackages = vi.fn(() => []);
      const rig = makeRig({ listScriptPackages });
      const result = await rig.scripts.runScript({ kind: 'pre-request', source, request: snapshot });
      expect(result).toEqual({
        executionId: expect.stringMatching(/^exec-/),
        succeeded: true,
        assertions: [],
        consoleLog: [],
        durationMs: 0,
      });
      expect(rig.out).toEqual([]);
      expect(listScriptPackages).not.toHaveBeenCalled();
    },
  );

  it('answers a failed run as the rooms answered it', async () => {
    const rig = makeRig();
    const ran = rig.scripts.runScript({ kind: 'pre-request', source: 'for (;;) {}', request: snapshot });
    rig.out[0]?.answerWith({ succeeded: false, error: { name: 'Error', message: 'the script ran out of its time' } });
    await expect(ran).resolves.toMatchObject({
      succeeded: false,
      error: { name: 'Error', message: 'the script ran out of its time' },
    });
  });
});

describe("a host's scripts in rooms — the packages", () => {
  it("reads the active workspace's packages off the sync cache when the run starts", () => {
    cachedPackages.mockClear();
    const rig = makeRig();
    expect(cachedPackages).not.toHaveBeenCalled();
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot });
    expect(cachedPackages).toHaveBeenCalledOnce();
    expect(rig.out[0]?.request.packages).toEqual([{ name: 'cached', source: 'module.exports = { fromCache: true };' }]);
  });

  it("reads the packages of the workspace the run stands in, not the active workspace's", () => {
    cachedPackages.mockClear();
    const rig = makeRig();
    void rig.scripts.runScript({
      kind: 'pre-request',
      source: 'x;',
      request: snapshot,
      ground: { workspaceId: 'ws-2', actsFor: null },
    });
    expect(cachedPackages).not.toHaveBeenCalled();
    expect(rig.out[0]?.request.packages).toEqual([{ name: 'own', source: "module.exports = 'ws-2';" }]);
  });

  it('takes a lister of the host instead, read anew for each run', () => {
    let version = 1;
    const rig = makeRig({ listScriptPackages: () => [{ name: 'own', source: `module.exports = ${version};` }] });
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot });
    version = 2;
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot });
    expect(rig.out.map((run) => run.request.packages)).toEqual([
      [{ name: 'own', source: 'module.exports = 1;' }],
      [{ name: 'own', source: 'module.exports = 2;' }],
    ]);
  });
});

describe("a host's scripts in rooms — the calls", () => {
  it('answers a call of a run that is open, by the servicing, under the scope the run was started with', async () => {
    const rig = makeRig();
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot, scope });
    void rig.scripts.runScript({ kind: 'pre-request', source: 'y;', request: snapshot });
    const [scoped, bare] = rig.out.map((run) => run.request.executionId) as [string, string];

    await expect(rig.call({ ...ids(scoped), op: 'variables.get', name: 'region' })).resolves.toEqual({
      ...ids(scoped),
      ok: true,
      value: 'answered',
    });
    await rig.call({ ...ids(bare), op: 'variables.set', name: 'region', value: 'eu' });
    expect(rig.handled.map((each) => each.scope)).toEqual([scope, null]);
  });

  it('answers a call on the ground its own run was started on, and on none for a run that has none', async () => {
    const ground: ScriptRunGround = { workspaceId: 'ws-2', actsFor: 'user-john-doe' };
    const rig = makeRig();
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot, ground });
    void rig.scripts.runScript({ kind: 'pre-request', source: 'y;', request: snapshot });
    const [grounded, bare] = rig.out.map((run) => run.request.executionId) as [string, string];

    await rig.call({ ...ids(grounded), op: 'variables.set', name: 'region', value: 'eu' });
    await rig.call({ ...ids(bare), op: 'variables.set', name: 'region', value: 'eu' });
    expect(rig.handled.map((each) => each.ground)).toEqual([ground, null]);
  });

  it('refuses a call under an id no run was started with, and the servicing is not asked', async () => {
    const rig = makeRig();
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot });
    await expect(rig.call({ ...ids('exec-forged-1'), op: 'vault.get', ref: 'api_key' })).resolves.toEqual({
      ...ids('exec-forged-1'),
      ok: false,
      error: EXECUTION_ENDED_MESSAGE,
    });
    expect(rig.handled).toEqual([]);
  });

  it('refuses a call that comes after its run was answered', async () => {
    const rig = makeRig();
    const ran = rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot, scope });
    const executionId = rig.out[0]?.request.executionId ?? '';
    await rig.call({ ...ids(executionId), op: 'variables.get', name: 'region' });
    rig.out[0]?.answerWith();
    await ran;
    await expect(rig.call({ ...ids(executionId), op: 'variables.get', name: 'region' })).resolves.toMatchObject({
      ok: false,
      error: EXECUTION_ENDED_MESSAGE,
    });
    expect(rig.handled).toHaveLength(1);
  });

  it("holds a workflow's run to the read-only tier: a write and a send are refused, a read is answered", async () => {
    const rig = makeRig();
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot, hostContext: 'chain', scope });
    const executionId = rig.out[0]?.request.executionId ?? '';

    const written = await rig.call({ ...ids(executionId), op: 'variables.set', name: 'n', value: 'v' });
    const sent = await rig.call({ ...ids(executionId), op: 'sendRequest', request: snapshot });
    expect(written).toMatchObject({ ok: false, error: expect.stringContaining('oh.variables.set is not available') });
    expect(sent).toMatchObject({ ok: false, error: expect.stringContaining('oh.sendRequest is not available') });
    expect(rig.handled).toEqual([]);

    await expect(rig.call({ ...ids(executionId), op: 'variables.get', name: 'n' })).resolves.toMatchObject({
      ok: true,
    });
    expect(rig.handled).toHaveLength(1);
  });

  it("holds a hook of a workflow's session to the same tier", async () => {
    const rig = makeRig();
    void rig.scripts.runScript({
      kind: 'ws-on-message',
      source: 'x;',
      sessionId: 'run-1',
      hook: INBOUND,
      hostContext: 'chain',
    });
    const executionId = rig.out[0]?.request.executionId ?? '';
    await expect(rig.call({ ...ids(executionId), op: 'variables.set', name: 'n', value: 'v' })).resolves.toMatchObject({
      ok: false,
    });
    expect(rig.handled).toEqual([]);
  });

  it('lets what the servicing throws through: none of it is made an answer here', async () => {
    const rig = makeRig({
      handleHostRequest: async () => {
        throw new Error('the store at /var/lib/openheaders/oracle.db is locked');
      },
    });
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot });
    const executionId = rig.out[0]?.request.executionId ?? '';
    await expect(rig.call({ ...ids(executionId), op: 'variables.get', name: 'n' })).rejects.toThrow(
      'the store at /var/lib/openheaders/oracle.db is locked',
    );
  });

  it("notes what the servicing threw in the host's log, with the call's verb and its run and nothing the call carried", async () => {
    const rig = makeRig({
      handleHostRequest: async () => {
        throw new Error('the store at /var/lib/openheaders/oracle.db is locked');
      },
    });
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot });
    const executionId = rig.out[0]?.request.executionId ?? '';
    await expect(
      rig.call({ ...ids(executionId), op: 'variables.set', name: 'apiToken', value: 'sk-live-1' }),
    ).rejects.toThrow();

    expect(noted).toHaveLength(1);
    expect(noted[0]).toContain(`script-host variables.set of run ${executionId} failed inside the host: `);
    expect(noted[0]).toContain('the store at /var/lib/openheaders/oracle.db is locked');
    expect(noted[0]).not.toContain('apiToken');
    expect(noted[0]).not.toContain('sk-live-1');
  });

  it('notes nothing for an answer, for a refusal the servicing means, or for a call the ledger refused', async () => {
    const rig = makeRig({
      handleHostRequest: async (request) =>
        request.op === 'variables.set'
          ? { ...ids(request.executionId), ok: false, error: 'oh.variables.set: empty variable name' }
          : { ...ids(request.executionId), ok: true, value: 'eu' },
    });
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot });
    const executionId = rig.out[0]?.request.executionId ?? '';

    await expect(rig.call({ ...ids(executionId), op: 'variables.get', name: 'region' })).resolves.toMatchObject({
      ok: true,
    });
    await expect(rig.call({ ...ids(executionId), op: 'variables.set', name: ' ', value: 'v' })).resolves.toEqual({
      ...ids(executionId),
      ok: false,
      error: 'oh.variables.set: empty variable name',
    });
    await expect(rig.call({ ...ids('exec-forged-1'), op: 'vault.get', ref: 'api_key' })).resolves.toMatchObject({
      ok: false,
    });
    expect(noted).toEqual([]);
  });
});

describe("a host's scripts in rooms — sessions and the end", () => {
  it("hands a hook to its session's room with the session and the hook's input, under an id of its own", async () => {
    const rig = makeRig({ listScriptPackages: () => [] });
    const ran = rig.scripts.runScript({
      kind: 'ws-on-message',
      source: 'oh.session.n = 1;',
      sessionId: 'send-1',
      hook: INBOUND,
    });
    expect(rig.out[0]?.request).toEqual({
      executionId: expect.stringMatching(/^exec-[0-9a-z]+-1$/),
      kind: 'ws-on-message',
      source: 'oh.session.n = 1;',
      sessionId: 'send-1',
      hook: INBOUND,
      timeoutMs: undefined,
      packages: undefined,
    });
    rig.out[0]?.answerWith();
    await expect(ran).resolves.toMatchObject({ executionId: rig.out[0]?.request.executionId, succeeded: true });
  });

  it("lets a session's room go at its end, and no other's", () => {
    const rig = makeRig();
    void rig.scripts.runScript({ kind: 'ws-on-message', source: 'x;', sessionId: 'send-1', hook: INBOUND });
    void rig.scripts.runScript({ kind: 'ws-on-message', source: 'x;', sessionId: 'send-2', hook: INBOUND });
    rig.scripts.endSession('send-1');
    expect(rig.ended).toEqual(['send-1']);
    expect(rig.closed()).toBe(0);
  });

  it('lets every room go at the dispose', () => {
    const rig = makeRig();
    void rig.scripts.runScript({ kind: 'pre-request', source: 'x;', request: snapshot });
    rig.scripts.dispose();
    expect(rig.closed()).toBe(1);
  });
});
