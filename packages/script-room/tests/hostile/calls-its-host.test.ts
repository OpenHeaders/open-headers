/**
 * Scripts that turn on the one road out of the room: the functions of
 * its host. A call that is never answered, calls without end, an answer
 * that comes too late or twice, a host that fails in words a script
 * should not read, an answer too large for the room — each ends as the
 * room's own answer, and the run after it starts clean.
 */

import { describe, expect, it } from 'vitest';
import { HOST_CALL_FAILED } from '../../src/engine/text-wall';
import { answersLanded, handAnsweredHost } from '../hosts';
import { expectNextRunClean, hostileRoom, MIB, ran } from './rooms';

const STOPPED_ON_TIME = { outcome: 'stopped', reason: 'time' };
const SPENT = { outcome: 'stopped', reason: 'spent' };

describe('a script that waits on its host without end is stopped at the deadline', () => {
  it.each([
    ['one call never answered', 'ask("x")'],
    ['a call never answered, awaited in a function', '(async () => { await ask("x"); return "never"; })()'],
    ['many calls never answered', 'Promise.all(Array.from({ length: 500 }, () => ask("x")))'],
    ['a call never answered, raced with a promise nothing settles', 'Promise.race([ask("x"), new Promise(() => {})])'],
  ])('%s', async (_name, text) => {
    const started = performance.now();
    expect(await ran(text, {}, { ask: handAnsweredHost().ask })).toEqual(STOPPED_ON_TIME);
    expect(performance.now() - started).toBeLessThan(3000);
    await expectNextRunClean();
  });
});

describe('a script that calls its host without end is stopped at the deadline', () => {
  it.each([
    ['answered at once each time', (text: string) => `again ${text.length}`],
    ['answered a moment later each time', async (text: string) => `again ${text.length}`],
  ])('%s', async (_name, ask) => {
    const started = performance.now();
    expect(await ran('(async () => { for (;;) await ask("x"); })()', { memoryBytes: 64 * MIB }, { ask })).toEqual(
      STOPPED_ON_TIME,
    );
    expect(performance.now() - started).toBeLessThan(3000);
    await expectNextRunClean();
  });
});

describe('an answer that comes when it should not', () => {
  it('after the run was stopped never enters the engine, and nothing on the host fails for it', async () => {
    const host = handAnsweredHost();
    const room = await hostileRoom({ timeMs: 100 }, { ask: host.ask });
    expect(await room.run('ask("x").then(() => { for (;;) {} })')).toEqual(STOPPED_ON_TIME);
    host.answer(0, 'too late');
    await answersLanded();
    expect(await room.run('"again"')).toEqual(SPENT);
    await expectNextRunClean();
  });

  it('after the run was stopped, as a failure, is as silent', async () => {
    const host = handAnsweredHost();
    const room = await hostileRoom({ timeMs: 100 }, { ask: host.ask });
    expect(await room.run('ask("x")')).toEqual(STOPPED_ON_TIME);
    host.fail(0, 'the host gave up as well');
    await answersLanded();
    expect(await room.run('"again"')).toEqual(SPENT);
  });

  it('twice counts once: the first answer is the answer', async () => {
    const twice = (): Promise<string> =>
      new Promise((answer) => {
        answer('the first');
        answer('the second');
      });
    expect(await ran('ask("x")', {}, { ask: twice })).toEqual({ outcome: 'text', text: 'the first' });
  });

  it('twice, once as an answer and once as a failure, is the answer', async () => {
    const both = (): Promise<string> =>
      new Promise((answer, fail) => {
        answer('answered');
        fail(new Error('and then failed'));
      });
    expect(await ran('ask("x")', {}, { ask: both })).toEqual({ outcome: 'text', text: 'answered' });
  });
});

describe('a host that fails', () => {
  const HOST_WORDS = "EACCES: permission denied, open 'C:\\Users\\someone\\vault.db' at /Users/someone/app/main.js:12";

  it.each([
    [
      'by throwing',
      () => {
        throw new Error(HOST_WORDS);
      },
    ],
    ['by rejecting', () => Promise.reject(new Error(HOST_WORDS))],
  ])('%s tells the script one fixed sentence: no word, name or trace of the host', async (_name, ask) => {
    const outcome = await ran(
      `(async () => {
        try { await ask("x"); return "answered"; }
        catch (error) { return [error.name, error.message, String(error.stack)].join(" | "); }
      })()`,
      {},
      { ask },
    );
    expect(outcome).toMatchObject({ outcome: 'text', text: expect.stringContaining(`Error | ${HOST_CALL_FAILED} | `) });
    if (outcome.outcome === 'text') expect(outcome.text).not.toMatch(/EACCES|someone|vault|main\.js|node_modules/);
  });

  it('leaves the room open: the script may catch the failure and go on', async () => {
    const room = await hostileRoom({}, { ask: () => Promise.reject(new Error(HOST_WORDS)) });
    expect(await room.run('ask("x").catch(() => "went on")')).toEqual({ outcome: 'text', text: 'went on' });
    expect(await room.run('"still open"')).toEqual({ outcome: 'text', text: 'still open' });
  });
});

describe('a script that works on what it was handed', () => {
  it('cannot change how an answer is delivered by replacing the promise machinery', async () => {
    const outcome = await ran(
      `const answer = ask("x");
       Promise.prototype.then = () => { throw new Error("replaced"); };
       Promise.resolve = () => { throw new Error("replaced"); };
       globalThis.Promise = function () { throw new Error("replaced"); };
       answer;`,
      {},
      { ask: async () => 'still delivered' },
    );
    expect(outcome).toEqual({ outcome: 'text', text: 'still delivered' });
  });

  it('cannot make the host call itself with what a getter or a proxy hands over', async () => {
    const host = handAnsweredHost();
    const outcome = await ran(
      `const sly = new Proxy({}, { get: () => "from a trap" });
       const tries = [sly, { toString: () => "made", valueOf: () => "made" }, ["in a list"], Symbol("s"), null];
       String(tries.filter((given) => { try { ask(given); return true; } catch { return false; } }).length);`,
      {},
      { ask: host.ask },
    );
    expect(outcome).toEqual({ outcome: 'text', text: '0' });
    expect(host.asked).toEqual([]);
  });

  it('may leave calls out and end: the run is not held for them', async () => {
    const host = handAnsweredHost();
    const started = performance.now();
    expect(await ran('for (let n = 0; n < 2000; n += 1) ask(String(n)); "ended"', {}, { ask: host.ask })).toEqual({
      outcome: 'text',
      text: 'ended',
    });
    expect(performance.now() - started).toBeLessThan(1000);
    expect(host.asked).toHaveLength(2000);
  });
});

describe('an answer too large for the room', () => {
  const LONG = { timeMs: 20_000 };
  const TOO_LARGE = 'x'.repeat(30 * MIB);

  it.each([
    ['given at once', () => TOO_LARGE],
    ['given later', async () => TOO_LARGE],
  ])('%s never gets in: the room stops on its memory', async (_name, ask) => {
    expect(await ran('ask("x")', LONG, { ask })).toEqual({ outcome: 'stopped', reason: 'memory' });
    await expectNextRunClean();
  });
});
