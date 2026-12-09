/**
 * A stack that ran out, known by word: the engine's own in its one
 * sentence, and the stack of the thread the engine runs on in the words
 * of whichever engine that thread is. Each of the thread's sentences
 * here was read off a real thread of its engine, a script too deep in a
 * room on it; what is close to one and is not it stays a fault on the
 * host's side.
 */

import { describe, expect, it } from 'vitest';
import { engineStackRanOut, threadStackRanOut } from '../../src/engine/stack-ran-out';

function thrownAs(name: string, message: string): Error {
  const fault = new Error(message);
  fault.name = name;
  return fault;
}

describe("engineStackRanOut — the engine's own stack, in its one sentence", () => {
  it('is the name and the message the engine throws', () => {
    expect(engineStackRanOut('RangeError', 'Maximum call stack size exceeded')).toBe(true);
  });

  it.each([
    ['RangeError', 'Maximum call stack size exceeded.'],
    ['RangeError', 'maximum call stack size exceeded'],
    ['RangeError', 'Invalid array length'],
    ['Error', 'Maximum call stack size exceeded'],
    ['InternalError', 'Maximum call stack size exceeded'],
    ['RangeError', ''],
  ])('is not %s: %s', (name, message) => {
    expect(engineStackRanOut(name, message)).toBe(false);
  });
});

describe("threadStackRanOut — the thread's own stack, in the words of the engine the thread is", () => {
  it.each([
    ['RangeError', 'Maximum call stack size exceeded'],
    ['RangeError', 'Maximum call stack size exceeded.'],
    ['InternalError', 'too much recursion'],
  ])('is %s: %s, as a thread of an engine said it', (name, message) => {
    expect(threadStackRanOut(thrownAs(name, message))).toBe(true);
  });

  it("is what this suite's own thread throws when a call goes too deep", () => {
    const deeper = (depth: number): number => deeper(depth + 1) + 1;
    let thrown: unknown;
    try {
      deeper(0);
    } catch (fault) {
      thrown = fault;
    }
    expect(threadStackRanOut(thrown)).toBe(true);
  });

  it.each([
    ['RangeError', 'Maximum call stack size exceeded..'],
    ['RangeError', 'Maximum call stack size exceeded. '],
    ['RangeError', 'maximum call stack size exceeded.'],
    ['RangeError', 'Invalid array length'],
    ['RangeError', 'Invalid string length'],
    ['RangeError', 'WebAssembly.Memory(): could not allocate memory'],
    ['Error', 'Maximum call stack size exceeded'],
    ['Error', 'Maximum call stack size exceeded.'],
    ['TypeError', 'Maximum call stack size exceeded.'],
    ['InternalError', 'Maximum call stack size exceeded'],
    ['InternalError', 'too much recursion.'],
    ['InternalError', 'allocation size overflow'],
    ['RangeError', 'too much recursion'],
    ['Error', 'too much recursion'],
    ['RangeError', ''],
  ])("is not %s: %s — a fault on the host's side", (name, message) => {
    expect(threadStackRanOut(thrownAs(name, message))).toBe(false);
  });

  it.each([
    ['a text', 'RangeError: Maximum call stack size exceeded'],
    ['an object that is no error', { name: 'RangeError', message: 'Maximum call stack size exceeded' }],
    ['nothing', undefined],
    ['null', null],
  ])('is not %s, whatever it says', (_what, thrown) => {
    expect(threadStackRanOut(thrown)).toBe(false);
  });
});
