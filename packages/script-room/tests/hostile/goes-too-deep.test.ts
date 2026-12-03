/**
 * Scripts that go too deep: in their own calls, in what the engine's
 * compiler must nest to read them, in what a built-in walks. Where such
 * a script ends depends on the stack of the thread the engine runs on,
 * so each case runs on a thread whose stack it chose.
 *
 * On a thread with the stack a node host is pinned to give a room, every
 * one ends as the engine's own stack running out. On a thread with a
 * small stack the host's stack runs out first for most of them: the
 * room answers that as a fault, and the thread goes on. The second half
 * is why the large stack is pinned and not hoped for.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CLEAN_ANSWER, CLEAN_PROBE, MIB } from './rooms';
import { bundleRoomThreads, type RoomThread, type RoomThreads } from './thread/room-thread';

/** The stack of the thread a node host runs a room on. */
const PINNED_STACK_MB = 16;
const SMALL_STACK_MB = 1;

const LIMITS = { timeMs: 5000, memoryBytes: 64 * MIB };
const DEPTH = 100_000;

function nested(open: string, close: string, innermost = ''): string {
  return `${open.repeat(DEPTH)}${innermost}${close.repeat(DEPTH)}`;
}

const NESTED_BRACKETS = nested('[', ']');
const NESTED_PARENTHESES = nested('(', ')', '1');

const DEEP: [name: string, text: string][] = [
  ['its own calls', 'function deeper(n) { return deeper(n + 1) + 1; } deeper(0);'],
  ['nested brackets', NESTED_BRACKETS],
  ['nested parentheses', NESTED_PARENTHESES],
  ['nested blocks', nested('{', '}')],
  ['nested negations', nested('!', '', '1')],
  ['nested functions', nested('()=>', '', '1')],
  ['nested templates', nested('`${', '}`', '1')],
  ['a nested text read as data', `JSON.parse('${NESTED_BRACKETS}')`],
  ['a nested value written as data', 'let o = 1; for (let i = 0; i < 200000; i++) o = [o]; JSON.stringify(o)'],
  ['a chain of proxies', 'let p = {}; for (let i = 0; i < 200000; i++) p = new Proxy(p, {}); p.x'],
  ['a getter that reads itself', 'const o = { get a() { return this.a; } }; o.a'],
  ['a list that holds itself, made a text', 'const a = []; a[0] = a; "" + a'],
  ['a conversion that converts itself', 'const o = { toString() { return "" + this; } }; "" + o'],
];

/** The two that need the most of the host's stack: several times the small one. */
const DEEPEST: [name: string, text: string][] = [
  ['nested brackets', NESTED_BRACKETS],
  ['nested parentheses', NESTED_PARENTHESES],
];

let threads: RoomThreads;

beforeAll(async () => {
  threads = await bundleRoomThreads();
});

afterAll(async () => {
  await threads.end();
});

describe('a script that goes too deep, on a thread with the pinned stack', () => {
  let thread: RoomThread;

  beforeAll(() => {
    thread = threads.start(PINNED_STACK_MB);
  });

  it.each(DEEP)("in %s runs out of the engine's stack, never the host's", async (_name, text) => {
    expect(await thread.ran(text, LIMITS)).toEqual({ outcome: 'stopped', reason: 'stack' });
    expect(await thread.ran(CLEAN_PROBE)).toEqual(CLEAN_ANSWER);
  });
});

describe('a script that goes too deep, on a thread with a small stack', () => {
  let thread: RoomThread;

  beforeAll(() => {
    thread = threads.start(SMALL_STACK_MB);
  });

  it.each(DEEP)('in %s is stopped by the room, and the thread goes on', async (_name, text) => {
    const outcome = await thread.ran(text, LIMITS);
    expect(outcome).toMatchObject({ outcome: 'stopped' });
    if (outcome.outcome === 'stopped') expect(['stack', 'fault']).toContain(outcome.reason);
    expect(await thread.ran(CLEAN_PROBE)).toEqual(CLEAN_ANSWER);
  });

  it.each(DEEPEST)("in %s runs out of the host's stack first: the room answers a fault", async (_name, text) => {
    expect(await thread.ran(text, LIMITS)).toEqual({
      outcome: 'stopped',
      reason: 'fault',
      detail: 'RangeError: Maximum call stack size exceeded',
    });
    expect(await thread.ran(CLEAN_PROBE)).toEqual(CLEAN_ANSWER);
  });
});
