/**
 * A room's outcome, read as the result every host already reads: a text
 * of the runner's as a stranger's, and everything else as a run that
 * failed on one fixed sentence — with the host's own words about a
 * fault beside the result and never in it.
 */

import { describe, expect, it } from 'vitest';
import type { RoomOutcome } from '../src/engine/room';
import { narrowRoomLimits } from '../src/limits';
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

describe('a text the runner handed back', () => {
  it('is the result it holds', () => {
    const text = JSON.stringify({
      succeeded: true,
      mutation: { headers: [{ key: 'X-Run', value: '1' }] },
      assertions: [{ name: 'holds', passed: true }],
      consoleLog: [{ level: 'log', args: ['ran'], timeMs: 2 }],
    });
    expect(readRunOutcome({ outcome: 'text', text }, LIMITS)).toEqual({
      result: {
        succeeded: true,
        mutation: { headers: [{ key: 'X-Run', value: '1' }] },
        assertions: [{ name: 'holds', passed: true }],
        consoleLog: [{ level: 'log', args: ['ran'], timeMs: 2 }],
      },
    });
  });

  it('says what it held past the most a host keeps, in the result itself', () => {
    const text = JSON.stringify({
      succeeded: true,
      assertions: Array.from({ length: 1002 }, (_, at) => ({ name: `t${at}`, passed: at !== 1001 })),
      consoleLog: Array.from({ length: 1001 }, (_, at) => ({ level: 'log', args: [`${at}`], timeMs: at })),
    });
    const { result } = readRunOutcome({ outcome: 'text', text }, narrowRoomLimits({}));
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
    expect(readRunOutcome({ outcome: 'text', text }, LIMITS)).toEqual({ result: failedOn(message) });
  });
});

describe('a run that came to no text', () => {
  it.each<[string, RoomOutcome]>([
    ['settled to a value that is no text', { outcome: 'no-text' }],
    ['threw', { outcome: 'threw', name: 'TypeError', message: 'words the script chose' }],
  ])('one that %s handed back no result, and none of its words are repeated', (_name, outcome) => {
    const reading = readRunOutcome(outcome, LIMITS);
    expect(reading).toEqual({ result: failedOn(NO_RESULT) });
    expect(JSON.stringify(reading)).not.toContain('words the script chose');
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
    expect(readRunOutcome(outcome, LIMITS)).toEqual({ result: failedOn(message) });
  });

  it('says the memory limit in whole megabytes', () => {
    expect(memoryRanOut(64 * MIB)).toBe('the script used more memory than a run may (64 MB)');
  });
});

describe("a fault on the host's side", () => {
  const HOST_WORDS = "EACCES: permission denied, open 'C:\\Users\\someone\\vault.db'";

  it("is one sentence in the result, and the host's own words beside it", () => {
    const reading = readRunOutcome({ outcome: 'stopped', reason: 'fault', detail: HOST_WORDS }, LIMITS);
    expect(reading).toEqual({ result: failedOn(ROOM_FAILED), fault: HOST_WORDS });
    expect(JSON.stringify(reading.result)).not.toMatch(/EACCES|someone|vault/);
  });

  it('is told to the host even when it came with no detail', () => {
    expect(readRunOutcome({ outcome: 'stopped', reason: 'fault' }, LIMITS)).toEqual({
      result: failedOn(ROOM_FAILED),
      fault: 'a fault with no detail',
    });
  });

  it('is what a run handed to a room that had already stopped comes to', () => {
    expect(readRunOutcome({ outcome: 'stopped', reason: 'spent' }, LIMITS)).toEqual({
      result: failedOn(ROOM_FAILED),
      fault: 'the run was handed to a room that had already stopped',
    });
  });
});

describe("a hook in its live session's room", () => {
  it('that found the room spent fails on the one sentence of a stopped session, and the host is told of no fault', () => {
    expect(readSessionRunOutcome({ outcome: 'stopped', reason: 'spent' }, LIMITS)).toEqual({
      result: failedOn("this session's scripts were stopped"),
    });
  });

  it.each<[string, RoomOutcome]>([
    ['a text', { outcome: 'text', text: '{"succeeded":true,"assertions":[],"consoleLog":[]}' }],
    ['no text', { outcome: 'no-text' }],
    ['a throw', { outcome: 'threw', name: 'Error', message: 'm' }],
    ['a stop on its time', { outcome: 'stopped', reason: 'time' }],
    ['a stop on its memory', { outcome: 'stopped', reason: 'memory' }],
    ['a fault', { outcome: 'stopped', reason: 'fault', detail: 'the host said so' }],
  ])('that came to %s is read as any run is', (_name, outcome) => {
    expect(readSessionRunOutcome(outcome, LIMITS)).toEqual(readRunOutcome(outcome, LIMITS));
  });
});
