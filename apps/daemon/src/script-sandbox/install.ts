/**
 * A server's script room — composition root.
 *
 * A server run from Node runs a script in the engine's room
 * (`@openheaders/script-room`): a fresh engine for a send's script, one
 * engine for a live session's hooks, each on a worker thread of its
 * own, with text alone across the room's wall and the limits this
 * process owns. The server's own thread runs no script: it hands a run
 * over and answers its `oh.*` calls, behind the ledger
 * (`createRoomScriptRuns`).
 *
 * Safe is the one mode a server has. It is registered in the one
 * registry every gate asks (`setHostScriptCapabilities`), so a send
 * another host asks for, a suite and a workflow step find the same
 * room, and no other host is told anything.
 *
 * The threads are started from the entry this server's build made for
 * them (`./room-thread-entry`): a file beside a server run from Node,
 * a text inside the single-file build. A server that has none — a run
 * from sources, a broken install, a binary packed without it —
 * registers NO room: its scripts stay off and its log says so. Never
 * half a room.
 *
 * No thread is started here: the first script starts the first.
 */

import { hostLogger as logger } from '@openheaders/core/logger';
import {
  createRoomScriptRuns,
  handleScriptHostRequest,
  setHostScriptCapabilities,
} from '@openheaders/oracle-host-node/daemon';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { type RoomThreadEntry, runsAtOnce, workerThreads } from '@openheaders/script-room/node/worker-threads';
import { threadedRuns } from '@openheaders/script-room/threaded-runs';
import { locateRoomThread } from './room-thread-entry';

const SCOPE = 'script-runtime';

export interface ScriptRuntimeHandle {
  /** Clears the registration and ends every thread. */
  dispose(): void;
}

export function installScriptRuntime(
  roomThread: RoomThreadEntry | null = locateRoomThread(),
): ScriptRuntimeHandle | null {
  if (roomThread === null) {
    logger.info(SCOPE, 'no script room in this build — scripts stay off');
    return null;
  }
  const atOnce = runsAtOnce();
  const scripts = createRoomScriptRuns({
    openRuns: (answer) =>
      threadedRuns(
        { answer, limits: ROOM_LIMITS, noteFault: (detail) => logger.warn(SCOPE, detail) },
        workerThreads(roomThread),
        atOnce,
      ),
    handleHostRequest: handleScriptHostRequest,
  });
  setHostScriptCapabilities({
    safe: {
      mode: 'safe',
      runScript: (opts) => scripts.runScript(opts),
      endSession: (sessionId) => scripts.endSession(sessionId),
    },
  });
  logger.info(
    SCOPE,
    `scripts run in rooms, Safe only — ${atOnce.oneShots} at the same moment at the most, and those of ${atOnce.sessions} live sessions`,
  );
  return {
    dispose(): void {
      setHostScriptCapabilities(null);
      scripts.dispose();
    },
  };
}
