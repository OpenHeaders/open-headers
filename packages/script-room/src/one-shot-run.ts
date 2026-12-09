/**
 * One one-shot run, end to end — an HTTP send's script in a room of its
 * own: a fresh engine is opened over the host's side of its calls and
 * made ready with the app's own runner (`./ready-room`), the run is
 * handed to that runner, and what comes back is read as a stranger's
 * and answered as the result every host already reads (`./run-result`,
 * `./run-host`). The room is let go of after its one run, whatever the
 * run came to.
 *
 * Three facts of a run are stated outside the room, and none of them is
 * read from inside it:
 *
 *   • which run it was: the id the host started it under goes back on
 *     the result as it came in, and is the id of every call the run
 *     makes;
 *   • how long it took: the script's own run. Opening the room and
 *     evaluating the runner are not part of it;
 *   • how long it may take: the time the run asks for, within today's
 *     bounds and never past the host's limit, is the room's deadline.
 *     The runner inside keeps none.
 *
 * A run that may not enter a room is not run, and no room is opened
 * for it (`./run-door`).
 *
 * A live session's hooks are not run here: they share one engine for
 * as long as the session lasts (`./session-runs`).
 */

import type { HttpScriptExecution, ScriptExecutionResult } from '@openheaders/core/scripts';
import { limitsOfRun } from './limits';
import type { RoomRun } from './protocol';
import { neverBegan, openReadyRoom, type ReadyRoom, type RunCame } from './ready-room';
import { readAtTheDoor } from './run-door';
import { type RunHost, resultFor } from './run-host';
import { readRunOutcome } from './run-result';

export type { RunHost } from './run-host';

/** The one run of `room`, which is let go of whatever the run came to. */
async function ranAlone(room: ReadyRoom, run: RoomRun, executionId: string, timeMs: number): Promise<RunCame> {
  const came = await room.run(run, { executionId }, timeMs);
  room.close();
  return came;
}

/** Runs one one-shot script in a room of its own. Never rejects: whatever happened is a result. */
export async function runOneShot(request: HttpScriptExecution, host: RunHost): Promise<ScriptExecutionResult> {
  const { executionId, timeoutMs, ...run } = request;
  const turnedAway = readAtTheDoor(request, host.limits);
  if (turnedAway !== undefined) return resultFor(host, executionId, turnedAway, 0);
  const limits = limitsOfRun(host.limits, timeoutMs);

  const opened = await openReadyRoom(limits, host.answer, host.digest);
  const came: RunCame = opened.ready
    ? await ranAlone(opened.room, run, executionId, limits.timeMs)
    : neverBegan(opened.outcome);

  return resultFor(host, executionId, readRunOutcome(came.outcome, limits, came.kept), came.durationMs);
}
