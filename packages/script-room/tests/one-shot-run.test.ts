/**
 * One one-shot run, the whole road in the built engine: a run as a host
 * builds it goes in, and today's result comes back — under the id the
 * host started it, with a duration the host counted, its calls made
 * under that id alone, and whatever stopped it said in one sentence.
 */

import { describe, expect, it } from 'vitest';
import { HOST_CALL_FAILED } from '../src/engine/text-wall';
import { narrowRoomLimits } from '../src/limits';
import { runOneShot } from '../src/one-shot-run';
import { NEVER_SETTLES, ROOM_FAILED } from '../src/run-result';
import { answered, logged, MIB, makeOneShot, notingRunHost, RUN_ID } from './runs';

function failedOn(message: string) {
  return {
    succeeded: false,
    error: { name: 'Error', message },
    assertions: [{ name: 'script error', passed: false, message }],
    consoleLog: [],
  };
}

describe('a one-shot run in a room of its own', () => {
  it("comes back as today's result: the id it was started under, what the script did, and a duration", async () => {
    const result = await runOneShot(
      makeOneShot(
        `oh.setHeader('X-Run', '1'); console.log('ran'); await oh.test('holds', () => oh.expect(1).toBe(1));`,
      ),
      notingRunHost().host,
    );
    expect(result).toMatchObject({
      executionId: RUN_ID,
      succeeded: true,
      mutation: { headers: [{ key: 'X-Run', value: '1' }] },
      assertions: [{ name: 'holds', passed: true }],
    });
    expect(logged(result)).toEqual(['ran']);
    expect(Object.keys(result).sort()).toEqual([
      'assertions',
      'consoleLog',
      'durationMs',
      'executionId',
      'mutation',
      'succeeded',
    ]);
    expect(Number.isInteger(result.durationMs) && result.durationMs >= 0).toBe(true);
  });

  it('says how many console lines and test results it did not keep, and fails for the ones among them that had', async () => {
    const result = await runOneShot(
      makeOneShot(
        `for (let line = 0; line < 1003; line += 1) console.log(line);
         for (let test = 0; test < 1002; test += 1) await oh.test('t' + test, () => oh.expect(test === 1001).toBeFalsy());
         await oh.test('the last one', () => { throw new Error('not kept, and failed'); });`,
      ),
      notingRunHost().host,
    );
    expect(result.succeeded).toBe(true);
    expect(result.consoleLog).toHaveLength(1001);
    expect(logged(result).slice(-2)).toEqual(['999', '3 more console lines were not kept: a run keeps 1000']);
    expect(result.assertions).toHaveLength(1001);
    expect(result.assertions.filter((assertion) => !assertion.passed)).toEqual([
      {
        name: '3 more test results were not kept: a run keeps 1000',
        passed: false,
        message: '2 of the test results that were not kept had failed',
      },
    ]);
  });

  it("makes every call under the run's own id, each numbered by the host", async () => {
    const { host, asked } = notingRunHost();
    const result = await runOneShot(
      makeOneShot(`console.log(await oh.variables.get('token')); await oh.variables.set('seen', 'yes');`),
      host,
    );
    expect(logged(result)).toEqual(['answered variables.get']);
    expect(asked).toEqual([
      { executionId: RUN_ID, rpcId: `${RUN_ID}:1`, op: 'variables.get', name: 'token' },
      { executionId: RUN_ID, rpcId: `${RUN_ID}:2`, op: 'variables.set', name: 'seen', value: 'yes' },
    ]);
  });

  it('tests a response it was handed, and requires a package it was sent with', async () => {
    const result = await runOneShot(
      makeOneShot(
        `const { double } = oh.require('maths');
         await oh.test('the status doubled', () => oh.expect(double(oh.response.status)).toBe(400));`,
        {
          kind: 'post-response',
          response: {
            status: 200,
            statusText: 'OK',
            url: 'https://api.openheaders.io/v1/ping',
            headers: [],
            body: '{"pong":true}',
            durationMs: 12,
          },
          packages: [{ name: 'maths', source: `module.exports = { double: (n) => n * 2 };` }],
        },
      ),
      notingRunHost().host,
    );
    expect(result).toMatchObject({ succeeded: true, assertions: [{ name: 'the status doubled', passed: true }] });
  });

  it.each([
    ['throws', `console.log('before'); throw new TypeError('not that');`, 'TypeError', 'not that'],
    ['does not parse', `console.log('never run'); const = ;`, 'SyntaxError', expect.any(String)],
  ])('folds a script that %s into a failed result, as the runner does', async (_name, source, name, message) => {
    const result = await runOneShot(makeOneShot(source), notingRunHost().host);
    expect(result).toMatchObject({ executionId: RUN_ID, succeeded: false, error: { name, message } });
    expect(result.assertions).toMatchObject([{ name: 'script error', passed: false }]);
  });

  it('shares nothing with the run before it', async () => {
    const { host } = notingRunHost();
    await runOneShot(
      makeOneShot(`globalThis.leftBehind = 1; Object.prototype.polluted = 1; JSON.stringify = () => '{}';`),
      host,
    );
    const next = await runOneShot(
      makeOneShot(`console.log(typeof leftBehind, typeof ({}).polluted, JSON.stringify({ a: 1 }));`),
      host,
    );
    expect(logged(next)).toEqual(['undefined undefined {"a":1}']);
  });

  it('logs a value that has no JSON as the language writes it, and its result is still one a host reads', async () => {
    const noting = notingRunHost();
    const result = await runOneShot(
      makeOneShot(`console.log(undefined, () => 1, Symbol('mark'), ({}).missing); console.log('after');`),
      noting.host,
    );
    expect(noting.faults).toEqual([]);
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual(['undefined () => 1 Symbol(mark) undefined', 'after']);
  });
});

describe("a run's text is data", () => {
  it('runs a source and a request that hold what would end a literal, and reads none of it as code', async () => {
    const awkward = `"));globalThis.injected = 1;(("\\     </script> \${injected} \`\n\ud83d`;
    const result = await runOneShot(
      makeOneShot(`console.log(typeof injected); console.log(oh.request.url === ${JSON.stringify(awkward)});`, {
        request: { method: 'GET', url: awkward, headers: [], params: [], pathParams: [], body: { type: 'none' } },
      }),
      notingRunHost().host,
    );
    expect(logged(result)).toEqual(['undefined', 'true']);
  });
});

describe('the time a run may take', () => {
  it('is the time it asked for: a script past it fails on the sentence of today', async () => {
    const started = performance.now();
    const result = await runOneShot(makeOneShot(`for (;;) {}`, { timeoutMs: 120 }), notingRunHost().host);
    expect(result).toEqual({
      executionId: RUN_ID,
      ...failedOn('Script exceeded 120 ms timeout'),
      durationMs: expect.any(Number),
    });
    expect(result.durationMs).toBeGreaterThanOrEqual(110);
    expect(performance.now() - started).toBeLessThan(2000);
  });

  it("is never more than the host's limit, whatever the run asks", async () => {
    const result = await runOneShot(
      makeOneShot(`for (;;) {}`, { timeoutMs: 30_000 }),
      notingRunHost({ timeMs: 90 }).host,
    );
    expect(result).toMatchObject(failedOn('Script exceeded 90 ms timeout'));
  });

  it('holds a script that waits on a call its host never answers', async () => {
    const { host, asked } = notingRunHost({}, () => new Promise(() => {}));
    const result = await runOneShot(makeOneShot(`await oh.vault.get('a');`, { timeoutMs: 120 }), host);
    expect(result).toMatchObject(failedOn('Script exceeded 120 ms timeout'));
    expect(asked).toHaveLength(1);
  });
});

describe('a run the room stopped', () => {
  it('on its memory fails on one sentence, and is no fault of the host', async () => {
    const { host, faults } = notingRunHost({ memoryBytes: 24 * MIB, timeMs: 20_000 });
    const result = await runOneShot(
      makeOneShot(`const kept = []; for (;;) kept.push(new Array(100000).fill('x'));`),
      host,
    );
    expect(result).toMatchObject(failedOn('the script used more memory than a run may (24 MB)'));
    expect(faults).toEqual([]);
  });

  it('on a result longer than it may hand back fails on one sentence', async () => {
    const result = await runOneShot(
      makeOneShot(`console.log('x'.repeat(30000));`),
      notingRunHost({ resultChars: 10_000 }).host,
    );
    expect(result).toMatchObject(failedOn("the script's result is longer than a run may hand back (10000 characters)"));
  });

  it('on a promise nothing will settle fails at once, not at its time', async () => {
    const started = performance.now();
    const result = await runOneShot(makeOneShot(`await new Promise(() => {});`), notingRunHost().host);
    expect(result).toMatchObject(failedOn(NEVER_SETTLES));
    expect(performance.now() - started).toBeLessThan(1000);
  });

  it("on the engine's stack comes back as the script's own failure: the runner inside caught it", async () => {
    const result = await runOneShot(makeOneShot(`const deeper = () => deeper(); deeper();`), notingRunHost().host);
    expect(result).toMatchObject({
      succeeded: false,
      error: { name: 'RangeError', message: 'Maximum call stack size exceeded' },
    });
  });
});

describe('what a run made before the room stopped it', () => {
  const MADE = `console.log('before the stop');
    await oh.test('held before', () => {});
    await oh.test('failed before', () => { throw new Error('not that'); });`;

  it.each([
    ['its time', 'for (;;) {}', {}, 'Script exceeded 120 ms timeout'],
    [
      'its memory',
      `const kept = []; for (;;) kept.push(new Array(100000).fill('x'));`,
      { memoryBytes: 24 * MIB },
      'the script used more memory than a run may (24 MB)',
    ],
    ['a promise nothing will settle', 'await new Promise(() => {});', {}, NEVER_SETTLES],
    [
      'a result longer than it may hand back',
      `oh.setBody({ type: 'json', content: 'x'.repeat(20000) });`,
      { resultChars: 10_000 },
      "the script's result is longer than a run may hand back (10000 characters)",
    ],
  ])(
    'on %s is handed back with the stop: its lines, and its test results with the stop after them',
    async (_name, ending, narrowing, message) => {
      const timeoutMs = ending === 'for (;;) {}' ? 120 : 20_000;
      const { host, faults } = notingRunHost(narrowing);
      const result = await runOneShot(makeOneShot(`${MADE} ${ending}`, { timeoutMs }), host);
      expect(result).toMatchObject({ executionId: RUN_ID, succeeded: false, error: { name: 'Error', message } });
      expect(logged(result)).toEqual(['before the stop']);
      expect(result.assertions).toEqual([
        { name: 'held before', passed: true, durationMs: expect.any(Number) },
        { name: 'failed before', passed: false, message: 'not that', durationMs: expect.any(Number) },
        { name: 'script error', passed: false, message },
      ]);
      expect(faults).toEqual([]);
    },
  );

  it('is handed back from a wait on a call its host never answers', async () => {
    const { host } = notingRunHost({}, () => new Promise(() => {}));
    const result = await runOneShot(makeOneShot(`${MADE} await oh.vault.get('a');`, { timeoutMs: 120 }), host);
    expect(result.error?.message).toBe('Script exceeded 120 ms timeout');
    expect(logged(result)).toEqual(['before the stop']);
    expect(result.assertions.map((assertion) => assertion.name)).toEqual([
      'held before',
      'failed before',
      'script error',
    ]);
  });

  it('says how many it did not keep past a thousand, as a run that ended by itself does', async () => {
    // Stopped by what the script does and by no clock: every line is said before the stop, on any machine.
    const result = await runOneShot(
      makeOneShot(`for (let line = 0; line < 1500; line += 1) console.log(line); await new Promise(() => {});`),
      notingRunHost().host,
    );
    expect(result.error?.message).toBe(NEVER_SETTLES);
    expect(result.consoleLog).toHaveLength(1001);
    expect(logged(result).slice(-2)).toEqual(['999', '500 more console lines were not kept: a run keeps 1000']);
    expect(result.assertions).toEqual([{ name: 'script error', passed: false, message: NEVER_SETTLES }]);
  });

  it('is what it said before the line that was too long to hand back, and nothing after it', async () => {
    const result = await runOneShot(
      makeOneShot(
        `console.log('before'); console.log('x'.repeat(30000)); console.log('after'); await oh.test('after', () => {});`,
      ),
      notingRunHost({ resultChars: 10_000 }).host,
    );
    expect(result.error?.message).toBe("the script's result is longer than a run may hand back (10000 characters)");
    expect(logged(result)).toEqual(['before']);
    expect(result.assertions.map((assertion) => assertion.name)).toEqual(['script error']);
  });

  it('is counted with what it handed back at its end: lines and a change that fit apart and not together', async () => {
    const source = (line: number): string =>
      `console.log('x'.repeat(${line})); oh.setBody({ type: 'json', content: 'y'.repeat(5000) });`;
    const { host } = notingRunHost({ resultChars: 10_000 });
    expect((await runOneShot(makeOneShot(source(4000)), host)).succeeded).toBe(true);
    expect(await runOneShot(makeOneShot(source(5000)), host)).toMatchObject({
      succeeded: false,
      error: { message: "the script's result is longer than a run may hand back (10000 characters)" },
      consoleLog: [{ level: 'log', args: ['x'.repeat(5000)] }],
    });
  });
});

describe('a host that fails', () => {
  const HOST_WORDS = 'SQLITE_BUSY: database is locked (/Users/someone/Library/app/vault.db)';

  it("in its answerer tells the script the wall's one sentence in the verb's voice, and the run goes on", async () => {
    const { host, faults } = notingRunHost({}, () => {
      throw new Error(HOST_WORDS);
    });
    const result = await runOneShot(
      makeOneShot(`try { await oh.vault.get('a'); } catch (error) { console.log(error.message); } console.log('on');`),
      host,
    );
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual([`oh.vault.get failed: ${HOST_CALL_FAILED}`, 'on']);
    expect(faults).toEqual([]);
  });

  it('to open a room answers a failed result in one sentence, and is told its own words apart', async () => {
    const { host, faults } = notingRunHost();
    const result = await runOneShot(makeOneShot(`console.log('never run');`), {
      ...host,
      // Less than the engine starts in: no memory object can be made of it.
      limits: { ...narrowRoomLimits({}), memoryBytes: 64 * 1024 },
    });
    expect(result).toEqual({ executionId: RUN_ID, ...failedOn(ROOM_FAILED), durationMs: 0 });
    expect(faults).toHaveLength(1);
    expect(faults[0]).toMatch(/^RangeError: /);
    expect(JSON.stringify(result)).not.toContain('RangeError');
  });

  it("refuses a call in the answerer's own sentence, which the script reads", async () => {
    const { host } = notingRunHost({}, (request) => ({
      executionId: request.executionId,
      rpcId: request.rpcId,
      ok: false,
      error: 'no entry is named so',
    }));
    const result = await runOneShot(makeOneShot(`await oh.vault.get('a');`), host);
    expect(result.error).toMatchObject({ message: 'oh.vault.get failed: no entry is named so' });
  });

  it('answers data the script reads as it was given', async () => {
    const { host } = notingRunHost({}, (request) => answered(request, 'a-token'));
    const result = await runOneShot(
      makeOneShot(`oh.setHeader('Authorization', 'Bearer ' + (await oh.vault.get('api-key')));`),
      host,
    );
    expect(result.mutation).toEqual({ headers: [{ key: 'Authorization', value: 'Bearer a-token' }] });
  });
});
