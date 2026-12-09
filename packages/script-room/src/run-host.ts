/**
 * What a host hands in with the runs it wants run, and how a run's
 * result is answered to it — the same for a run in a room of its own
 * (`./one-shot-run`) and for a hook in its session's room
 * (`./session-runs`).
 *
 * Two facts of a result are stated outside the room and never read from
 * inside it: which run it was, and how long its own run took. What the
 * host's side did wrong is told to the host apart, in its own words;
 * none of them is in the result, which may travel to another host.
 */

import type { ScriptExecutionResult } from '@openheaders/core/scripts';
import type { HostAnswerer } from './host-calls';
import type { RoomLimits } from './limits';
import type { PlatformDigest } from './platform-digest';
import type { RunReading } from './run-result';

/** What a host hands in with a run. */
export interface RunHost {
  /**
   * Answers one `oh.*` request of the run: the host's own servicing,
   * behind its ledger. What it refuses, the script reads; when it throws,
   * the script reads the wall's one sentence and none of the host's.
   */
  answer: HostAnswerer;
  /** The most a run may take: the room's limits as this host narrowed them (`./limits`). */
  limits: RoomLimits;
  /** Takes the host's own sentence about a fault on its side of the wall, for its log. */
  noteFault(detail: string): void;
  /**
   * The platform's hashing for the rooms of these runs, where the thread
   * they run on has none of its own (`./platform-digest`). Left out, the
   * thread's own computes.
   */
  digest?: PlatformDigest;
}

/** The result `host` is answered for the run it started as `executionId`, read as `reading`. */
export function resultFor(
  host: Pick<RunHost, 'noteFault'>,
  executionId: string,
  reading: RunReading,
  durationMs: number,
): ScriptExecutionResult {
  if (reading.fault !== undefined) host.noteFault(reading.fault);
  return { executionId, ...reading.result, durationMs };
}
