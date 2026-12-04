/**
 * The entry of a room's thread on a node host — what a host's build
 * bundles, with everything behind it, into the one file or text its
 * threads are started from (`./worker-threads`). The engine, the
 * runner's text and the unit's run modules are in that bundle and
 * nowhere on the host's own thread.
 *
 * It serves its starter's runs (`../threads/serve-runs`) and does
 * nothing else. How large this thread's stack is, is its starter's
 * word; nothing here knows it.
 */

import { parentPort, workerData } from 'node:worker_threads';
import { serveRuns } from '../threads/serve-runs';
import type { ToThread } from '../threads/thread-link';
import type { RoomThreadStart } from './worker-threads';

if (parentPort === null) throw new Error("a room's thread is started as a worker");
const starter = parentPort;
const start: RoomThreadStart = workerData;

serveRuns(
  {
    say: (message) => starter.postMessage(message),
    hear(listener) {
      starter.on('message', (message: ToThread) => listener(message));
    },
  },
  start.limits,
);
