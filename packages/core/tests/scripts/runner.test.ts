/**
 * Runner core — the session context: `oh.session` persists across the
 * hook calls of one session and nowhere else, each call still runs in
 * a fresh scope, the object cannot be reassigned, and `endScriptSession`
 * drops it. One-shot executions (no `sessionId`) have no `oh.session`.
 * And the run's time: the core holds a run by the hold its host hands
 * in, and names no timer of its own.
 */

import type {
  RequestSnapshot,
  ScriptExecutionRequest,
  ScriptHostRequest,
  SessionHookInput,
} from '@openheaders/core/scripts';
import { type HoldToTime, holdByTimer } from '@openheaders/core/scripts/run-deadline';
import { endScriptSession, executeScript, type ScriptRunnerDeps } from '@openheaders/core/scripts/runner';
import { afterEach, describe, expect, it, vi } from 'vitest';

const REQUEST: RequestSnapshot = {
  method: 'GET',
  url: 'https://api.openheaders.io/v1/ping',
  headers: [],
  params: [],
  pathParams: [],
  body: { type: 'none' },
};

let executions = 0;

/** A session hook's input — the On message shape stands in for any. */
const INBOUND: SessionHookInput = {
  kind: 'ws-on-message',
  message: { direction: 'down', text: 'hi', dataBase64: 'aGk=', binary: false, index: 0 },
};

async function run(source: string, sessionId?: string) {
  executions += 1;
  const req: ScriptExecutionRequest =
    sessionId === undefined
      ? { executionId: `exec-${executions}`, kind: 'pre-request', source, request: REQUEST }
      : { executionId: `exec-${executions}`, kind: 'ws-on-message', source, sessionId, hook: INBOUND };
  return executeScript(req, {
    sendHostRequest: async (request: ScriptHostRequest) => ({
      executionId: request.executionId,
      rpcId: request.rpcId,
      ok: true,
      value: null,
    }),
    holdToTime: holdByTimer,
  });
}

const logged = (result: Awaited<ReturnType<typeof run>>): string[] => result.consoleLog.map((e) => e.args.join(' '));

describe('executeScript — one-shot executions', () => {
  it('exposes the resolved path parameters read-only on oh.request', async () => {
    executions += 1;
    const result = await executeScript(
      {
        executionId: `exec-${executions}`,
        kind: 'pre-request',
        source: `console.log(JSON.stringify(oh.request.pathParams)); oh.request.pathParams.push({ key: 'x', value: 'y' }); console.log(oh.request.pathParams.length);`,
        request: { ...REQUEST, pathParams: [{ key: 'id', value: '42' }] },
      },
      {
        sendHostRequest: async (request) => ({
          executionId: request.executionId,
          rpcId: request.rpcId,
          ok: true,
          value: null,
        }),
        holdToTime: holdByTimer,
      },
    );
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual(['[{"key":"id","value":"42"}]', '1']);
    expect(result.mutation).toBeUndefined();
  });

  it('exposes no oh.session without a session id', async () => {
    const result = await run(`console.log(typeof oh.session);`);
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual(['undefined']);
  });

  it('runs every execution in a fresh scope', async () => {
    await run(`var marker = 'first';`);
    const result = await run(`console.log(typeof marker);`);
    expect(logged(result)).toEqual(['undefined']);
  });

  it('writes a console value that has no JSON as the language writes it, so every argument is a text', async () => {
    const result = await run(
      `console.log(undefined, () => 1, Symbol('mark'), null, 7, 'text', { a: undefined }, [undefined]);
       console.warn(oh.session);`,
    );
    expect(result.succeeded).toBe(true);
    expect(result.consoleLog.map((entry) => entry.args)).toEqual([
      ['undefined', '() => 1', 'Symbol(mark)', 'null', '7', 'text', '{}', '[null]'],
      ['undefined'],
    ]);
  });

  it('names such a value in a failed expectation', async () => {
    const result = await run(`await oh.test('compares', () => { oh.expect(() => 1).toBe(Symbol('mark')); });`);
    expect(result.assertions).toMatchObject([
      { name: 'compares', passed: false, message: 'expected () => 1 to be Symbol(mark)' },
    ]);
  });
});

describe('executeScript — session context', () => {
  it('shares oh.session across the hook calls of one session', async () => {
    await run(`oh.session.count = (oh.session.count ?? 0) + 1;`, 'session-a');
    await run(`oh.session.count = (oh.session.count ?? 0) + 1;`, 'session-a');
    const result = await run(`console.log(oh.session.count);`, 'session-a');
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual(['2']);
    endScriptSession('session-a');
  });

  it('keeps sessions apart', async () => {
    await run(`oh.session.token = 'alpha';`, 'session-b');
    const result = await run(`console.log(typeof oh.session.token);`, 'session-c');
    expect(logged(result)).toEqual(['undefined']);
    endScriptSession('session-b');
    endScriptSession('session-c');
  });

  it('keeps each hook call in a fresh scope — only oh.session carries state', async () => {
    await run(`let local = 1; oh.session.seen = true;`, 'session-d');
    const result = await run(`console.log(typeof local, oh.session.seen);`, 'session-d');
    expect(logged(result)).toEqual(['undefined true']);
    endScriptSession('session-d');
  });

  it('refuses to reassign oh.session', async () => {
    const result = await run(`oh.session = { detached: true };`, 'session-e');
    expect(result.succeeded).toBe(false);
    expect(result.error?.name).toBe('TypeError');
    const after = await run(`console.log(typeof oh.session.detached);`, 'session-e');
    expect(logged(after)).toEqual(['undefined']);
    endScriptSession('session-e');
  });

  it('reuses the compiled hook and compiles an edited source afresh', async () => {
    const first = await run(`oh.session.n = (oh.session.n ?? 0) + 1; console.log('v1', oh.session.n);`, 'session-f');
    const second = await run(`oh.session.n = (oh.session.n ?? 0) + 1; console.log('v1', oh.session.n);`, 'session-f');
    const edited = await run(`oh.session.n = (oh.session.n ?? 0) + 10; console.log('v2', oh.session.n);`, 'session-f');
    expect(logged(first)).toEqual(['v1 1']);
    expect(logged(second)).toEqual(['v1 2']);
    expect(logged(edited)).toEqual(['v2 12']);
    endScriptSession('session-f');
  });

  it('folds a syntax error into the failed result without poisoning the session', async () => {
    const broken = await run(`oh.session.x = ;`, 'session-g');
    expect(broken.succeeded).toBe(false);
    expect(broken.error?.name).toBe('SyntaxError');
    const fixed = await run(`oh.session.x = 1; console.log(oh.session.x);`, 'session-g');
    expect(fixed.succeeded).toBe(true);
    expect(logged(fixed)).toEqual(['1']);
    endScriptSession('session-g');
  });

  it('endScriptSession drops the state; the next hook starts clean', async () => {
    await run(`oh.session.count = 5;`, 'session-h');
    endScriptSession('session-h');
    const result = await run(`console.log(typeof oh.session.count);`, 'session-h');
    expect(logged(result)).toEqual(['undefined']);
    endScriptSession('session-h');
    expect(() => endScriptSession('never-ran')).not.toThrow();
  });
});

describe('executeScript — a run is held to its time by the hold its host hands in', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function heldBy(holdToTime: HoldToTime): ScriptRunnerDeps {
    return {
      sendHostRequest: async (request) => ({
        executionId: request.executionId,
        rpcId: request.rpcId,
        ok: true,
        value: null,
      }),
      holdToTime,
    };
  }

  function oneShot(source: string, timeoutMs?: number): ScriptExecutionRequest {
    executions += 1;
    return {
      executionId: `exec-${executions}`,
      kind: 'pre-request',
      source,
      request: REQUEST,
      ...(timeoutMs === undefined ? {} : { timeoutMs }),
    };
  }

  it("fails a script that outlasts the timer's hold, with what it produced first", async () => {
    const result = await executeScript(
      oneShot(`console.log('before'); await new Promise(() => {});`, 40),
      heldBy(holdByTimer),
    );
    expect(result.succeeded).toBe(false);
    expect(result.error).toMatchObject({ name: 'Error', message: 'Script exceeded 40 ms timeout' });
    expect(logged(result)).toEqual(['before']);
    expect(result.assertions).toEqual([
      { name: 'script error', passed: false, message: 'Script exceeded 40 ms timeout' },
    ]);
  });

  it.each([
    ['the default when none is asked', undefined, 5000],
    ['the time asked', 1200, 1200],
    ['the most a script may have when more is asked', 90_000, 30_000],
  ])('asks the hold for %s', async (_name, asked, held) => {
    const heldFor: number[] = [];
    await executeScript(
      oneShot(`oh.setHeader('X-Run', '1');`, asked),
      heldBy((run, ms) => {
        heldFor.push(ms);
        return run;
      }),
    );
    expect(heldFor).toEqual([held]);
  });

  it('sets no timer of its own under a hold that holds nothing', async () => {
    const timers = vi.spyOn(globalThis, 'setTimeout');
    const result = await executeScript(
      oneShot(`await oh.variables.get('token'); console.log('ran');`),
      heldBy((run) => run),
    );
    expect(logged(result)).toEqual(['ran']);
    expect(timers).not.toHaveBeenCalled();
  });

  it('fails a run with what its hold rejected with', async () => {
    const result = await executeScript(
      oneShot(`console.log('ran');`),
      heldBy(() => Promise.reject(new Error('held no longer'))),
    );
    expect(result.succeeded).toBe(false);
    expect(result.error).toMatchObject({ message: 'held no longer' });
    expect(logged(result)).toEqual(['ran']);
  });
});

describe('executeScript — what a run makes goes where its host says', () => {
  function madeNoted() {
    const made: Array<[string, unknown]> = [];
    const deps: ScriptRunnerDeps = {
      sendHostRequest: async (request) => ({
        executionId: request.executionId,
        rpcId: request.rpcId,
        ok: true,
        value: null,
      }),
      holdToTime: holdByTimer,
      made: {
        consoleLine: (entry) => {
          made.push(['line', entry]);
        },
        assertion: (assertion) => {
          made.push(['test', assertion]);
        },
      },
    };
    return { made, deps };
  }

  function oneShot(source: string, timeoutMs?: number): ScriptExecutionRequest {
    executions += 1;
    return {
      executionId: `exec-${executions}`,
      kind: 'pre-request',
      source,
      request: REQUEST,
      ...(timeoutMs === undefined ? {} : { timeoutMs }),
    };
  }

  it('keeps both lists in the result when the host hands in nowhere for them to go', async () => {
    const result = await run(`console.log('a line'); await oh.test('holds', () => {});`);
    expect(logged(result)).toEqual(['a line']);
    expect(result.assertions).toMatchObject([{ name: 'holds', passed: true }]);
  });

  it('hands each line and each test result over at the moment it is made, in the order made', async () => {
    const { made, deps } = madeNoted();
    const seen: number[] = [];
    await executeScript(
      oneShot(
        `console.warn('first', 2);
         await oh.test('holds', () => {});
         await oh.variables.get('token');
         await oh.test('fails', () => { throw new Error('not that'); });
         console.log('last');`,
      ),
      {
        ...deps,
        sendHostRequest: async (request) => {
          // What was made before the script's first wait is out before the wait is answered.
          seen.push(made.length);
          return { executionId: request.executionId, rpcId: request.rpcId, ok: true, value: null };
        },
      },
    );
    expect(seen).toEqual([2]);
    expect(made).toEqual([
      ['line', { level: 'warn', args: ['first', '2'], timeMs: expect.any(Number) }],
      ['test', { name: 'holds', passed: true, durationMs: expect.any(Number) }],
      ['test', { name: 'fails', passed: false, message: 'not that', durationMs: expect.any(Number) }],
      ['line', { level: 'log', args: ['last'], timeMs: expect.any(Number) }],
    ]);
  });

  it('carries neither list in the result then: they are with whoever took them', async () => {
    const { deps } = madeNoted();
    const result = await executeScript(oneShot(`console.log('a line'); await oh.test('holds', () => {});`), deps);
    expect(result.succeeded).toBe(true);
    expect(result.consoleLog).toEqual([]);
    expect(result.assertions).toEqual([]);
  });

  it("hands over the failure of a script as one more test result, a package's lines among the rest", async () => {
    const { made, deps } = madeNoted();
    const result = await executeScript(
      {
        ...oneShot(`oh.require('says'); throw new TypeError('not that');`),
        packages: [{ name: 'says', source: `console.info('from a package');` }],
      },
      deps,
    );
    expect(result.error).toMatchObject({ name: 'TypeError', message: 'not that' });
    expect(result.assertions).toEqual([]);
    expect(made).toEqual([
      ['line', { level: 'info', args: ['from a package'], timeMs: expect.any(Number) }],
      ['test', { name: 'script error', passed: false, message: 'not that' }],
    ]);
  });

  it('has handed over what a run made before its hold gave it up', async () => {
    const { made, deps } = madeNoted();
    const result = await executeScript(oneShot(`console.log('before'); await new Promise(() => {});`, 40), deps);
    expect(result.error).toMatchObject({ message: 'Script exceeded 40 ms timeout' });
    expect(made).toEqual([
      ['line', { level: 'log', args: ['before'], timeMs: expect.any(Number) }],
      ['test', { name: 'script error', passed: false, message: 'Script exceeded 40 ms timeout' }],
    ]);
  });
});
