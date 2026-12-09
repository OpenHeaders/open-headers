/**
 * One run, inside the room — the app's own runner
 * (`@openheaders/core/scripts/runner`) between two texts: a run comes in
 * as text, its result goes out as text, and every `oh.*` call a script
 * makes leaves as one text on the road to the host and comes back as
 * one (`../protocol`). The console lines and the test results a run
 * makes are in neither: the runner hands each to whoever keeps them as
 * it is made (`./says`), and the text that goes out at the end carries
 * the rest.
 *
 * Nothing here is trusted by the host: this module shares its engine
 * with the script it runs. What it writes — a call, a result — the
 * host reads as a stranger's text, and none of the host's own facts are
 * in here to be taken:
 *
 *   • the run's id is a placeholder. The real one never enters the
 *     room; the host states it, and each call's id, itself;
 *   • a live session's id is a placeholder too: a session has a room to
 *     itself, so one name is all the runner needs to keep what the
 *     session's hooks share;
 *   • a call leaves without the ids the runner gave it, and without the
 *     session's — the host names the session a run belongs to;
 *   • no time is kept. The runner's hold holds nothing: the room's
 *     deadline, kept from outside the engine, is the only one.
 *
 * A call the host could not answer comes back as the wall's one
 * sentence; it is handed to the runner as a refusal, so a script reads
 * it in the voice of the `oh.*` verb it called.
 */

import type { ScriptExecutionRequest, ScriptHostRequest } from '@openheaders/core/scripts';
import { executeScript, type RunMade } from '@openheaders/core/scripts/runner';
import type { RoomHandedBack, RoomHostAnswer, RoomHostCall, RoomRun } from '../protocol';

/** The road to the host as the inside holds it: one text out, one text back, now or later. */
export type HostRoad = (call: string) => string | Promise<string>;

/** The id a run goes by inside the room. */
export const INSIDE_RUN_ID = 'run';

/** The id a live session goes by inside its room. */
export const INSIDE_SESSION_ID = 'session';

/** A run as the runner takes it: under the ids it goes by inside the room. */
function requestOf(run: RoomRun): ScriptExecutionRequest {
  return 'hook' in run
    ? { ...run, executionId: INSIDE_RUN_ID, sessionId: INSIDE_SESSION_ID }
    : { ...run, executionId: INSIDE_RUN_ID };
}

/** A request of the runner's as the call that leaves the room: without the ids, which are the host's to state. */
function callOf(request: ScriptHostRequest): RoomHostCall {
  switch (request.op) {
    case 'session.send': {
      const { executionId, rpcId, sessionId, ...call } = request;
      return call;
    }
    case 'session.publish': {
      const { executionId, rpcId, sessionId, ...call } = request;
      return call;
    }
    default: {
      const { executionId, rpcId, ...call } = request;
      return call;
    }
  }
}

async function answerOn(road: HostRoad, request: ScriptHostRequest): Promise<RoomHostAnswer> {
  try {
    return JSON.parse(await road(JSON.stringify(callOf(request))));
  } catch (failure) {
    return { ok: false, error: failure instanceof Error ? failure.message : String(failure) };
  }
}

/**
 * Runs the run `runText` holds, its `oh.*` calls on `road`, its console
 * lines and test results handed to `made` as it makes them; the rest of
 * its result, as text.
 */
export async function runInside(runText: string, road: HostRoad, made: RunMade): Promise<string> {
  const run: RoomRun = JSON.parse(runText);
  const { executionId, durationMs, assertions, consoleLog, ...result } = await executeScript(requestOf(run), {
    async sendHostRequest(request) {
      const answer = await answerOn(road, request);
      return { executionId: request.executionId, rpcId: request.rpcId, ...answer };
    },
    holdToTime: (held) => held,
    made,
  });
  const handedBack: RoomHandedBack = result;
  return JSON.stringify(handedBack);
}
