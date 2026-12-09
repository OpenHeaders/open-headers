/**
 * A room's thread on a node host — a worker thread, started with the
 * stack a room is pinned to there. This module and the thread's entry
 * (`./room-thread-entry`) are all of the unit that names Node; which
 * thread a run gets, and when a thread is ended under one, is said in
 * `../threads/`.
 *
 * The stack is the thread's own: the engine's stack is far smaller
 * (`../limits`), and what the engine's compiler and built-ins nest on
 * the HOST's stack to reach the engine's own end is several megabytes
 * of it. On a thread with this much every script that goes too deep
 * ends as the engine's own error; on a thread's default it is the
 * host's stack that runs out first.
 *
 * The thread's entry is the host's to hand in, built by the host's own
 * build from `./room-thread-entry`: a file where the host ships files,
 * its text where the host is one file and resolves none beside itself.
 * Nothing is fetched, and no file is written to be run.
 *
 * A thread that is up keeps its process up: a host lets its threads go
 * when it shuts down (`ThreadedRuns.close`).
 *
 * How many of a node host's runs have a thread at the same moment is
 * said here too ({@link runsAtOnce}). A one-shot script holds one
 * processor while it runs, so one for each the machine has, and a few
 * on a machine that has few, since a run that waits on its host holds
 * none. A live session's thread is held for the session's life, running
 * or not, so its number is about memory and not processors: measured, a
 * held session costs a host 15 MB, and 75 MB once its script filled its
 * room. {@link MOST_SESSIONS_AT_ONCE} of them are half a gigabyte as a
 * rule and under two and a half at the worst.
 */

import { availableParallelism } from 'node:os';
import { Worker, type WorkerOptions } from 'node:worker_threads';
import { faultDetail } from '../fault-detail';
import type { RoomLimits } from '../limits';
import type { FromThread, ThreadStarter } from '../threads/thread-link';
import type { RunsAtOnce } from '../threads/threaded-runs';

/** The stack of the thread a node host runs a room on, in megabytes. */
export const ROOM_THREAD_STACK_MB = 16;

/** The fewest one-shot runs a node host has on threads at the same moment, however few processors it has. */
export const LEAST_RUNS_AT_ONCE = 4;

/** The most live sessions a node host has on threads at the same moment. */
export const MOST_SESSIONS_AT_ONCE = 32;

/** How many of a node host's runs have a thread at the same moment (`../threads/threaded-runs`). */
export function runsAtOnce(): RunsAtOnce {
  return { oneShots: Math.max(LEAST_RUNS_AT_ONCE, availableParallelism()), sessions: MOST_SESSIONS_AT_ONCE };
}

/** The entry of a room's thread as its host built it: a file, or the text of one. */
export type RoomThreadEntry = { file: URL } | { text: string };

/** What a room's thread is started with. */
export interface RoomThreadStart {
  limits: RoomLimits;
}

/** A node host's threads, each started from `entry`. */
export function workerThreads(entry: RoomThreadEntry): ThreadStarter {
  return (limits, events) => {
    const start: RoomThreadStart = { limits };
    const options: WorkerOptions = { workerData: start, resourceLimits: { stackSizeMb: ROOM_THREAD_STACK_MB } };
    const worker =
      'file' in entry ? new Worker(entry.file, options) : new Worker(entry.text, { ...options, eval: true });

    worker.on('message', (message: FromThread) => events.said(message));
    worker.on('error', (fault) => events.ended(faultDetail(fault)));
    worker.on('exit', (code) => events.ended(`the room's thread ended (exit code ${code})`));

    return {
      say: (message) => worker.postMessage(message),
      end() {
        void worker.terminate();
      },
    };
  };
}
