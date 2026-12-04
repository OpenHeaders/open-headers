/**
 * One thread as its starter holds it: runs in their turn, calls
 * answered by the host, and the end behind a run's time. The thread is
 * held by the case's hand (`./hand-threads`), and so is the clock.
 */

import type { ScriptHostRequest } from '@openheaders/core/scripts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { KILL_BEHIND_MS, startRoomThread, type ThreadRunCame } from '../../src/threads/room-thread';
import type { ThreadRun } from '../../src/threads/thread-link';
import { answered, makeHook, makeOneShot, notingRunHost } from '../runs';
import { type HandThread, handThreads, resultOf } from './hand-threads';

const TIME_MS = 300;
const RUN: ThreadRun = { kind: 'one-shot', request: makeOneShot('1') };
const NEXT_RUN: ThreadRun = { kind: 'hook', request: makeHook('2', { executionId: 'exec-8' }) };
const CALL: ScriptHostRequest = { executionId: 'exec-7', rpcId: 'exec-7:1', op: 'variables.get', name: 'token' };

/** Lets everything already settled reach whoever waits on it, and `ms` pass. */
function passes(ms = 0): Promise<unknown> {
  return vi.advanceTimersByTimeAsync(ms);
}

function only(threads: { started: HandThread[] }): HandThread {
  const [thread] = threads.started;
  if (thread === undefined || threads.started.length !== 1) throw new Error('one thread was expected');
  return thread;
}

/** What a run came to so far: nothing while it is out. */
function watched(run: Promise<ThreadRunCame>): { came?: ThreadRunCame } {
  const watching: { came?: ThreadRunCame } = {};
  void run.then((came) => {
    watching.came = came;
  });
  return watching;
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a run on a thread', () => {
  it('is said to a thread that is ready, and comes to what the thread answers', async () => {
    const threads = handThreads();
    const { host } = notingRunHost();
    const thread = startRoomThread(threads.start, host);
    expect(only(threads).limits).toBe(host.limits);

    const run = watched(thread.run(RUN, TIME_MS));
    await passes();
    expect(only(threads).heard).toEqual([RUN]);
    expect(run.came).toBeUndefined();

    only(threads).says({ kind: 'result', result: resultOf('exec-7') });
    await passes();
    expect(run.came).toEqual({ came: 'result', result: resultOf('exec-7') });
    expect(thread.gone).toBe(false);
  });

  it('is held until the thread said it is ready', async () => {
    const threads = handThreads('by hand');
    const thread = startRoomThread(threads.start, notingRunHost().host);
    void thread.run(RUN, TIME_MS);
    await passes(60_000);
    expect(only(threads).heard).toEqual([]);
    expect(only(threads).ended).toBe(false);

    only(threads).says({ kind: 'ready' });
    await passes();
    expect(only(threads).heard).toEqual([RUN]);
  });

  it('takes its turn: the next is said when the one before was answered', async () => {
    const threads = handThreads();
    const thread = startRoomThread(threads.start, notingRunHost().host);
    const first = watched(thread.run(RUN, TIME_MS));
    const second = watched(thread.run(NEXT_RUN, TIME_MS));
    await passes();
    expect(only(threads).heard).toEqual([RUN]);

    only(threads).says({ kind: 'result', result: resultOf('exec-7') });
    await passes();
    expect(first.came).toEqual({ came: 'result', result: resultOf('exec-7') });
    expect(second.came).toBeUndefined();
    expect(only(threads).heard).toEqual([RUN, NEXT_RUN]);

    only(threads).says({ kind: 'result', result: resultOf('exec-8') });
    await passes();
    expect(second.came).toEqual({ came: 'result', result: resultOf('exec-8') });
  });
});

describe("a run's calls", () => {
  it("are answered by the host on the starter's side, under the call's number", async () => {
    const threads = handThreads();
    const noting = notingRunHost({}, (request) => answered(request, 'a-token'));
    const thread = startRoomThread(threads.start, noting.host);
    void thread.run(RUN, TIME_MS);
    await passes();

    only(threads).says({ kind: 'call', call: 4, request: CALL });
    await passes();
    expect(noting.asked).toEqual([CALL]);
    expect(only(threads).heard).toEqual([RUN, { kind: 'answer', call: 4, response: answered(CALL, 'a-token') }]);
  });

  it.each([
    [
      'threw',
      () => {
        throw new Error('the vault is locked at /var/lib/vault');
      },
    ],
    ['rejected', () => Promise.reject(new Error('the vault is locked at /var/lib/vault'))],
  ])('are told nothing of a host that %s', async (_how, answer) => {
    const threads = handThreads();
    const thread = startRoomThread(threads.start, { ...notingRunHost().host, answer });
    void thread.run(RUN, TIME_MS);
    await passes();

    only(threads).says({ kind: 'call', call: 1, request: CALL });
    await passes();
    expect(only(threads).heard).toEqual([RUN, { kind: 'no-answer', call: 1 }]);
  });

  it('are answered to no one once the thread is gone', async () => {
    const threads = handThreads();
    let answerNow = (): void => {};
    const noting = notingRunHost(
      {},
      (request) =>
        new Promise((resolve) => {
          answerNow = () => resolve(answered(request, 'late'));
        }),
    );
    const thread = startRoomThread(threads.start, noting.host);
    void thread.run(RUN, TIME_MS);
    await passes();
    only(threads).says({ kind: 'call', call: 1, request: CALL });
    await passes();

    thread.end();
    answerNow();
    await passes();
    expect(only(threads).heard).toEqual([RUN]);
  });
});

describe("a fault on the thread's side", () => {
  it('is told to the host in the sentence the thread said', async () => {
    const threads = handThreads();
    const noting = notingRunHost();
    startRoomThread(threads.start, noting.host);
    only(threads).says({ kind: 'fault', detail: 'RangeError: Maximum call stack size exceeded' });
    expect(noting.faults).toEqual(['RangeError: Maximum call stack size exceeded']);
  });
});

describe("the end behind a run's time", () => {
  it('ends the thread under a run not answered that long past its time, and not before', async () => {
    const threads = handThreads();
    const noting = notingRunHost();
    const thread = startRoomThread(threads.start, noting.host);
    const run = watched(thread.run(RUN, TIME_MS));
    await passes(TIME_MS + KILL_BEHIND_MS - 1);
    expect(only(threads).ended).toBe(false);
    expect(run.came).toBeUndefined();

    await passes(1);
    expect(only(threads).ended).toBe(true);
    expect(run.came).toEqual({ came: 'killed', durationMs: TIME_MS + KILL_BEHIND_MS });
    expect(thread.gone).toBe(true);
    expect(noting.faults).toEqual([]);
  });

  it("counts a run's time from when it was said to a ready thread, never from the thread's start", async () => {
    const threads = handThreads('by hand');
    const thread = startRoomThread(threads.start, notingRunHost().host);
    const run = watched(thread.run(RUN, TIME_MS));
    await passes(5000);
    only(threads).says({ kind: 'ready' });
    await passes(TIME_MS + KILL_BEHIND_MS - 1);
    expect(only(threads).ended).toBe(false);

    await passes(1);
    expect(run.came).toEqual({ came: 'killed', durationMs: TIME_MS + KILL_BEHIND_MS });
  });

  it("counts the next run's time from its own turn", async () => {
    const threads = handThreads();
    const thread = startRoomThread(threads.start, notingRunHost().host);
    void thread.run(RUN, TIME_MS);
    const second = watched(thread.run(NEXT_RUN, TIME_MS));
    await passes(1000);
    only(threads).says({ kind: 'result', result: resultOf('exec-7') });
    await passes(TIME_MS + KILL_BEHIND_MS - 1);
    expect(only(threads).ended).toBe(false);

    await passes(1);
    expect(second.came).toEqual({ came: 'killed', durationMs: TIME_MS + KILL_BEHIND_MS });
  });

  it('ends no thread whose run was answered in time', async () => {
    const threads = handThreads();
    const thread = startRoomThread(threads.start, notingRunHost().host);
    void thread.run(RUN, TIME_MS);
    await passes(TIME_MS);
    only(threads).says({ kind: 'result', result: resultOf('exec-7') });
    await passes(60_000);
    expect(only(threads).ended).toBe(false);
    expect(thread.gone).toBe(false);
  });

  it('leaves every later run a thread that is gone, and says nothing more to it', async () => {
    const threads = handThreads();
    const thread = startRoomThread(threads.start, notingRunHost().host);
    void thread.run(RUN, TIME_MS);
    const waiting = watched(thread.run(NEXT_RUN, TIME_MS));
    await passes(TIME_MS + KILL_BEHIND_MS);
    expect(waiting.came).toEqual({ came: 'gone' });
    expect(await thread.run(RUN, TIME_MS)).toEqual({ came: 'gone' });
    expect(only(threads).heard).toEqual([RUN]);
  });
});

describe('a thread that ended by itself', () => {
  it("under a run: the run is told why, in the host's own sentence", async () => {
    const threads = handThreads();
    const noting = notingRunHost();
    const thread = startRoomThread(threads.start, noting.host);
    const run = watched(thread.run(RUN, TIME_MS));
    const waiting = watched(thread.run(NEXT_RUN, TIME_MS));
    await passes();

    only(threads).endsByItself("the room's thread ended (exit code 1)");
    await passes();
    expect(run.came).toEqual({ came: 'died', detail: "the room's thread ended (exit code 1)" });
    expect(waiting.came).toEqual({ came: 'gone' });
    // The run's caller tells the host, with the result it answers.
    expect(noting.faults).toEqual([]);
    expect(thread.gone).toBe(true);
  });

  it('under no run: the host is told at once, and a later run finds it gone', async () => {
    const threads = handThreads();
    const noting = notingRunHost();
    const thread = startRoomThread(threads.start, noting.host);
    only(threads).endsByItself('Error: out of memory');
    expect(noting.faults).toEqual(['Error: out of memory']);
    expect(thread.gone).toBe(true);
    expect(await thread.run(RUN, TIME_MS)).toEqual({ came: 'gone' });
    expect(only(threads).heard).toEqual([]);
  });

  it('while it loaded: the run that waited for it is told why', async () => {
    const threads = handThreads('by hand');
    const noting = notingRunHost();
    const thread = startRoomThread(threads.start, noting.host);
    const run = watched(thread.run(RUN, TIME_MS));
    await passes();

    only(threads).endsByItself('SyntaxError: the entry could not be read');
    await passes();
    expect(run.came).toEqual({ came: 'died', detail: 'SyntaxError: the entry could not be read' });
    expect(noting.faults).toEqual([]);
  });

  it('is told once: what the thread says of its end a second time is not heard', async () => {
    const threads = handThreads();
    const noting = notingRunHost();
    startRoomThread(threads.start, noting.host);
    only(threads).endsByItself('Error: the entry threw');
    only(threads).endsByItself("the room's thread ended (exit code 1)");
    expect(noting.faults).toEqual(['Error: the entry threw']);
  });
});

describe('a thread that could not be started', () => {
  it('is told to the host at once, and every run finds it gone', async () => {
    const noting = notingRunHost();
    const thread = startRoomThread(() => {
      throw new TypeError('no entry at that address');
    }, noting.host);
    expect(noting.faults).toEqual(['TypeError: no entry at that address']);
    expect(thread.gone).toBe(true);
    expect(await thread.run(RUN, TIME_MS)).toEqual({ came: 'gone' });
  });
});

describe('a thread let go of', () => {
  it('is ended, and the run it was under and every run waiting find it gone', async () => {
    const threads = handThreads();
    const noting = notingRunHost();
    const thread = startRoomThread(threads.start, noting.host);
    const run = watched(thread.run(RUN, TIME_MS));
    const waiting = watched(thread.run(NEXT_RUN, TIME_MS));
    await passes();

    thread.end();
    await passes();
    expect(only(threads).ended).toBe(true);
    expect(run.came).toEqual({ came: 'gone' });
    expect(waiting.came).toEqual({ came: 'gone' });
    expect(noting.faults).toEqual([]);
  });

  it('while it loads: the run that waited for it finds it gone', async () => {
    const threads = handThreads('by hand');
    const thread = startRoomThread(threads.start, notingRunHost().host);
    const run = watched(thread.run(RUN, TIME_MS));
    await passes();
    thread.end();
    await passes();
    expect(run.came).toEqual({ came: 'gone' });
    expect(only(threads).heard).toEqual([]);
  });

  it('is heard no more: its result, its calls, its faults and its end', async () => {
    const threads = handThreads();
    const noting = notingRunHost();
    const thread = startRoomThread(threads.start, noting.host);
    const run = watched(thread.run(RUN, TIME_MS));
    await passes();
    thread.end();
    await passes();

    only(threads).says({ kind: 'result', result: resultOf('exec-7') });
    only(threads).says({ kind: 'call', call: 1, request: CALL });
    only(threads).says({ kind: 'fault', detail: 'a fault' });
    only(threads).endsByItself("the room's thread ended (exit code 1)");
    await passes();
    expect(run.came).toEqual({ came: 'gone' });
    expect(noting.asked).toEqual([]);
    expect(noting.faults).toEqual([]);
  });
});
