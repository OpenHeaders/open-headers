/**
 * Scripts that go too deep: in their own calls, in what the engine's
 * compiler must nest to read them, in what a built-in walks. Where such
 * a script ends depends on the stack of the thread the engine runs on,
 * so each case runs on a thread whose stack it chose.
 *
 * On a thread with the stack a node host is pinned to give a room, every
 * one ends as the engine's own stack running out. On a thread with a
 * small stack the thread's own stack runs out first for most of them: a
 * browser's worker is such a thread, and gives no other. The room reads
 * that as the same stop — the script went too deep, whichever stack
 * said so — the host is told of no fault, and the thread goes on.
 *
 * The last half is the same scripts on the thread a node host really
 * starts (`src/node/worker-threads`), run as a host runs a script: each
 * fails as the script's own error, and the host is told of no fault.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { narrowRoomLimits } from '../../src/limits';
import { ROOM_THREAD_STACK_MB, runsAtOnce, workerThreads } from '../../src/node/worker-threads';
import { nothingKept } from '../../src/run-keeper';
import { readRunOutcome, STACK_RAN_OUT } from '../../src/run-result';
import { type ThreadedRuns, threadedRuns } from '../../src/threads/threaded-runs';
import { type BuiltEntry, buildThreadEntry } from '../node/built-entry';
import { logged, makeOneShot, type NotingRunHost, notingRunHost } from '../runs';
import { CLEAN_ANSWER, CLEAN_PROBE, MIB } from './rooms';
import { bundleRoomThreads, type RoomThread, type RoomThreads } from './thread/room-thread';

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
    thread = threads.start(ROOM_THREAD_STACK_MB);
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

  it.each(DEEP)('in %s is stopped by the room on its stack, and the thread goes on', async (_name, text) => {
    expect(await thread.ran(text, LIMITS)).toEqual({ outcome: 'stopped', reason: 'stack' });
    expect(await thread.ran(CLEAN_PROBE)).toEqual(CLEAN_ANSWER);
  });

  it.each(DEEPEST)(
    "in %s, where the thread's own stack runs out first, reads as the script's own stop and tells the host of no fault",
    async (_name, text) => {
      const outcome = await thread.ran(text, LIMITS);
      expect(outcome).toEqual({ outcome: 'stopped', reason: 'stack' });

      const reading = readRunOutcome(outcome, narrowRoomLimits(LIMITS), nothingKept());
      expect(reading.result.error).toEqual({ name: 'Error', message: STACK_RAN_OUT });
      expect(reading.fault).toBeUndefined();
      expect(await thread.ran(CLEAN_PROBE)).toEqual(CLEAN_ANSWER);
    },
  );
});

describe("a script that goes too deep, run as a host runs it on a node host's own thread", () => {
  let entry: BuiltEntry;
  let runs: ThreadedRuns;
  let noting: NotingRunHost;

  beforeAll(async () => {
    entry = await buildThreadEntry();
    noting = notingRunHost(LIMITS);
    runs = threadedRuns(noting.host, workerThreads({ file: entry.file }), runsAtOnce());
  });

  afterAll(async () => {
    runs.close();
    await entry.remove();
  });

  /** A shape only a run has: the room's own library is there for a script, not for a bare text. */
  const DEEP_IN_A_RUN: [name: string, text: string][] = [
    ...DEEP,
    ['a nested value copied by the library', 'let o = 1; for (let i = 0; i < 200000; i++) o = [o]; structuredClone(o)'],
  ];

  it.each(DEEP_IN_A_RUN)('in %s fails as its own error, and the thread takes the next run', async (_name, source) => {
    const result = await runs.oneShot(makeOneShot(source));
    expect(result).toMatchObject({
      succeeded: false,
      error: { name: 'RangeError', message: 'Maximum call stack size exceeded' },
    });

    const next = await runs.oneShot(makeOneShot(`console.log(typeof leftBehind, [1, 2].push(3));`));
    expect(logged(next)).toEqual(['undefined 3']);
    expect(noting.faults).toEqual([]);
  });
});
