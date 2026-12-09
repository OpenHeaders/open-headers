/**
 * Which thread a run gets, how many one-shot runs and how many live
 * sessions have one at the same moment, how long a free thread is kept,
 * and what a run reads whose thread did not answer it or whose session
 * was turned away. The threads are held by the case's hand
 * (`./hand-threads`), and so is the clock: no engine runs here.
 */

import { SCRIPT_ERROR_ASSERTION, type ScriptExecutionResult } from '@openheaders/core/scripts';
import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { responseBodyTooLong } from '../../src/run-door';
import { ROOM_FAILED, SESSION_SCRIPTS_STOPPED } from '../../src/run-result';
import { KILL_BEHIND_MS } from '../../src/threads/room-thread';
import {
  FREE_THREAD_IDLE_MS,
  MOST_RUNS_WAITING,
  threadedRuns,
  tooManyRunsWaiting,
  tooManySessions,
} from '../../src/threads/threaded-runs';
import { makeHook, makeOneShot, notingRunHost, RUN_ID, SESSION_ID } from '../runs';
import { type HandThread, handThreads, resultOf } from './hand-threads';

/** The host's limit in every case; a run that asks for no time gets the default, which is longer. */
const HOST_TIME_MS = 300;
const PAST_ITS_TIME = HOST_TIME_MS + KILL_BEHIND_MS;
const OTHER_SESSION = 'send-4';
/** How many one-shot runs a case's host has on threads at once, unless the case says otherwise. */
const AT_ONCE = 4;
/** How many live sessions a case's host has on threads at once, unless the case says otherwise. */
const SESSIONS_AT_ONCE = 4;

function passes(ms = 0): Promise<unknown> {
  return vi.advanceTimersByTimeAsync(ms);
}

function at(threads: { started: HandThread[] }, position: number): HandThread {
  const thread = threads.started[position];
  if (thread === undefined) throw new Error(`no thread was started at position ${position}`);
  return thread;
}

/** What a run was answered so far: nothing while it is out. */
function watched(run: Promise<ScriptExecutionResult>): { result?: ScriptExecutionResult } {
  const watching: { result?: ScriptExecutionResult } = {};
  void run.then((result) => {
    watching.result = result;
  });
  return watching;
}

function failedOn(message: string, durationMs = 0, executionId = RUN_ID): ScriptExecutionResult {
  return {
    executionId,
    succeeded: false,
    error: { name: 'Error', message },
    assertions: [{ name: SCRIPT_ERROR_ASSERTION, passed: false, message }],
    consoleLog: [],
    durationMs,
  };
}

function setUp(oneShots = AT_ONCE, sessions = SESSIONS_AT_ONCE) {
  const threads = handThreads();
  const noting = notingRunHost({ timeMs: HOST_TIME_MS });
  return { threads, noting, runs: threadedRuns(noting.host, threads.start, { oneShots, sessions }) };
}

/** A one-shot run under an id of its own. */
function oneShotOf(number: number) {
  return makeOneShot(`${number}`, { executionId: `exec-${number}` });
}

/** A hook of the live session numbered `session`, under an id of its own. */
function hookOf(session: number, number = session) {
  return makeHook(`${number}`, { executionId: `exec-${number}`, sessionId: `session-${session}` });
}

/** The thread at `position` answers the run it was last said. */
function answers(threads: { started: HandThread[] }, position: number): void {
  const said = at(threads, position).heard.at(-1);
  if (said === undefined || (said.kind !== 'one-shot' && said.kind !== 'hook')) {
    throw new Error(`the thread at position ${position} is under no run`);
  }
  at(threads, position).says({ kind: 'result', result: resultOf(said.request.executionId) });
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a one-shot run', () => {
  it("is said to a thread started under the host's limits, and is answered the thread's result", async () => {
    const { threads, noting, runs } = setUp();
    const request = makeOneShot('1');
    const run = watched(runs.oneShot(request));
    await passes();
    expect(threads.started).toHaveLength(1);
    expect(at(threads, 0).limits).toBe(noting.host.limits);
    expect(at(threads, 0).heard).toEqual([{ kind: 'one-shot', request }]);

    at(threads, 0).says({ kind: 'result', result: resultOf(RUN_ID) });
    await passes();
    expect(run.result).toEqual(resultOf(RUN_ID));
  });

  it('takes the thread an answered one-shot left free', async () => {
    const { threads, runs } = setUp();
    void runs.oneShot(makeOneShot('1'));
    await passes();
    at(threads, 0).says({ kind: 'result', result: resultOf(RUN_ID) });
    await passes();

    const next = makeOneShot('2', { executionId: 'exec-8' });
    void runs.oneShot(next);
    await passes();
    expect(threads.started).toHaveLength(1);
    expect(at(threads, 0).heard.at(-1)).toEqual({ kind: 'one-shot', request: next });
    expect(at(threads, 0).ended).toBe(false);
  });

  it('shares its thread with no run: two at once are on two threads, and both are kept free', async () => {
    const { threads, runs } = setUp();
    void runs.oneShot(makeOneShot('1'));
    void runs.oneShot(makeOneShot('2', { executionId: 'exec-8' }));
    await passes();
    expect(threads.started).toHaveLength(2);
    expect(at(threads, 0).heard).toHaveLength(1);
    expect(at(threads, 1).heard).toHaveLength(1);

    at(threads, 0).says({ kind: 'result', result: resultOf(RUN_ID) });
    at(threads, 1).says({ kind: 'result', result: resultOf('exec-8') });
    await passes();
    expect(at(threads, 0).ended).toBe(false);
    expect(at(threads, 1).ended).toBe(false);

    void runs.oneShot(makeOneShot('3', { executionId: 'exec-9' }));
    void runs.oneShot(makeOneShot('4', { executionId: 'exec-10' }));
    await passes();
    expect(threads.started).toHaveLength(2);
    expect(at(threads, 0).heard).toHaveLength(2);
    expect(at(threads, 1).heard).toHaveLength(2);
  });

  it("is never said to a session's thread", async () => {
    const { threads, runs } = setUp();
    void runs.hook(makeHook('1'));
    await passes();
    at(threads, 0).says({ kind: 'result', result: resultOf(RUN_ID) });
    await passes();

    void runs.oneShot(makeOneShot('2'));
    await passes();
    expect(threads.started).toHaveLength(2);
    expect(at(threads, 0).heard).toHaveLength(1);
  });
});

describe('a one-shot run with a response body longer than a script may be handed', () => {
  it('takes no thread: it is turned away on the host’s own, in the one sentence', async () => {
    const threads = handThreads();
    const noting = notingRunHost({ timeMs: HOST_TIME_MS, responseBodyChars: 10 });
    const runs = threadedRuns(noting.host, threads.start, { oneShots: AT_ONCE, sessions: SESSIONS_AT_ONCE });
    const response = {
      status: 200,
      statusText: 'OK',
      url: 'https://api.openheaders.io/v1/report',
      headers: [],
      body: 'x'.repeat(11),
      durationMs: 12,
    };
    expect(await runs.oneShot(makeOneShot('1', { kind: 'post-response', response }))).toEqual(
      failedOn(responseBodyTooLong(11, 10)),
    );
    expect(threads.started).toHaveLength(0);
    expect(noting.faults).toEqual([]);

    void runs.oneShot(makeOneShot('2', { kind: 'post-response', response: { ...response, body: 'x'.repeat(10) } }));
    await passes();
    expect(threads.started).toHaveLength(1);
  });
});

describe('a thread whose one-shot run was answered', () => {
  it('is ended once it sat idle for as long as a free thread is kept, and not before', async () => {
    const { threads, runs } = setUp();
    void runs.oneShot(oneShotOf(1));
    await passes();
    answers(threads, 0);
    await passes(FREE_THREAD_IDLE_MS - 1);
    expect(at(threads, 0).ended).toBe(false);

    await passes(1);
    expect(at(threads, 0).ended).toBe(true);

    void runs.oneShot(oneShotOf(2));
    await passes();
    expect(threads.started).toHaveLength(2);
    expect(at(threads, 0).heard).toHaveLength(1);
  });

  it('starts its idle time anew each time it is taken and answers', async () => {
    const { threads, runs } = setUp();
    void runs.oneShot(oneShotOf(1));
    await passes();
    answers(threads, 0);
    await passes(FREE_THREAD_IDLE_MS - 1);

    void runs.oneShot(oneShotOf(2));
    await passes(1);
    expect(at(threads, 0).ended).toBe(false);
    answers(threads, 0);
    await passes(FREE_THREAD_IDLE_MS - 1);
    expect(at(threads, 0).ended).toBe(false);

    await passes(1);
    expect(at(threads, 0).ended).toBe(true);
    expect(threads.started).toHaveLength(1);
  });

  it('is taken before one freed earlier, so the one idle the longest is the one that ends', async () => {
    const { threads, runs } = setUp();
    void runs.oneShot(oneShotOf(1));
    void runs.oneShot(oneShotOf(2));
    await passes();
    answers(threads, 0);
    await passes(1000);
    answers(threads, 1);
    await passes(FREE_THREAD_IDLE_MS - 2000);

    void runs.oneShot(oneShotOf(3));
    await passes();
    expect(at(threads, 1).heard).toHaveLength(2);
    expect(at(threads, 0).heard).toHaveLength(1);

    await passes(1000);
    expect(at(threads, 0).ended).toBe(true);
    expect(at(threads, 1).ended).toBe(false);
    expect(threads.started).toHaveLength(2);
  });
});

describe('one-shot runs past the most a host has on threads at once', () => {
  it('wait their turn and start no thread: the first to come is said to the first thread that is free', async () => {
    const { threads, runs } = setUp(2);
    const first = watched(runs.oneShot(oneShotOf(1)));
    void runs.oneShot(oneShotOf(2));
    const third = watched(runs.oneShot(oneShotOf(3)));
    const fourth = watched(runs.oneShot(oneShotOf(4)));
    await passes();
    expect(threads.started).toHaveLength(2);
    expect(at(threads, 0).heard).toEqual([{ kind: 'one-shot', request: oneShotOf(1) }]);
    expect(at(threads, 1).heard).toEqual([{ kind: 'one-shot', request: oneShotOf(2) }]);

    answers(threads, 0);
    await passes();
    expect(first.result).toEqual(resultOf('exec-1'));
    expect(threads.started).toHaveLength(2);
    expect(at(threads, 0).heard.at(-1)).toEqual({ kind: 'one-shot', request: oneShotOf(3) });
    expect(fourth.result).toBeUndefined();

    answers(threads, 0);
    await passes();
    expect(third.result).toEqual(resultOf('exec-3'));
    expect(at(threads, 0).heard.at(-1)).toEqual({ kind: 'one-shot', request: oneShotOf(4) });
    answers(threads, 0);
    await passes();
    expect(fourth.result).toEqual(resultOf('exec-4'));
    expect(threads.started).toHaveLength(2);
  });

  it('are never more than the most at once, though a run comes in the moment another is answered', async () => {
    const { threads, runs } = setUp(1);
    void runs.oneShot(oneShotOf(1));
    const waiting = watched(runs.oneShot(oneShotOf(2)));
    await passes();
    answers(threads, 0);
    const late = watched(runs.oneShot(oneShotOf(3)));
    await passes();
    expect(threads.started).toHaveLength(1);
    expect(at(threads, 0).heard.at(-1)).toEqual({ kind: 'one-shot', request: oneShotOf(2) });

    answers(threads, 0);
    await passes();
    expect(waiting.result).toEqual(resultOf('exec-2'));
    expect(at(threads, 0).heard.at(-1)).toEqual({ kind: 'one-shot', request: oneShotOf(3) });
    answers(threads, 0);
    await passes();
    expect(late.result).toEqual(resultOf('exec-3'));
  });

  it('have their time counted from their turn, however long they waited for it', async () => {
    const { threads, runs } = setUp(1);
    void runs.oneShot(makeOneShot('1', { executionId: 'exec-1', timeoutMs: 20_000 }));
    const waiting = watched(runs.oneShot(oneShotOf(2)));
    await passes(HOST_TIME_MS + KILL_BEHIND_MS - 1);
    expect(waiting.result).toBeUndefined();
    await passes(1);
    expect(at(threads, 0).ended).toBe(true);

    await passes(PAST_ITS_TIME - 1);
    expect(waiting.result).toBeUndefined();
    await passes(1);
    expect(waiting.result).toEqual(failedOn(outlastedItsTime(HOST_TIME_MS), PAST_ITS_TIME, 'exec-2'));
    expect(threads.started).toHaveLength(2);
  });

  it('hold up no hook of a live session: its thread is its own', async () => {
    const { threads, runs } = setUp(1);
    void runs.oneShot(oneShotOf(1));
    void runs.oneShot(oneShotOf(2));
    await passes();
    const hook = watched(runs.hook(makeHook('3', { executionId: 'exec-3' })));
    await passes();
    expect(threads.started).toHaveLength(2);
    expect(at(threads, 1).heard).toEqual([{ kind: 'hook', request: makeHook('3', { executionId: 'exec-3' }) }]);
    answers(threads, 1);
    await passes();
    expect(hook.result).toEqual(resultOf('exec-3'));
  });

  it('are not run when the row of waiting runs is full: one sentence at once, and no fault told', async () => {
    const { threads, noting, runs } = setUp(1);
    void runs.oneShot(oneShotOf(0));
    for (let waiting = 1; waiting <= MOST_RUNS_WAITING; waiting += 1) void runs.oneShot(oneShotOf(waiting));
    await passes();

    expect(await runs.oneShot(oneShotOf(5000))).toEqual(
      failedOn(tooManyRunsWaiting(MOST_RUNS_WAITING), 0, 'exec-5000'),
    );
    expect(tooManyRunsWaiting(MOST_RUNS_WAITING)).toBe(
      'too many scripts are waiting to run on this host (1000), and this one was not run',
    );
    expect(threads.started).toHaveLength(1);
    expect(noting.faults).toEqual([]);

    answers(threads, 0);
    await passes();
    const taken = watched(runs.oneShot(oneShotOf(5001)));
    await passes();
    expect(taken.result).toBeUndefined();
    expect(at(threads, 0).heard.at(-1)).toEqual({ kind: 'one-shot', request: oneShotOf(1) });
  });

  it('find no thread when the host closed its threads while they waited', async () => {
    const { threads, noting, runs } = setUp(1);
    void runs.oneShot(oneShotOf(1));
    const waiting = watched(runs.oneShot(oneShotOf(2)));
    await passes();

    runs.close();
    await passes();
    expect(waiting.result).toEqual(failedOn(ROOM_FAILED, 0, 'exec-2'));
    expect(threads.started).toHaveLength(1);
    expect(noting.faults).toEqual([
      'the run was handed to a room that had already stopped',
      'the run was handed to a room that had already stopped',
    ]);
  });
});

describe('a one-shot run its thread did not answer', () => {
  it("past its time: the thread is ended, and it reads the deadline's own sentence", async () => {
    const { threads, noting, runs } = setUp();
    const run = watched(runs.oneShot(makeOneShot('1')));
    await passes(PAST_ITS_TIME - 1);
    expect(run.result).toBeUndefined();
    expect(at(threads, 0).ended).toBe(false);

    await passes(1);
    expect(at(threads, 0).ended).toBe(true);
    expect(run.result).toEqual(failedOn(outlastedItsTime(HOST_TIME_MS), PAST_ITS_TIME));
    expect(noting.faults).toEqual([]);
  });

  it('is held to the time it asked for, within the host’s own', async () => {
    const { threads, runs } = setUp();
    const shorter = watched(runs.oneShot(makeOneShot('1', { timeoutMs: 100 })));
    const longer = watched(runs.oneShot(makeOneShot('2', { executionId: 'exec-8', timeoutMs: 20_000 })));
    await passes(100 + KILL_BEHIND_MS);
    expect(shorter.result).toEqual(failedOn(outlastedItsTime(100), 100 + KILL_BEHIND_MS));
    expect(longer.result).toBeUndefined();

    await passes(HOST_TIME_MS - 100);
    expect(longer.result).toEqual(failedOn(outlastedItsTime(HOST_TIME_MS), PAST_ITS_TIME, 'exec-8'));
    expect(at(threads, 1).ended).toBe(true);
  });

  it('leaves no thread behind: the next one-shot starts its own', async () => {
    const { threads, runs } = setUp();
    void runs.oneShot(makeOneShot('1'));
    await passes(PAST_ITS_TIME);

    void runs.oneShot(makeOneShot('2', { executionId: 'exec-8' }));
    await passes();
    expect(threads.started).toHaveLength(2);
    expect(at(threads, 0).heard).toHaveLength(1);
    expect(at(threads, 1).heard).toHaveLength(1);
  });

  it("whose thread ended by itself: a fault of the host's side, and the host is told why", async () => {
    const { threads, noting, runs } = setUp();
    const run = watched(runs.oneShot(makeOneShot('1')));
    await passes();
    at(threads, 0).endsByItself("the room's thread ended (exit code 1)");
    await passes();
    expect(run.result).toEqual(failedOn(ROOM_FAILED));
    expect(noting.faults).toEqual(["the room's thread ended (exit code 1)"]);

    void runs.oneShot(makeOneShot('2', { executionId: 'exec-8' }));
    await passes();
    expect(threads.started).toHaveLength(2);
  });

  it('is not handed a free thread that ended by itself', async () => {
    const { threads, noting, runs } = setUp();
    void runs.oneShot(makeOneShot('1'));
    await passes();
    at(threads, 0).says({ kind: 'result', result: resultOf(RUN_ID) });
    await passes();
    at(threads, 0).endsByItself('Error: out of memory');
    expect(noting.faults).toEqual(['Error: out of memory']);

    const next = watched(runs.oneShot(makeOneShot('2', { executionId: 'exec-8' })));
    await passes();
    expect(threads.started).toHaveLength(2);
    at(threads, 1).says({ kind: 'result', result: resultOf('exec-8') });
    await passes();
    expect(next.result).toEqual(resultOf('exec-8'));
  });
});

describe("a live session's hooks", () => {
  it("are said to that session's own thread, one at a time", async () => {
    const { threads, runs } = setUp();
    const first = makeHook('1');
    const second = makeHook('2', { executionId: 'exec-8' });
    const firstRun = watched(runs.hook(first));
    const secondRun = watched(runs.hook(second));
    await passes();
    expect(threads.started).toHaveLength(1);
    expect(at(threads, 0).heard).toEqual([{ kind: 'hook', request: first }]);

    at(threads, 0).says({ kind: 'result', result: resultOf(RUN_ID) });
    await passes();
    expect(firstRun.result).toEqual(resultOf(RUN_ID));
    expect(at(threads, 0).heard).toEqual([
      { kind: 'hook', request: first },
      { kind: 'hook', request: second },
    ]);

    at(threads, 0).says({ kind: 'result', result: resultOf('exec-8') });
    await passes();
    expect(secondRun.result).toEqual(resultOf('exec-8'));
    expect(at(threads, 0).ended).toBe(false);
  });

  it('never share a thread with another session, nor with a one-shot run', async () => {
    const { threads, runs } = setUp();
    void runs.oneShot(makeOneShot('1'));
    await passes();
    at(threads, 0).says({ kind: 'result', result: resultOf(RUN_ID) });
    await passes();

    void runs.hook(makeHook('2'));
    void runs.hook(makeHook('3', { sessionId: OTHER_SESSION }));
    await passes();
    expect(threads.started).toHaveLength(3);
    expect(at(threads, 0).heard).toHaveLength(1);
    expect(at(threads, 1).heard).toEqual([{ kind: 'hook', request: makeHook('2') }]);
    expect(at(threads, 2).heard).toEqual([{ kind: 'hook', request: makeHook('3', { sessionId: OTHER_SESSION }) }]);
  });
});

describe('live sessions past the most a host has on threads at once', () => {
  it('are turned away: no thread is started, the hook reads one sentence at once, and no fault is told', async () => {
    const { threads, noting, runs } = setUp(AT_ONCE, 2);
    void runs.hook(hookOf(1));
    void runs.hook(hookOf(2));
    await passes();
    expect(threads.started).toHaveLength(2);

    expect(await runs.hook(hookOf(3))).toEqual(failedOn(tooManySessions(2), 0, 'exec-3'));
    expect(tooManySessions(32)).toBe(
      "too many live sessions are running scripts on this host (32), and this session's scripts are not run",
    );
    expect(threads.started).toHaveLength(2);
    expect(noting.faults).toEqual([]);
  });

  it('run none of their hooks until their end, though a place came free meanwhile', async () => {
    const { threads, runs } = setUp(AT_ONCE, 1);
    void runs.hook(hookOf(1));
    await passes();
    expect(await runs.hook(hookOf(2))).toEqual(failedOn(tooManySessions(1), 0, 'exec-2'));

    runs.sessionEnded('session-1');
    expect(await runs.hook(hookOf(2, 3))).toEqual(failedOn(tooManySessions(1), 0, 'exec-3'));
    expect(threads.started).toHaveLength(1);
  });

  it('hold no place themselves: the session that comes after one ended has a thread', async () => {
    const { threads, runs } = setUp(AT_ONCE, 1);
    void runs.hook(hookOf(1));
    await passes();
    await runs.hook(hookOf(2));
    runs.sessionEnded('session-1');

    const next = watched(runs.hook(hookOf(3)));
    await passes();
    expect(threads.started).toHaveLength(2);
    expect(at(threads, 1).heard).toEqual([{ kind: 'hook', request: hookOf(3) }]);
    answers(threads, 1);
    await passes();
    expect(next.result).toEqual(resultOf('exec-3'));
  });

  it('are new sessions once they ended: under the same id a session takes the place that is free', async () => {
    const { threads, runs } = setUp(AT_ONCE, 1);
    void runs.hook(hookOf(1));
    await passes();
    await runs.hook(hookOf(2));
    runs.sessionEnded('session-1');
    runs.sessionEnded('session-2');

    const fresh = watched(runs.hook(hookOf(2, 3)));
    await passes();
    expect(threads.started).toHaveLength(2);
    expect(at(threads, 1).heard).toEqual([{ kind: 'hook', request: hookOf(2, 3) }]);
    answers(threads, 1);
    await passes();
    expect(fresh.result).toEqual(resultOf('exec-3'));
  });

  it("find a place where a session's thread was ended under a hook: a stopped session holds none", async () => {
    const { threads, noting, runs } = setUp(AT_ONCE, 1);
    void runs.hook(hookOf(1));
    await passes(PAST_ITS_TIME);
    expect(at(threads, 0).ended).toBe(true);

    const next = watched(runs.hook(hookOf(2)));
    await passes();
    expect(threads.started).toHaveLength(2);
    answers(threads, 1);
    await passes();
    expect(next.result).toEqual(resultOf('exec-2'));
    expect(await runs.hook(hookOf(1, 3))).toEqual(failedOn(SESSION_SCRIPTS_STOPPED, 0, 'exec-3'));
    expect(noting.faults).toEqual([]);
  });

  it('are counted apart from one-shot runs: neither takes a place of the other', async () => {
    const { threads, runs } = setUp(1, 1);
    void runs.oneShot(oneShotOf(1));
    await passes();
    void runs.hook(hookOf(2));
    await passes();
    expect(threads.started).toHaveLength(2);

    answers(threads, 0);
    await passes();
    expect(await runs.hook(hookOf(3))).toEqual(failedOn(tooManySessions(1), 0, 'exec-3'));

    const oneShot = watched(runs.oneShot(oneShotOf(4)));
    await passes();
    expect(threads.started).toHaveLength(2);
    expect(at(threads, 0).heard.at(-1)).toEqual({ kind: 'one-shot', request: oneShotOf(4) });
    answers(threads, 0);
    await passes();
    expect(oneShot.result).toEqual(resultOf('exec-4'));
  });

  it('read what any session reads once the host closed its threads', async () => {
    const { runs } = setUp(AT_ONCE, 1);
    void runs.hook(hookOf(1));
    await passes();
    await runs.hook(hookOf(2));

    runs.close();
    expect(await runs.hook(hookOf(2, 3))).toEqual(failedOn(SESSION_SCRIPTS_STOPPED, 0, 'exec-3'));
  });
});

describe('a session whose thread was ended under a hook past its time', () => {
  it("that hook reads the deadline's own sentence; every hook after it, and the ones that waited, that the session's scripts were stopped", async () => {
    const { threads, noting, runs } = setUp();
    const stopped = watched(runs.hook(makeHook('1')));
    const waiting = watched(runs.hook(makeHook('2', { executionId: 'exec-8' })));
    await passes(PAST_ITS_TIME);
    expect(at(threads, 0).ended).toBe(true);
    expect(stopped.result).toEqual(failedOn(outlastedItsTime(HOST_TIME_MS), PAST_ITS_TIME));
    expect(waiting.result).toEqual(failedOn(SESSION_SCRIPTS_STOPPED, 0, 'exec-8'));

    expect(await runs.hook(makeHook('3', { executionId: 'exec-9' }))).toEqual(
      failedOn(SESSION_SCRIPTS_STOPPED, 0, 'exec-9'),
    );
    expect(threads.started).toHaveLength(1);
    expect(at(threads, 0).heard).toHaveLength(1);
    expect(noting.faults).toEqual([]);
  });

  it('stops no other session', async () => {
    const { threads, runs } = setUp();
    void runs.hook(makeHook('1'));
    await passes(HOST_TIME_MS);
    const other = watched(runs.hook(makeHook('2', { executionId: 'exec-8', sessionId: OTHER_SESSION })));
    await passes(KILL_BEHIND_MS);
    expect(at(threads, 0).ended).toBe(true);
    expect(at(threads, 1).ended).toBe(false);

    at(threads, 1).says({ kind: 'result', result: resultOf('exec-8') });
    await passes();
    expect(other.result).toEqual(resultOf('exec-8'));
  });
});

describe('a session whose thread ended by itself', () => {
  it("under a hook: a fault of the host's side, the host told; the hooks after it read that the session's scripts were stopped", async () => {
    const { threads, noting, runs } = setUp();
    const under = watched(runs.hook(makeHook('1')));
    await passes();
    at(threads, 0).endsByItself("the room's thread ended (exit code 1)");
    await passes();
    expect(under.result).toEqual(failedOn(ROOM_FAILED));
    expect(noting.faults).toEqual(["the room's thread ended (exit code 1)"]);

    expect(await runs.hook(makeHook('2', { executionId: 'exec-8' }))).toEqual(
      failedOn(SESSION_SCRIPTS_STOPPED, 0, 'exec-8'),
    );
    expect(threads.started).toHaveLength(1);
    expect(noting.faults).toHaveLength(1);
  });
});

describe('a session that ended', () => {
  it('has its thread ended; a session that ran no hook has none', async () => {
    const { threads, runs } = setUp();
    void runs.hook(makeHook('1'));
    await passes();
    at(threads, 0).says({ kind: 'result', result: resultOf(RUN_ID) });
    await passes();

    runs.sessionEnded('a-session-that-ran-no-hook');
    expect(at(threads, 0).ended).toBe(false);
    runs.sessionEnded(SESSION_ID);
    expect(at(threads, 0).ended).toBe(true);
    expect(threads.started).toHaveLength(1);
  });

  it("cuts a hook short: it reads that the session's scripts were stopped", async () => {
    const { runs } = setUp();
    const cut = watched(runs.hook(makeHook('1')));
    await passes();
    runs.sessionEnded(SESSION_ID);
    await passes();
    expect(cut.result).toEqual(failedOn(SESSION_SCRIPTS_STOPPED));
  });

  it('is a new session under the same id: a thread of its own, after a stop too', async () => {
    const { threads, runs } = setUp();
    void runs.hook(makeHook('1'));
    await passes(PAST_ITS_TIME);
    runs.sessionEnded(SESSION_ID);

    const fresh = watched(runs.hook(makeHook('2', { executionId: 'exec-8' })));
    await passes();
    expect(threads.started).toHaveLength(2);
    at(threads, 1).says({ kind: 'result', result: resultOf('exec-8') });
    await passes();
    expect(fresh.result).toEqual(resultOf('exec-8'));
  });
});

describe('a host that closed its threads', () => {
  it('ends every one: the free one, the ones under a run, the sessions’', async () => {
    const { threads, noting, runs } = setUp();
    void runs.oneShot(makeOneShot('1'));
    await passes();
    at(threads, 0).says({ kind: 'result', result: resultOf(RUN_ID) });
    await passes();
    void runs.oneShot(makeOneShot('2', { executionId: 'exec-8' }));
    const under = watched(runs.oneShot(makeOneShot('3', { executionId: 'exec-9' })));
    const hook = watched(runs.hook(makeHook('4', { executionId: 'exec-10' })));
    await passes();
    expect(threads.started).toHaveLength(3);

    runs.close();
    await passes();
    expect(threads.started.map((thread) => thread.ended)).toEqual([true, true, true]);
    expect(under.result).toEqual(failedOn(ROOM_FAILED, 0, 'exec-9'));
    expect(hook.result).toEqual(failedOn(SESSION_SCRIPTS_STOPPED, 0, 'exec-10'));
    expect(noting.faults).toEqual([
      'the run was handed to a room that had already stopped',
      'the run was handed to a room that had already stopped',
    ]);
  });

  it('starts no thread afterwards', async () => {
    const { threads, runs } = setUp();
    runs.close();
    expect(await runs.oneShot(makeOneShot('1'))).toEqual(failedOn(ROOM_FAILED));
    expect(await runs.hook(makeHook('2'))).toEqual(failedOn(SESSION_SCRIPTS_STOPPED));
    expect(threads.started).toHaveLength(0);
  });
});
