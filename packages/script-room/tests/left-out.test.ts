/**
 * What a result says of what it did not keep: one last console line and
 * one last test result, each naming the count and the most a run keeps,
 * and the last test result failing when one that was not kept had.
 */

import { describe, expect, it } from 'vitest';
import { type LeftOut, withLeftOutSaid } from '../src/left-out';
import type { RoomResult } from '../src/protocol';

const MOST = { assertions: 1000, consoleLines: 1000 };
const NOTHING: LeftOut = { assertions: 0, failedAssertions: 0, consoleLines: 0 };

const RESULT: RoomResult = {
  succeeded: true,
  assertions: [{ name: 'holds', passed: true }],
  consoleLog: [
    { level: 'log', args: ['first'], timeMs: 2 },
    { level: 'log', args: ['last'], timeMs: 41 },
  ],
};

describe('a result that left something out', () => {
  it('is handed back as it is when it kept everything', () => {
    expect(withLeftOutSaid(RESULT, NOTHING, MOST)).toBe(RESULT);
  });

  it('says how many console lines it did not keep, as one last line at the time of the last one kept', () => {
    const said = withLeftOutSaid(RESULT, { ...NOTHING, consoleLines: 312 }, MOST);
    expect(said.consoleLog).toEqual([
      ...RESULT.consoleLog,
      { level: 'warn', args: ['312 more console lines were not kept: a run keeps 1000'], timeMs: 41 },
    ]);
    expect(said.assertions).toBe(RESULT.assertions);
  });

  it('says how many test results it did not keep, as one last result that passed when they all had', () => {
    const said = withLeftOutSaid(RESULT, { ...NOTHING, assertions: 27 }, MOST);
    expect(said.assertions).toEqual([
      ...RESULT.assertions,
      { name: '27 more test results were not kept: a run keeps 1000', passed: true },
    ]);
    expect(said.consoleLog).toBe(RESULT.consoleLog);
  });

  it('fails that last result when a result it did not keep had failed, and says how many', () => {
    const said = withLeftOutSaid(RESULT, { ...NOTHING, assertions: 27, failedAssertions: 3 }, MOST);
    expect(said.assertions.at(-1)).toEqual({
      name: '27 more test results were not kept: a run keeps 1000',
      passed: false,
      message: '3 of the test results that were not kept had failed',
    });
  });

  it('says one of each as one', () => {
    const said = withLeftOutSaid(RESULT, { assertions: 1, failedAssertions: 1, consoleLines: 1 }, MOST);
    expect(said.consoleLog.at(-1)?.args).toEqual(['1 more console line was not kept: a run keeps 1000']);
    expect(said.assertions.at(-1)).toEqual({
      name: '1 more test result was not kept: a run keeps 1000',
      passed: false,
      message: '1 test result that was not kept had failed',
    });
  });

  it('changes nothing else of the result, and says a line it kept none before at no time', () => {
    const bare: RoomResult = {
      succeeded: false,
      error: { name: 'Error', message: 'boom' },
      assertions: [],
      consoleLog: [],
    };
    const said = withLeftOutSaid(bare, { ...NOTHING, consoleLines: 2 }, MOST);
    expect(said).toEqual({
      ...bare,
      consoleLog: [{ level: 'warn', args: ['2 more console lines were not kept: a run keeps 1000'], timeMs: 0 }],
    });
  });
});
