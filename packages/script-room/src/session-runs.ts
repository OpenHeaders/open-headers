/**
 * A live session's hooks, each in that session's room — a WebSocket,
 * MQTT or gRPC session keeps ONE engine for all of its hooks, since
 * what they share (`oh.session`, the hooks compiled once) lives in it.
 * The room is opened and made ready at the session's first hook
 * (`./ready-room`), is let go of when the host says the session ended,
 * and is never handed to another session.
 *
 * A hook takes its turn in the room: the one before it runs to its end
 * first, a wait on its host included. At its turn the host's facts
 * about it are stated — its own id, on every call it makes; the session
 * it is a hook of, as the host named it and never as a call's text
 * does; its own time, within the host's limit.
 *
 * No second room is opened for a session. A hook that was stopped
 * spends the room: it hands back what it made before the stop, and
 * every hook of that session after it fails and says why
 * (`readSessionRunOutcome`): a fresh engine would hand the hooks an
 * emptied `oh.session` without a word. So does a hook the
 * session's end cut short. A session whose room could not be made is
 * answered that for every hook. The session a host starts under an id
 * it ended before is a new one, with a room of its own.
 */

import type { ScriptExecutionResult, SessionScriptExecution } from '@openheaders/core/scripts';
import { limitsOfRun } from './limits';
import { neverBegan, type OpenedRoom, openReadyRoom, type RunCame } from './ready-room';
import { type RunHost, resultFor } from './run-host';
import { readSessionRunOutcome } from './run-result';

export type { RunHost } from './run-host';

export interface SessionRuns {
  /** Runs one hook of a live session in that session's room, in its turn. Never rejects: whatever happened is a result. */
  run(request: SessionScriptExecution): Promise<ScriptExecutionResult>;
  /** The session ended: its room is let go of. A session that ran no hook has none. */
  end(sessionId: string): void;
}

/** The rooms of a host's live sessions, a room each. */
export function sessionRuns(host: RunHost): SessionRuns {
  /** Each live session's room, from its first hook to its end. */
  const rooms = new Map<string, Promise<OpenedRoom>>();

  function roomOf(sessionId: string): Promise<OpenedRoom> {
    let room = rooms.get(sessionId);
    if (room === undefined) {
      room = openReadyRoom(host.limits, host.answer, host.digest);
      rooms.set(sessionId, room);
    }
    return room;
  }

  return {
    async run(request) {
      const { executionId, timeoutMs, sessionId, ...run } = request;
      const limits = limitsOfRun(host.limits, timeoutMs);
      const opened = await roomOf(sessionId);
      const came: RunCame = opened.ready
        ? await opened.room.run(run, { executionId, sessionId }, limits.timeMs)
        : neverBegan(opened.outcome);
      return resultFor(host, executionId, readSessionRunOutcome(came.outcome, limits, came.kept), came.durationMs);
    },
    end(sessionId) {
      const room = rooms.get(sessionId);
      if (room === undefined) return;
      rooms.delete(sessionId);
      void room.then((opened) => {
        if (opened.ready) opened.room.close();
      });
    },
  };
}
