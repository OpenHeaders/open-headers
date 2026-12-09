/**
 * A host's runs, each on a thread — which thread a run gets, and what a
 * run reads whose thread did not answer it. The host's own thread runs
 * no script: it hands a run over and answers its calls.
 *
 * No thread ever holds two parties, since the end of a thread is the
 * end of everything on it:
 *
 *   • a live session's hooks run on a thread of that session's own,
 *     from its first hook to its end, and its one room lives there
 *     (`../session-runs`). Another session's stop never reaches it;
 *   • a one-shot run has a thread to itself while it runs. A thread
 *     whose run was answered is free for the next one-shot, in a fresh
 *     room, the latest freed taken first; a run that finds none starts
 *     its own. A free thread that sat idle for {@link FREE_THREAD_IDLE_MS}
 *     is ended.
 *
 * So many one-shot runs are on threads at the same moment as the host
 * says, and no more: a run past that waits its turn behind the ones
 * that wait already, and its time starts with its turn. The row holds
 * {@link MOST_RUNS_WAITING}; a run that finds it full is not run, and
 * says so. A session's hooks wait behind no other party: its thread is
 * its own.
 *
 * So many live sessions have a thread at the same moment as the host
 * says, and no more. A session's thread is held for as long as the
 * session lives, whether a hook runs on it or not, so a session past
 * that cannot wait its turn: it is turned away. None of its hooks runs,
 * each says so, and that stays so until the session ends, though a
 * place came free meanwhile — a session runs all of its scripts or
 * none. The session itself is its host's, and goes on. A session whose
 * thread was ended holds no place.
 *
 * A run that may not enter a room takes no thread: it is turned away
 * here, on the host's own thread, before anything of it is copied to
 * another (`../run-door`).
 *
 * A run its thread did not answer is read as the room it had there
 * would be (`../run-result`), so the words are the same whoever stopped
 * it:
 *
 *   • ended under a run past its time — out of its time, in the words
 *     the room's own deadline says;
 *   • ended by itself under a run — a fault of the host's side, the
 *     host told why;
 *   • gone before the run's turn — a spent room. For a session's hook
 *     that is the session's scripts stopped, said to every later hook:
 *     a session whose thread was ended is given no other, as a session
 *     whose room was stopped is given no other room. A session the
 *     host starts under an id it ended before is a new one.
 */

import type { HttpScriptExecution, ScriptExecutionResult, SessionScriptExecution } from '@openheaders/core/scripts';
import type { RoomOutcome } from '../engine/room';
import { limitsOfRun, type RoomLimits } from '../limits';
import { readAtTheDoor } from '../run-door';
import { type RunHost, resultFor } from '../run-host';
import { type KeptOfRun, nothingKept } from '../run-keeper';
import { failed, type RunReading, readRunOutcome, readSessionRunOutcome } from '../run-result';
import { type RoomThread, startRoomThread, type ThreadRunCame } from './room-thread';
import type { ThreadStarter } from './thread-link';

export type { RunHost } from '../run-host';
export { KILL_BEHIND_MS } from './room-thread';
export type { ThreadStarter } from './thread-link';

export interface ThreadedRuns {
  /** Runs one one-shot script in a room of its own, on a thread no other run is on. Never rejects: whatever happened is a result. */
  oneShot(request: HttpScriptExecution): Promise<ScriptExecutionResult>;
  /** Runs one hook of a live session in that session's room, on that session's thread, in its turn. Never rejects. */
  hook(request: SessionScriptExecution): Promise<ScriptExecutionResult>;
  /** The session ended: its thread is ended, and its room with it. A session that ran no hook has none. */
  sessionEnded(sessionId: string): void;
  /** Ends every thread. A run still out, and every run after, finds its thread gone. */
  close(): void;
}

/** How many of a host's runs have a thread at the same moment — the host's to say. */
export interface RunsAtOnce {
  /** One-shot runs: one past that waits its turn. */
  oneShots: number;
  /** Live sessions: one past that is turned away, and runs no script. */
  sessions: number;
}

/** How long a thread whose run was answered is kept free for the next one-shot run, before it is ended. */
export const FREE_THREAD_IDLE_MS = 60_000;

/** The most one-shot runs that wait their turn at a thread; one that finds the row full is not run. */
export const MOST_RUNS_WAITING = 1000;

/** What a one-shot run reads that found the row of waiting runs full. */
export function tooManyRunsWaiting(most: number): string {
  return `too many scripts are waiting to run on this host (${most}), and this one was not run`;
}

/** What every hook reads of a live session that came when as many sessions as may had a thread. */
export function tooManySessions(most: number): string {
  return `too many live sessions are running scripts on this host (${most}), and this session's scripts are not run`;
}

type ReadOutcome = (outcome: RoomOutcome, limits: RoomLimits, kept: KeptOfRun) => RunReading;

/** A run its thread did not answer, as the outcome of the room it had there. */
function outcomeOf(came: Exclude<ThreadRunCame, { came: 'result' }>): RoomOutcome {
  switch (came.came) {
    case 'killed':
      return { outcome: 'stopped', reason: 'time' };
    case 'died':
      return { outcome: 'stopped', reason: 'fault', detail: came.detail };
    case 'gone':
      return { outcome: 'stopped', reason: 'spent' };
  }
}

/** `host`'s runs, on threads `start` starts, `atOnce` of them at the same moment at the most. */
export function threadedRuns(host: RunHost, start: ThreadStarter, atOnce: RunsAtOnce): ThreadedRuns {
  let closed = false;
  /** The one-shot threads kept for the next one-shot runs, the latest freed last, each with the timer of its idle end. */
  const free: Array<{ thread: RoomThread; idleEnd: ReturnType<typeof setTimeout> }> = [];
  /** The one-shot threads that are under a run. */
  const taken = new Set<RoomThread>();
  /** How many one-shot runs have their turn now. */
  let running = 0;
  /** The one-shot runs that wait their turn, the first to come first: each is told when its turn came. */
  const row: Array<() => void> = [];
  /** Each live session's thread, from its first hook to its end. */
  const sessions = new Map<string, RoomThread>();
  /** The live sessions that were turned away, each until its end. */
  const turnedAway = new Set<string>();

  function resultOf(
    request: HttpScriptExecution | SessionScriptExecution,
    limits: RoomLimits,
    came: ThreadRunCame,
    read: ReadOutcome,
  ): ScriptExecutionResult {
    if (came.came === 'result') return came.result;
    const durationMs = came.came === 'killed' ? came.durationMs : 0;
    // What the run made was kept on its thread, and went with it.
    return resultFor(host, request.executionId, read(outcomeOf(came), limits, nothingKept()), durationMs);
  }

  /** A run's turn at a thread: at once while fewer than the most have theirs, else behind the row. Whether it came. */
  async function turnCame(): Promise<boolean> {
    if (running < atOnce.oneShots) {
      running += 1;
      return true;
    }
    if (row.length >= MOST_RUNS_WAITING) return false;
    await new Promise<void>((came) => row.push(came));
    return true;
  }

  /** A run's turn is over: the first of the row has it from this moment, or no one. */
  function turnOver(): void {
    const next = row.shift();
    if (next === undefined) running -= 1;
    else next();
  }

  /** The latest freed thread that is still there, no longer waiting for its idle end. */
  function freeThread(): RoomThread | undefined {
    for (let kept = free.pop(); kept !== undefined; kept = free.pop()) {
      clearTimeout(kept.idleEnd);
      if (!kept.thread.gone) return kept.thread;
    }
    return undefined;
  }

  function takenThread(): RoomThread {
    const thread = freeThread() ?? startRoomThread(start, host);
    taken.add(thread);
    return thread;
  }

  /** A free thread sat idle for as long as one is kept: it is ended, and is free no more. */
  function idledOut(thread: RoomThread): void {
    const at = free.findIndex((kept) => kept.thread === thread);
    if (at >= 0) free.splice(at, 1);
    thread.end();
  }

  function handedBack(thread: RoomThread): void {
    taken.delete(thread);
    if (thread.gone) return;
    free.push({ thread, idleEnd: setTimeout(() => idledOut(thread), FREE_THREAD_IDLE_MS) });
  }

  /** How many live sessions have a thread now. One whose thread was ended has none. */
  function sessionsOnThreads(): number {
    let held = 0;
    for (const thread of sessions.values()) if (!thread.gone) held += 1;
    return held;
  }

  /** The session's own thread, started at its first hook. Nothing for a session that was turned away. */
  function threadOf(sessionId: string): RoomThread | undefined {
    const own = sessions.get(sessionId);
    if (own !== undefined) return own;
    if (turnedAway.has(sessionId)) return undefined;
    if (sessionsOnThreads() >= atOnce.sessions) {
      turnedAway.add(sessionId);
      return undefined;
    }
    const thread = startRoomThread(start, host);
    sessions.set(sessionId, thread);
    return thread;
  }

  /** One one-shot run on a thread of its own, in its turn. Nothing when the row it would wait in is full. */
  async function ranAlone(request: HttpScriptExecution, timeMs: number): Promise<ThreadRunCame | undefined> {
    if (!(await turnCame())) return undefined;
    // The host closed its threads while the run waited: there is none for it.
    if (closed) return { came: 'gone' };
    const thread = takenThread();
    const came = await thread.run({ kind: 'one-shot', request }, timeMs);
    handedBack(thread);
    turnOver();
    return came;
  }

  return {
    async oneShot(request) {
      const turnedAway = readAtTheDoor(request, host.limits);
      if (turnedAway !== undefined) return resultFor(host, request.executionId, turnedAway, 0);
      const limits = limitsOfRun(host.limits, request.timeoutMs);
      const came: ThreadRunCame | undefined = closed ? { came: 'gone' } : await ranAlone(request, limits.timeMs);
      if (came === undefined) {
        return resultFor(
          host,
          request.executionId,
          { result: failed(tooManyRunsWaiting(MOST_RUNS_WAITING), nothingKept()) },
          0,
        );
      }
      return resultOf(request, limits, came, readRunOutcome);
    },
    async hook(request) {
      const limits = limitsOfRun(host.limits, request.timeoutMs);
      if (closed) return resultOf(request, limits, { came: 'gone' }, readSessionRunOutcome);
      const thread = threadOf(request.sessionId);
      if (thread === undefined) {
        return resultFor(
          host,
          request.executionId,
          { result: failed(tooManySessions(atOnce.sessions), nothingKept()) },
          0,
        );
      }
      return resultOf(
        request,
        limits,
        await thread.run({ kind: 'hook', request }, limits.timeMs),
        readSessionRunOutcome,
      );
    },
    sessionEnded(sessionId) {
      turnedAway.delete(sessionId);
      const thread = sessions.get(sessionId);
      if (thread === undefined) return;
      sessions.delete(sessionId);
      thread.end();
    },
    close() {
      closed = true;
      for (let thread = freeThread(); thread !== undefined; thread = freeThread()) thread.end();
      for (const thread of [...taken, ...sessions.values()]) thread.end();
      sessions.clear();
      turnedAway.clear();
      for (const turn of row.splice(0)) turn();
    },
  };
}
