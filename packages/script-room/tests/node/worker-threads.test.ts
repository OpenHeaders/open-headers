/**
 * A node host's runs on real worker threads, end to end: the entry as
 * a host's build makes it (`./built-entry`), the built engine on the
 * thread, the host's answerer on this one. What only a thread's end can
 * do is here: a script the room's own deadline cannot stop.
 */

import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { build } from 'esbuild';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { ENGINE_WASM_BASE64 } from '../../src/engine/built/engine-bytes';
import { HOST_CALL_FAILED } from '../../src/engine/text-wall';
import { INSIDE_RUNNER_TEXT } from '../../src/inside/built/runner-text';
import type { RoomLimits } from '../../src/limits';
import {
  LEAST_RUNS_AT_ONCE,
  MOST_SESSIONS_AT_ONCE,
  type RoomThreadEntry,
  runsAtOnce,
  workerThreads,
} from '../../src/node/worker-threads';
import { ROOM_FAILED, SESSION_SCRIPTS_STOPPED } from '../../src/run-result';
import { KILL_BEHIND_MS } from '../../src/threads/room-thread';
import { type RunsAtOnce, type ThreadedRuns, threadedRuns, tooManySessions } from '../../src/threads/threaded-runs';
import { answered, logged, MIB, makeHook, makeOneShot, type NotingRunHost, notingRunHost, RUN_ID } from '../runs';
import { type BuiltEntry, buildThreadEntry } from './built-entry';

const TIME_MS = 300;
const OTHER_SESSION = 'send-4';

/**
 * Scripts inside ONE built-in of the engine for far longer than a run's time: nothing in the room polls them.
 * Both are minutes of work on a quiet machine, so neither ends by itself before its thread is ended.
 */
const NEVER_FOUND = `'x'.repeat(2 ** 12) + 'y'`;
const INSIDE_ONE_BUILT_IN: [name: string, source: string][] = [
  ['a search for a long text that is never found', `'x'.repeat(2 ** 24).indexOf(${NEVER_FOUND});`],
  ['a long text replaced wherever it is found, and it never is', `'x'.repeat(2 ** 24).replaceAll(${NEVER_FOUND}, '');`],
];
const [[, STUCK]] = INSIDE_ONE_BUILT_IN;

const COUNT = `oh.session.count = (oh.session.count ?? 0) + 1; console.log(oh.session.count);`;
const CLEAN = `console.log(typeof leftBehind, typeof ({}).polluted, [1, 2].push(3));`;
const CLEAN_LINE = 'undefined undefined 3';

/** An entry that says it is ready and ends its thread at the first run it is given. */
const ENDS_UNDER_A_RUN = `
const { parentPort } = require('node:worker_threads');
parentPort.on('message', () => process.exit(3));
parentPort.postMessage({ kind: 'ready' });
`;

let entry: BuiltEntry;
const opened: ThreadedRuns[] = [];

function runsOf(
  from: RoomThreadEntry,
  narrowing: Partial<RoomLimits> = {},
  answer?: Parameters<typeof notingRunHost>[1],
  atOnce: Partial<RunsAtOnce> = {},
): { runs: ThreadedRuns; noting: NotingRunHost } {
  const noting = notingRunHost({ memoryBytes: 64 * MIB, ...narrowing }, answer);
  const runs = threadedRuns(noting.host, workerThreads(from), { ...runsAtOnce(), ...atOnce });
  opened.push(runs);
  return { runs, noting };
}

beforeAll(async () => {
  entry = await buildThreadEntry();
});

afterEach(() => {
  for (const runs of opened.splice(0)) runs.close();
});

afterAll(async () => {
  await entry.remove();
});

describe.each([
  ['a file', (): RoomThreadEntry => ({ file: entry.file })],
  ['a text', (): RoomThreadEntry => ({ text: entry.text })],
])('a one-shot run on a thread started from %s', (_from, from) => {
  it("comes back as today's result, its calls answered by the host on this thread", async () => {
    const { runs, noting } = runsOf(from(), {}, (request) => answered(request, 'a-token'));
    const result = await runs.oneShot(
      makeOneShot(`oh.setHeader('Authorization', 'Bearer ' + (await oh.variables.get('token'))); console.log('ran');`),
    );
    expect(result).toMatchObject({
      executionId: RUN_ID,
      succeeded: true,
      mutation: { headers: [{ key: 'Authorization', value: 'Bearer a-token' }] },
    });
    expect(logged(result)).toEqual(['ran']);
    expect(noting.asked).toEqual([{ executionId: RUN_ID, rpcId: `${RUN_ID}:1`, op: 'variables.get', name: 'token' }]);
    expect(noting.faults).toEqual([]);
  });

  it('leaves nothing for the next run on the same thread', async () => {
    const { runs } = runsOf(from());
    await runs.oneShot(
      makeOneShot(`globalThis.leftBehind = 1; Object.prototype.polluted = 1; Array.prototype.push = 0;`),
    );
    const next = await runs.oneShot(makeOneShot(CLEAN, { executionId: 'exec-8' }));
    expect(logged(next)).toEqual([CLEAN_LINE]);
  });
});

describe('a script inside one long built-in, which no deadline of the room stops', () => {
  it.each(INSIDE_ONE_BUILT_IN)(
    '%s: its thread is ended behind its time, and it reads the deadline’s own sentence',
    async (_name, source) => {
      const { runs, noting } = runsOf({ file: entry.file }, { timeMs: TIME_MS });
      const began = performance.now();
      const result = await runs.oneShot(makeOneShot(source));
      const took = performance.now() - began;

      expect(result).toMatchObject({
        executionId: RUN_ID,
        succeeded: false,
        error: { name: 'Error', message: outlastedItsTime(TIME_MS) },
      });
      // Ended by the thread's end, not by the room: the room would have answered at its time.
      // A timer may fire up to a millisecond before its delay by the precise clock.
      expect(result.durationMs).toBeGreaterThanOrEqual(TIME_MS + KILL_BEHIND_MS - 1);
      expect(took).toBeLessThan(TIME_MS + KILL_BEHIND_MS + 3000);
      expect(noting.faults).toEqual([]);
    },
  );

  it('the run after it starts clean, on a thread of its own', async () => {
    const { runs } = runsOf({ file: entry.file }, { timeMs: TIME_MS });
    await runs.oneShot(makeOneShot(`globalThis.leftBehind = 1; ${STUCK}`));
    const next = await runs.oneShot(makeOneShot(CLEAN, { executionId: 'exec-8' }));
    expect(next.succeeded).toBe(true);
    expect(logged(next)).toEqual([CLEAN_LINE]);
  });

  it('holds no other run up: a one-shot beside it is answered while it is still inside', async () => {
    const { runs } = runsOf({ file: entry.file }, { timeMs: TIME_MS });
    const stuck = runs.oneShot(makeOneShot(STUCK));
    const began = performance.now();
    const beside = await runs.oneShot(makeOneShot(`console.log('ran');`, { executionId: 'exec-8' }));
    expect(logged(beside)).toEqual(['ran']);
    expect(performance.now() - began).toBeLessThan(TIME_MS + KILL_BEHIND_MS);
    expect((await stuck).error?.message).toBe(outlastedItsTime(TIME_MS));
  });

  it('waits its turn on a host that has one run on a thread at once, and is answered after the one before it', async () => {
    const { runs } = runsOf({ file: entry.file }, { timeMs: TIME_MS }, undefined, { oneShots: 1 });
    const order: string[] = [];
    const stuck = runs.oneShot(makeOneShot(STUCK)).then((result) => {
      order.push('stuck');
      return result;
    });
    const waited = await runs.oneShot(makeOneShot(`console.log('ran');`, { executionId: 'exec-8' }));
    order.push('waited');
    expect((await stuck).error?.message).toBe(outlastedItsTime(TIME_MS));
    expect(logged(waited)).toEqual(['ran']);
    expect(order).toEqual(['stuck', 'waited']);
  });
});

describe('a node host', () => {
  it('has one one-shot run a processor on threads at once, and four on a machine with fewer', () => {
    expect(runsAtOnce().oneShots).toBe(Math.max(4, availableParallelism()));
    expect(LEAST_RUNS_AT_ONCE).toBe(4);
  });

  it('has thirty-two live sessions on threads at once', () => {
    expect(runsAtOnce().sessions).toBe(32);
    expect(MOST_SESSIONS_AT_ONCE).toBe(32);
  });
});

describe('a live session past the most a host has on threads at once', () => {
  it('runs none of its hooks and says why, while the sessions before it run theirs; at its end a new session has a room', async () => {
    const { runs, noting } = runsOf({ file: entry.file }, {}, undefined, { sessions: 2 });
    expect(logged(await runs.hook(makeHook(COUNT)))).toEqual(['1']);
    expect(logged(await runs.hook(makeHook(COUNT, { sessionId: OTHER_SESSION })))).toEqual(['1']);

    const turnedAway = await runs.hook(makeHook(COUNT, { sessionId: 'send-5' }));
    expect(turnedAway.succeeded).toBe(false);
    expect(turnedAway.error?.message).toBe(tooManySessions(2));
    expect(logged(turnedAway)).toEqual([]);
    expect(logged(await runs.hook(makeHook(COUNT)))).toEqual(['2']);

    runs.sessionEnded(OTHER_SESSION);
    expect((await runs.hook(makeHook(COUNT, { sessionId: 'send-5' }))).error?.message).toBe(tooManySessions(2));
    runs.sessionEnded('send-5');
    expect(logged(await runs.hook(makeHook(COUNT, { sessionId: 'send-5' })))).toEqual(['1']);
    expect(noting.faults).toEqual([]);
  });
});

describe("a live session's hooks on its own thread", () => {
  it("share the session's one room, and no other session's", async () => {
    const { runs } = runsOf({ file: entry.file });
    expect(logged(await runs.hook(makeHook(COUNT)))).toEqual(['1']);
    expect(logged(await runs.hook(makeHook(COUNT)))).toEqual(['2']);
    expect(logged(await runs.hook(makeHook(COUNT, { sessionId: OTHER_SESSION })))).toEqual(['1']);
    expect(logged(await runs.hook(makeHook(COUNT)))).toEqual(['3']);
  });

  it("a hook inside one long built-in ends its session's scripts, and no other session's", async () => {
    const { runs, noting } = runsOf({ file: entry.file }, { timeMs: TIME_MS });
    await runs.hook(makeHook(COUNT));
    await runs.hook(makeHook(COUNT, { sessionId: OTHER_SESSION }));

    const stuck = runs.hook(makeHook(STUCK, { executionId: 'exec-8' }));
    const waiting = runs.hook(makeHook(COUNT, { executionId: 'exec-9' }));
    // The other session's hooks run on while the stuck one is still inside.
    expect(logged(await runs.hook(makeHook(COUNT, { sessionId: OTHER_SESSION })))).toEqual(['2']);

    expect((await stuck).error?.message).toBe(outlastedItsTime(TIME_MS));
    expect(await waiting).toMatchObject({ executionId: 'exec-9', error: { message: SESSION_SCRIPTS_STOPPED } });
    expect((await runs.hook(makeHook(COUNT))).error?.message).toBe(SESSION_SCRIPTS_STOPPED);
    expect(logged(await runs.hook(makeHook(COUNT, { sessionId: OTHER_SESSION })))).toEqual(['3']);
    expect(noting.faults).toEqual([]);
  });

  it('a session that ended is a new one under the same id, with nothing of the old', async () => {
    const { runs } = runsOf({ file: entry.file });
    await runs.hook(makeHook(COUNT));
    runs.sessionEnded(makeHook(COUNT).sessionId);
    expect(logged(await runs.hook(makeHook(COUNT)))).toEqual(['1']);
  });
});

describe('a thread that ended by itself', () => {
  it("under a one-shot run: a fault of the host's side, and the host is told the thread's end", async () => {
    const { runs, noting } = runsOf({ text: ENDS_UNDER_A_RUN });
    const result = await runs.oneShot(makeOneShot(`console.log('ran');`));
    expect(result).toMatchObject({ executionId: RUN_ID, succeeded: false, error: { message: ROOM_FAILED } });
    expect(noting.faults).toEqual(["the room's thread ended (exit code 3)"]);
  });

  it("under a session's hook: that hook reads the fault, and every hook after it that the session's scripts were stopped", async () => {
    const { runs, noting } = runsOf({ text: ENDS_UNDER_A_RUN });
    expect((await runs.hook(makeHook(COUNT))).error?.message).toBe(ROOM_FAILED);
    expect((await runs.hook(makeHook(COUNT))).error?.message).toBe(SESSION_SCRIPTS_STOPPED);
    expect(noting.faults).toEqual(["the room's thread ended (exit code 3)"]);
  });

  it.each([
    [
      'an entry that throws as it loads',
      (): RoomThreadEntry => ({ text: `throw new Error('no room in here');` }),
      /^Error: no room in here$/,
    ],
    [
      'an entry that is not there',
      (): RoomThreadEntry => ({ file: new URL('no-such-entry.mjs', entry.file) }),
      /no-such-entry\.mjs/,
    ],
  ])('%s: the run that waited for the thread reads the fault, and the host is told why', async (_name, from, why) => {
    const { runs, noting } = runsOf(from());
    const result = await runs.oneShot(makeOneShot(`console.log('ran');`));
    expect(result.error?.message).toBe(ROOM_FAILED);
    expect(noting.faults).toHaveLength(1);
    expect(noting.faults[0]).toMatch(why);
  });
});

describe('a host whose answer cannot cross to the thread', () => {
  it("is a host that could not answer: the script reads the wall's one sentence, and the run goes on", async () => {
    const { runs } = runsOf({ file: entry.file }, {}, (request) => answered(request, () => 'a function is no data'));
    const result = await runs.oneShot(
      makeOneShot(`try { await oh.vault.get('a'); } catch (error) { console.log(error.message); } console.log('on');`),
    );
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual([`oh.vault.get failed: ${HOST_CALL_FAILED}`, 'on']);
  });
});

describe("the starter's side of a thread", () => {
  it('carries no engine and no runner: both are on the thread alone', async () => {
    const built = await build({
      entryPoints: [
        fileURLToPath(new URL('../../src/threads/threaded-runs.ts', import.meta.url)),
        fileURLToPath(new URL('../../src/node/worker-threads.ts', import.meta.url)),
      ],
      bundle: true,
      write: false,
      outdir: 'out',
      platform: 'node',
      format: 'esm',
      logLevel: 'silent',
    });
    const text = built.outputFiles.map((output) => output.text).join('\n');
    expect(text).toContain('threadedRuns');
    // A stretch of the runner's text that a bundler writes the same whatever quotes it holds the text in.
    const runnerStretch = /[\w.(){}=,;:!?&|+*<> -]{48,}/.exec(INSIDE_RUNNER_TEXT)?.[0];
    expect(runnerStretch).toBeDefined();
    const onTheThreadAlone = [ENGINE_WASM_BASE64.slice(0, 256), runnerStretch ?? '', 'newQuickJSWASMModuleFromVariant'];
    for (const mark of onTheThreadAlone) {
      expect(entry.text).toContain(mark);
      expect(text).not.toContain(mark);
    }
  });
});
