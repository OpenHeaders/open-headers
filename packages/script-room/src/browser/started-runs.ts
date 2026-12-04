/**
 * A room's worker, from the moment it is started — a worker is handed
 * nothing as it is made, so what a node host's thread is started with
 * (the limits every run on it is held to) is the first thing said to
 * it. From then on it serves its starter's runs as a thread on any host
 * does (`../threads/serve-runs`), but for one thing a worker here has
 * not: its rooms' digests are computed by the frame that started it
 * (`./worker-digests`).
 *
 * Nothing said to it before that is heard, and it is started once.
 */

import type { RoomLimits } from '../limits';
import { serveRuns } from '../threads/serve-runs';
import type { ToThread } from '../threads/thread-link';
import { type DigestAnswered, digestsByFrame, type FromRoomWorker } from './worker-digests';

/** What a room's worker is said: how it is started, then what any thread is said, and the digests it asked for. */
export type ToRoomWorker = { kind: 'start'; limits: RoomLimits } | ToThread | DigestAnswered;

/** A worker's starter as the worker holds it. */
export interface RoomWorkerLink {
  say(message: FromRoomWorker): void;
  hear(listener: (message: ToRoomWorker) => void): void;
}

/** Serves `starter`'s runs on this worker, once it was said the limits they are held to. */
export function serveRunsOnceStarted(starter: RoomWorkerLink): void {
  /** What the runs' side hears by, from the start on. */
  let heard: ((message: ToThread) => void) | undefined;
  const digests = digestsByFrame((asked) => starter.say(asked));

  starter.hear((message) => {
    if (message.kind === 'digested' || message.kind === 'not-digested') {
      digests.answered(message);
      return;
    }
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
      digests.digest,
    );
  });
}
