/**
 * One one-shot run, end to end — an HTTP send's script in a room of its
 * own: a fresh engine is opened over the host's side of its calls
 * (`./host-calls`), the app's own runner is evaluated in it as text
 * (`./inside/built/runner-text`), the run is handed to that runner as
 * text (`./run-call`), and what comes back is read as a stranger's and
 * answered as the result every host already reads (`./run-result`). The
 * room is let go of after its one run, whatever the run came to.
 *
 * Three facts of a run are stated here, outside the room, and none of
 * them is read from inside it:
 *
 *   • which run it was: the id the host started it under goes back on
 *     the result as it came in, and is the id of every call the run
 *     makes;
 *   • how long it took: the script's own run, counted here. Opening the
 *     room and evaluating the runner are not part of it;
 *   • how long it may take: the time the run asks for, within today's
 *     bounds and never past the host's limit, is the room's deadline.
 *     The runner inside keeps none.
 *
 * A live session's hooks are not run here: they share one engine for
 * as long as the session lasts.
 */

import { clampScriptTimeoutMs, type HttpScriptExecution, type ScriptExecutionResult } from '@openheaders/core/scripts';
import { faultDetail, openRoom, type RoomOutcome } from './engine/room';
import { type HostAnswerer, hostCalls } from './host-calls';
import { INSIDE_RUNNER_TEXT } from './inside/built/runner-text';
import type { RoomLimits } from './limits';
import type { RoomRun } from './protocol';
import { runCallText } from './run-call';
import { readRunOutcome } from './run-result';

/** What a host hands in with a run. */
export interface RunHost {
  /**
   * Answers one `oh.*` request of the run: the host's own servicing,
   * behind its ledger. What it refuses, the script reads; when it throws,
   * the script reads the wall's one sentence and none of the host's.
   */
  answer: HostAnswerer;
  /** The most the run may take: the room's limits as this host narrowed them (`./limits`). */
  limits: RoomLimits;
  /** Takes the host's own sentence about a fault on its side of the wall, for its log. */
  noteFault(detail: string): void;
}

/** What a run came to, and how long its own run took. */
interface RunCame {
  outcome: RoomOutcome;
  durationMs: number;
}

/** A room whose runner could not be evaluated ran nothing: stopped as it was, or a fault of the host's side. */
function notReady(evaluated: RoomOutcome): RunCame {
  const outcome: RoomOutcome =
    evaluated.outcome === 'stopped'
      ? evaluated
      : { outcome: 'stopped', reason: 'fault', detail: "the room's own runner could not be evaluated" };
  return { outcome, durationMs: 0 };
}

async function ranInFreshRoom(
  run: RoomRun,
  executionId: string,
  limits: RoomLimits,
  answer: HostAnswerer,
): Promise<RunCame> {
  const calls = hostCalls(answer, limits);
  const room = await openRoom(limits, calls.functions);
  try {
    const evaluated = await room.run(INSIDE_RUNNER_TEXT);
    if (evaluated.outcome !== 'no-text') return notReady(evaluated);

    calls.runBegins({ executionId });
    const startedAt = performance.now();
    const outcome = await room.run(runCallText(run));
    return { outcome, durationMs: Math.round(performance.now() - startedAt) };
  } finally {
    room.close();
  }
}

/** Runs one one-shot script in a room of its own. Never rejects: whatever happened is a result. */
export async function runOneShot(request: HttpScriptExecution, host: RunHost): Promise<ScriptExecutionResult> {
  const { executionId, timeoutMs, ...run } = request;
  const limits: RoomLimits = {
    ...host.limits,
    timeMs: Math.min(host.limits.timeMs, clampScriptTimeoutMs(timeoutMs)),
  };

  const came = await ranInFreshRoom(run, executionId, limits, host.answer).catch(
    (failure: unknown): RunCame => ({
      outcome: { outcome: 'stopped', reason: 'fault', detail: faultDetail(failure) },
      durationMs: 0,
    }),
  );

  const { result, fault } = readRunOutcome(came.outcome, limits);
  if (fault !== undefined) host.noteFault(fault);
  return { executionId, ...result, durationMs: came.durationMs };
}
