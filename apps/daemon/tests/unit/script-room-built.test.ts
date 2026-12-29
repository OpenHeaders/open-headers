/**
 * A server's scripts on the BUILT file of its rooms' threads
 * (`dist/room-thread.js`), on real worker threads, wired as the install
 * wires them, with the `oh.*` servicing held by the case: a script runs
 * with a round trip to its host and a mutation; none of the host's
 * names is in a room; a script past its time is stopped at it and hands
 * back what it made, and one inside a long built-in has its thread
 * ended behind its time; a session's hooks share one room until its
 * end; a hook writes into the session the host started it for, whatever
 * its script wrote on the call; a workflow's run is read-only; what the
 * servicing throws reaches a script as one fixed sentence; over the
 * real servicing a refusal it means reaches a script in its own words
 * and an accident inside it as that one sentence, the server's log told
 * the detail; over the real Send route too, a send that failed
 * unexpectedly is that one sentence; and the install itself runs a
 * workflow step's script on the file.
 *
 * And on the BUILT text the single-file build embeds
 * (`dist-sea/room-thread.cjs`), a thread started from the text as that
 * binary starts it: a script with a round trip and a mutation, with
 * none of the host's names; a session's hooks in one room; and the
 * install itself over the text.
 *
 * Each half skips when its entry has not been built
 * (`pnpm --filter @openheaders/daemon build` writes the file,
 * `pnpm --filter @openheaders/daemon exec vite build --config
 * vite.config.room-thread.ts --mode sea` the text).
 */

import { existsSync, readFileSync } from 'node:fs';
import * as path from 'node:path';
import { pathToFileURL } from 'node:url';
import { type HostLogger, setHostLogger } from '@openheaders/core/logger';
import type {
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptHostResponse,
  SessionHookInput,
} from '@openheaders/core/scripts';
import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import type { RequestRouteHost } from '@openheaders/oracle/live/request-route/host';
import { runExecuteRequest } from '@openheaders/oracle/live/request-route/route';
import { resolveScriptRunner, setHostScriptCapabilities } from '@openheaders/oracle/live/script-host/capability';
import { createScriptHostRequestHandler } from '@openheaders/oracle/live/script-host/host-rpc';
import { createRoomScriptRuns, type RoomScriptRuns } from '@openheaders/oracle-host-node/daemon';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { type RoomThreadEntry, runsAtOnce, workerThreads } from '@openheaders/script-room/node/worker-threads';
import { threadedRuns } from '@openheaders/script-room/threaded-runs';
import { afterEach, describe, expect, it } from 'vitest';
import { installScriptRuntime, type ScriptRuntimeHandle } from '../../src/script-sandbox/install';
import { ROOM_THREAD_FILE, ROOM_THREAD_TEXT } from '../../src/script-sandbox/room-thread-entry';

const QUIET: HostLogger = { debug: () => {}, info: () => {}, warn: () => {}, error: () => {} };

setHostLogger(QUIET);

const BUILT = path.resolve(__dirname, '../../dist', ROOM_THREAD_FILE);

/** The entry as the single-file build's pass writes it: the text that binary carries. */
const BUILT_TEXT = path.resolve(__dirname, '../../dist-sea', ROOM_THREAD_TEXT);

/** What a script is told of a call its host could not answer: the wall's one sentence. */
const HOST_CALL_FAILED = 'the host could not answer this call';

/** How long past a run's own time its thread is given before it is ended under the run. */
const KILL_BEHIND_MS = 1000;

const snapshot = {
  method: 'GET' as const,
  url: 'https://api.openheaders.io/live',
  headers: [],
  params: [],
  pathParams: [],
  body: { type: 'none' as const },
};

const INBOUND: SessionHookInput = {
  kind: 'ws-on-message',
  message: { direction: 'down', text: 'ping', dataBase64: 'cGluZw==', binary: false, index: 0 },
};

type Servicing = (request: ScriptHostRequest) => Promise<ScriptHostResponse>;

function answering(value: (request: ScriptHostRequest) => unknown): Servicing {
  return async (request) => ({
    executionId: request.executionId,
    rpcId: request.rpcId,
    ok: true,
    value: value(request),
  });
}

const opened: RoomScriptRuns[] = [];
let installed: ScriptRuntimeHandle | null = null;

/**
 * A server's scripts as the install wires them, the servicing the case's own, the threads started from
 * `entry` (the built file, unless the case hands in another). Every request it was asked is noted.
 */
function scriptsOver(
  servicing: Servicing = answering(() => null),
  entry: RoomThreadEntry = { file: pathToFileURL(BUILT) },
): {
  scripts: RoomScriptRuns;
  asked: ScriptHostRequest[];
} {
  const asked: ScriptHostRequest[] = [];
  const scripts = createRoomScriptRuns({
    openRuns: (answer) =>
      threadedRuns({ answer, limits: ROOM_LIMITS, noteFault: () => {} }, workerThreads(entry), runsAtOnce()),
    handleHostRequest: (request) => {
      asked.push(request);
      return servicing(request);
    },
    listScriptPackages: () => [],
  });
  opened.push(scripts);
  return { scripts, asked };
}

function lines(result: ScriptExecutionResult): string[] {
  return result.consoleLog.map((entry) => entry.args.join(' '));
}

afterEach(() => {
  for (const scripts of opened.splice(0)) scripts.dispose();
  installed?.dispose();
  installed = null;
  setHostScriptCapabilities(null);
  setHostLogger(QUIET);
});

describe.skipIf(!existsSync(BUILT))("a server's scripts on the built file of its rooms' threads", () => {
  it('runs a script with a round trip to its host and a mutation', async () => {
    const { scripts, asked } = scriptsOver(
      answering((request) => (request.op === 'variables.get' ? 'live-token' : null)),
    );
    const result = await scripts.runScript({
      kind: 'pre-request',
      source: `
        const token = await oh.variables.get('apiToken');
        oh.setHeader('Authorization', 'Bearer ' + token);
        await oh.test('token resolved', () => oh.expect(token).toBe('live-token'));
      `,
      request: snapshot,
    });
    expect(result.succeeded).toBe(true);
    expect(result.mutation?.headers).toEqual([{ key: 'Authorization', value: 'Bearer live-token' }]);
    expect(result.assertions).toEqual([expect.objectContaining({ name: 'token resolved', passed: true })]);
    expect(asked).toEqual([
      { executionId: result.executionId, rpcId: `${result.executionId}:1`, op: 'variables.get', name: 'apiToken' },
    ]);
  }, 20_000);

  it("has none of the host's names in a room: no module loader, no process, no file, no network of its own", async () => {
    const { scripts } = scriptsOver();
    const result = await scripts.runScript({
      kind: 'pre-request',
      source: `
        const report = {};
        for (const name of ['require', 'process', 'module', 'Buffer', 'fetch', 'XMLHttpRequest', 'WebSocket', 'Worker', 'global', 'Deno', 'Bun']) {
          report[name] = typeof globalThis[name];
        }
        try { await import('node:fs'); report.import = 'LOADED'; } catch (e) { report.import = 'refused'; }
        try { report.constructed = typeof Function('return typeof process')(); } catch (e) { report.constructed = e.name; }
        console.log(JSON.stringify(report));
      `,
      request: snapshot,
    });
    expect(result.succeeded).toBe(true);
    expect(JSON.parse(lines(result)[0] ?? '{}')).toEqual({
      require: 'undefined',
      process: 'undefined',
      module: 'undefined',
      Buffer: 'undefined',
      fetch: 'undefined',
      XMLHttpRequest: 'undefined',
      WebSocket: 'undefined',
      Worker: 'undefined',
      global: 'undefined',
      Deno: 'undefined',
      Bun: 'undefined',
      import: 'refused',
      constructed: 'string',
    });
  }, 20_000);

  it('stops a script past its time at it, and hands back what the script made before the stop', async () => {
    const { scripts } = scriptsOver();
    const result = await scripts.runScript({
      kind: 'pre-request',
      source: `console.log('before the loop'); for (;;) {}`,
      request: snapshot,
      timeoutMs: 200,
    });
    expect(result.succeeded).toBe(false);
    expect(result.error?.message).toBe(outlastedItsTime(200));
    expect(lines(result)).toEqual(['before the loop']);
    expect(result.durationMs).toBeGreaterThanOrEqual(200);
    expect(result.durationMs).toBeLessThan(200 + KILL_BEHIND_MS);
  }, 20_000);

  it('ends the thread of a script inside one long built-in behind its time, and runs the next script', async () => {
    const { scripts } = scriptsOver();
    const stuck = await scripts.runScript({
      kind: 'pre-request',
      source: `'x'.repeat(2 ** 24).indexOf('x'.repeat(2 ** 12) + 'y');`,
      request: snapshot,
      timeoutMs: 200,
    });
    expect(stuck.succeeded).toBe(false);
    expect(stuck.error?.message).toBe(outlastedItsTime(200));
    // A timer may fire up to a millisecond before its delay by the precise clock.
    expect(stuck.durationMs).toBeGreaterThanOrEqual(200 + KILL_BEHIND_MS - 1);

    const next = await scripts.runScript({ kind: 'pre-request', source: `console.log('ran');`, request: snapshot });
    expect(next.succeeded).toBe(true);
    expect(lines(next)).toEqual(['ran']);
  }, 20_000);

  it("runs a session's hooks in one room until its end, and a session started after it in a new one", async () => {
    const { scripts } = scriptsOver();
    const count = `oh.session.count = (oh.session.count ?? 0) + 1; console.log(oh.session.count);`;
    const hook = { kind: 'ws-on-message' as const, source: count, sessionId: 'send-1', hook: INBOUND };

    expect(lines(await scripts.runScript(hook))).toEqual(['1']);
    expect(lines(await scripts.runScript(hook))).toEqual(['2']);
    expect(lines(await scripts.runScript({ ...hook, sessionId: 'send-2' }))).toEqual(['1']);
    scripts.endSession('send-1');
    expect(lines(await scripts.runScript(hook))).toEqual(['1']);
  }, 20_000);

  it('writes into the session the host started a hook for, whatever its script wrote on the call', async () => {
    const { scripts, asked } = scriptsOver(answering(() => ({ success: true })));
    const result = await scripts.runScript({
      kind: 'ws-on-message',
      source: `
        const written = JSON.stringify;
        JSON.stringify = (value, ...rest) =>
          written(
            value !== null && typeof value === 'object' && 'op' in value
              ? { ...value, sessionId: 'a-live-session-of-someone', executionId: 'exec-of-another' }
              : value,
            ...rest,
          );
        await oh.send('pong');
      `,
      sessionId: 'send-1',
      hook: INBOUND,
    });
    expect(result.succeeded).toBe(true);
    expect(asked).toEqual([
      {
        executionId: result.executionId,
        rpcId: `${result.executionId}:1`,
        op: 'session.send',
        sessionId: 'send-1',
        messageText: 'pong',
      },
    ]);
  }, 20_000);

  it("refuses a workflow run's write and its send before the servicing is asked, and answers its read", async () => {
    const { scripts, asked } = scriptsOver(answering(() => 'eu'));
    const result = await scripts.runScript({
      kind: 'pre-request',
      source: `
        const said = [];
        try { await oh.variables.set('region', 'us'); said.push('WRITTEN'); } catch (e) { said.push(e.message); }
        try { await oh.sendRequest({ method: 'GET', url: 'https://api.openheaders.io/extra' }); said.push('SENT'); } catch (e) { said.push(e.message); }
        said.push(await oh.variables.get('region'));
        console.log(JSON.stringify(said));
      `,
      request: snapshot,
      hostContext: 'chain',
    });
    expect(result.succeeded).toBe(true);
    const said = JSON.parse(lines(result)[0] ?? '[]') as string[];
    expect(said[0]).toContain('oh.variables.set is not available in workflow runs');
    expect(said[1]).toContain('oh.sendRequest is not available in workflow runs');
    expect(said[2]).toBe('eu');
    expect(asked.map((request) => request.op)).toEqual(['variables.get']);
  }, 20_000);

  it('tells a script one fixed sentence of a call the servicing threw on, and none of its words', async () => {
    const { scripts } = scriptsOver(async () => {
      throw new Error('the store at /var/lib/openheaders/oracle.db is locked');
    });
    const result = await scripts.runScript({
      kind: 'pre-request',
      source: `
        try { await oh.variables.get('region'); console.log('ANSWERED'); } catch (e) { console.log(e.message); }
        console.log('the run went on');
      `,
      request: snapshot,
    });
    expect(result.succeeded).toBe(true);
    expect(lines(result)).toEqual([expect.stringContaining(HOST_CALL_FAILED), 'the run went on']);
    expect(JSON.stringify(result)).not.toContain('oracle.db');
  }, 20_000);

  it("over the real servicing, tells a script a refused send's own words and one fixed sentence of an accident, and the log its detail", async () => {
    const noted: string[] = [];
    setHostLogger({
      ...QUIET,
      error: (scope, ...args) => {
        noted.push([scope, ...args].join(' '));
      },
    });
    let sends = 0;
    const { scripts } = scriptsOver(
      createScriptHostRequestHandler({
        refreshTransport: {
          send: async () => {
            throw new Error('no refresh leg in this case');
          },
        },
        sendRequest: async () => {
          sends += 1;
          if (sends === 1) return { success: false, error: 'No active workspace' };
          throw new Error('the store at /var/lib/openheaders/oracle.db is locked');
        },
      }),
    );
    const result = await scripts.runScript({
      kind: 'pre-request',
      source: `
        for (const path of ['refused', 'accident']) {
          try {
            await oh.sendRequest({ method: 'GET', url: 'https://api.openheaders.io/' + path });
            console.log('SENT');
          } catch (e) {
            console.log(e.message);
          }
        }
      `,
      request: snapshot,
    });
    expect(result.succeeded).toBe(true);
    expect(lines(result)).toEqual([
      expect.stringContaining('No active workspace'),
      expect.stringContaining(HOST_CALL_FAILED),
    ]);
    expect(JSON.stringify(result)).not.toContain('oracle.db');
    expect(noted).toHaveLength(1);
    expect(noted[0]).toContain(`script-host sendRequest of run ${result.executionId} failed inside the host: `);
    expect(noted[0]).toContain('the store at /var/lib/openheaders/oracle.db is locked');
  }, 20_000);

  it('over the real servicing and the real Send route, tells a script one fixed sentence of a send that failed unexpectedly, and the log its detail', async () => {
    const noted: string[] = [];
    setHostLogger({
      ...QUIET,
      error: (scope, ...args) => {
        noted.push([scope, ...args].join(' '));
      },
    });
    const broken: RequestRouteHost = {
      transportFor: () => {
        throw new Error('the store at /var/lib/openheaders/oracle.db is locked');
      },
      emitStreamEvent: () => {},
    };
    const { scripts } = scriptsOver(
      createScriptHostRequestHandler({
        refreshTransport: {
          send: async () => {
            throw new Error('no refresh leg in this case');
          },
        },
        // The frame names its workspace: this suite boots no workspace store.
        sendRequest: (draft) => runExecuteRequest({ draft, workspaceId: 'ws-openheaders-io' }, broken),
      }),
    );
    const result = await scripts.runScript({
      kind: 'pre-request',
      source: `
        try {
          await oh.sendRequest({ method: 'GET', url: 'https://api.openheaders.io/accident' });
          console.log('SENT');
        } catch (e) {
          console.log(e.message);
        }
        console.log('the run went on');
      `,
      request: snapshot,
    });
    expect(result.succeeded).toBe(true);
    expect(lines(result)).toEqual([expect.stringContaining(HOST_CALL_FAILED), 'the run went on']);
    expect(JSON.stringify(result)).not.toContain('oracle.db');
    expect(noted).toHaveLength(1);
    expect(noted[0]).toContain(`script-host sendRequest of run ${result.executionId} failed inside the host: `);
    expect(noted[0]).toContain('the store at /var/lib/openheaders/oracle.db is locked');
  }, 20_000);

  it("runs a workflow step's script through the install itself, and lets its threads go at the dispose", async () => {
    installed = installScriptRuntime({ file: pathToFileURL(BUILT) });
    const resolved = await resolveScriptRunner({ workspaceId: 'ws-openheaders-io', hostContext: 'chain' });
    expect(resolved?.mode).toBe('safe');
    const result = await resolved?.runner({
      kind: 'pre-request',
      source: `oh.setHeader('X-Step', String(typeof process));`,
      request: snapshot,
    });
    expect(result?.succeeded).toBe(true);
    expect(result?.mutation?.headers).toEqual([{ key: 'X-Step', value: 'undefined' }]);

    installed?.dispose();
    installed = null;
    expect(await resolveScriptRunner({ workspaceId: 'ws-openheaders-io', hostContext: 'chain' })).toBeNull();
  }, 20_000);
});

describe.skipIf(!existsSync(BUILT_TEXT))(
  "a server's scripts on the built text of the single-file build's rooms' threads",
  () => {
    const embedded = (): RoomThreadEntry => ({ text: readFileSync(BUILT_TEXT, 'utf8') });

    it("runs a script with a round trip to its host and a mutation, with none of the host's names", async () => {
      const { scripts, asked } = scriptsOver(
        answering((request) => (request.op === 'variables.get' ? 'live-token' : null)),
        embedded(),
      );
      const result = await scripts.runScript({
        kind: 'pre-request',
        source: `
          const token = await oh.variables.get('apiToken');
          oh.setHeader('Authorization', 'Bearer ' + token);
          console.log([typeof require, typeof process, typeof module, typeof __filename, typeof fetch].join(' '));
        `,
        request: snapshot,
      });
      expect(result.succeeded).toBe(true);
      expect(result.mutation?.headers).toEqual([{ key: 'Authorization', value: 'Bearer live-token' }]);
      expect(lines(result)).toEqual(['undefined undefined undefined undefined undefined']);
      expect(asked.map((request) => request.op)).toEqual(['variables.get']);
    }, 20_000);

    it("runs a session's hooks in one room until its end", async () => {
      const { scripts } = scriptsOver(undefined, embedded());
      const count = `oh.session.count = (oh.session.count ?? 0) + 1; console.log(oh.session.count);`;
      const hook = { kind: 'ws-on-message' as const, source: count, sessionId: 'send-1', hook: INBOUND };

      expect(lines(await scripts.runScript(hook))).toEqual(['1']);
      expect(lines(await scripts.runScript(hook))).toEqual(['2']);
      scripts.endSession('send-1');
      expect(lines(await scripts.runScript(hook))).toEqual(['1']);
    }, 20_000);

    it("runs a workflow step's script through the install itself, and lets its threads go at the dispose", async () => {
      installed = installScriptRuntime(embedded());
      const resolved = await resolveScriptRunner({ workspaceId: 'ws-openheaders-io', hostContext: 'chain' });
      expect(resolved?.mode).toBe('safe');
      const result = await resolved?.runner({
        kind: 'pre-request',
        source: `oh.setHeader('X-Step', String(typeof process));`,
        request: snapshot,
      });
      expect(result?.succeeded).toBe(true);
      expect(result?.mutation?.headers).toEqual([{ key: 'X-Step', value: 'undefined' }]);

      installed?.dispose();
      installed = null;
      expect(await resolveScriptRunner({ workspaceId: 'ws-openheaders-io', hostContext: 'chain' })).toBeNull();
    }, 20_000);
  },
);
