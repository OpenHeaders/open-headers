/**
 * The room's keeper — where what a run makes is kept as it is made, on
 * the host's side of the wall. The runner inside says each console line
 * and each test result to it at the moment it is made
 * (`./inside/says`), so a run the room stopped has already handed over
 * everything it made before the stop. A result's two lists are what was
 * kept here, whatever the run came to: the text a run hands back at its
 * end carries neither (`./received-result`).
 *
 * A saying is a stranger's text, as everything out of the room is: the
 * runner that writes it shares its engine with the script, and the
 * script can reach this function itself. Each is read through one
 * schema and bounded before it is kept: so many lines and so many
 * results, so long a name, a sentence or an argument, no control
 * character a surface that prints it would act on. How much a run says
 * in all is the wall's to hold: what it hands back as it runs counts in
 * the length a run may hand back, where it leaves the engine
 * (`./engine/text-wall`), so no more than that ever arrives here. What
 * is past the most of a list is counted and not read, and
 * how many of the test results among it had not passed is counted too:
 * the count is the reader's to say (`./left-out`). A saying that cannot
 * be read makes what the run said no result, and the first such is
 * noted in one sentence that names where the reading stopped and no
 * value of the text.
 *
 * The keeper's function is one of the room's own: the same code on
 * every host, never seen by a host's answerer, counted among no run's
 * calls. It answers nothing. It is made for each room and keeps for the
 * run whose turn it is: whoever runs the room says when a turn begins
 * and when it is over. A saying in no run's turn is kept by no one.
 */

import type { ScriptConsoleEntry, TestAssertion } from '@openheaders/core/scripts';
import * as v from 'valibot';
import type { HandBacks } from './engine/text-wall';
import type { LeftOut, MostKept } from './left-out';
import {
  MAX_ASSERTIONS,
  MAX_CONSOLE_ARG_LENGTH,
  MAX_CONSOLE_ARGS,
  MAX_CONSOLE_LINES,
  MAX_MESSAGE_LENGTH,
  MAX_NAME_LENGTH,
} from './most-kept';
import { RUN_SAYS_FUNCTION } from './protocol';
import { notAResult, RESULT_CANNOT_BE_READ } from './received-result';
import { AT_ITS_TOP, TextSchema, whereItStopped } from './stranger-shapes';
import { plainText } from './stranger-text';

/** The most of each list kept of one run, which the sentences about the rest name. */
export const MOST_KEPT: MostKept = { assertions: MAX_ASSERTIONS, consoleLines: MAX_CONSOLE_LINES };

const ElapsedSchema = v.pipe(v.number(), v.finite(), v.minValue(0));

const LineSchema = v.object({
  level: v.picklist(['log', 'warn', 'error', 'info', 'debug']),
  args: v.array(TextSchema),
  timeMs: ElapsedSchema,
});

const TestSchema = v.object({
  name: TextSchema,
  passed: v.boolean(),
  message: v.optional(TextSchema),
  durationMs: v.optional(ElapsedSchema),
});

/** What was kept of one run. */
export interface KeptOfRun {
  assertions: TestAssertion[];
  consoleLog: ScriptConsoleEntry[];
  /** Console lines and test results past the most of a list, counted and not kept. */
  leftOut: LeftOut;
  /** Why what the run said is no result: the first saying that could not be read. */
  notAResult?: string;
}

/** What is kept of a run that said nothing, or never began. */
export function nothingKept(): KeptOfRun {
  return { assertions: [], consoleLog: [], leftOut: { assertions: 0, failedAssertions: 0, consoleLines: 0 } };
}

/** `kept` with one more test result, the host's own: kept or counted as any the run said. */
export function withOneMore(kept: KeptOfRun, assertion: TestAssertion): KeptOfRun {
  if (kept.assertions.length < MAX_ASSERTIONS) return { ...kept, assertions: [...kept.assertions, assertion] };
  return {
    ...kept,
    leftOut: {
      ...kept.leftOut,
      assertions: kept.leftOut.assertions + 1,
      failedAssertions: kept.leftOut.failedAssertions + (assertion.passed ? 0 : 1),
    },
  };
}

/** Whether a test result that was not kept, and so was read by no schema, says it passed. Anything else did not. */
function saysItPassed(test: unknown): boolean {
  return typeof test === 'object' && test !== null && Reflect.get(test, 'passed') === true;
}

export interface RunKeeper {
  /** What a room is opened with for a run to hand back by as it runs: the one function a saying is said to. */
  handBacks: HandBacks;
  /** A run takes its turn in the room: what is said from now on is its own, kept from nothing. */
  runBegins(): void;
  /** The run's turn is over: what was kept of it, which the keeper holds no longer. */
  runEnded(): KeptOfRun;
}

/** The keeper of one room. */
export function runKeeper(): RunKeeper {
  /** What is kept of the run whose turn it is. */
  let kept: KeptOfRun | undefined;

  function keepLine(run: KeptOfRun, line: unknown): void {
    if (run.consoleLog.length >= MAX_CONSOLE_LINES) {
      run.leftOut.consoleLines += 1;
      return;
    }
    const read = v.safeParse(LineSchema, line);
    if (!read.success) {
      run.notAResult ??= notAResult(whereItStopped(read.issues[0], ['consoleLog', run.consoleLog.length]));
      return;
    }
    run.consoleLog.push({
      level: read.output.level,
      args: read.output.args.slice(0, MAX_CONSOLE_ARGS).map((arg) => plainText(arg, MAX_CONSOLE_ARG_LENGTH)),
      timeMs: read.output.timeMs,
    });
  }

  function keepTest(run: KeptOfRun, test: unknown): void {
    if (run.assertions.length >= MAX_ASSERTIONS) {
      run.leftOut.assertions += 1;
      if (!saysItPassed(test)) run.leftOut.failedAssertions += 1;
      return;
    }
    const read = v.safeParse(TestSchema, test);
    if (!read.success) {
      run.notAResult ??= notAResult(whereItStopped(read.issues[0], ['assertions', run.assertions.length]));
      return;
    }
    const { name, passed, message, durationMs } = read.output;
    run.assertions.push({
      name: plainText(name, MAX_NAME_LENGTH),
      passed,
      ...(message === undefined ? {} : { message: plainText(message, MAX_MESSAGE_LENGTH) }),
      ...(durationMs === undefined ? {} : { durationMs }),
    });
  }

  /** One saying of `run`, read as a stranger's text. Never throws. */
  function keep(run: KeptOfRun, text: string): void {
    let said: unknown;
    try {
      said = JSON.parse(text);
    } catch {
      run.notAResult ??= RESULT_CANNOT_BE_READ;
      return;
    }
    if (typeof said === 'object' && said !== null && 'line' in said) keepLine(run, said.line);
    else if (typeof said === 'object' && said !== null && 'test' in said) keepTest(run, said.test);
    else run.notAResult ??= notAResult(AT_ITS_TOP);
  }

  return {
    handBacks: {
      [RUN_SAYS_FUNCTION]: (text) => {
        if (kept !== undefined) keep(kept, text);
      },
    },
    runBegins() {
      kept = nothingKept();
    },
    runEnded() {
      const ended = kept ?? nothingKept();
      kept = undefined;
      return ended;
    },
  };
}
