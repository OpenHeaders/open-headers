/**
 * A live session's hooks, the whole road in the built engine: every
 * hook of one session runs in that session's one room, in its turn,
 * under the id the host started it with and the session the host named
 * — and the room lasts from the session's first hook to its end.
 */

import type { ScriptHostRequest, ScriptHostResponse } from '@openheaders/core/scripts';
import { describe, expect, it } from 'vitest';
import { narrowRoomLimits } from '../src/limits';
import { ROOM_FAILED, SESSION_SCRIPTS_STOPPED } from '../src/run-result';
import { sessionRuns } from '../src/session-runs';
import { answersLanded } from './hosts';
import { answered, logged, makeHook, notingRunHost, SESSION_ID } from './runs';

/** A host whose session accepts every write a hook makes into it. */
function sessionHost(narrowing: Parameters<typeof notingRunHost>[0] = {}) {
  return notingRunHost(narrowing, (request) =>
    answered(request, request.op === 'session.send' || request.op === 'session.publish' ? { success: true } : null),
  );
}

function failedOn(message: string) {
  return {
    succeeded: false,
    error: { name: 'Error', message },
    assertions: [{ name: 'script error', passed: false, message }],
    consoleLog: [],
  };
}

const busyFor = (ms: number): string => `{ const until = Date.now() + ${ms}; while (Date.now() < until) {} }`;

describe("a live session's hooks", () => {
  it('share `oh.session` from the first to the last, across the kinds of hook', async () => {
    const runs = sessionRuns(sessionHost().host);
    await runs.run(
      makeHook(`oh.session.nonce = 'n1';`, {
        kind: 'ws-before-connect',
        hook: {
          kind: 'ws-before-connect',
          connect: { url: 'wss://events.openheaders.io/live', headers: [], params: [], subprotocols: [], attempt: 0 },
        },
      }),
    );
    await runs.run(makeHook(`oh.session.count = (oh.session.count ?? 0) + 1;`));
    await runs.run(makeHook(`oh.session.count = (oh.session.count ?? 0) + 1;`));
    const last = await runs.run(
      makeHook(`console.log(oh.session.nonce, oh.session.count, oh.close.code);`, {
        kind: 'ws-after-close',
        hook: {
          kind: 'ws-after-close',
          close: {
            code: 1000,
            reason: '',
            wasClean: true,
            stopped: false,
            messages: 2,
            droppedMessages: 0,
            durationMs: 9,
          },
        },
      }),
    );
    expect(logged(last)).toEqual(['n1 2 1000']);
  });

  it("each come back as today's result: the id it was started under, what it did, and a duration", async () => {
    const runs = sessionRuns(sessionHost().host);
    const result = await runs.run(
      makeHook(
        `oh.setMessage('{"op":"pong"}'); console.log('ran'); await oh.test('holds', () => oh.expect(1).toBe(1));`,
        {
          executionId: 'exec-a',
          kind: 'ws-before-send',
          hook: {
            kind: 'ws-before-send',
            message: { direction: 'up', text: '{"op":"ping"}', binary: false, index: 3 },
          },
        },
      ),
    );
    expect(result).toMatchObject({
      executionId: 'exec-a',
      succeeded: true,
      sessionMutation: { kind: 'ws-send', text: '{"op":"pong"}' },
      assertions: [{ name: 'holds', passed: true }],
    });
    expect(logged(result)).toEqual(['ran']);
    expect(Object.keys(result).sort()).toEqual([
      'assertions',
      'consoleLog',
      'durationMs',
      'executionId',
      'sessionMutation',
      'succeeded',
    ]);
    expect(Number.isInteger(result.durationMs) && result.durationMs >= 0).toBe(true);
  });

  it('each make their calls under their own id, numbered from one, into the session the host named', async () => {
    const { host, asked } = sessionHost();
    const runs = sessionRuns(host);
    await runs.run(makeHook(`await oh.send('pong'); await oh.variables.get('token');`, { executionId: 'exec-a' }));
    await runs.run(makeHook(`await oh.send('pong again');`, { executionId: 'exec-b' }));
    expect(asked).toEqual([
      { executionId: 'exec-a', rpcId: 'exec-a:1', op: 'session.send', sessionId: SESSION_ID, messageText: 'pong' },
      { executionId: 'exec-a', rpcId: 'exec-a:2', op: 'variables.get', name: 'token' },
      {
        executionId: 'exec-b',
        rpcId: 'exec-b:1',
        op: 'session.send',
        sessionId: SESSION_ID,
        messageText: 'pong again',
      },
    ]);
  });

  it('each have a count of calls of their own', async () => {
    const { host, asked } = sessionHost({ hostCalls: 2 });
    const runs = sessionRuns(host);
    const source = `await oh.variables.get('a'); await oh.variables.get('b');`;
    expect((await runs.run(makeHook(source, { executionId: 'exec-a' }))).succeeded).toBe(true);
    expect((await runs.run(makeHook(source, { executionId: 'exec-b' }))).succeeded).toBe(true);
    expect(asked).toHaveLength(4);
  });

  it('find a source they ran before, and a changed one, alike', async () => {
    const runs = sessionRuns(sessionHost().host);
    const counting = `oh.session.n = (oh.session.n ?? 0) + 1; console.log(oh.session.n);`;
    expect(logged(await runs.run(makeHook(counting)))).toEqual(['1']);
    expect(logged(await runs.run(makeHook(counting)))).toEqual(['2']);
    expect(logged(await runs.run(makeHook(`${counting} console.log('edited');`)))).toEqual(['3', 'edited']);
  });

  it('carry nothing from one to the next but `oh.session`: a hook has a scope of its own', async () => {
    const runs = sessionRuns(sessionHost().host);
    await runs.run(makeHook(`const local = 'of the first'; oh.session.kept = local;`));
    const next = await runs.run(makeHook(`console.log(typeof local, oh.session.kept);`));
    expect(logged(next)).toEqual(['undefined of the first']);
  });
});

describe('two hooks of one session handed in together', () => {
  it('run one at a time in the order handed in, and each call is made under the hook whose turn it is', async () => {
    const answers: Array<() => void> = [];
    const { host, asked } = notingRunHost({}, (request: ScriptHostRequest) => {
      return new Promise<ScriptHostResponse>((answer) => {
        answers.push(() => answer(answered(request, 'answered')));
      });
    });
    const runs = sessionRuns(host);
    const first = runs.run(
      makeHook(`oh.session.order = ['first got ' + (await oh.variables.get('one'))];`, { executionId: 'exec-a' }),
    );
    const second = runs.run(
      makeHook(
        `oh.session.order.push('second got ' + (await oh.variables.get('two'))); console.log(oh.session.order);`,
        {
          executionId: 'exec-b',
        },
      ),
    );

    await answersLanded();
    // The second hook was handed in, and the call still out is the first one's.
    expect(asked).toEqual([{ executionId: 'exec-a', rpcId: 'exec-a:1', op: 'variables.get', name: 'one' }]);
    answers[0]?.();
    expect((await first).succeeded).toBe(true);

    await answersLanded();
    expect(asked[1]).toEqual({ executionId: 'exec-b', rpcId: 'exec-b:1', op: 'variables.get', name: 'two' });
    answers[1]?.();
    expect(logged(await second)).toEqual(['["first got answered","second got answered"]']);
  });

  it('each have their own time and their own duration, counted from their turn and not from the hand-in', async () => {
    let answerFirst = (): void => {};
    const { host } = notingRunHost({}, (request: ScriptHostRequest) => {
      return new Promise<ScriptHostResponse>((answer) => {
        answerFirst = () => answer(answered(request, null));
      });
    });
    const runs = sessionRuns(host);
    const first = runs.run(makeHook(`await oh.variables.get('slow');`, { executionId: 'exec-a', timeoutMs: 2000 }));
    const second = runs.run(
      makeHook(`${busyFor(60)} console.log('in time');`, { executionId: 'exec-b', timeoutMs: 150 }),
    );
    // The first holds the room for longer than the whole of the second's time.
    setTimeout(() => answerFirst(), 250);

    expect((await first).durationMs).toBeGreaterThanOrEqual(200);
    const result = await second;
    expect(logged(result)).toEqual(['in time']);
    expect(result.durationMs).toBeLessThan(150);
  });
});

describe('the time a hook may take', () => {
  it('is the time it asked for, and the sentence of today names it', async () => {
    const runs = sessionRuns(sessionHost().host);
    expect((await runs.run(makeHook(`${busyFor(150)} console.log('ran');`, { timeoutMs: 2000 }))).succeeded).toBe(true);
    const started = performance.now();
    const result = await runs.run(makeHook(`for (;;) {}`, { executionId: 'exec-b', timeoutMs: 120 }));
    expect(result).toEqual({
      executionId: 'exec-b',
      ...failedOn('Script exceeded 120 ms timeout'),
      durationMs: expect.any(Number),
    });
    expect(result.durationMs).toBeGreaterThanOrEqual(110);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it("is never more than the host's limit, whatever the hook asks", async () => {
    const runs = sessionRuns(sessionHost({ timeMs: 90 }).host);
    const result = await runs.run(makeHook(`for (;;) {}`, { timeoutMs: 30_000 }));
    expect(result).toMatchObject(failedOn('Script exceeded 90 ms timeout'));
  });
});

describe('what a hook made before it was stopped', () => {
  it('is handed back with the stop, and the hooks after it made nothing: they never began', async () => {
    const runs = sessionRuns(sessionHost().host);
    const stopped = await runs.run(
      makeHook(`console.log('before the stop'); await oh.test('held before', () => {}); for (;;) {}`, {
        executionId: 'exec-a',
        timeoutMs: 120,
      }),
    );
    const after = await runs.run(makeHook(`console.log('never run');`, { executionId: 'exec-b' }));

    expect(stopped.error?.message).toBe('Script exceeded 120 ms timeout');
    expect(logged(stopped)).toEqual(['before the stop']);
    expect(stopped.assertions).toEqual([
      { name: 'held before', passed: true, durationMs: expect.any(Number) },
      { name: 'script error', passed: false, message: 'Script exceeded 120 ms timeout' },
    ]);
    expect(after).toEqual({ executionId: 'exec-b', ...failedOn(SESSION_SCRIPTS_STOPPED), durationMs: 0 });
  });

  it("is handed back by a hook its session's end cut short, with the sentence of a stopped session", async () => {
    const { host } = notingRunHost({}, () => new Promise(() => {}));
    const runs = sessionRuns(host);
    const waiting = runs.run(
      makeHook(`console.log('before the end'); await oh.variables.get('never answered');`, { timeoutMs: 20_000 }),
    );
    await answersLanded();
    runs.end(SESSION_ID);
    const result = await waiting;
    expect(result.error?.message).toBe(SESSION_SCRIPTS_STOPPED);
    expect(logged(result)).toEqual(['before the end']);
  });
});

describe('what the hooks of one session say', () => {
  it('is kept for the hook whose turn it is: each has its own lines and its own test results', async () => {
    const runs = sessionRuns(sessionHost().host);
    const first = await runs.run(makeHook(`console.log('of the first'); await oh.test('first', () => {});`));
    const second = await runs.run(makeHook(`console.log('of the second');`));
    expect(logged(first)).toEqual(['of the first']);
    expect(first.assertions.map((assertion) => assertion.name)).toEqual(['first']);
    expect(logged(second)).toEqual(['of the second']);
    expect(second.assertions).toEqual([]);
  });

  it('is in the result of the hook in whose turn it was said, when code an earlier hook left waiting says it', async () => {
    const answers: Array<() => void> = [];
    const { host } = notingRunHost({}, (request: ScriptHostRequest) => {
      return new Promise<ScriptHostResponse>((answer) => {
        answers.push(() => answer(answered(request, 'answered')));
      });
    });
    const runs = sessionRuns(host);
    const first = await runs.run(
      makeHook(
        `oh.variables.get('slow').then(() => console.log('said by what the first left')); console.log('first');`,
        {
          executionId: 'exec-a',
        },
      ),
    );
    const second = runs.run(
      makeHook(`await oh.variables.get('other'); console.log('second');`, { executionId: 'exec-b' }),
    );
    await answersLanded();
    answers[0]?.();
    await answersLanded();
    answers[1]?.();

    expect(logged(first)).toEqual(['first']);
    expect(logged(await second)).toEqual(['said by what the first left', 'second']);
  });
});

describe('two live sessions of one host', () => {
  it('have a room each: neither finds what the other left, nor the `oh.session` of the other', async () => {
    const { host, asked } = sessionHost();
    const runs = sessionRuns(host);
    await runs.run(
      makeHook(
        `globalThis.leftBehind = 1; Object.prototype.polluted = 1; oh.session.owner = 'one'; await oh.send('1');`,
        {
          executionId: 'exec-a',
          sessionId: 'send-one',
        },
      ),
    );
    const other = await runs.run(
      makeHook(
        `console.log(typeof leftBehind, typeof ({}).polluted, String(oh.session.owner)); oh.session.owner = 'two'; await oh.send('2');`,
        { executionId: 'exec-b', sessionId: 'send-two' },
      ),
    );
    const back = await runs.run(
      makeHook(`console.log(oh.session.owner);`, { executionId: 'exec-c', sessionId: 'send-one' }),
    );
    expect(logged(other)).toEqual(['undefined undefined undefined']);
    expect(logged(back)).toEqual(['one']);
    expect(asked.map((request) => (request.op === 'session.send' ? request.sessionId : request.op))).toEqual([
      'send-one',
      'send-two',
    ]);
  });
});

describe('a session that ended', () => {
  it('lets its room go: a session started under the same id finds nothing of it', async () => {
    const runs = sessionRuns(sessionHost().host);
    await runs.run(makeHook(`oh.session.kept = 'before the end'; globalThis.leftBehind = 1;`));
    runs.end(SESSION_ID);
    const result = await runs.run(makeHook(`console.log(typeof oh.session.kept, typeof leftBehind);`));
    expect(logged(result)).toEqual(['undefined undefined']);
  });

  it('ends the hook that was waiting on its host, at once and on the one sentence of a stopped session', async () => {
    const { host, asked, faults } = notingRunHost({}, () => new Promise(() => {}));
    const runs = sessionRuns(host);
    const started = performance.now();
    const waiting = runs.run(makeHook(`await oh.variables.get('never answered');`, { timeoutMs: 20_000 }));
    const behind = runs.run(makeHook(`console.log('never run');`, { executionId: 'exec-b' }));
    await answersLanded();
    expect(asked).toHaveLength(1);

    runs.end(SESSION_ID);
    expect(await waiting).toMatchObject(failedOn(SESSION_SCRIPTS_STOPPED));
    expect(await behind).toEqual({ executionId: 'exec-b', ...failedOn(SESSION_SCRIPTS_STOPPED), durationMs: 0 });
    expect(performance.now() - started).toBeLessThan(2000);
    expect(faults).toEqual([]);
  });

  it('is nothing for a session that ran no hook, and for one already ended', async () => {
    const runs = sessionRuns(sessionHost().host);
    runs.end('a-session-that-never-ran');
    await runs.run(makeHook(`oh.session.kept = 1;`));
    runs.end(SESSION_ID);
    runs.end(SESSION_ID);
    expect((await runs.run(makeHook(`console.log(typeof oh.session.kept);`))).succeeded).toBe(true);
  });
});

describe('a session whose room cannot be made', () => {
  it("answers every hook the room's failure in one sentence, and tells the host its own words each time", async () => {
    const { host, faults } = sessionHost();
    // Less than the engine starts in: no memory object can be made of it.
    const runs = sessionRuns({ ...host, limits: { ...narrowRoomLimits({}), memoryBytes: 64 * 1024 } });
    const first = await runs.run(makeHook(`console.log('never run');`, { executionId: 'exec-a' }));
    const second = await runs.run(makeHook(`console.log('never run');`, { executionId: 'exec-b' }));
    expect(first).toEqual({ executionId: 'exec-a', ...failedOn(ROOM_FAILED), durationMs: 0 });
    expect(second).toEqual({ executionId: 'exec-b', ...failedOn(ROOM_FAILED), durationMs: 0 });
    expect(faults).toHaveLength(2);
    expect(faults[0]).toMatch(/^RangeError: /);
    expect(JSON.stringify([first, second])).not.toContain('RangeError');
  });
});
