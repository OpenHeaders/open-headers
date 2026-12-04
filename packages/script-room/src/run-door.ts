/**
 * A run's door — what is asked of a run before a room is opened for it
 * or a thread taken: whether what it brings may enter a room at all.
 *
 * A response body enters a room as text inside the run's own text, and
 * the engine holds it several times over before the script's first
 * line. Past a length the room's memory ends the run there, in a
 * sentence that says nothing of the body. So a run whose response body
 * is longer than its host's limit (`./limits`) is turned away here, in
 * one sentence that names both lengths; the script does not run, and
 * the host is told of no fault, since none is its own.
 *
 * The rule is asked wherever a one-shot run is taken in: by the run
 * itself (`./one-shot-run`), and by a host with threads on its own
 * thread (`./threads/threaded-runs`), before the body is copied to
 * another.
 */

import type { HttpScriptExecution } from '@openheaders/core/scripts';
import type { RoomLimits } from './limits';
import { nothingKept } from './run-keeper';
import { failed, type RunReading } from './run-result';

export function responseBodyTooLong(chars: number, mostChars: number): string {
  return `the response body is longer than a script may be handed (${chars} characters, where the most is ${mostChars})`;
}

/** What `request` is read as when it may not enter a room under `limits`; nothing when it may. */
export function readAtTheDoor(
  request: HttpScriptExecution,
  limits: Pick<RoomLimits, 'responseBodyChars'>,
): RunReading | undefined {
  const chars = request.response?.body.length ?? 0;
  if (chars <= limits.responseBodyChars) return undefined;
  return { result: failed(responseBodyTooLong(chars, limits.responseBodyChars), nothingKept()) };
}
