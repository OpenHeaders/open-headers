/**
 * The desktop app's Safe runs in rooms — the rooms live in one hidden
 * sandboxed window, each on a worker of its own inside it
 * (`@openheaders/script-room`): a fresh engine for a send's script, one
 * engine for a live session's hooks. Which thread a run gets, and the
 * end behind its deadline, are decided here in the main process; the
 * window's page does as it is told.
 *
 * No window stands while no script runs: the first thread started makes
 * it, and it is closed once it held none for a while
 * (`./room-window-link`). A window that goes under a run is that run's
 * fault of the host's side, why told to the app's log, and the next
 * script makes a window afresh.
 *
 * How many runs have a thread at the same moment is a node host's
 * number: the starter is this process, whatever the threads are.
 */

import type { RoomAnswerer, RoomRuns } from '@openheaders/oracle-host-node/daemon';
import { frameThreads } from '@openheaders/script-room/browser/frame-threads';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { runsAtOnce } from '@openheaders/script-room/node/worker-threads';
import { threadedRuns } from '@openheaders/script-room/threaded-runs';
import { createLogger } from '../bootstrap/logger';
import { type RoomWindowOpener, roomWindowLink } from './room-window-link';

const logger = createLogger('script-rooms');

/** The Safe runs, every `oh.*` call of theirs answered by `answer`, in windows `openWindow` makes. */
export function safeRoomRuns(answer: RoomAnswerer, openWindow: RoomWindowOpener): RoomRuns {
  const link = roomWindowLink(openWindow);
  const runs = threadedRuns(
    { answer, limits: ROOM_LIMITS, noteFault: (detail) => logger.warn(detail) },
    frameThreads(link),
    runsAtOnce(),
  );
  return {
    oneShot: (request) => runs.oneShot(request),
    hook: (request) => runs.hook(request),
    sessionEnded: (sessionId) => runs.sessionEnded(sessionId),
    close() {
      runs.close();
      link.close();
    },
  };
}
