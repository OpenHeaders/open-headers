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
 *     room; one free thread is kept, and a run that finds none starts
 *     its own.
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
 *
 * Nothing here says how many threads may run at once.
 */

import type { HttpScriptExecution, ScriptExecutionResult, SessionScriptExecution } from '@openheaders/core/scripts';
import type { RoomOutcome } from '../engine/room';
import { limitsOfRun, type RoomLimits } from '../limits';
import { readAtTheDoor } from '../run-door';
import { type RunHost, resultFor } from '../run-host';
import { type RunReading, readRunOutcome, readSessionRunOutcome } from '../run-result';
import { type RoomThread, startRoomThread, type ThreadRunCame } from './room-thread';
import type { ThreadStarter } from './thread-link';

export type { RunHost } from '../run-host';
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

type ReadOutcome = (outcome: RoomOutcome, limits: RoomLimits) => RunReading;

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

/** `host`'s runs, on threads `start` starts. */
export function threadedRuns(host: RunHost, start: ThreadStarter): ThreadedRuns {
  let closed = false;
  /** The one-shot thread kept for the next one-shot run. */
  let free: RoomThread | undefined;
  /** The one-shot threads that are under a run. */
  const taken = new Set<RoomThread>();
  /** Each live session's thread, from its first hook to its end. */
  const sessions = new Map<string, RoomThread>();

  function resultOf(
    request: HttpScriptExecution | SessionScriptExecution,
    limits: RoomLimits,
    came: ThreadRunCame,
    read: ReadOutcome,
  ): ScriptExecutionResult {
    if (came.came === 'result') return came.result;
    const durationMs = came.came === 'killed' ? came.durationMs : 0;
    return resultFor(host, request.executionId, read(outcomeOf(came), limits), durationMs);
  }

  function takenThread(): RoomThread {
    const kept = free;
    free = undefined;
    const thread = kept !== undefined && !kept.gone ? kept : startRoomThread(start, host);
    taken.add(thread);
    return thread;
  }

  function handedBack(thread: RoomThread): void {
    taken.delete(thread);
    if (thread.gone) return;
    if (free !== undefined && !free.gone) thread.end();
    else free = thread;
  }

  function threadOf(sessionId: string): RoomThread {
    let thread = sessions.get(sessionId);
    if (thread === undefined) {
      thread = startRoomThread(start, host);
      sessions.set(sessionId, thread);
    }
    return thread;
  }

  async function ranAlone(request: HttpScriptExecution, timeMs: number): Promise<ThreadRunCame> {
    const thread = takenThread();
    const came = await thread.run({ kind: 'one-shot', request }, timeMs);
    handedBack(thread);
    return came;
  }

  return {
    async oneShot(request) {
      const turnedAway = readAtTheDoor(request, host.limits);
      if (turnedAway !== undefined) return resultFor(host, request.executionId, turnedAway, 0);
      const limits = limitsOfRun(host.limits, request.timeoutMs);
      const came: ThreadRunCame = closed ? { came: 'gone' } : await ranAlone(request, limits.timeMs);
      return resultOf(request, limits, came, readRunOutcome);
    },
    async hook(request) {
      const limits = limitsOfRun(host.limits, request.timeoutMs);
      const came: ThreadRunCame = closed
        ? { came: 'gone' }
        : await threadOf(request.sessionId).run({ kind: 'hook', request }, limits.timeMs);
      return resultOf(request, limits, came, readSessionRunOutcome);
    },
    sessionEnded(sessionId) {
      const thread = sessions.get(sessionId);
      if (thread === undefined) return;
      sessions.delete(sessionId);
      thread.end();
    },
    close() {
      closed = true;
      free?.end();
      free = undefined;
      for (const thread of [...taken, ...sessions.values()]) thread.end();
      sessions.clear();
    },
  };
}
