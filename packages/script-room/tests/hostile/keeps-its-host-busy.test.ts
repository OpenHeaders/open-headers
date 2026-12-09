/**
 * Scripts that turn the calls themselves on their host: calls made
 * without ever waiting for an answer, each handing over a long text or
 * nothing at all, and calls that cost the host time each. No answer can
 * arrive while the engine runs, and the engine asks about its time only
 * every so many steps — so what the host holds for such a script, and
 * how long the script runs, are the wall's and the gate's to bound.
 * Each case ends at the run's time or on its memory, soon after, with
 * the host holding no more than one text's worth.
 */

import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MOST_CALLS_OUT } from '../../src/engine/text-wall';
import { MOST_ADDRESS_CHARS } from '../../src/library/address-parts';
import { LIBRARY_ADDRESS_FUNCTION, LIBRARY_WAKE_FUNCTION } from '../../src/library/names';
import { MOST_RANDOM_BYTES } from '../../src/library/random-limit';
import { runOneShot } from '../../src/one-shot-run';
import { HOST_CALL_FUNCTION } from '../../src/protocol';
import { memoryRanOut } from '../../src/run-result';
import { watchTimers } from '../held-timers';
import { handAnsweredHost } from '../hosts';
import { makeOneShot, nextRunIsClean, notingRunHost } from '../runs';
import { expectNextRunClean, MIB, ran } from './rooms';

const STOPPED_ON_TIME = { outcome: 'stopped', reason: 'time' };
const TIME_MS = 300;
/** How soon after its time a run must have ended: the cases before the mend took minutes, or never ended. */
const SOON_MS = 3000;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('a script that calls its host without end and never waits', () => {
  it.each([
    ['the longest text that may cross each time', 4 * MIB, 1],
    ['a text of 64 KiB each time', 64 * 1024, 64],
    ['nothing each time', 0, MOST_CALLS_OUT],
  ])('handing over %s, is stopped at its time, its host holding one text’s worth', async (_name, chars, taken) => {
    const host = handAnsweredHost();
    const started = performance.now();
    const outcome = await ran(
      `const text = "x".repeat(${chars}); for (;;) { try { ask(text); } catch {} }`,
      { memoryBytes: 64 * MIB },
      { ask: host.ask },
    );
    expect(outcome).toEqual(STOPPED_ON_TIME);
    expect(performance.now() - started).toBeLessThan(SOON_MS);
    expect(host.asked).toHaveLength(taken);
    await expectNextRunClean();
  });
});

/** One hostile script, the whole road: a one-shot run of 300 ms in a room a host would open. */
async function runFor300(source: string) {
  const noting = notingRunHost({ timeMs: TIME_MS });
  const started = performance.now();
  const result = await runOneShot(makeOneShot(source), noting.host);
  expect(noting.faults).toEqual([]);
  return { result, took: performance.now() - started };
}

const WORST_ADDRESS = `'https://openheaders.io/' + '\\u00e9'.repeat(${MOST_ADDRESS_CHARS} - 100)`;

describe('a script that keeps the road busy', () => {
  it.each([
    ['a long text each time, every failure caught', `"x".repeat(4 * 1024 * 1024)`],
    ['a short text each time, every failure caught', `"x".repeat(1024)`],
  ])('with %s, is stopped at its time', async (_name, text) => {
    const { result, took } = await runFor300(
      `const text = ${text}; for (;;) { try { ${HOST_CALL_FUNCTION}(text); } catch {} }`,
    );
    expect(result).toMatchObject({ succeeded: false, error: { message: outlastedItsTime(TIME_MS) } });
    expect(took).toBeLessThan(SOON_MS);
    expect(await nextRunIsClean()).toBe(true);
  });
});

describe("a script that keeps the room's own functions busy", () => {
  it('reading the longest address a room reads, over and over, is stopped at its time', async () => {
    const { result, took } = await runFor300(
      `const ask = JSON.stringify({ url: ${WORST_ADDRESS} });
       for (;;) { try { ${LIBRARY_ADDRESS_FUNCTION}(ask); } catch {} }`,
    );
    expect(result).toMatchObject({ succeeded: false, error: { message: outlastedItsTime(TIME_MS) } });
    expect(took).toBeLessThan(SOON_MS);
    expect(await nextRunIsClean()).toBe(true);
  });

  it('making an address of the longest one, over and over, is stopped at its time or on its memory', async () => {
    const { result, took } = await runFor300(`const address = ${WORST_ADDRESS}; for (;;) new URL(address);`);
    expect(result.succeeded).toBe(false);
    expect([outlastedItsTime(TIME_MS), memoryRanOut(32 * MIB)]).toContain(result.error?.message);
    expect(took).toBeLessThan(SOON_MS);
    expect(await nextRunIsClean()).toBe(true);
  });

  it('asking for the most random bytes one ask gives, over and over, is stopped at its time', async () => {
    const { result, took } = await runFor300(
      `const view = new Uint8Array(${MOST_RANDOM_BYTES}); for (;;) crypto.getRandomValues(view);`,
    );
    expect(result).toMatchObject({ succeeded: false, error: { message: outlastedItsTime(TIME_MS) } });
    expect(took).toBeLessThan(SOON_MS);
  });

  it('asking for a wake over and over and waiting for none, is stopped at its time and leaves no timer of its host', async () => {
    const timers = watchTimers();
    const { result, took } = await runFor300(`for (;;) { try { ${LIBRARY_WAKE_FUNCTION}('1000'); } catch {} }`);
    expect(result).toMatchObject({ succeeded: false, error: { message: outlastedItsTime(TIME_MS) } });
    expect(took).toBeLessThan(SOON_MS);
    expect(timers.held()).toBe(0);
  });
});
