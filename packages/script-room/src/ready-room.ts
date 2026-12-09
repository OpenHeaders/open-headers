/**
 * A room ready for runs — a fresh engine opened over the host's side of
 * a script's calls (`./host-calls`), the room's own functions
 * (`./library/room-functions`) and its keeper (`./run-keeper`), with
 * the app's own runner evaluated in it as text
 * (`./inside/built/runner-text`) before any script. From then on a run
 * is handed to that runner as text (`./run-call`), one at a time.
 *
 * What the host states about a run is stated at the run's turn, since a
 * room queues its runs: whose calls are made from now on, counted from
 * none, whose console lines and test results are kept from now on, and
 * the moment its own time is counted from. A run still waiting its turn
 * has begun nothing. When its turn is over the room's own functions are
 * told, so nothing a run asked of them outlasts it, and what was kept
 * of it is handed over with what it came to.
 *
 * How long a ready room lives is its caller's: one run
 * (`./one-shot-run`), or a live session (`./session-runs`).
 */

import { openRoom, type RoomOutcome } from './engine/room';
import { faultDetail } from './fault-detail';
import { type CallingRun, type HostAnswerer, hostCalls } from './host-calls';
import { INSIDE_RUNNER_TEXT } from './inside/built/runner-text';
import { libraryFunctions } from './library/room-functions';
import type { RoomLimits } from './limits';
import type { PlatformDigest } from './platform-digest';
import type { RoomRun } from './protocol';
import { runCallText } from './run-call';
import { type KeptOfRun, nothingKept, runKeeper } from './run-keeper';

/** What a run came to, what was kept of it as it ran, and how long its own run took. */
export interface RunCame {
  outcome: RoomOutcome;
  kept: KeptOfRun;
  durationMs: number;
}

/** A run that never began: it came to `outcome`, made nothing and took no time. */
export function neverBegan(outcome: RoomOutcome): RunCame {
  return { outcome, kept: nothingKept(), durationMs: 0 };
}

export interface ReadyRoom {
  /**
   * One run, in its turn: its calls made as `caller`'s, its time
   * `timeMs` within the room's own. Never rejects.
   */
  run(run: RoomRun, caller: CallingRun, timeMs: number): Promise<RunCame>;
  /** Lets the engine go. A run handed in afterwards, or still waiting, finds the room spent. */
  close(): void;
}

/** A room that is ready, or why none could be made: the outcome every run handed to it comes to. */
export type OpenedRoom = { ready: true; room: ReadyRoom } | { ready: false; outcome: RoomOutcome };

/** What failed on the host's side of the wall, as the outcome of whatever it was failing for. */
function faultOf(failure: unknown): RoomOutcome {
  return { outcome: 'stopped', reason: 'fault', detail: faultDetail(failure) };
}

/** A room whose runner could not be evaluated ran nothing: stopped as it was, or a fault of the host's side. */
function notEvaluated(evaluated: RoomOutcome): RoomOutcome {
  return evaluated.outcome === 'stopped'
    ? evaluated
    : { outcome: 'stopped', reason: 'fault', detail: "the room's own runner could not be evaluated" };
}

async function opened(limits: RoomLimits, answer: HostAnswerer, digest?: PlatformDigest): Promise<OpenedRoom> {
  const calls = hostCalls(answer, limits);
  const library = libraryFunctions(limits, digest);
  const keeper = runKeeper();
  const room = await openRoom(limits, { ...calls.functions, ...library.functions }, keeper.handBacks);
  const evaluated = await room.run(INSIDE_RUNNER_TEXT);
  if (evaluated.outcome !== 'no-text') {
    room.close();
    return { ready: false, outcome: notEvaluated(evaluated) };
  }

  async function ran(run: RoomRun, caller: CallingRun, timeMs: number): Promise<RunCame> {
    let beganAt: number | undefined;
    try {
      const outcome = await room.run(runCallText(run), {
        timeMs,
        begins() {
          calls.runBegins(caller);
          keeper.runBegins();
          beganAt = performance.now();
        },
      });
      return {
        outcome,
        kept: keeper.runEnded(),
        durationMs: beganAt === undefined ? 0 : Math.round(performance.now() - beganAt),
      };
    } finally {
      // Whatever the run came to, and a stop above all: the room's own functions hold nothing for it any longer.
      library.runEnded();
    }
  }

  return {
    ready: true,
    room: {
      run: (run, caller, timeMs) =>
        ran(run, caller, timeMs).catch((failure: unknown): RunCame => neverBegan(faultOf(failure))),
      close: () => room.close(),
    },
  };
}

/**
 * Opens a room under `limits` whose calls `answer` answers and whose
 * digests `digest` computes (the thread's own platform when left out),
 * and makes it ready. Never rejects: a room that could not be made is an
 * outcome.
 */
export function openReadyRoom(limits: RoomLimits, answer: HostAnswerer, digest?: PlatformDigest): Promise<OpenedRoom> {
  return opened(limits, answer, digest).catch(
    (failure: unknown): OpenedRoom => ({ ready: false, outcome: faultOf(failure) }),
  );
}
