/**
 * What a run in a room came to, as the result every host already reads
 * (`RoomResult`: a `ScriptExecutionResult` without the two facts the
 * host states itself). No engine is named here: this is the reading of
 * a room's outcome, and it is the same for a room of one run and for a
 * room that lives as long as a session — but for a run that found its
 * room spent, which only a session's hook can honestly do
 * ({@link readSessionRunOutcome}).
 *
 * A result's console lines and test results are what was kept of the
 * run as it made them (`./run-keeper`), whatever it came to: a run the
 * room stopped hands back everything it made before the stop. What was
 * past the most a host keeps is said in them (`./left-out`). A text the
 * runner inside handed back at its end is read as a stranger's
 * (`./received-result`) for the rest. Everything else is a run that
 * failed, and a person reads why in one fixed sentence, carried the way
 * a script's own failure is carried today: as the result's error and as
 * the "script error" assertion, one more test result after the ones
 * that were kept.
 *
 *   • a run stopped on its time says what today's timer says
 *     (`outlastedItsTime`), so the words are the same whoever stopped it;
 *   • a run that came to no text at all — the runner inside threw, or
 *     handed back another value — did so by the script's own doing, since
 *     they share an engine: it is told that it handed back no result, and
 *     nothing of what was thrown is repeated;
 *   • a fault on the host's side of the wall is one sentence that names
 *     nothing of the host. The host's own sentence about it is handed
 *     back beside the result, for the host's log: a result may travel to
 *     another host, and the fault's words may not.
 */

import { SCRIPT_ERROR_ASSERTION } from '@openheaders/core/scripts';
import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import type { RoomOutcome, RoomStop } from './engine/room';
import { withLeftOutSaid } from './left-out';
import type { RoomLimits } from './limits';
import type { RoomHandedBack, RoomResult } from './protocol';
import { readRoomResult, resultTooLong } from './received-result';
import { type KeptOfRun, MOST_KEPT, withOneMore } from './run-keeper';

const MIB = 1024 * 1024;

export const NO_RESULT = "the script's run handed back no result";
export const STACK_RAN_OUT = "the script's calls went deeper than a run may";
export const NEVER_SETTLES = 'the script waits on a promise that nothing will settle';
export const ROOM_FAILED = "the script's room failed on the host's side, and the run was given up";
/** What every hook of a live session reads once that session's room is spent. */
export const SESSION_SCRIPTS_STOPPED = "this session's scripts were stopped";

export function memoryRanOut(mostBytes: number): string {
  return `the script used more memory than a run may (${Math.floor(mostBytes / MIB)} MB)`;
}

/** What a room's outcome is read as. */
export interface RunReading {
  result: RoomResult;
  /** The host's own sentence about a fault on its side: for its log. No word of it is in the result. */
  fault?: string;
}

/** What a run handed back at its end, with the two lists that were kept of it, saying what they left out. */
function withWhatWasKept(handedBack: RoomHandedBack, kept: KeptOfRun): RoomResult {
  return withLeftOutSaid(
    { ...handedBack, assertions: kept.assertions, consoleLog: kept.consoleLog },
    kept.leftOut,
    MOST_KEPT,
  );
}

/** A run that failed on `message`, carried the way a script's own failure is, after whatever was `kept` of it. */
export function failed(message: string, kept: KeptOfRun): RoomResult {
  return withWhatWasKept(
    { succeeded: false, error: { name: 'Error', message } },
    withOneMore(kept, { name: SCRIPT_ERROR_ASSERTION, passed: false, message }),
  );
}

function stopSentence(reason: RoomStop, limits: RoomLimits): string {
  switch (reason) {
    case 'time':
      return outlastedItsTime(limits.timeMs);
    case 'memory':
      return memoryRanOut(limits.memoryBytes);
    case 'stack':
      return STACK_RAN_OUT;
    case 'too-long':
      return resultTooLong(limits.resultChars);
    case 'never-settles':
      return NEVER_SETTLES;
    case 'fault':
    case 'spent':
      return ROOM_FAILED;
  }
}

/** The host's sentence about a stop that was its own side's, when the stop was one. */
function faultOf(outcome: Extract<RoomOutcome, { outcome: 'stopped' }>): string | undefined {
  if (outcome.reason === 'fault') return outcome.detail ?? 'a fault with no detail';
  if (outcome.reason === 'spent') return 'the run was handed to a room that had already stopped';
  return undefined;
}

/** What a text a run handed back at its end is as a result, with what was `kept` of the run. */
function readText(text: string, limits: RoomLimits, kept: KeptOfRun): RoomResult {
  const received = readRoomResult(text, limits);
  if (!received.ok) return failed(received.error, kept);
  // What a run said as it ran is part of its result: a saying that could not be read makes it none.
  if (kept.notAResult !== undefined) return failed(kept.notAResult, kept);
  return withWhatWasKept(received.result, kept);
}

/**
 * What `outcome` is as a result, under the `limits` the run was held
 * to, with what was `kept` of the run as it ran. Never throws.
 */
export function readRunOutcome(outcome: RoomOutcome, limits: RoomLimits, kept: KeptOfRun): RunReading {
  switch (outcome.outcome) {
    case 'text':
      return { result: readText(outcome.text, limits, kept) };
    case 'no-text':
    case 'threw':
      return { result: failed(NO_RESULT, kept) };
    case 'stopped': {
      const result = failed(stopSentence(outcome.reason, limits), kept);
      const fault = faultOf(outcome);
      return fault === undefined ? { result } : { result, fault };
    }
  }
}

/**
 * What a hook's `outcome` in its live session's room is as a result. A
 * session keeps one room for all of its hooks and is never given
 * another: once that room is spent — a hook of the session was stopped,
 * or the session ended under one — every hook that finds it so fails,
 * and says why. That is the session's own state and no fault of the
 * host's side, so the host is told of none. A hook that never began
 * made nothing, and reads that sentence alone. Never throws.
 */
export function readSessionRunOutcome(outcome: RoomOutcome, limits: RoomLimits, kept: KeptOfRun): RunReading {
  if (outcome.outcome === 'stopped' && outcome.reason === 'spent') {
    return { result: failed(SESSION_SCRIPTS_STOPPED, kept) };
  }
  return readRunOutcome(outcome, limits, kept);
}
