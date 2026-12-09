/**
 * A page's side of its rooms' threads — a starter (`../threads/thread-link`)
 * whose threads are workers inside the page's sandboxed frame
 * (`./frame-link`). Which thread a run gets, and when a thread is ended
 * under one, is said in `../threads/`, on the page: the frame does as it
 * is told.
 *
 * A thread is numbered here and known to the frame by that number. One
 * the page ended is heard no more, whatever the frame still says of it.
 *
 * The frame itself is the page's to mount, and to wait for
 * (`frameListens`): nothing here knows a document.
 *
 * How many of a page's runs have a thread at the same moment is said
 * here too ({@link runsAtOnce}). A one-shot script holds one processor
 * while it runs, so one for each the machine has, and a few on a
 * machine that has few. A live session's worker is held for the
 * session's life: measured, a worker with a ready room costs its frame's
 * process 9 MB, so {@link MOST_SESSIONS_AT_ONCE} of them are under a
 * third of a gigabyte before a script fills its room.
 */

import type { ThreadEvents, ThreadStarter } from '../threads/thread-link';
import type { RunsAtOnce } from '../threads/threaded-runs';
import type { FrameLink } from './frame-link';

/** The fewest one-shot runs a page has on threads at the same moment, however few processors the machine has. */
export const LEAST_RUNS_AT_ONCE = 4;

/** The most live sessions a page has on threads at the same moment. */
export const MOST_SESSIONS_AT_ONCE = 32;

/** How many of a page's runs have a thread at the same moment (`../threads/threaded-runs`). */
export function runsAtOnce(): RunsAtOnce {
  return {
    oneShots: Math.max(LEAST_RUNS_AT_ONCE, navigator.hardwareConcurrency),
    sessions: MOST_SESSIONS_AT_ONCE,
  };
}

/** A page's threads, each a worker inside `frame`. */
export function frameThreads(frame: FrameLink): ThreadStarter {
  /** What each thread the page still holds is heard by. */
  const held = new Map<number, ThreadEvents>();
  let started = 0;

  frame.hear((message) => {
    const events = held.get(message.thread);
    if (events === undefined) return;
    if (message.kind === 'said') {
      events.said(message.message);
      return;
    }
    held.delete(message.thread);
    events.ended(message.detail);
  });

  return (limits, events) => {
    started += 1;
    const thread = started;
    held.set(thread, events);
    frame.say({ thread, kind: 'start', limits });
    return {
      say(message) {
        if (held.has(thread)) frame.say({ thread, kind: 'say', message });
      },
      end() {
        if (held.delete(thread)) frame.say({ thread, kind: 'end' });
      },
    };
  };
}
