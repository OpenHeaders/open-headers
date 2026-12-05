/**
 * A page's rooms in a browser — what crosses between a page and the
 * sandboxed frame its rooms' threads live in, and each end as the other
 * holds it.
 *
 * In a browser a room's thread is a worker, and only a sandboxed frame
 * may start one that compiles the engine. So the threads of a page's
 * rooms are workers INSIDE its sandboxed frame, and the frame's own
 * thread runs no script and no engine: it starts a worker, passes on
 * what is said to it and from it, and ends it (`./thread-relay`); a
 * digest its worker needs it computes itself (`./worker-digests`). A
 * script inside one long built-in holds its worker and nothing else, so
 * the frame still hears the page say "end".
 *
 * The page numbers its threads, and every message names one. What is
 * said to a thread and from it is what crosses on any host
 * (`../threads/thread-link`), carried as it is.
 *
 * The frame is no wall either: the wall a script is behind is the
 * engine, on the worker. What stands between the page and the frame is
 * the browser's own: the frame takes a message from its page's window
 * alone (`./sandbox-page`), and the page from its frame's.
 */

import type { RoomLimits } from '../limits';
import type { FromThread, ToThread } from '../threads/thread-link';

/** What a page says to its frame, each about the thread it numbered `thread`. */
export type ToFrame =
  /** Start it, every run on it held to `limits`. */
  | { thread: number; kind: 'start'; limits: RoomLimits }
  | { thread: number; kind: 'say'; message: ToThread }
  /** End it wherever it is. Nothing more is heard of it. */
  | { thread: number; kind: 'end' };

/** What a frame says to its page, each about the thread the page numbered `thread`. */
export type FromFrame =
  | { thread: number; kind: 'said'; message: FromThread }
  /** It ended by itself, or could not be started. `detail` is the host's own sentence about it. */
  | { thread: number; kind: 'ended'; detail: string };

/** A frame as its page holds it. */
export interface FrameLink {
  say(message: ToFrame): void;
  hear(listener: (message: FromFrame) => void): void;
}

/** A page as its frame holds it. */
export interface PageLink {
  say(message: FromFrame): void;
  hear(listener: (message: ToFrame) => void): void;
}

/** What a frame says once, when it hears its page: nothing said to it before is heard. */
export const FRAME_LISTENS = { kind: 'listening' } as const;

/** Whether what a page heard from its frame is the frame saying it listens. */
export function frameListens(heard: unknown): boolean {
  return typeof heard === 'object' && heard !== null && 'kind' in heard && heard.kind === FRAME_LISTENS.kind;
}

/**
 * Whether what a page heard from its frame is something a frame says of
 * a thread. A page hands on nothing else: what a window posts is of no
 * known shape until it is read.
 */
export function saidOfThread(heard: unknown): heard is FromFrame {
  if (typeof heard !== 'object' || heard === null || !('thread' in heard) || !('kind' in heard)) return false;
  if (typeof heard.thread !== 'number') return false;
  if (heard.kind === 'ended') return 'detail' in heard && typeof heard.detail === 'string';
  return heard.kind === 'said' && 'message' in heard && typeof heard.message === 'object' && heard.message !== null;
}

/**
 * Whether what a frame heard is something a page says to it of a
 * thread. A frame whose page posts on the frame's own window hears what
 * it said itself as well, and takes nothing else.
 */
export function saidToFrame(heard: unknown): heard is ToFrame {
  if (typeof heard !== 'object' || heard === null || !('thread' in heard) || !('kind' in heard)) return false;
  if (typeof heard.thread !== 'number') return false;
  if (heard.kind === 'end') return true;
  if (heard.kind === 'start') return 'limits' in heard && typeof heard.limits === 'object' && heard.limits !== null;
  return heard.kind === 'say' && 'message' in heard && typeof heard.message === 'object' && heard.message !== null;
}
