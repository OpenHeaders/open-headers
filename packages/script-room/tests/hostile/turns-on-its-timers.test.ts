/**
 * Scripts that turn on the room's timers. A script can reach the
 * function the timers are woken by, set timers without end and leave
 * them behind; what it cannot do is have a timer called before its
 * time, keep its room past the run's time, or leave a timer of the host
 * held after its run. Each case ends as the room's own answer, and the
 * run after it starts clean.
 */

import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LIBRARY_WAKE_FUNCTION } from '../../src/library/names';
import type { RoomLimits } from '../../src/limits';
import { runOneShot } from '../../src/one-shot-run';
import { memoryRanOut, NEVER_SETTLES } from '../../src/run-result';
import { sessionRuns } from '../../src/session-runs';
import { watchTimers } from '../held-timers';
import { logged, MIB, makeHook, makeOneShot, nextRunIsClean, notingRunHost, SESSION_ID } from '../runs';

const SHORT = { timeMs: 300 };

afterEach(() => {
  vi.unstubAllGlobals();
});

async function run(source: string, narrowing: Partial<RoomLimits> = {}) {
  const noting = notingRunHost(narrowing);
  const result = await runOneShot(makeOneShot(source), noting.host);
  expect(noting.faults).toEqual([]);
  expect(noting.asked).toEqual([]);
  return result;
}

describe("a script that asks for the room's wake itself", () => {
  it('has no timer called before its time: the clock decides, and the wake is asked for again', async () => {
    const result = await run(
      `const from = performance.now();
       const late = new Promise((resolve) => setTimeout(() => resolve(performance.now() - from), 60));
       for (let round = 0; round < 20; round += 1) await ${LIBRARY_WAKE_FUNCTION}('0');
       ${LIBRARY_WAKE_FUNCTION}('');
       console.log((await late) >= 59);`,
    );
    expect(logged(result)).toEqual(['true']);
  });

  it('and keeps answering the one the timers wait on, is stopped at its time', async () => {
    const timers = watchTimers();
    const result = await run(`setTimeout(() => {}, 5000); for (;;) await ${LIBRARY_WAKE_FUNCTION}('1000');`, SHORT);
    expect(result).toMatchObject({ succeeded: false, error: { message: outlastedItsTime(SHORT.timeMs) } });
    expect(timers.held()).toBe(0);
    expect(await nextRunIsClean()).toBe(true);
  });

  it('and leaves one out at the end of its hook, leaves no timer of its host behind', async () => {
    const timers = watchTimers();
    const runs = sessionRuns(notingRunHost().host);
    const result = await runs.run(makeHook(`${LIBRARY_WAKE_FUNCTION}('20000'); console.log('ended');`));
    expect(logged(result)).toEqual(['ended']);
    expect(timers.held()).toBe(0);
    runs.end(SESSION_ID);
  });

  it('by putting a function of its own in its place first, has timers that are never called, in its own room alone', async () => {
    const result = await run(
      `globalThis.${LIBRARY_WAKE_FUNCTION} = () => { throw new Error('a wake of mine'); };
       await new Promise((resolve) => setTimeout(resolve, 0));`,
    );
    expect(result).toMatchObject({ succeeded: false, error: { message: NEVER_SETTLES } });

    const fresh = await run(`await new Promise((resolve) => setTimeout(resolve, 0)); console.log('woken');`);
    expect(logged(fresh)).toEqual(['woken']);
  });
});

describe('a script that sets timers without end', () => {
  it('each one setting the next, is stopped at its time', async () => {
    const timers = watchTimers();
    const result = await run(
      `const again = () => setTimeout(again, 0);
       again();
       await new Promise(() => {});`,
      SHORT,
    );
    expect(result).toMatchObject({ succeeded: false, error: { message: outlastedItsTime(SHORT.timeMs) } });
    expect(timers.held()).toBe(0);
    expect(await nextRunIsClean()).toBe(true);
  });

  it('that repeat with no time between, is stopped at its time and starves no one', async () => {
    const result = await run(
      `let calls = 0;
       setInterval(() => { calls += 1; }, 0);
       await new Promise(() => {});`,
      SHORT,
    );
    expect(result).toMatchObject({ succeeded: false, error: { message: outlastedItsTime(SHORT.timeMs) } });
    expect(await nextRunIsClean()).toBe(true);
  });

  it('all at once, is stopped when the memory the limits allow runs out', async () => {
    const timers = watchTimers();
    const memoryBytes = 24 * MIB;
    const result = await run(`for (;;) setTimeout(() => {}, 1000);`, { timeMs: 20_000, memoryBytes });
    expect(result).toMatchObject({ succeeded: false, error: { message: memoryRanOut(memoryBytes) } });
    expect(timers.held()).toBe(0);
    expect(await nextRunIsClean()).toBe(true);
  });
});
