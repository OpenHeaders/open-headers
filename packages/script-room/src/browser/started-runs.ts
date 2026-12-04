/**
 * A room's worker, from the moment it is started — a worker is handed
 * nothing as it is made, so what a node host's thread is started with
 * (the limits every run on it is held to) is the first thing said to
 * it. From then on it serves its starter's runs as a thread on any host
 * does (`../threads/serve-runs`).
 *
 * Nothing said to it before that is heard, and it is started once.
 */

import type { RoomLimits } from '../limits';
import { serveRuns } from '../threads/serve-runs';
import type { FromThread, ToThread } from '../threads/thread-link';

/** What a room's worker is said: how it is started, then what any thread is said. */
export type ToRoomWorker = { kind: 'start'; limits: RoomLimits } | ToThread;

/** A worker's starter as the worker holds it. */
export interface RoomWorkerLink {
  say(message: FromThread): void;
  hear(listener: (message: ToRoomWorker) => void): void;
}

/** Serves `starter`'s runs on this worker, once it was said the limits they are held to. */
export function serveRunsOnceStarted(starter: RoomWorkerLink): void {
  /** What the runs' side hears by, from the start on. */
  let heard: ((message: ToThread) => void) | undefined;

  starter.hear((message) => {
    if (message.kind !== 'start') {
      heard?.(message);
      return;
    }
    if (heard !== undefined) return;
    serveRuns(
      {
        say: (said) => starter.say(said),
        hear(listener) {
          heard = listener;
        },
      },
      message.limits,
    );
  });
}
