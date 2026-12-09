/**
 * The room's keeper: what a run says as it runs, read as a stranger's
 * text and kept on the host's side — for the run whose turn it is, so
 * many of each list, so long each part, and what is past the most of a
 * list counted. How much a run says in all is the wall's to hold
 * (`./engine/text-wall.test`).
 */

import { describe, expect, it } from 'vitest';
import {
  MAX_ASSERTIONS,
  MAX_CONSOLE_ARG_LENGTH,
  MAX_CONSOLE_ARGS,
  MAX_CONSOLE_LINES,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
} from '../src/most-kept';
import { RUN_SAYS_FUNCTION } from '../src/protocol';
import { type KeptOfRun, MOST_KEPT, nothingKept, runKeeper, withOneMore } from '../src/run-keeper';

const NOTHING_LEFT_OUT = { assertions: 0, failedAssertions: 0, consoleLines: 0 };

/** A keeper with a run's turn begun, said to as the room's function is: one text in, and nothing out. */
function keeping() {
  const keeper = runKeeper();
  const says = keeper.handBacks[RUN_SAYS_FUNCTION];
  if (says === undefined) throw new Error('the keeper gives the room its one function');
  keeper.runBegins();
  return {
    keeper,
    saysText: (text: string) => says(text),
    says: (saying: unknown) => says(JSON.stringify(saying)),
    ended: (): KeptOfRun => keeper.runEnded(),
  };
}

const line = (arg: string, timeMs = 0) => ({ line: { level: 'log', args: [arg], timeMs } });
const test = (name: string, passed = true) => ({ test: { name, passed } });

describe('what a run says as it runs', () => {
  it('is kept in the order it was said, a line and a test result each in its list', () => {
    const run = keeping();
    run.says({ line: { level: 'log', args: ['hello', '{"a":1}'], timeMs: 0 } });
    run.says({ test: { name: 'status is 200', passed: true, durationMs: 1 } });
    run.says({ line: { level: 'error', args: ['oh no'], timeMs: 3 } });
    run.says({ test: { name: 'has a token', passed: false, message: 'expected undefined to be truthy' } });
    expect(run.ended()).toEqual({
      consoleLog: [
        { level: 'log', args: ['hello', '{"a":1}'], timeMs: 0 },
        { level: 'error', args: ['oh no'], timeMs: 3 },
      ],
      assertions: [
        { name: 'status is 200', passed: true, durationMs: 1 },
        { name: 'has a token', passed: false, message: 'expected undefined to be truthy' },
      ],
      leftOut: NOTHING_LEFT_OUT,
    });
  });

  it('keeps no key the schema does not name', () => {
    const run = keeping();
    run.says({ line: { level: 'log', args: ['a'], timeMs: 0, handle: { ptr: 1 } }, executionId: 'exec-of-another' });
    run.says({ test: { name: 'a', passed: true, extra: 'x' } });
    const kept = run.ended();
    expect(kept.consoleLog).toEqual([{ level: 'log', args: ['a'], timeMs: 0 }]);
    expect(kept.assertions).toEqual([{ name: 'a', passed: true }]);
  });

  it('takes nothing from a key named for the prototype', () => {
    const run = keeping();
    run.saysText('{"line":{"level":"log","args":["a"],"timeMs":0,"__proto__":{"polluted":true}}}');
    expect(Object.getPrototypeOf(run.ended().consoleLog[0])).toBe(Object.prototype);
    expect(Reflect.get({}, 'polluted')).toBeUndefined();
  });
});

describe('whose it is', () => {
  it('is kept for the run whose turn it is, and handed over once at its end', () => {
    const run = keeping();
    run.says(line('of the first'));
    expect(run.ended().consoleLog).toHaveLength(1);
    expect(run.ended()).toEqual(nothingKept());

    run.keeper.runBegins();
    run.says(line('of the second'));
    expect(run.ended().consoleLog.map((kept) => kept.args)).toEqual([['of the second']]);
  });

  it("is kept by no one in no run's turn", () => {
    const keeper = runKeeper();
    keeper.handBacks[RUN_SAYS_FUNCTION]?.(JSON.stringify(line('before any run')));
    keeper.runBegins();
    expect(keeper.runEnded()).toEqual(nothingKept());
    keeper.handBacks[RUN_SAYS_FUNCTION]?.(JSON.stringify(line('between two runs')));
    expect(keeper.runEnded()).toEqual(nothingKept());
  });

  it('starts from nothing at each turn, whatever the run before it left', () => {
    const run = keeping();
    for (let at = 0; at < MAX_CONSOLE_LINES + 1; at += 1) run.says(line(`${at}`));
    run.says('no saying at all');
    run.keeper.runBegins();
    run.says(line('of the next'));
    expect(run.ended()).toEqual({ ...nothingKept(), consoleLog: [{ level: 'log', args: ['of the next'], timeMs: 0 }] });
  });
});

describe('what is kept of a run is bounded', () => {
  it('keeps the most test results a host holds and counts the rest', () => {
    const run = keeping();
    for (let at = 0; at < MAX_ASSERTIONS + 3; at += 1) run.says(test(`a${at}`));
    const kept = run.ended();
    expect(kept.assertions).toHaveLength(MAX_ASSERTIONS);
    expect(kept.assertions.at(-1)).toEqual({ name: `a${MAX_ASSERTIONS - 1}`, passed: true });
    expect(kept.leftOut).toEqual({ assertions: 3, failedAssertions: 0, consoleLines: 0 });
  });

  it('counts how many of the test results it did not keep had not passed, a value of no shape among them', () => {
    const run = keeping();
    for (let at = 0; at < MAX_ASSERTIONS; at += 1) run.says(test(`a${at}`, at !== 4));
    for (const notKept of [
      { name: 'passed', passed: true },
      { name: 'failed', passed: false, message: 'expected 1 to be 2' },
      { name: 'says yes', passed: 'yes' },
      'no test result at all',
      null,
      { name: 'passed too', passed: true },
    ]) {
      run.says({ test: notKept });
    }
    const kept = run.ended();
    expect(kept.assertions).toHaveLength(MAX_ASSERTIONS);
    expect(kept.leftOut).toEqual({ assertions: 6, failedAssertions: 4, consoleLines: 0 });
    // What is past the most is counted and read by no schema: it makes what the run said no less a result.
    expect(kept.notAResult).toBeUndefined();
  });

  it('keeps the most console lines a host holds and counts the rest', () => {
    const run = keeping();
    for (let at = 0; at < MAX_CONSOLE_LINES + 2; at += 1) run.says(line(`${at}`));
    const kept = run.ended();
    expect(kept.consoleLog).toHaveLength(MAX_CONSOLE_LINES);
    expect(kept.leftOut).toEqual({ assertions: 0, failedAssertions: 0, consoleLines: 2 });
  });

  it('names the most of each list, for the sentences about the rest', () => {
    expect(MOST_KEPT).toEqual({ assertions: MAX_ASSERTIONS, consoleLines: MAX_CONSOLE_LINES });
  });

  it('cuts a console line to its most arguments and each to its length', () => {
    const run = keeping();
    const args = Array.from({ length: MAX_CONSOLE_ARGS + 4 }, () => 'x'.repeat(MAX_CONSOLE_ARG_LENGTH + 10));
    run.says({ line: { level: 'info', args, timeMs: 0 } });
    const [kept] = run.ended().consoleLog;
    expect(kept?.args).toHaveLength(MAX_CONSOLE_ARGS);
    expect(kept?.args.every((arg) => arg.length === MAX_CONSOLE_ARG_LENGTH)).toBe(true);
  });

  it('cuts a name and a sentence to their lengths', () => {
    const run = keeping();
    const long = 'n'.repeat(MAX_MESSAGE_LENGTH + MAX_NAME_LENGTH);
    run.says({ test: { name: long, passed: false, message: long } });
    const [kept] = run.ended().assertions;
    expect(kept?.name).toHaveLength(MAX_NAME_LENGTH);
    expect(kept?.message).toHaveLength(MAX_MESSAGE_LENGTH);
  });

  it('drops the control characters a surface would act on and keeps the tab and the line feed', () => {
    const run = keeping();
    run.says({ test: { name: 'a\u0000b', passed: true } });
    run.says({ line: { level: 'log', args: ['one\ttwo\nthree\r\u001b[31m'], timeMs: 0 } });
    const kept = run.ended();
    expect(kept.assertions[0]?.name).toBe('ab');
    expect(kept.consoleLog[0]?.args).toEqual(['one\ttwo\nthree[31m']);
  });
});

describe('a saying that is none', () => {
  it.each([
    ['a text that cannot be read', '{"line":', "the script's result cannot be read"],
    ['no text at all', '', "the script's result cannot be read"],
    ['a value that is no object', '42', "the script's result is not a result (at its top)"],
    ['nothing', 'null', "the script's result is not a result (at its top)"],
    ['neither a line nor a test result', '{"succeeded":true}', "the script's result is not a result (at its top)"],
  ])('makes what the run said no result: %s', (_name, text, sentence) => {
    const run = keeping();
    run.saysText(text);
    expect(run.ended()).toEqual({ ...nothingKept(), notAResult: sentence });
  });

  it('says where the reading stopped, by the place the line or the result would have had in its list', () => {
    const lines = keeping();
    lines.says(line('kept'));
    lines.says({ line: { level: 'shout', args: [], timeMs: 0 } });
    expect(lines.ended().notAResult).toBe("the script's result is not a result (at consoleLog.1.level)");

    const tests = keeping();
    tests.says({ test: { name: 'a' } });
    expect(tests.ended().notAResult).toBe("the script's result is not a result (at assertions.0.passed)");

    const lists = keeping();
    lists.says({ line: 'none' });
    expect(lists.ended().notAResult).toBe("the script's result is not a result (at consoleLog.0)");
  });

  it('is refused for a time that is no time', () => {
    for (const timeMs of ['-1', '1e999', 'null']) {
      const run = keeping();
      run.saysText(`{"line":{"level":"log","args":[],"timeMs":${timeMs}}}`);
      expect(run.ended().notAResult).toBe("the script's result is not a result (at consoleLog.0.timeMs)");
    }
  });

  it('names no value of the text, keeps the first such sentence, and goes on keeping what can be read', () => {
    const run = keeping();
    run.says(line('before'));
    run.says({ line: { level: 'log', args: [{ secret: 'SECRET-MARKER' }], timeMs: 0 } });
    run.says({ test: { name: 7, passed: true } });
    run.says(line('after'));
    const kept = run.ended();
    expect(kept.notAResult).toBe("the script's result is not a result (at consoleLog.1.args.0)");
    expect(kept.consoleLog.map((entry) => entry.args)).toEqual([['before'], ['after']]);
  });

  it('is an answer and never a throw, however deep it nests', () => {
    const depth = 200_000;
    const nested = `${'['.repeat(depth)}${']'.repeat(depth)}`;
    const run = keeping();
    run.saysText(nested);
    run.saysText(`{"line":${nested}}`);
    run.saysText(`{"test":{"name":${nested},"passed":true}}`);
    expect(run.ended().notAResult).toEqual(expect.any(String));
  });
});

describe("one more test result, the host's own", () => {
  const failure = { name: 'script error', passed: false, message: 'the run was stopped' };

  it('is kept after the ones the run said', () => {
    const kept: KeptOfRun = { ...nothingKept(), assertions: [{ name: 'said', passed: true }] };
    expect(withOneMore(kept, failure)).toEqual({ ...kept, assertions: [{ name: 'said', passed: true }, failure] });
    expect(kept.assertions).toHaveLength(1);
  });

  it('is counted like any other once the most are kept, as one that had not passed', () => {
    const kept: KeptOfRun = {
      ...nothingKept(),
      assertions: Array.from({ length: MAX_ASSERTIONS }, (_, at) => ({ name: `a${at}`, passed: true })),
      leftOut: { assertions: 2, failedAssertions: 0, consoleLines: 5 },
    };
    const joined = withOneMore(kept, failure);
    expect(joined.assertions).toHaveLength(MAX_ASSERTIONS);
    expect(joined.leftOut).toEqual({ assertions: 3, failedAssertions: 1, consoleLines: 5 });
    expect(withOneMore(kept, { name: 'passed', passed: true }).leftOut.failedAssertions).toBe(0);
  });
});
