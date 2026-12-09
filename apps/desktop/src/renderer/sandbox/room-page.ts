/**
 * The script rooms' page — all that runs in the desktop app's hidden
 * sandboxed window: the relay of the main process's threads
 * (`@openheaders/script-room/browser/thread-relay`) over workers started
 * from the text the build handed in (`.../browser/blob-workers`). A
 * request's script runs in an engine on one of those workers; this
 * page's own thread runs no script and no engine. It starts a worker
 * for each thread the main process names, passes on what is said both
 * ways, and ends a worker when told — the one thing that stops a script
 * no deadline reaches.
 *
 * The page is top-level, so both directions ride `window.postMessage`
 * on its own window, where the sandbox preload
 * (`src/preload/sandbox.ts`) bridges to the main process. The page
 * takes a message from its own window alone, and of those only what a
 * page says to a frame: what it posted itself is heard here too.
 *
 * It says that it listens once the relay hears, never before, so the
 * first thing said to it cannot be lost.
 */

import roomWorkerText from 'virtual:room-worker-text';
import { blobWorkers } from '@openheaders/script-room/browser/blob-workers';
import { FRAME_LISTENS, saidToFrame } from '@openheaders/script-room/browser/frame-link';
import { relayThreads } from '@openheaders/script-room/browser/thread-relay';

relayThreads(
  {
    say: (message) => window.postMessage(message, '*'),
    hear(listener) {
      window.addEventListener('message', (event: MessageEvent<unknown>) => {
        if (event.source === window && saidToFrame(event.data)) listener(event.data);
      });
    },
  },
  blobWorkers(roomWorkerText),
);
window.postMessage(FRAME_LISTENS, '*');
