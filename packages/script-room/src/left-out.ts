/**
 * What a result says of what it did not keep. A run's console lines and
 * test results past the most a host holds are counted and not kept, and
 * the count is said where a person already reads the rest: as one last
 * console line, and as one last test result. That last result fails
 * when a result that was not kept had failed, so a row of passes never
 * stands for a run in which something did not pass.
 *
 * The sentences are the unit's own, as a stopped run's are: a result
 * may travel to another host and be shown on any surface, and every one
 * of them shows these two lists.
 */

import type { ScriptConsoleEntry, TestAssertion } from '@openheaders/core/scripts';
import type { RoomResult } from './protocol';

/** What one result did not keep: how many, and how many of the test results among them had not passed. */
export interface LeftOut {
  assertions: number;
  failedAssertions: number;
  consoleLines: number;
}

/** The most of each list a result keeps, which its sentences name. */
export interface MostKept {
  assertions: number;
  consoleLines: number;
}

function counted(count: number, one: string, many: string): string {
  return count === 1 ? `1 ${one}` : `${count} ${many}`;
}

export function consoleLinesLeftOut(count: number, most: number): string {
  return `${counted(count, 'more console line was', 'more console lines were')} not kept: a run keeps ${most}`;
}

export function testResultsLeftOut(count: number, most: number): string {
  return `${counted(count, 'more test result was', 'more test results were')} not kept: a run keeps ${most}`;
}

export function leftOutHadFailed(failed: number): string {
  return `${counted(failed, 'test result that was not kept had', 'of the test results that were not kept had')} failed`;
}

/** The last console line of a result that kept `kept` and left `count` out, at the time of the last one kept. */
function lastLine(kept: readonly ScriptConsoleEntry[], count: number, most: number): ScriptConsoleEntry {
  return { level: 'warn', args: [consoleLinesLeftOut(count, most)], timeMs: kept.at(-1)?.timeMs ?? 0 };
}

function lastTestResult(leftOut: LeftOut, most: number): TestAssertion {
  const name = testResultsLeftOut(leftOut.assertions, most);
  return leftOut.failedAssertions === 0
    ? { name, passed: true }
    : { name, passed: false, message: leftOutHadFailed(leftOut.failedAssertions) };
}

/** `result`, saying what it left out. A result that kept everything is handed back as it is. */
export function withLeftOutSaid(result: RoomResult, leftOut: LeftOut, most: MostKept): RoomResult {
  if (leftOut.assertions === 0 && leftOut.consoleLines === 0) return result;
  return {
    ...result,
    assertions:
      leftOut.assertions === 0 ? result.assertions : [...result.assertions, lastTestResult(leftOut, most.assertions)],
    consoleLog:
      leftOut.consoleLines === 0
        ? result.consoleLog
        : [...result.consoleLog, lastLine(result.consoleLog, leftOut.consoleLines, most.consoleLines)],
  };
}
