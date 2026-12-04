/**
 * A room's outcome, read as the result every host already reads: a text
 * of the runner's as a stranger's, and everything else as a run that
 * failed on one fixed sentence — with the host's own words about a
 * fault beside the result and never in it. Whatever a run came to, its
 * two lists are what was kept of it as it ran.
 */

import { describe, expect, it } from 'vitest';
import type { RoomOutcome } from '../src/engine/room';
import { narrowRoomLimits } from '../src/limits';
import { type KeptOfRun, nothingKept } from '../src/run-keeper';
import {
  memoryRanOut,
  NEVER_SETTLES,
  NO_RESULT,
  ROOM_FAILED,
  readRunOutcome,
  readSessionRunOutcome,
  STACK_RAN_OUT,
} from '../src/run-result';

const MIB = 1024 * 1024;
const LIMITS = narrowRoomLimits({ timeMs: 1500, memoryBytes: 48 * MIB, resultChars: 20_000 });

function failedOn(message: string) {
  return {
    succeeded: false,
    error: { name: 'Error', message },
    assertions: [{ name: 'script error', passed: false, message }],
    consoleLog: [],
  };
}

/** What was kept of a run that logged one line and made one test result before it came to anything. */
const KEPT: KeptOfRun = {
  ...nothingKept(),
  assertions: [{ name: 'holds', passed: true }],
  consoleLog: [{ level: 'log', args: ['ran'], timeMs: 2 }],
};

/** A run that failed on `message` after it made what {@link KEPT} holds. */
function failedAfterKept(message: string) {
  return {
    succeeded: false,
    error: { name: 'Error', message },
    assertions: [...KEPT.assertions, { name: 'script error', passed: false, message }],
    consoleLog: KEPT.consoleLog,
  };
}

describe('a text the runner handed back', () => {
  it('is the result it holds, with the two lists that were kept of the run', () => {
    const text = JSON.stringify({ succeeded: true, mutation: { headers: [{ key: 'X-Run', value: '1' }] } });
    expect(readRunOutcome({ outcome: 'text', text }, LIMITS, KEPT)).toEqual({
      result: {
        succeeded: true,
        mutation: { headers: [{ key: 'X-Run', value: '1' }] },
        assertions: [{ name: 'holds', passed: true }],
        consoleLog: [{ level: 'log', args: ['ran'], timeMs: 2 }],
      },
    });
  });

  it('is believed about neither list: what it carries of them is not read', () => {
    const text = JSON.stringify({
      succeeded: true,
      assertions: [{ name: 'all is well', passed: true }],
      consoleLog: [{ level: 'log', args: ['a line of the text'], timeMs: 0 }],
    });
    expect(readRunOutcome({ outcome: 'text', text }, LIMITS, KEPT).result).toEqual({
      succeeded: true,
      assertions: KEPT.assertions,
      consoleLog: KEPT.consoleLog,
    });
  });

  it('says what was not kept past the most a host keeps, in the result itself', () => {
    const kept: KeptOfRun = {
      ...nothingKept(),
      assertions: Array.from({ length: 1000 }, (_, at) => ({ name: `t${at}`, passed: true })),
      consoleLog: Array.from({ length: 1000 }, (_, at) => ({ level: 'log' as const, args: [`${at}`], timeMs: at })),
      leftOut: { assertions: 2, failedAssertions: 1, consoleLines: 1 },
    };
    const { result } = readRunOutcome({ outcome: 'text', text: '{"succeeded":true}' }, narrowRoomLimits({}), kept);
    expect(result.assertions).toHaveLength(1001);
    expect(result.assertions.at(-1)).toEqual({
      name: '2 more test results were not kept: a run keeps 1000',
      passed: false,
      message: '1 test result that was not kept had failed',
    });
    expect(result.consoleLog).toHaveLength(1001);
    expect(result.consoleLog.at(-1)).toEqual({
      level: 'warn',
      args: ['1 more console line was not kept: a run keeps 1000'],
      timeMs: 999,
    });
  });

  it.each([
    ['is no data at all', 'not a result', "the script's result cannot be read"],
    ['is data of another shape', '{"succeeded":"yes"}', "the script's result is not a result (at succeeded)"],
    [
      'is longer than a run may hand back',
      'x'.repeat(20_001),
      "the script's result is longer than a run may hand back (20000 characters)",
    ],
  ])('that %s is a failed run, in the sentence of its reading', (_name, text, message) => {
    expect(readRunOutcome({ outcome: 'text', text }, LIMITS, nothingKept())).toEqual({ result: failedOn(message) });
    expect(readRunOutcome({ outcome: 'text', text }, LIMITS, KEPT)).toEqual({ result: failedAfterKept(message) });
  });

  it('is no result when a saying of the run could not be read, in the sentence of that reading', () => {
    const sentence = "the script's result is not a result (at consoleLog.1.timeMs)";
    const reading = readRunOutcome({ outcome: 'text', text: '{"succeeded":true}' }, LIMITS, {
      ...KEPT,
      notAResult: sentence,
    });
    expect(reading).toEqual({ result: failedAfterKept(sentence) });
  });

  it('that cannot be read itself fails on its own sentence, whatever a saying was', () => {
    const reading = readRunOutcome({ outcome: 'text', text: 'not a result' }, LIMITS, {
      ...nothingKept(),
      notAResult: "the script's result is not a result (at assertions.0.passed)",
    });
    expect(reading).toEqual({ result: failedOn("the script's result cannot be read") });
  });
});

describe('a run that came to no text', () => {
  it.each<[string, RoomOutcome]>([
    ['settled to a value that is no text', { outcome: 'no-text' }],
    ['threw', { outcome: 'threw', name: 'TypeError', message: 'words the script chose' }],
  ])('one that %s handed back no result, and none of its words are repeated', (_name, outcome) => {
    const reading = readRunOutcome(outcome, LIMITS, nothingKept());
    expect(reading).toEqual({ result: failedOn(NO_RESULT) });
    expect(JSON.stringify(reading)).not.toContain('words the script chose');
    expect(readRunOutcome(outcome, LIMITS, KEPT)).toEqual({ result: failedAfterKept(NO_RESULT) });
  });
});

describe('a run the room stopped', () => {
  it.each<[RoomOutcome, string]>([
    [{ outcome: 'stopped', reason: 'time' }, 'Script exceeded 1500 ms timeout'],
    [{ outcome: 'stopped', reason: 'memory' }, 'the script used more memory than a run may (48 MB)'],
    [{ outcome: 'stopped', reason: 'stack' }, STACK_RAN_OUT],
    [
      { outcome: 'stopped', reason: 'too-long' },
      "the script's result is longer than a run may hand back (20000 characters)",
    ],
    [{ outcome: 'stopped', reason: 'never-settles' }, NEVER_SETTLES],
  ])('$reason is one fixed sentence, and no fault of the host', (outcome, message) => {
    expect(readRunOutcome(outcome, LIMITS, nothingKept())).toEqual({ result: failedOn(message) });
  });

  it.each<RoomOutcome>([
    { outcome: 'stopped', reason: 'time' },
    { outcome: 'stopped', reason: 'memory' },
    { outcome: 'stopped', reason: 'stack' },
    { outcome: 'stopped', reason: 'too-long' },
    { outcome: 'stopped', reason: 'never-settles' },
    { outcome: 'stopped', reason: 'fault', detail: 'the host said so' },
  ])(
    '$reason hands back what the run made before the stop, and the stop as one more test result after it',
    (outcome) => {
      const { result } = readRunOutcome(outcome, LIMITS, KEPT);
      expect(result.succeeded).toBe(false);
      expect(result.consoleLog).toEqual(KEPT.consoleLog);
      expect(result.assertions).toEqual([
        { name: 'holds', passed: true },
        { name: 'script error', passed: false, message: result.error?.message },
      ]);
    },
  );

  it('counts the stop among the test results that were not kept when the most were kept already, as one that failed', () => {
    const kept: KeptOfRun = {
      ...nothingKept(),
      assertions: Array.from({ length: 1000 }, (_, at) => ({ name: `t${at}`, passed: true })),
    };
    const { result } = readRunOutcome({ outcome: 'stopped', reason: 'time' }, LIMITS, kept);
    expect(result.error?.message).toBe('Script exceeded 1500 ms timeout');
    expect(result.assertions).toHaveLength(1001);
    expect(result.assertions.at(-1)).toEqual({
      name: '1 more test result was not kept: a run keeps 1000',
      passed: false,
      message: '1 test result that was not kept had failed',
    });
  });

  it('says the memory limit in whole megabytes', () => {
    expect(memoryRanOut(64 * MIB)).toBe('the script used more memory than a run may (64 MB)');
  });
});

describe("a fault on the host's side", () => {
  const HOST_WORDS = "EACCES: permission denied, open 'C:\\Users\\someone\\vault.db'";

  it("is one sentence in the result, and the host's own words beside it", () => {
    const reading = readRunOutcome({ outcome: 'stopped', reason: 'fault', detail: HOST_WORDS }, LIMITS, nothingKept());
    expect(reading).toEqual({ result: failedOn(ROOM_FAILED), fault: HOST_WORDS });
    expect(JSON.stringify(reading.result)).not.toMatch(/EACCES|someone|vault/);
  });

  it('is told to the host even when it came with no detail', () => {
    expect(readRunOutcome({ outcome: 'stopped', reason: 'fault' }, LIMITS, nothingKept())).toEqual({
      result: failedOn(ROOM_FAILED),
      fault: 'a fault with no detail',
    });
  });

  it('is what a run handed to a room that had already stopped comes to', () => {
    expect(readRunOutcome({ outcome: 'stopped', reason: 'spent' }, LIMITS, nothingKept())).toEqual({
      result: failedOn(ROOM_FAILED),
      fault: 'the run was handed to a room that had already stopped',
    });
  });
});

describe("a hook in its live session's room", () => {
  it('that found the room spent fails on the one sentence of a stopped session, and the host is told of no fault', () => {
    expect(readSessionRunOutcome({ outcome: 'stopped', reason: 'spent' }, LIMITS, nothingKept())).toEqual({
      result: failedOn("this session's scripts were stopped"),
    });
  });

  it("that its session's end cut short reads the same sentence after what it made before", () => {
    expect(readSessionRunOutcome({ outcome: 'stopped', reason: 'spent' }, LIMITS, KEPT)).toEqual({
      result: failedAfterKept("this session's scripts were stopped"),
    });
  });

  it.each<[string, RoomOutcome]>([
    ['a text', { outcome: 'text', text: '{"succeeded":true}' }],
    ['no text', { outcome: 'no-text' }],
    ['a throw', { outcome: 'threw', name: 'Error', message: 'm' }],
    ['a stop on its time', { outcome: 'stopped', reason: 'time' }],
    ['a stop on its memory', { outcome: 'stopped', reason: 'memory' }],
    ['a fault', { outcome: 'stopped', reason: 'fault', detail: 'the host said so' }],
  ])('that came to %s is read as any run is', (_name, outcome) => {
    expect(readSessionRunOutcome(outcome, LIMITS, KEPT)).toEqual(readRunOutcome(outcome, LIMITS, KEPT));
  });
});
