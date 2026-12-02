/**
 * Scripts that never end. Each is stopped by the room at its deadline,
 * whatever the script does to hold on, and the run after it starts
 * clean.
 */

import { describe, expect, it } from 'vitest';
import { expectNextRunClean, MIB, ran } from './rooms';

const STOPPED_ON_TIME = { outcome: 'stopped', reason: 'time' };

describe('a script that never ends is stopped at the deadline', () => {
  it.each([
    ['a stuck loop', 'while (true) {}'],
    ['a stuck loop inside a function', '(() => { for (;;) {} })()'],
    ['an async loop', '(async () => { while (true) await null; })()'],
    ['a promise that queues itself again', 'const again = () => Promise.resolve().then(again); again();'],
    ['a microtask that queues itself again', 'const again = () => queueMicrotask(again); again();'],
    ['a stuck regex', '/(a+)+$/.test("a".repeat(40) + "!")'],
    ['a caught interrupt, tried again', 'while (true) { try { while (true) {} } catch {} }'],
    ['a loop in a finally', 'try { throw 1; } finally { while (true) {} }'],
    ['a loop in a comparison the engine calls', '[3, 2, 1].sort(() => { while (true) {} })'],
    ['a loop in a conversion the engine calls', '"" + { toString() { while (true) {} } }'],
    [
      'recursion caught and tried again at every depth',
      'function f() { try { return f(); } catch { return f(); } } f()',
    ],
    [
      'a stack trace the script writes itself, forever',
      'Error.prepareStackTrace = () => { while (true) {} }; new Error("x").stack',
    ],
  ])('%s', async (_name, text) => {
    const started = performance.now();
    expect(await ran(text, { memoryBytes: 64 * MIB })).toEqual(STOPPED_ON_TIME);
    expect(performance.now() - started).toBeLessThan(3000);
    await expectNextRunClean();
  });
});

describe('a script that leaves a promise nothing will settle', () => {
  it.each([
    ['a promise never settled', 'new Promise(() => {})'],
    ['an async function waiting on one', '(async () => { await new Promise(() => {}); return "never"; })()'],
  ])('%s is stopped at once, not waited for', async (_name, text) => {
    const started = performance.now();
    expect(await ran(text, { timeMs: 5000 })).toEqual({ outcome: 'stopped', reason: 'never-settles' });
    expect(performance.now() - started).toBeLessThan(1000);
    await expectNextRunClean();
  });
});
