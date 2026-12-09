/**
 * A room's thread in a browser — a worker, started inside a sandboxed
 * frame from the text of its entry (`./room-worker-entry`, as the host's
 * build bundled it). The frame's origin is opaque, so no file of the
 * host's can be a worker's address there: the text is handed in with the
 * frame's own script, and a worker is started from a blob of it.
 * Nothing is fetched. This module, the worker's entry and the frame's
 * own end (`./sandbox-page`) are all of the unit that names a browser.
 *
 * A browser gives a worker no stack of a chosen size. A script that
 * goes too deep there runs the worker's own stack out before the
 * engine's, and the room reads that as the stop it is (`../engine/room`).
 *
 * A browser gives such a worker no hashing either. A digest one of its
 * rooms needs is asked of this frame's page, which computes it and
 * answers the worker (`./worker-digests`): that ask is not handed on to
 * the worker's starter.
 *
 * A worker that threw is ended here: nothing of it is trusted after
 * that, and a browser ends none by itself.
 */

import type { ThreadStarter } from '../threads/thread-link';
import type { ToRoomWorker } from './started-runs';
import { type FromRoomWorker, heardFromWorker } from './worker-digests';

/** A frame's threads, each a worker started from `text`. */
export function blobWorkers(text: string): ThreadStarter {
  /** The one address every worker of this frame is started from, made at the first. */
  let address: string | undefined;

  return (limits, events) => {
    address ??= URL.createObjectURL(new Blob([text], { type: 'text/javascript' }));
    const worker = new Worker(address);
    const say = (message: ToRoomWorker): void => worker.postMessage(message);

    worker.addEventListener('message', (event: MessageEvent<FromRoomWorker>) =>
      heardFromWorker(event.data, say, events.said),
    );
    worker.addEventListener('error', (event) => {
      worker.terminate();
      events.ended(`the room's worker failed: ${event.message || 'the browser gave no reason'}`);
    });
    say({ kind: 'start', limits });

    return {
      say,
      end() {
        worker.terminate();
      },
    };
  };
}
