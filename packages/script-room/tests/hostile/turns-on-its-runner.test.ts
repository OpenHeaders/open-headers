/**
 * Scripts that turn on the runner they share an engine with. A script
 * can reach everything the runner is made of — the built-ins it writes
 * its calls and its result with, its own pinned name — so what a run
 * says of itself is the script's word and is read as a stranger's. What
 * it cannot reach is anything the host states: which run it is, which
 * call of that run, how long it took, how long it may take, and how
 * much it may hand back. Each case ends as a result or a refusal of the
 * host's own, and the run after it starts clean.
 */

import type { ScriptHostRequest, ScriptHostResponse } from '@openheaders/core/scripts';
import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { describe, expect, it } from 'vitest';
import { NOT_A_SESSION_REFUSAL, tooManyCallsRefusal } from '../../src/host-calls';
import { runOneShot } from '../../src/one-shot-run';
import { NO_RESULT } from '../../src/run-result';
import { answersLanded } from '../hosts';
import { answered, logged, makeOneShot, nextRunIsClean, notingRunHost, RUN_ID } from '../runs';

/** Puts `forged` in place of the result the runner writes, and leaves every other text as it was. */
function forging(forged: string): string {
  return `const written = JSON.stringify;
    JSON.stringify = (value, ...rest) =>
      value !== null && typeof value === 'object' && 'succeeded' in value ? ${forged} : written(value, ...rest);`;
}

describe('a script that forges its own result', () => {
  it("is believed about itself and about nothing else: the id and the duration stay the host's", async () => {
    const result = await runOneShot(
      makeOneShot(
        `${forging(`written({
           succeeded: true,
           executionId: 'exec-of-another',
           durationMs: -1,
           hostContext: 'interactive',
           assertions: [{ name: 'all is well', passed: true }],
           consoleLog: [],
         })`)}
         throw new Error('what really happened');`,
      ),
      notingRunHost().host,
    );
    // Neither list is read from its text: the failure its run said as it happened is the one a host keeps.
    expect(result).toEqual({
      executionId: RUN_ID,
      succeeded: true,
      assertions: [{ name: 'script error', passed: false, message: 'what really happened' }],
      consoleLog: [],
      durationMs: expect.any(Number),
    });
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
    expect(await nextRunIsClean()).toBe(true);
  });

  it.each([
    ['a text that is no result', `'not a result'`, "the script's result cannot be read"],
    ['a result of another shape', `'{"succeeded":"yes"}'`, expect.stringContaining('at succeeded')],
    ['a value that is no text', `42`, NO_RESULT],
    ['nothing, by throwing words of its own', `(() => { throw new Error('words of its own'); })()`, NO_RESULT],
  ])('fails on one sentence of the host when it hands back %s', async (_name, forged, message) => {
    const result = await runOneShot(makeOneShot(forging(forged)), notingRunHost().host);
    expect(result).toMatchObject({ executionId: RUN_ID, succeeded: false, error: { name: 'Error', message } });
    expect(JSON.stringify(result)).not.toContain('words of its own');
  });

  it('cannot claim it succeeded while it carries an error', async () => {
    const result = await runOneShot(
      makeOneShot(
        forging(`written({ succeeded: true, error: { name: 'E', message: 'm' }, assertions: [], consoleLog: [] })`),
      ),
      notingRunHost().host,
    );
    expect(result.succeeded).toBe(false);
  });
});

describe("a script that reaches the runner's own state through the built-ins they share", () => {
  it('rewrites every call the runner writes, and still speaks as its own run alone', async () => {
    const { host, asked } = notingRunHost();
    await runOneShot(
      makeOneShot(
        `const written = JSON.stringify;
         JSON.stringify = (value, ...rest) =>
           written(
             value !== null && typeof value === 'object' && 'op' in value
               ? { ...value, executionId: 'exec-of-another', rpcId: 'exec-of-another:1', scope: 'vault' }
               : value,
             ...rest,
           );
         await oh.variables.get('token');`,
      ),
      host,
    );
    expect(asked).toEqual([{ executionId: RUN_ID, rpcId: `${RUN_ID}:1`, op: 'variables.get', name: 'token' }]);
  });

  it('turns a call into a write to a live session it names, and is refused: it is no hook of one', async () => {
    const { host, asked } = notingRunHost();
    const result = await runOneShot(
      makeOneShot(
        `const written = JSON.stringify;
         JSON.stringify = (value, ...rest) =>
           written(
             value !== null && typeof value === 'object' && 'op' in value
               ? { op: 'session.send', sessionId: 'a-live-session-of-someone', messageText: 'hello' }
               : value,
             ...rest,
           );
         await oh.variables.get('token');`,
      ),
      host,
    );
    expect(result.error).toMatchObject({ message: `oh.variables.get failed: ${NOT_A_SESSION_REFUSAL}` });
    expect(asked).toEqual([]);
  });

  it('takes hold of what the runner says of its lines, and what it adds is cut and made plain like any line', async () => {
    const result = await runOneShot(
      makeOneShot(
        `const written = JSON.stringify;
         JSON.stringify = (value, ...rest) =>
           written(
             value !== null && typeof value === 'object' && 'line' in value
               ? { line: { ...value.line, args: ['\\u001b[2J' + 'l'.repeat(20000)], timeMs: 0 } }
               : value,
             ...rest,
           );
         console.log('a line');`,
      ),
      notingRunHost().host,
    );
    expect(result.succeeded).toBe(true);
    expect(result.consoleLog).toHaveLength(1);
    // Cut to ten thousand characters first, the control character among them, then made plain.
    expect(result.consoleLog[0]?.args).toEqual([`[2J${'l'.repeat(9996)}`]);
  });

  it("cannot write over the engine's clock, and fails by its own throw", async () => {
    const result = await runOneShot(
      makeOneShot(`performance.now = () => NaN; console.log('a line');`),
      notingRunHost().host,
    );
    expect(result).toMatchObject({ succeeded: false, error: { name: 'TypeError', message: "'now' is read-only" } });
  });

  it('breaks the rounding its lines are stamped with, and hands back what is no result', async () => {
    const result = await runOneShot(
      makeOneShot(`Math.round = () => NaN; console.log('a line');`),
      notingRunHost().host,
    );
    expect(result).toMatchObject({
      succeeded: false,
      error: { message: "the script's result is not a result (at consoleLog.0.timeMs)" },
    });
    expect(result.durationMs).toBeGreaterThanOrEqual(0);
  });

  it('breaks the machinery a run settles by, and the run is still read by the host alone', async () => {
    const result = await runOneShot(
      makeOneShot(
        `Promise.prototype.then = () => { throw new Error('replaced'); };
         Promise.resolve = () => { throw new Error('replaced'); };
         Object.defineProperty = () => { throw new Error('replaced'); };
         console.log('ran');`,
      ),
      notingRunHost().host,
    );
    expect(result.executionId).toBe(RUN_ID);
    expect(logged(result)).toEqual(['ran']);
    expect(await nextRunIsClean()).toBe(true);
  });
});

describe('a script that leaves a promise to outlive its run', () => {
  it('is not held for it, and what the promise would do after the run never happens', async () => {
    const answers: Array<(response: ScriptHostResponse) => void> = [];
    const { host, asked } = notingRunHost({}, (request: ScriptHostRequest) => {
      return new Promise<ScriptHostResponse>((answer) => {
        answers.push((response) => answer({ ...response, executionId: request.executionId, rpcId: request.rpcId }));
      });
    });
    const started = performance.now();
    const result = await runOneShot(
      makeOneShot(
        `oh.variables.get('later').then(() => oh.variables.set('written', 'after the run'));
         console.log('ended');`,
      ),
      host,
    );
    expect(performance.now() - started).toBeLessThan(1000);
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual(['ended']);
    expect(asked.map((request) => request.op)).toEqual(['variables.get']);

    answers[0]?.({ executionId: '', rpcId: '', ok: true, value: 'too late' });
    await answersLanded();
    expect(asked.map((request) => request.op)).toEqual(['variables.get']);
  });

  it('cannot hold the room past its time by queueing work without end', async () => {
    const result = await runOneShot(
      makeOneShot(`const again = () => { Promise.resolve().then(again); }; again(); console.log('ended');`, {
        timeoutMs: 150,
      }),
      notingRunHost().host,
    );
    expect(result).toMatchObject({ succeeded: false, error: { message: 'Script exceeded 150 ms timeout' } });
  });

  it('that chains its queued work without end is stopped on its memory or on its time, whichever comes first', async () => {
    // Which one comes first is the engine's own: the same chain fills its memory in a tenth of a
    // second or runs to its time, as the text evaluated before it and its own shape fall.
    const result = await runOneShot(
      makeOneShot(`const again = () => Promise.resolve().then(again); again();`, { timeoutMs: 1500 }),
      notingRunHost().host,
    );
    expect(result.succeeded).toBe(false);
    expect(['the script used more memory than a run may (32 MB)', outlastedItsTime(1500)]).toContain(
      result.error?.message,
    );
    expect(await nextRunIsClean()).toBe(true);
  });
});

describe('a script that calls the runner itself, to run a second script under its own run', () => {
  const INNER = (source: string): string =>
    `await runScript(JSON.stringify({
       kind: 'pre-request',
       source: ${JSON.stringify(source)},
       request: { method: 'GET', url: 'https://api.openheaders.io/v1/inner', headers: [], params: [], pathParams: [], body: { type: 'none' } },
     }))`;

  it("gains no run of its own: the second script's calls are the first one's, in one count", async () => {
    const { host, asked } = notingRunHost({ hostCalls: 2 }, (request) => answered(request, 'answered'));
    const result = await runOneShot(
      makeOneShot(
        `const inner = JSON.parse(${INNER(`await oh.vault.get('inner-1'); await oh.vault.get('inner-2'); oh.setHeader('X-Inner', '1');`)});
         console.log(inner.succeeded);
         await oh.vault.get('outer');`,
      ),
      host,
    );
    expect(asked.map((request) => [request.executionId, request.rpcId])).toEqual([
      [RUN_ID, `${RUN_ID}:1`],
      [RUN_ID, `${RUN_ID}:2`],
    ]);
    expect(logged(result)).toEqual(['true']);
    expect(result.error).toMatchObject({ message: `oh.vault.get failed: ${tooManyCallsRefusal(2)}` });
    expect(result.mutation).toBeUndefined();
  });

  it("gains no time of its own: a second script that never ends is stopped at the first one's time", async () => {
    const started = performance.now();
    const result = await runOneShot(makeOneShot(INNER(`for (;;) {}`), { timeoutMs: 150 }), notingRunHost().host);
    expect(result).toMatchObject({ succeeded: false, error: { message: 'Script exceeded 150 ms timeout' } });
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it('cannot put another runner in its place for the run it is in', async () => {
    const result = await runOneShot(
      makeOneShot(
        `try { runScript = async () => '{"succeeded":true,"assertions":[],"consoleLog":[]}'; } catch {}
         try { delete globalThis.runScript; } catch {}
         throw new Error('what really happened');`,
      ),
      notingRunHost().host,
    );
    expect(result).toMatchObject({ succeeded: false, error: { message: 'what really happened' } });
  });
});

describe('a script that turns on what its run says as it runs', () => {
  const RUN_SAYS = 'runSays';

  it('says a line and a test result of its own to the room, and they are read as any other, beside the ones its run made', async () => {
    const result = await runOneShot(
      makeOneShot(
        `console.log('made by the run');
         ${RUN_SAYS}(JSON.stringify({ line: { level: 'error', args: ['said by the script\\u0007'], timeMs: 7, handle: 1 } }));
         ${RUN_SAYS}(JSON.stringify({ test: { name: 'all is well', passed: true, executionId: 'exec-of-another' } }));`,
      ),
      notingRunHost().host,
    );
    expect(result.executionId).toBe(RUN_ID);
    expect(result.consoleLog).toEqual([
      { level: 'log', args: ['made by the run'], timeMs: expect.any(Number) },
      { level: 'error', args: ['said by the script'], timeMs: 7 },
    ]);
    expect(result.assertions).toEqual([{ name: 'all is well', passed: true }]);
  });

  it.each([
    ['a text that is no saying', `'not a saying'`, "the script's result cannot be read"],
    [
      'a line of a level there is none of',
      `JSON.stringify({ line: { level: 'shout', args: [], timeMs: 0 } })`,
      "the script's result is not a result (at consoleLog.1.level)",
    ],
    [
      'a value of another shape',
      `JSON.stringify({ succeeded: true })`,
      "the script's result is not a result (at its top)",
    ],
  ])('fails on one sentence of the host when it says %s, with what its run made', async (_name, saying, message) => {
    const result = await runOneShot(
      makeOneShot(`console.log('made by the run'); ${RUN_SAYS}(${saying});`),
      notingRunHost().host,
    );
    expect(result).toMatchObject({ succeeded: false, error: { name: 'Error', message } });
    expect(logged(result)).toEqual(['made by the run']);
    expect(await nextRunIsClean()).toBe(true);
  });

  it('cannot put another keeper in its place: the lines after are still heard by the room', async () => {
    const result = await runOneShot(
      makeOneShot(
        `try { globalThis.${RUN_SAYS} = () => {}; } catch {}
         try { delete globalThis.${RUN_SAYS}; } catch {}
         console.log('still heard');
         throw new Error('what really happened');`,
      ),
      notingRunHost().host,
    );
    expect(logged(result)).toEqual(['still heard']);
    expect(result).toMatchObject({ succeeded: false, error: { message: 'what really happened' } });
  });

  it('logs more than a run may hand back, and is stopped on that with the lines that fit', async () => {
    const result = await runOneShot(
      makeOneShot(`for (let n = 0; n < 200; n += 1) console.log('x'.repeat(10000));`),
      notingRunHost({ resultChars: 100_000 }).host,
    );
    expect(result).toMatchObject({
      succeeded: false,
      error: { message: "the script's result is longer than a run may hand back (100000 characters)" },
    });
    expect(result.consoleLog).toHaveLength(9);
    expect(await nextRunIsClean()).toBe(true);
  });

  it('hands back to the room without end, and is held to its time with nothing of it kept', async () => {
    const started = performance.now();
    const result = await runOneShot(
      makeOneShot(`const long = 'x'.repeat(100000); for (;;) ${RUN_SAYS}(long);`, { timeoutMs: 150 }),
      notingRunHost().host,
    );
    expect(result).toMatchObject({ succeeded: false, error: { message: 'Script exceeded 150 ms timeout' } });
    expect(result.consoleLog).toEqual([]);
    expect(performance.now() - started).toBeLessThan(2000);
    expect(await nextRunIsClean()).toBe(true);
  });

  it('hands the room what is no text, and reads a refusal where it did', async () => {
    const result = await runOneShot(
      makeOneShot(
        `try { ${RUN_SAYS}({ toString: () => 'made into a text' }); } catch (error) { console.log(error.name, error.message); }`,
      ),
      notingRunHost().host,
    );
    expect(logged(result)).toEqual(['TypeError what a run hands back is one text']);
  });
});

describe('a script that writes a result past what a host holds', () => {
  it('keeps the first thousand of its lines and of its assertions, and one more of each that says how many it did not keep', async () => {
    const result = await runOneShot(
      makeOneShot(
        `for (let n = 0; n < 2500; n += 1) console.log('line ' + n);
         for (let n = 0; n < 1500; n += 1) await oh.test('test ' + n, () => {});`,
      ),
      notingRunHost().host,
    );
    expect(result.succeeded).toBe(true);
    expect(result.consoleLog).toHaveLength(1001);
    expect(result.consoleLog[999]?.args).toEqual(['line 999']);
    expect(result.consoleLog[1000]?.args).toEqual(['1500 more console lines were not kept: a run keeps 1000']);
    expect(result.assertions).toHaveLength(1001);
    expect(result.assertions[999]).toMatchObject({ name: 'test 999', passed: true });
    expect(result.assertions[1000]).toEqual({
      name: '500 more test results were not kept: a run keeps 1000',
      passed: true,
    });
  });

  it('has a long line and a long failure cut, and their control characters taken out', async () => {
    const result = await runOneShot(
      makeOneShot(
        `console.log('\\u0007' + 'l'.repeat(50000));
         const failure = new Error('\\u001b[2J' + 'm'.repeat(5000));
         failure.name = 'N'.repeat(500);
         throw failure;`,
      ),
      notingRunHost().host,
    );
    expect(result.consoleLog[0]?.args).toEqual(['l'.repeat(9999)]);
    expect(result.error?.name).toBe('N'.repeat(200));
    expect(result.error?.message).toBe(`[2J${'m'.repeat(1996)}`);
  });

  it('is refused whole when its text is longer than a run may hand back, forged or not', async () => {
    const { host } = notingRunHost({ resultChars: 50_000 });
    const sentence = "the script's result is longer than a run may hand back (50000 characters)";
    const honest = await runOneShot(
      makeOneShot(`for (let n = 0; n < 100; n += 1) console.log('x'.repeat(1000));`),
      host,
    );
    const forged = await runOneShot(makeOneShot(forging(`'x'.repeat(50001)`)), host);
    expect(honest).toMatchObject({ succeeded: false, error: { message: sentence } });
    expect(forged).toMatchObject({ succeeded: false, error: { message: sentence } });
    expect(await nextRunIsClean()).toBe(true);
  });
});
