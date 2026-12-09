/**
 * The service worker's runs in rooms — the rooms themselves are the
 * offscreen document's (`@/offscreen/offscreen`): the SW can mount no
 * frame. So a run is asked of that document over a runtime message and
 * its result waited for; nothing of a room is here.
 *
 * A room rejects no run, and neither does this: a run the document
 * could not be asked, or answered with something that is no result, is
 * a run no room took (`@openheaders/script-room/no-room`) — the rooms'
 * own sentence for a fault of the host's side in the result, and why
 * told to the host.
 *
 * The SW runs the HTTP pair alone. A live session's hooks run on the
 * page that holds the session, whose rooms live as long as the session
 * does; this document closes when it is idle, and a session's room
 * would go with it. A hook handed here is not run, and reads the same
 * sentence.
 */

import type { RoomRuns } from '@openheaders/oracle/live/script-host/room-runs';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { ranInNoRoom } from '@openheaders/script-room/no-room';
import { isRunResult, type RunInRoomMessage } from '@/shared/script-rooms-wire';

export interface OffscreenRoomRunsDeps {
  /** Asks the offscreen document one thing, the document opened for it. Rejects when it could not be asked. */
  askDocument(message: RunInRoomMessage): Promise<unknown>;
  /** Takes the SW's own sentence about a fault on its side of a room's wall, for its log. */
  noteFault(detail: string): void;
  /** Closes the document, and every room with it. */
  closeDocument(): void;
}

export function offscreenRoomRuns(deps: OffscreenRoomRunsDeps): RoomRuns {
  const host = { limits: ROOM_LIMITS, noteFault: deps.noteFault };

  return {
    async oneShot(request) {
      let answer: unknown;
      try {
        answer = await deps.askDocument({ target: 'offscreen', type: 'script.run', request });
      } catch (fault) {
        const why = fault instanceof Error ? fault.message : String(fault);
        return ranInNoRoom(
          host,
          request.executionId,
          `the offscreen document could not be asked to run a script: ${why}`,
        );
      }
      if (isRunResult(answer)) return answer;
      return ranInNoRoom(host, request.executionId, 'the offscreen document answered a run with no result');
    },
    async hook(request) {
      return ranInNoRoom(
        host,
        request.executionId,
        `a hook of live session ${request.sessionId} was handed to the service worker, which runs none`,
      );
    },
    sessionEnded() {},
    close() {
      deps.closeDocument();
    },
  };
}
