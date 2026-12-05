/**
 * The window the desktop app's script rooms live in, as the main
 * process holds it — the room unit's link to a frame
 * (`@openheaders/script-room/browser/frame-link`) over one hidden
 * window, which this module knows by a few functions and never by name
 * (`./sandbox-window` makes the real one).
 *
 * The link knows the threads it was asked to start, and one window's
 * life by them:
 *
 *   • the window is made at the first thread started. What is said
 *     meanwhile is delivered in order once the window's page says it
 *     listens;
 *   • from the window it takes the page's one word that it listens and
 *     what a frame says of a thread it holds. Anything else that comes
 *     up is a stranger's, and reaches nothing;
 *   • a window that goes takes its threads with it: each is told as
 *     ended, in the sentence of the way it went, so a run reads a fault
 *     of the host's side and waits for nothing. A page that loaded and
 *     says nothing within {@link ROOM_PAGE_GRACE_MS} is not the rooms'
 *     page, and goes the same way. The next thread started makes a
 *     window afresh;
 *   • a window that holds no thread for {@link ROOM_WINDOW_IDLE_MS} is
 *     closed.
 *
 * What is said of a thread the link does not hold reaches no window.
 */

import {
  type FrameLink,
  type FromFrame,
  frameListens,
  saidOfThread,
  type ToFrame,
} from '@openheaders/script-room/browser/frame-link';

/** How long a window that holds no thread is kept before it is closed. */
export const ROOM_WINDOW_IDLE_MS = 30_000;

/** How long a page that loaded may stay silent before it is not the rooms' page. */
export const ROOM_PAGE_GRACE_MS = 2_000;

/** A way a window goes. */
export type RoomWindowWent =
  | { way: 'closed' }
  | { way: 'process-gone'; reason: string }
  | { way: 'load-failed'; code: number; description: string }
  | { way: 'silent' };

/** What a thread is told of the window it lived in, by the way the window went. */
export function wentSentence(went: RoomWindowWent): string {
  switch (went.way) {
    case 'closed':
      return "the script rooms' window was closed";
    case 'process-gone':
      return `the script rooms' window lost its process (${went.reason})`;
    case 'load-failed':
      return `the script rooms' page failed to load (${went.code}: ${went.description})`;
    case 'silent':
      return "the script rooms' page loaded without saying it listens";
  }
}

/** What a window tells its link. */
export interface RoomWindowEvents {
  /** Something came up from the window's page. It is of no known shape until it is read. */
  heard(message: unknown): void;
  /** The window's page finished loading. */
  loaded(): void;
  /** The window went, by any way but the link's own `close`. */
  went(went: Exclude<RoomWindowWent, { way: 'silent' }>): void;
}

/** A window as its link holds it. */
export interface RoomWindow {
  /** Says one thing down to the window's page. */
  post(message: ToFrame): void;
  /** Closes the window wherever it is. */
  close(): void;
}

/** Makes one window. A throw is a window that could not be made, and is the starter's to read. */
export type RoomWindowOpener = (events: RoomWindowEvents) => RoomWindow;

export interface RoomWindowLink extends FrameLink {
  /** Closes the window now. A thread still held is told as ended. */
  close(): void;
}

/** What the link keeps of a window's page. */
interface RoomPage {
  /** Whether the page said it listens. */
  listens: boolean;
  /** What was said before it did, in order. */
  waiting: ToFrame[];
  /** The end of a loaded page's time to say so. */
  grace: ReturnType<typeof setTimeout> | undefined;
}

/** The window the link holds. */
interface HeldWindow {
  window: RoomWindow;
  page: RoomPage;
}

/** The main process's link to the window its rooms' threads live in, each window made by `open`. */
export function roomWindowLink(open: RoomWindowOpener): RoomWindowLink {
  let heard: (message: FromFrame) => void = () => {};
  let live: HeldWindow | undefined;
  /** The threads the link was asked to start and has not heard the end of. */
  const held = new Set<number>();
  let idle: ReturnType<typeof setTimeout> | undefined;

  function gone(went: RoomWindowWent): void {
    const leaving = live;
    if (leaving === undefined) return;
    live = undefined;
    clearTimeout(leaving.page.grace);
    clearTimeout(idle);
    leaving.window.close();
    const ended = [...held];
    held.clear();
    const detail = wentSentence(went);
    for (const thread of ended) heard({ thread, kind: 'ended', detail });
  }

  function letGo(thread: number): void {
    held.delete(thread);
    if (held.size === 0) idle = setTimeout(() => gone({ way: 'closed' }), ROOM_WINDOW_IDLE_MS);
  }

  function heardFrom(from: HeldWindow, message: unknown): void {
    const { page } = from;
    if (frameListens(message)) {
      if (page.listens) return;
      page.listens = true;
      clearTimeout(page.grace);
      for (const waited of page.waiting.splice(0)) from.window.post(waited);
      return;
    }
    if (!saidOfThread(message) || !held.has(message.thread)) return;
    if (message.kind === 'ended') letGo(message.thread);
    heard(message);
  }

  function opened(): HeldWindow {
    const page: RoomPage = { listens: false, waiting: [], grace: undefined };
    // A window the link let go of may still speak: only the held one is heard.
    const isHeld = (): boolean => live?.page === page;
    const made = open({
      heard(message) {
        if (live?.page === page) heardFrom(live, message);
      },
      loaded() {
        if (!isHeld() || page.listens || page.grace !== undefined) return;
        page.grace = setTimeout(() => gone({ way: 'silent' }), ROOM_PAGE_GRACE_MS);
      },
      went(went) {
        if (isHeld()) gone(went);
      },
    });
    return { window: made, page };
  }

  function deliver(to: HeldWindow, message: ToFrame): void {
    if (to.page.listens) to.window.post(message);
    else to.page.waiting.push(message);
  }

  return {
    say(message) {
      if (message.kind === 'start') {
        clearTimeout(idle);
        live ??= opened();
        held.add(message.thread);
        deliver(live, message);
        return;
      }
      if (live === undefined || !held.has(message.thread)) return;
      deliver(live, message);
      if (message.kind === 'end') letGo(message.thread);
    },
    hear(listener) {
      heard = listener;
    },
    close() {
      gone({ way: 'closed' });
    },
  };
}
