/**
 * The served tab's runs in rooms — the rooms live in a hidden sandboxed
 * frame of the tab's page, each on a worker of its own inside it
 * (`@openheaders/script-room`): a fresh engine for a send's script, one
 * engine for a live session's hooks. Which thread a run gets, and the
 * end behind its deadline, are decided here on the tab's page; the
 * frame does as it is told.
 *
 * Nothing is mounted, and nothing of the frame is loaded, for a tab
 * that runs no script. The frame's document carries the engine and is
 * a chunk of the tab's own: it is asked for at the first script, the
 * frame mounted from it then, and kept for the tab's life.
 *
 * A room rejects no run, and neither does this. A document that did not
 * arrive (a tab between two builds of its server, say) is a run no room
 * took (`@openheaders/script-room/no-room`): the rooms' own sentence for
 * a fault of the host's side in the result, why told to the tab's log,
 * and the next script asks for the document again.
 */

import { hostLogger as logger } from '@openheaders/core/logger';
import type { ScriptExecutionResult } from '@openheaders/core/scripts';
import type { RoomAnswerer, RoomRuns } from '@openheaders/oracle/live/script-host/room-runs';
import { roomFrameLink } from '@openheaders/oracle-host-browser/live/room-frame-link';
import { frameThreads, runsAtOnce } from '@openheaders/script-room/browser/frame-threads';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { ranInNoRoom } from '@openheaders/script-room/no-room';
import { threadedRuns } from '@openheaders/script-room/threaded-runs';

const SCOPE = 'script-runtime';

export interface TabRoomRunsDeps {
  /** Answers every `oh.*` call of the runs. */
  answer: RoomAnswerer;
  /** Fetches the sandbox document the frame is mounted from. Asked at the first script, and again after it failed. */
  loadDocument(): Promise<string>;
}

export function tabRoomRuns(deps: TabRoomRunsDeps): RoomRuns {
  const host = { limits: ROOM_LIMITS, noteFault: (detail: string) => logger.warn(SCOPE, detail) };
  /** The runs over the mounted frame, from the first script on. */
  let opening: Promise<RoomRuns> | null = null;

  function open(): Promise<RoomRuns> {
    if (opening === null) {
      const mine = deps
        .loadDocument()
        .then((srcdoc) =>
          threadedRuns({ ...host, answer: deps.answer }, frameThreads(roomFrameLink({ srcdoc })), runsAtOnce()),
        );
      mine.catch(() => {
        if (opening === mine) opening = null;
      });
      opening = mine;
    }
    return opening;
  }

  /** Hands a run to the opened rooms, or answers it as a run no room took. */
  async function inRooms(
    executionId: string,
    run: (runs: RoomRuns) => Promise<ScriptExecutionResult>,
  ): Promise<ScriptExecutionResult> {
    let runs: RoomRuns;
    try {
      runs = await open();
    } catch (fault) {
      const why = fault instanceof Error ? fault.message : String(fault);
      return ranInNoRoom(host, executionId, `the script sandbox document could not be loaded: ${why}`);
    }
    return run(runs);
  }

  return {
    oneShot: (request) => inRooms(request.executionId, (runs) => runs.oneShot(request)),
    hook: (request) => inRooms(request.executionId, (runs) => runs.hook(request)),
    // A session that ran no hook opened nothing; one whose hook still waits for the document is ended after it.
    sessionEnded(sessionId) {
      opening?.then(
        (runs) => runs.sessionEnded(sessionId),
        () => {},
      );
    },
    close() {
      opening?.then(
        (runs) => runs.close(),
        () => {},
      );
    },
  };
}
