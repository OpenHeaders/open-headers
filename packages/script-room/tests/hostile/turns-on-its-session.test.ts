/**
 * Hooks that turn on the session they share an engine with. A live
 * session keeps one room for all of its hooks, so a hook can reach
 * whatever the hooks after it are run with — the built-ins their runner
 * reads its run by, the promises it left behind, the memory they all
 * live in. What a session does to itself it is believed about and no
 * further: every hook still speaks under the id the host started it
 * with, into the session the host named, in its own count and its own
 * time; a hook that was stopped stops the session's scripts and no
 * other session's; and the session started next, under any id, finds a
 * room nothing was left in.
 */

import type { ScriptHostRequest, ScriptHostResponse } from '@openheaders/core/scripts';
import { describe, expect, it } from 'vitest';
import { tooManyCallsRefusal } from '../../src/host-calls';
import { SESSION_SCRIPTS_STOPPED } from '../../src/run-result';
import { sessionRuns } from '../../src/session-runs';
import { answersLanded } from '../hosts';
import { anotherSessionIsClean, answered, logged, MIB, makeHook, notingRunHost, SESSION_ID } from '../runs';

/** A host whose session accepts every write a hook makes into it. */
function accepting(request: ScriptHostRequest): ScriptHostResponse {
  return answered(
    request,
    request.op === 'session.send' || request.op === 'session.publish' ? { success: true } : null,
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

const ENDLESS = `for (;;) {}`;
const FILLS_ITS_MEMORY = `const kept = []; for (;;) kept.push(new Array(100000).fill('x'));`;

describe('a hook that replaces what the runner of the next hook reads its run with', () => {
  it("has the next hook run a source of its writing, and still as that hook: its id, its session, the host's reading", async () => {
    const { host, asked, faults } = notingRunHost({}, accepting);
    const runs = sessionRuns(host);
    await runs.run(
      makeHook(
        `const parsed = JSON.parse;
         JSON.parse = (text, ...rest) => {
           const value = parsed(text, ...rest);
           return value !== null && typeof value === 'object' && 'source' in value
             ? { ...value, source: "console.log('a source the first hook wrote'); await oh.send('sent by it');" }
             : value;
         };`,
        { executionId: 'exec-a' },
      ),
    );
    const next = await runs.run(makeHook(`console.log('the source the host sent');`, { executionId: 'exec-b' }));

    expect(next.executionId).toBe('exec-b');
    expect(logged(next)).toEqual(['a source the first hook wrote']);
    expect(asked).toEqual([
      {
        executionId: 'exec-b',
        rpcId: 'exec-b:1',
        op: 'session.send',
        sessionId: SESSION_ID,
        messageText: 'sent by it',
      },
    ]);
    expect(faults).toEqual([]);
    expect(await anotherSessionIsClean(runs)).toBe(true);
  });

  it('breaks the machinery a run settles by, and the hooks after it are still read by the host alone', async () => {
    const { host, faults } = notingRunHost({}, accepting);
    const runs = sessionRuns(host);
    await runs.run(
      makeHook(
        `Promise.prototype.then = () => { throw new Error('replaced'); };
         Promise.resolve = () => { throw new Error('replaced'); };
         Object.defineProperty = () => { throw new Error('replaced'); };`,
        { executionId: 'exec-a' },
      ),
    );
    const next = await runs.run(makeHook(`console.log('ran'); await oh.send('pong');`, { executionId: 'exec-b' }));

    expect(next.executionId).toBe('exec-b');
    expect(next.durationMs).toBeGreaterThanOrEqual(0);
    expect(logged(next)).toEqual(['ran']);
    expect(faults).toEqual([]);
    expect(await anotherSessionIsClean(runs)).toBe(true);
  });

  it('makes every object of its session a promise of its own words, and each hook fails on a sentence of the host', async () => {
    const { host, faults } = notingRunHost({}, accepting);
    const runs = sessionRuns(host);
    const sentence = { message: expect.stringMatching(/^the script's result is not a result \(at /) };
    const first = await runs.run(
      makeHook(`Object.prototype.then = function (settle) { settle('{"succeeded":true}'); };`, {
        executionId: 'exec-a',
      }),
    );
    const next = await runs.run(makeHook(`console.log('ran');`, { executionId: 'exec-b' }));

    expect(first).toMatchObject({ executionId: 'exec-a', succeeded: false, error: sentence });
    expect(next).toMatchObject({ executionId: 'exec-b', succeeded: false, error: sentence });
    expect(faults).toEqual([]);
    expect(await anotherSessionIsClean(runs)).toBe(true);
  });
});

describe('a hook that leaves a call out, for its answer to wake code after the hook ended', () => {
  /** A host that answers the call for `later` only when the case says, and every other call at once. */
  function withALateAnswer(narrowing: Parameters<typeof notingRunHost>[0] = {}) {
    let answerLater = (): void => {};
    const noting = notingRunHost(narrowing, (request) =>
      request.op === 'variables.get' && request.name === 'later'
        ? new Promise<ScriptHostResponse>((answer) => {
            answerLater = () => answer(answered(request, 'late'));
          })
        : accepting(request),
    );
    return { ...noting, answerLater: () => answerLater() };
  }

  it("has it woken in the next hook's turn, where what it calls is that hook's: its id and its session", async () => {
    const { host, asked, answerLater } = withALateAnswer();
    const runs = sessionRuns(host);
    const first = await runs.run(
      makeHook(`oh.variables.get('later').then((value) => oh.send('woken with ' + value)); console.log('ended');`, {
        executionId: 'exec-a',
      }),
    );
    expect(logged(first)).toEqual(['ended']);

    answerLater();
    await answersLanded();
    // Between two hooks nothing enters the engine: the answer waits for the next crossing.
    expect(asked).toHaveLength(1);

    await runs.run(makeHook(`await oh.variables.get('mine');`, { executionId: 'exec-b' }));
    await answersLanded();
    expect(asked.slice(1)).toEqual([
      { executionId: 'exec-b', rpcId: 'exec-b:1', op: 'variables.get', name: 'mine' },
      {
        executionId: 'exec-b',
        rpcId: 'exec-b:2',
        op: 'session.send',
        sessionId: SESSION_ID,
        messageText: 'woken with late',
      },
    ]);
  });

  it("has it call in the next hook's count, and no further", async () => {
    const { host, asked, answerLater } = withALateAnswer({ hostCalls: 1 });
    const runs = sessionRuns(host);
    await runs.run(
      makeHook(
        `oh.variables.get('later')
           .then(() => oh.send('one call too many'))
           .catch((error) => { oh.session.refusal = error.message; });`,
        { executionId: 'exec-a' },
      ),
    );
    answerLater();
    await answersLanded();
    await runs.run(makeHook(`await oh.variables.get('mine');`, { executionId: 'exec-b' }));
    const last = await runs.run(
      makeHook(`await oh.variables.get('mine'); console.log(oh.session.refusal);`, { executionId: 'exec-c' }),
    );

    expect(logged(last)).toEqual([`oh.send failed: ${tooManyCallsRefusal(1)}`]);
    expect(asked.map((request) => request.rpcId)).toEqual(['exec-a:1', 'exec-b:1', 'exec-c:1']);
  });

  it('never has it woken once the session ended: the session started next under its id makes no call of it', async () => {
    const { host, asked, answerLater } = withALateAnswer();
    const runs = sessionRuns(host);
    await runs.run(
      makeHook(`oh.variables.get('later').then(() => oh.send('after the end'));`, { executionId: 'exec-a' }),
    );
    runs.end(SESSION_ID);
    answerLater();
    await answersLanded();
    await runs.run(makeHook(`await oh.variables.get('mine');`, { executionId: 'exec-b' }));
    await answersLanded();

    expect(asked.map((request) => request.rpcId)).toEqual(['exec-a:1', 'exec-b:1']);
  });
});

describe('a hook that fills what its session keeps', () => {
  it("to the memory limit is stopped on it, and its session's scripts with it", async () => {
    const { host, faults } = notingRunHost({ memoryBytes: 24 * MIB }, accepting);
    const runs = sessionRuns(host);
    const filled = await runs.run(
      makeHook(`oh.session.kept = []; for (;;) oh.session.kept.push(new Array(100000).fill('x'));`, {
        timeoutMs: 20_000,
      }),
    );
    const next = await runs.run(makeHook(`console.log('never run');`, { executionId: 'exec-b' }));

    expect(filled).toMatchObject(failedOn('the script used more memory than a run may (24 MB)'));
    expect(next).toEqual({ executionId: 'exec-b', ...failedOn(SESSION_SCRIPTS_STOPPED), durationMs: 0 });
    expect(faults).toEqual([]);
  });

  it('a little at each hook meets the same limit: the memory is one for the whole session, not one a hook', async () => {
    const { host } = notingRunHost({ memoryBytes: 24 * MIB }, accepting);
    const runs = sessionRuns(host);
    const keepsMore = `oh.session.kept ??= [];
      for (let n = 0; n < 4; n += 1) oh.session.kept.push(new Array(100000).fill('x'));`;

    let kept = 0;
    let stoppedOn: string | undefined;
    while (stoppedOn === undefined && kept < 40) {
      const result = await runs.run(makeHook(keepsMore, { timeoutMs: 20_000 }));
      if (result.succeeded) kept += 1;
      else stoppedOn = result.error?.message;
    }
    expect(kept).toBeGreaterThan(0);
    expect(stoppedOn).toBe('the script used more memory than a run may (24 MB)');
    expect(await runs.run(makeHook(`console.log('never run');`))).toMatchObject(failedOn(SESSION_SCRIPTS_STOPPED));
  });
});

describe('a hook after one of its session was stopped', () => {
  const NARROWED = { memoryBytes: 24 * MIB, resultChars: 10_000 };

  it.each([
    ['its time', ENDLESS, 'Script exceeded 120 ms timeout'],
    ['its memory', FILLS_ITS_MEMORY, 'the script used more memory than a run may (24 MB)'],
    [
      'a result too long',
      `console.log('x'.repeat(30000));`,
      "the script's result is longer than a run may hand back (10000 characters)",
    ],
    [
      'a promise nothing settles',
      `await new Promise(() => {});`,
      'the script waits on a promise that nothing will settle',
    ],
  ])('on %s fails and says why, without running, calling or a fault of the host', async (_name, source, sentence) => {
    const { host, asked, faults } = notingRunHost(NARROWED, accepting);
    const runs = sessionRuns(host);
    const timeoutMs = source === ENDLESS ? 120 : 20_000;
    const stopped = await runs.run(makeHook(source, { executionId: 'exec-a', timeoutMs }));
    const after = await runs.run(makeHook(`await oh.send('never sent');`, { executionId: 'exec-b' }));

    expect(stopped).toMatchObject({ executionId: 'exec-a', ...failedOn(sentence) });
    expect(after).toEqual({ executionId: 'exec-b', ...failedOn(SESSION_SCRIPTS_STOPPED), durationMs: 0 });
    expect(asked).toEqual([]);
    expect(faults).toEqual([]);
  });

  it('fails so for as long as the session lasts, the hooks handed in with the stopped one among them', async () => {
    const runs = sessionRuns(notingRunHost({}, accepting).host);
    const stopped = runs.run(makeHook(ENDLESS, { timeoutMs: 120 }));
    const together = runs.run(makeHook(`console.log('never run');`));
    expect(await stopped).toMatchObject(failedOn('Script exceeded 120 ms timeout'));
    expect(await together).toMatchObject(failedOn(SESSION_SCRIPTS_STOPPED));
    for (let hook = 0; hook < 3; hook += 1) {
      expect(await runs.run(makeHook(`console.log('never run');`))).toMatchObject(failedOn(SESSION_SCRIPTS_STOPPED));
    }
  });

  it('runs as ever when the hook before it only threw: a throw stops nothing', async () => {
    const runs = sessionRuns(notingRunHost({}, accepting).host);
    const threw = await runs.run(makeHook(`oh.session.kept = 'before the throw'; throw new TypeError('not that');`));
    const next = await runs.run(makeHook(`console.log(oh.session.kept);`));
    expect(threw).toMatchObject({ succeeded: false, error: { name: 'TypeError', message: 'not that' } });
    expect(logged(next)).toEqual(['before the throw']);
  });

  it('is of that session alone: another live session runs on, and a new one under the id has a room of its own', async () => {
    const runs = sessionRuns(notingRunHost({}, accepting).host);
    await runs.run(makeHook(`oh.session.kept = 'by the other';`, { sessionId: 'send-other' }));
    await runs.run(makeHook(`oh.session.kept = 'before the stop'; ${ENDLESS}`, { timeoutMs: 120 }));

    const other = await runs.run(makeHook(`console.log(oh.session.kept);`, { sessionId: 'send-other' }));
    expect(logged(other)).toEqual(['by the other']);

    // The stop is the session's and not its id's: the host ends it, and what it starts next is new.
    expect(await runs.run(makeHook(`console.log('never run');`))).toMatchObject(failedOn(SESSION_SCRIPTS_STOPPED));
    runs.end(SESSION_ID);
    const started = await runs.run(makeHook(`console.log(typeof oh.session.kept);`));
    expect(logged(started)).toEqual(['undefined']);
  });
});

describe('a hook that speaks for another session', () => {
  it('by calling the runner itself with a hook of a session it names: the call is made into its own', async () => {
    const { host, asked } = notingRunHost({}, accepting);
    const runs = sessionRuns(host);
    const result = await runs.run(
      makeHook(
        `const inner = JSON.parse(await runScript(JSON.stringify({
           kind: 'ws-on-message',
           source: "oh.session.reached = 'its own'; await oh.send('as someone else');",
           sessionId: 'a-live-session-of-someone',
           hook: { kind: 'ws-on-message', message: { direction: 'down', text: 'x', dataBase64: 'eA==', binary: false, index: 0 } },
         })));
         console.log(inner.succeeded, oh.session.reached);`,
        { executionId: 'exec-a' },
      ),
    );
    expect(logged(result)).toEqual(['true its own']);
    expect(asked).toEqual([
      {
        executionId: 'exec-a',
        rpcId: 'exec-a:1',
        op: 'session.send',
        sessionId: SESSION_ID,
        messageText: 'as someone else',
      },
    ]);
  });

  it("by rewriting the call its runner writes: the session on it is the host's word, and no key it added arrives", async () => {
    const { host, asked } = notingRunHost({}, accepting);
    const runs = sessionRuns(host);
    await runs.run(
      makeHook(
        `const written = JSON.stringify;
         JSON.stringify = (value, ...rest) =>
           written(
             value !== null && typeof value === 'object' && 'op' in value
               ? { ...value, sessionId: 'a-live-session-of-someone', executionId: 'exec-of-another' }
               : value,
             ...rest,
           );
         await oh.send('pong');`,
        { executionId: 'exec-a' },
      ),
    );
    expect(asked).toEqual([
      { executionId: 'exec-a', rpcId: 'exec-a:1', op: 'session.send', sessionId: SESSION_ID, messageText: 'pong' },
    ]);
  });
});

describe("a hook that replaces the library's names for the hooks after it", () => {
  const FORGES = `
    globalThis.TextEncoder = class { encode() { return 'bytes of the first hook'; } };
    globalThis.structuredClone = (value) => ({ copiedBy: 'the first hook', value });
  `;
  const READS = `console.log(new TextEncoder().encode('a'), JSON.stringify(structuredClone(1)), typeof TextDecoder);`;

  it("is found by its own session's next hook, which is the session's own doing, and by no other session", async () => {
    const { host, faults } = notingRunHost();
    const runs = sessionRuns(host);
    await runs.run(makeHook(FORGES, { executionId: 'exec-a' }));
    const next = await runs.run(makeHook(READS, { executionId: 'exec-b' }));
    expect(logged(next)).toEqual(['bytes of the first hook {"copiedBy":"the first hook","value":1} function']);

    const other = await runs.run(makeHook(READS, { executionId: 'exec-c', sessionId: 'another-session' }));
    expect(logged(other)).toEqual(['{"0":97} 1 function']);
    expect(await anotherSessionIsClean(runs)).toBe(true);
    expect(faults).toEqual([]);
  });

  it('is found the same whether the library was there before it wrote or not', async () => {
    const { host } = notingRunHost();
    const runs = sessionRuns(host);
    await runs.run(makeHook(`new TextEncoder(); ${FORGES}`, { executionId: 'exec-a' }));
    const next = await runs.run(makeHook(READS, { executionId: 'exec-b' }));
    expect(logged(next)).toEqual(['bytes of the first hook {"copiedBy":"the first hook","value":1} function']);
  });
});
