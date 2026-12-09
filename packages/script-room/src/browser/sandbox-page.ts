/**
 * The frame's own end — what a host's sandboxed page runs, and all it
 * runs: the relay of its page's threads (`./thread-relay`) over workers
 * started from the text the host's build handed in (`./blob-workers`).
 * No script and no engine runs on this thread; it hashes for its
 * workers, which a browser gives no hashing of their own
 * (`./worker-digests`).
 *
 * The frame takes a message from its parent's window and from no other.
 * Any window that holds a reference to this frame can post into it — a
 * frame mounted beside it in the same page does — and the frame's origin
 * is opaque, so the sender's window is the check.
 *
 * It says that it listens once the relay hears, never before, so the
 * first thing its page says cannot be lost.
 */

import { blobWorkers } from './blob-workers';
import { FRAME_LISTENS, type ToFrame } from './frame-link';
import { relayThreads } from './thread-relay';

/** Serves the page that mounted this frame, its rooms' workers started from `workerText`. */
export function serveSandboxPage(workerText: string): void {
  const page = window.parent;
  relayThreads(
    {
      say: (message) => page.postMessage(message, '*'),
      hear(listener) {
        window.addEventListener('message', (event: MessageEvent<ToFrame>) => {
          if (event.source === page) listener(event.data);
        });
      },
    },
    blobWorkers(workerText),
  );
  page.postMessage(FRAME_LISTENS, '*');
}
