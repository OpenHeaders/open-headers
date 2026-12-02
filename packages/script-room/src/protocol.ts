/**
 * The messages across the room's wall — the whole of what crosses it.
 * In: one run. Out: one result. Both cross as text and as nothing else:
 * no handle, no host object, no function.
 *
 * A run is the script envelope every host already builds
 * (`ScriptExecutionRequest`) without the two facts that are the host's
 * alone. The execution's id never enters the room: the host binds a run
 * to the engine it started, so nothing inside can name another run. The
 * time a run may take is a limit the host enforces from outside
 * (`./limits`), never a number the inside is trusted to keep.
 *
 * A result is what the runner inside hands back, without the two facts
 * the host states itself: which run it was, and how long it took. The
 * host reads it as a stranger's text (`./received-result`) — the runner
 * shares its engine with the script it ran.
 */

import type { ScriptExecutionRequest, ScriptExecutionResult } from '@openheaders/core/scripts';

/** A member of a union without some of its keys, each member kept apart. */
type Without<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** One run, as the host hands it into the room. */
export type RoomRun = Without<ScriptExecutionRequest, 'executionId' | 'timeoutMs'>;

/** What one run hands back out of the room. */
export type RoomResult = Omit<ScriptExecutionResult, 'executionId' | 'durationMs'>;
