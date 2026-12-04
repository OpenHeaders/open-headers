/**
 * The library's timers as a script finds them, the whole road: runs in
 * rooms a host would open, in the built engine, on the machine's own
 * clock. A timer waits its time and no less, a run's timers end with
 * the run, and whatever a script sets the room holds one timer of its
 * host while the run lasts and none after it.
 */

import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RoomLimits } from '../../src/limits';
import { runOneShot } from '../../src/one-shot-run';
import { NEVER_SETTLES } from '../../src/run-result';
import { sessionRuns } from '../../src/session-runs';
import { watchTimers } from '../held-timers';
import { answered, logged, makeHook, makeOneShot, notingRunHost, SESSION_ID } from '../runs';

afterEach(() => {
  vi.unstubAllGlobals();
});

function pause(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

async function run(source: string, narrowing: Partial<RoomLimits> = {}) {
  const noting = notingRunHost(narrowing);
  const result = await runOneShot(makeOneShot(source), noting.host);
  expect(noting.faults).toEqual([]);
  return result;
}

const WAIT = `const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));`;

describe('a script that sets a timer', () => {
  it('waits the time it set, and the run lasts that long', async () => {
    const result = await run(
      `${WAIT}
       const from = performance.now();
       await wait(50);
       const waited = performance.now() - from;
       console.log(waited >= 49, waited < 1000);`,
    );
    expect(logged(result)).toEqual(['true true']);
    expect(result.durationMs).toBeGreaterThanOrEqual(49);
  });

  it('has its timers called in the order of their times, then of their setting', async () => {
    const result = await run(
      `const order = [];
       const at = (ms, name) => new Promise((resolve) => setTimeout(() => { order.push(name); resolve(); }, ms));
       await Promise.all([at(30, 'last'), at(10, 'a'), at(10, 'b'), at(0, 'first'), at(20, 'between')]);
       console.log(order.join(' '));`,
    );
    expect(logged(result)).toEqual(['first a b between last']);
  });

  it('is handed a number for each, and a cleared one is never called', async () => {
    const result = await run(
      `${WAIT}
       const called = [];
       const cleared = setTimeout(() => called.push('cleared'), 10);
       const other = setTimeout(() => called.push('cleared by the other clear'), 10);
       clearTimeout(cleared); clearTimeout(cleared); clearTimeout(undefined); clearTimeout(987654); clearTimeout('1');
       clearInterval(other);
       await wait(40);
       console.log(typeof cleared, cleared !== other, called.length);`,
    );
    expect(logged(result)).toEqual(['number true 0']);
  });

  it('has a timer that repeats called again and again, until it is cleared from inside its own call', async () => {
    const result = await run(
      `${WAIT}
       let calls = 0;
       await new Promise((resolve) => {
         const id = setInterval(() => {
           calls += 1;
           if (calls === 3) { clearInterval(id); resolve(); }
         }, 5);
       });
       await wait(30);
       console.log(calls);`,
    );
    expect(logged(result)).toEqual(['3']);
  });

  it('loses a call that throws, and the timers after it are still called', async () => {
    const result = await run(
      `${WAIT}
       const called = [];
       setTimeout(() => { throw new Error('a failure no one catches'); }, 5);
       setTimeout(() => called.push('after'), 5);
       await wait(25);
       console.log(called.join());`,
    );
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual(['after']);
  });

  it('has a timer set from inside a call wait for a time of its own', async () => {
    const result = await run(
      `const order = [];
       await new Promise((resolve) => {
         setTimeout(() => {
           order.push('outer');
           setTimeout(() => { order.push('inner'); resolve(); }, 0);
           order.push('still outer');
         }, 5);
       });
       console.log(order.join(' '));`,
    );
    expect(logged(result)).toEqual(['outer still outer inner']);
  });

  it('is called at once when the time it gave is no number, or below nothing', async () => {
    const result = await run(
      `const called = [];
       const from = performance.now();
       await Promise.all([undefined, Number.NaN, -5, 'soon', null].map(
         (time) => new Promise((resolve) => setTimeout(() => { called.push(String(time)); resolve(); }, time)),
       ));
       console.log(called.join(' '), performance.now() - from < 500);`,
    );
    expect(logged(result)).toEqual(['undefined NaN -5 soon null true']);
  });

  it.each([
    ['setTimeout', `setTimeout('console.log(1)', 0);`],
    ['setInterval', `setInterval(undefined, 0);`],
  ])('is told that %s takes a function when it gave none', async (name, source) => {
    const result = await run(source);
    expect(result).toMatchObject({
      succeeded: false,
      error: { name: 'TypeError', message: `${name} takes a function to call` },
    });
  });
});

describe('a run that waits on a timer', () => {
  it('past its own time reads what any run past its time reads, and leaves no timer of its host behind', async () => {
    const timers = watchTimers();
    const result = await run(`await new Promise((resolve) => setTimeout(resolve, 10_000));`, { timeMs: 150 });
    expect(result).toMatchObject({ succeeded: false, error: { message: outlastedItsTime(150) } });
    expect(timers.held()).toBe(0);
  });

  it('whose last timer was cleared waits on nothing: a promise nothing settles fails at once', async () => {
    const from = performance.now();
    const result = await run(
      `const id = setTimeout(() => {}, 10_000);
       clearTimeout(id);
       await new Promise(() => {});`,
    );
    expect(result).toMatchObject({ succeeded: false, error: { message: NEVER_SETTLES } });
    expect(performance.now() - from).toBeLessThan(5000);
  });

  it('holds one timer of its host for a thousand of its own, and every one is called at its time', async () => {
    const timers = watchTimers();
    let during = 0;
    const noting = notingRunHost({}, (request) => {
      during = timers.held();
      return answered(request, null);
    });
    const result = await runOneShot(
      makeOneShot(
        `const onTime = [];
         const all = [];
         for (let at = 0; at < 1000; at += 1) {
           const ms = 5 + ((at * 7) % 40);
           const from = performance.now();
           all.push(new Promise((resolve) => setTimeout(() => { onTime.push(performance.now() - from >= ms - 1); resolve(); }, ms)));
         }
         await oh.variables.get('asked while a thousand timers wait');
         await Promise.all(all);
         console.log(onTime.length, onTime.every(Boolean));`,
      ),
      noting.host,
    );
    expect(logged(result)).toEqual(['1000 true']);
    // The run's own deadline, and the one wake.
    expect(during).toBe(2);
    expect(timers.held()).toBe(0);
  });
});

describe("a live session's hook that leaves a timer behind", () => {
  it('ends it with its own run: the next hook of the session is never called under', async () => {
    const timers = watchTimers();
    const runs = sessionRuns(notingRunHost().host);
    const first = await runs.run(
      makeHook(`oh.session.set = true; setTimeout(() => { oh.session.called = true; }, 20);`),
    );
    expect(first.succeeded).toBe(true);
    expect(timers.held()).toBe(0);

    await pause(60);
    const second = await runs.run(
      makeHook(
        `await new Promise((resolve) => setTimeout(resolve, 40));
         console.log(oh.session.set, 'called' in oh.session);`,
        { executionId: 'exec-8' },
      ),
    );
    expect(logged(second)).toEqual(['true false']);
    runs.end(SESSION_ID);
    expect(timers.held()).toBe(0);
  });

  it('hands each later hook timers of its own, numbered on from the ones before', async () => {
    const runs = sessionRuns(notingRunHost().host);
    const source = `console.log(await new Promise((resolve) => { const id = setTimeout(() => resolve(id), 5); }));`;
    const first = await runs.run(makeHook(source));
    const second = await runs.run(makeHook(source, { executionId: 'exec-8' }));
    runs.end(SESSION_ID);
    expect([logged(first), logged(second)]).toEqual([['1'], ['2']]);
  });

  it('stopped at its time while it waited on one, leaves no timer of its host behind', async () => {
    const timers = watchTimers();
    const runs = sessionRuns(notingRunHost({ timeMs: 150 }).host);
    const result = await runs.run(makeHook(`await new Promise((resolve) => setTimeout(resolve, 10_000));`));
    expect(result).toMatchObject({ succeeded: false, error: { message: outlastedItsTime(150) } });
    expect(timers.held()).toBe(0);
    runs.end(SESSION_ID);
  });
});
