/**
 * The messages across the room's wall — the whole of what crosses it.
 * In: one run. Out: one result. While a run lasts: its calls to the
 * host, each answered. All cross as text and as nothing else: no
 * handle, no host object, no function.
 *
 * A run is the script envelope every host already builds
 * (`ScriptExecutionRequest`) without the three facts that are the host's
 * alone. The execution's id never enters the room: the host binds a run
 * to the engine it started, so nothing inside can name another run. Nor
 * does the id of the live session a hook belongs to: a session has a
 * room to itself, and the host names the session of every call made in
 * it. The time a run may take is a limit the host enforces from outside
 * (`./limits`), never a number the inside is trusted to keep.
 *
 * A result is what the runner inside hands back, without the two facts
 * the host states itself: which run it was, and how long it took. The
 * host reads it as a stranger's text (`./received-result`) — the runner
 * shares its engine with the script it ran.
 *
 * A call is one `oh.*` request (`ScriptHostRequest`) without the three
 * facts the host states itself: which run made it, which call of that
 * run it is, and which live session the run belongs to. Its answer is
 * the host's response without the first two. The host reads a call as
 * a stranger's text too (`./host-calls`).
 */

import type {
  ScriptExecutionRequest,
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptHostResponse,
} from '@openheaders/core/scripts';

/** A member of a union without some of its keys, each member kept apart. */
type Without<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** One run, as the host hands it into the room. */
export type RoomRun = Without<ScriptExecutionRequest, 'executionId' | 'timeoutMs' | 'sessionId'>;

/** What one run hands back out of the room. */
export type RoomResult = Omit<ScriptExecutionResult, 'executionId' | 'durationMs'>;

/** The name a script finds its one road to the host under, on the engine's global object. */
export const HOST_CALL_FUNCTION = 'hostCall';

/**
 * The name the runner inside is found under, on the engine's global
 * object (`./inside/entry`): one run in as text, a promise of its result
 * as text out.
 */
export const RUN_FUNCTION = 'runScript';

/** One call to the host, as the inside writes it. */
export type RoomHostCall = Without<ScriptHostRequest, 'executionId' | 'rpcId' | 'sessionId'>;

/** The host's answer to one call, as the inside reads it. */
export type RoomHostAnswer = Without<ScriptHostResponse, 'executionId' | 'rpcId'>;
