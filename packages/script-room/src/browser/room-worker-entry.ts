/**
 * The entry of a room's worker in a browser — what a host's build
 * bundles, with everything behind it, into the one text its workers are
 * started from (`./blob-workers`). The engine, the runner's text and the
 * unit's run modules are in that bundle, and on no page's own thread.
 *
 * It serves its starter's runs once it is started (`./started-runs`)
 * and does nothing else.
 */

import { serveRunsOnceStarted, type ToRoomWorker } from './started-runs';

serveRunsOnceStarted({
  say: (message) => postMessage(message),
  hear(listener) {
    addEventListener('message', (event: MessageEvent<ToRoomWorker>) => listener(event.data));
  },
});
