/**
 * A room's thread and its starter — what crosses between the two, and
 * each end as the other holds it.
 *
 * A thread is no wall. The wall a script is behind is the engine
 * (`../engine/room`), which lives on the thread; what runs beside it
 * there is this unit's own code. A room is put on a thread for two
 * things the host's own thread cannot give it: a stack of a chosen
 * size, and an end — a script inside one long built-in of the engine is
 * polled by no deadline, and ending its thread is the only thing that
 * stops it.
 *
 * What crosses is plain data, copied: a run in, its calls to the host
 * out and their answers in, its result out, and the sentence about a
 * fault on the thread's side out. The host's answerer never leaves the
 * starter's thread.
 *
 * How a thread is started is the one thing a host fills in
 * ({@link ThreadStarter}): `../node/worker-threads` for a node host,
 * `../browser/frame-threads` for a page in a browser.
 */

import type {
  HttpScriptExecution,
  ScriptExecutionResult,
  ScriptHostRequest,
  ScriptHostResponse,
  SessionScriptExecution,
} from '@openheaders/core/scripts';
import type { RoomLimits } from '../limits';

/** One run for a thread: a one-shot in a room of its own, or a hook in its session's room. */
export type ThreadRun =
  | { kind: 'one-shot'; request: HttpScriptExecution }
  | { kind: 'hook'; request: SessionScriptExecution };

/** What a starter says to its thread. */
export type ToThread =
  | ThreadRun
  /** The host's answer to the call the thread numbered `call`. */
  | { kind: 'answer'; call: number; response: ScriptHostResponse }
  /** The host could not answer that call. None of its words cross. */
  | { kind: 'no-answer'; call: number };

/** What a thread says to its starter. */
export type FromThread =
  /** Its code is loaded: a run said to it from now on starts at once. */
  | { kind: 'ready' }
  /** What the run it was last given came to. */
  | { kind: 'result'; result: ScriptExecutionResult }
  /** One `oh.*` request of the run it was last given, numbered by the thread. */
  | { kind: 'call'; call: number; request: ScriptHostRequest }
  /** The host's own sentence about a fault on the thread's side of a room's wall. */
  | { kind: 'fault'; detail: string };

/** A thread as its starter holds it. */
export interface StartedThread {
  say(message: ToThread): void;
  /** Ends the thread wherever it is. */
  end(): void;
}

/** What a starter hears of its thread. */
export interface ThreadEvents {
  said(message: FromThread): void;
  /** The thread ended. `detail` is the host's own sentence about it. */
  ended(detail: string): void;
}

/** Starts one thread, every run on it held to `limits`. */
export type ThreadStarter = (limits: RoomLimits, events: ThreadEvents) => StartedThread;

/** A starter as its thread holds it. */
export interface StarterLink {
  say(message: FromThread): void;
  hear(listener: (message: ToThread) => void): void;
}
