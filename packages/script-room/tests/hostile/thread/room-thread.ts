/**
 * Worker threads with a stack of a chosen size, and rooms on them — how
 * a deep case runs a text where a node host is pinned to run a room (a
 * thread with a large stack) and where it must not (a small one).
 *
 * A thread takes no part in the test runner's transform, so its entry
 * (`./room-thread-entry`, with the unit's sources behind it) is bundled
 * here, once, into one file a thread can load.
 */

import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import { build } from 'esbuild';
import type { RoomOutcome } from '../../../src/engine/room';
import type { RoomLimits } from '../../../src/limits';
import type { ThreadRun } from './room-thread-entry';

export interface RoomThread {
  /** One text, run in a fresh room on this thread. Rejects when the thread died of it. */
  ran(text: string, narrowing?: Partial<RoomLimits>): Promise<RoomOutcome>;
}

export interface RoomThreads {
  /** A new thread whose stack is `stackSizeMb`. */
  start(stackSizeMb: number): RoomThread;
  /** Ends every thread started here and removes the bundled entry. */
  end(): Promise<void>;
}

export async function bundleRoomThreads(): Promise<RoomThreads> {
  const folder = await mkdtemp(join(tmpdir(), 'script-room-thread-'));
  const bundled = join(folder, 'entry.mjs');
  await build({
    entryPoints: [fileURLToPath(new URL('./room-thread-entry.ts', import.meta.url))],
    outfile: bundled,
    bundle: true,
    platform: 'node',
    format: 'esm',
    logLevel: 'silent',
  });
  const started: Worker[] = [];

  return {
    start(stackSizeMb) {
      const worker = new Worker(bundled, { resourceLimits: { stackSizeMb } });
      started.push(worker);
      return {
        async ran(text, narrowing = {}) {
          const run: ThreadRun = { text, narrowing };
          worker.postMessage(run);
          const answered: RoomOutcome[] = await once(worker, 'message');
          return answered[0];
        },
      };
    },
    async end() {
      await Promise.all(started.map((worker) => worker.terminate()));
      await rm(folder, { recursive: true, force: true });
    },
  };
}
