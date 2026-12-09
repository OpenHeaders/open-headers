/**
 * The main process's link to the window its script rooms live in, over
 * windows a case holds by hand: when a window is made, the order of
 * what is said to it, whose word is taken from it, what its threads are
 * told when it goes, and when it is closed for holding none.
 */

import { FRAME_LISTENS, type FromFrame, type ToFrame } from '@openheaders/script-room/browser/frame-link';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ROOM_PAGE_GRACE_MS,
  ROOM_WINDOW_IDLE_MS,
  type RoomWindowEvents,
  type RoomWindowLink,
  type RoomWindowWent,
  roomWindowLink,
  wentSentence,
} from '@/main/script-sandbox/room-window-link';

/** A window a case holds: what was posted to it, whether it was closed, and the case speaking for it. */
interface HandWindow {
  events: RoomWindowEvents;
  posted: ToFrame[];
  closed: boolean;
}

interface Rig {
  link: RoomWindowLink;
  /** Every window made, in order. */
  windows: HandWindow[];
  /** Everything the link handed on, in order. */
  heard: FromFrame[];
}

function rig(): Rig {
  const windows: HandWindow[] = [];
  const heard: FromFrame[] = [];
  const link = roomWindowLink((events) => {
    const made: HandWindow = { events, posted: [], closed: false };
    windows.push(made);
    return {
      post: (message) => made.posted.push(message),
      close() {
        made.closed = true;
      },
    };
  });
  link.hear((message) => heard.push(message));
  return { link, windows, heard };
}

const start = (thread: number): ToFrame => ({ thread, kind: 'start', limits: ROOM_LIMITS });
const say = (thread: number): ToFrame => ({ thread, kind: 'say', message: { kind: 'no-answer', call: 1 } });
const end = (thread: number): ToFrame => ({ thread, kind: 'end' });
const ready = (thread: number): FromFrame => ({ thread, kind: 'said', message: { kind: 'ready' } });
const ended = (thread: number, detail: string): FromFrame => ({ thread, kind: 'ended', detail });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('when a window is made', () => {
  it('is at the first thread started, and not before', () => {
    const { link, windows } = rig();
    expect(windows).toHaveLength(0);

    link.say(start(1));
    expect(windows).toHaveLength(1);
  });

  it('is not for something said of a thread that was never started', () => {
    const { link, windows } = rig();
    link.say(say(4));
    link.say(end(4));
    expect(windows).toHaveLength(0);
  });

  it('is once for every thread started while it stands', () => {
    const { link, windows } = rig();
    link.say(start(1));
    link.say(start(2));
    expect(windows).toHaveLength(1);
  });

  it('that could not be made is a throw of the start, and the next start tries again', () => {
    let tries = 0;
    const link = roomWindowLink(() => {
      tries += 1;
      throw new Error('no window today');
    });
    expect(() => link.say(start(1))).toThrow('no window today');
    expect(() => link.say(start(2))).toThrow('no window today');
    expect(tries).toBe(2);
  });
});

describe('what is said to the window', () => {
  it('waits until the page says it listens, then arrives in the order it was said', () => {
    const { link, windows } = rig();
    link.say(start(1));
    link.say(say(1));
    link.say(start(2));
    expect(windows[0].posted).toEqual([]);

    windows[0].events.heard(FRAME_LISTENS);
    expect(windows[0].posted).toEqual([start(1), say(1), start(2)]);
  });

  it('arrives at once from then on', () => {
    const { link, windows } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);

    link.say(say(1));
    expect(windows[0].posted).toEqual([start(1), say(1)]);
  });

  it('is delivered once, though the page says twice that it listens', () => {
    const { link, windows } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);
    windows[0].events.heard(FRAME_LISTENS);
    expect(windows[0].posted).toEqual([start(1)]);
  });

  it('reaches nothing once its thread was ended', () => {
    const { link, windows } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);
    link.say(end(1));
    link.say(say(1));
    link.say(end(1));
    expect(windows[0].posted).toEqual([start(1), end(1)]);
  });
});

describe('what is taken from the window', () => {
  it('is what a frame says of a thread the link holds', () => {
    const { link, windows, heard } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);

    windows[0].events.heard(ready(1));
    expect(heard).toEqual([ready(1)]);
  });

  it.each<[string, unknown]>([
    ['nothing', null],
    ['a text', 'ready'],
    ['what a page says to a frame', { thread: 1, kind: 'start', limits: ROOM_LIMITS }],
    ['a saying with no message', { thread: 1, kind: 'said' }],
    ["another room's message", { type: 'script.result', executionId: 'exec-1' }],
    ['a word of a thread the link never started', ready(9)],
  ])('is not %s', (_what, stranger) => {
    const { link, windows, heard } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);

    windows[0].events.heard(stranger);
    expect(heard).toEqual([]);
  });

  it('is the end of a thread once: nothing of that thread is heard or said after', () => {
    const { link, windows, heard } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);

    windows[0].events.heard(ended(1, "the room's worker failed: out of memory"));
    windows[0].events.heard(ended(1, "the room's worker failed: out of memory"));
    windows[0].events.heard(ready(1));
    link.say(say(1));
    expect(heard).toEqual([ended(1, "the room's worker failed: out of memory")]);
    expect(windows[0].posted).toEqual([start(1)]);
  });
});

describe('a window that goes', () => {
  const ways: Array<[string, Exclude<RoomWindowWent, { way: 'silent' }>, string]> = [
    ['is closed', { way: 'closed' }, "the script rooms' window was closed"],
    [
      'loses its process',
      { way: 'process-gone', reason: 'crashed' },
      "the script rooms' window lost its process (crashed)",
    ],
    [
      'fails to load its page',
      { way: 'load-failed', code: -6, description: 'ERR_FILE_NOT_FOUND' },
      "the script rooms' page failed to load (-6: ERR_FILE_NOT_FOUND)",
    ],
  ];

  it.each(ways)('when it %s, tells every thread it holds as ended, in that way’s sentence', (_what, went, sentence) => {
    const { link, windows, heard } = rig();
    link.say(start(1));
    link.say(start(2));
    link.say(start(3));
    windows[0].events.heard(FRAME_LISTENS);
    link.say(end(2));

    windows[0].events.went(went);
    expect(wentSentence(went)).toBe(sentence);
    expect(heard).toEqual([ended(1, sentence), ended(3, sentence)]);
    expect(windows[0].closed).toBe(true);
  });

  it('is told to threads still waiting for the page to listen', () => {
    const { link, windows, heard } = rig();
    link.say(start(1));

    windows[0].events.went({ way: 'load-failed', code: -6, description: 'ERR_FILE_NOT_FOUND' });
    expect(heard).toEqual([ended(1, "the script rooms' page failed to load (-6: ERR_FILE_NOT_FOUND)")]);
    expect(windows[0].posted).toEqual([]);
  });

  it('is heard no more, and the next thread started makes a window afresh', () => {
    const { link, windows, heard } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);
    windows[0].events.went({ way: 'process-gone', reason: 'killed' });
    heard.length = 0;

    link.say(start(2));
    expect(windows).toHaveLength(2);
    windows[0].events.heard(ready(2));
    windows[0].events.went({ way: 'closed' });
    expect(heard).toEqual([]);

    windows[1].events.heard(FRAME_LISTENS);
    windows[1].events.heard(ready(2));
    expect(windows[1].posted).toEqual([start(2)]);
    expect(heard).toEqual([ready(2)]);
  });
});

describe('a page that loaded and says nothing', () => {
  const SILENT = "the script rooms' page loaded without saying it listens";

  it('is not the rooms’ page after its grace: its threads are told as ended and the window is closed', () => {
    const { link, windows, heard } = rig();
    link.say(start(1));
    windows[0].events.loaded();

    vi.advanceTimersByTime(ROOM_PAGE_GRACE_MS - 1);
    expect(heard).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(wentSentence({ way: 'silent' })).toBe(SILENT);
    expect(heard).toEqual([ended(1, SILENT)]);
    expect(windows[0].closed).toBe(true);
  });

  it('is given that grace from its first load, not from a later one', () => {
    const { link, windows, heard } = rig();
    link.say(start(1));
    windows[0].events.loaded();
    vi.advanceTimersByTime(ROOM_PAGE_GRACE_MS - 1);
    windows[0].events.loaded();

    vi.advanceTimersByTime(1);
    expect(heard).toEqual([ended(1, SILENT)]);
  });

  it('is no silent page when it said it listens before its load finished', () => {
    const { link, windows, heard } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);
    windows[0].events.loaded();

    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(ROOM_PAGE_GRACE_MS * 2);
    expect(heard).toEqual([]);
    expect(windows[0].closed).toBe(false);
  });

  it('is the rooms’ page when it says it listens within the grace, however often it loaded before and after', () => {
    const { link, windows, heard } = rig();
    link.say(start(1));
    windows[0].events.loaded();
    vi.advanceTimersByTime(ROOM_PAGE_GRACE_MS - 1);
    windows[0].events.loaded();
    windows[0].events.heard(FRAME_LISTENS);
    windows[0].events.loaded();

    vi.advanceTimersByTime(ROOM_PAGE_GRACE_MS * 2);
    expect(heard).toEqual([]);
    expect(windows[0].closed).toBe(false);
  });
});

describe('a window that holds no thread', () => {
  it('is closed after its idle time, and no one is told', () => {
    const { link, windows, heard } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);
    link.say(end(1));

    vi.advanceTimersByTime(ROOM_WINDOW_IDLE_MS - 1);
    expect(windows[0].closed).toBe(false);
    vi.advanceTimersByTime(1);
    expect(windows[0].closed).toBe(true);
    expect(heard).toEqual([]);
  });

  it('is counted from the last thread to go, whether the main process ended it or it ended in the window', () => {
    const { link, windows } = rig();
    link.say(start(1));
    link.say(start(2));
    windows[0].events.heard(FRAME_LISTENS);
    link.say(end(1));
    vi.advanceTimersByTime(ROOM_WINDOW_IDLE_MS);
    expect(windows[0].closed).toBe(false);

    windows[0].events.heard(ended(2, "the room's worker failed: out of memory"));
    vi.advanceTimersByTime(ROOM_WINDOW_IDLE_MS - 1);
    expect(windows[0].closed).toBe(false);
    vi.advanceTimersByTime(1);
    expect(windows[0].closed).toBe(true);
  });

  it('is kept by a thread started within that time', () => {
    const { link, windows } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);
    link.say(end(1));
    vi.advanceTimersByTime(ROOM_WINDOW_IDLE_MS - 1);

    link.say(start(2));
    vi.advanceTimersByTime(ROOM_WINDOW_IDLE_MS * 2);
    expect(windows).toHaveLength(1);
    expect(windows[0].closed).toBe(false);
    expect(windows[0].posted).toEqual([start(1), end(1), start(2)]);
  });

  it('once closed, is followed by a fresh one at the next thread started', () => {
    const { link, windows } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);
    link.say(end(1));
    vi.advanceTimersByTime(ROOM_WINDOW_IDLE_MS);

    link.say(start(2));
    expect(windows).toHaveLength(2);
    expect(windows[1].closed).toBe(false);
  });
});

describe('the link closed', () => {
  it('closes the window now, and tells a thread still held as ended', () => {
    const { link, windows, heard } = rig();
    link.say(start(1));
    windows[0].events.heard(FRAME_LISTENS);

    link.close();
    expect(windows[0].closed).toBe(true);
    expect(heard).toEqual([ended(1, "the script rooms' window was closed")]);
  });

  it('with no window standing does nothing', () => {
    const { link, windows, heard } = rig();
    link.close();
    expect(windows).toHaveLength(0);
    expect(heard).toEqual([]);
  });

  it('leaves no timer behind: not the idle close’s, not a silent page’s', () => {
    const idling = rig();
    idling.link.say(start(1));
    idling.link.say(end(1));
    expect(vi.getTimerCount()).toBe(1);
    idling.link.close();
    expect(vi.getTimerCount()).toBe(0);

    const loading = rig();
    loading.link.say(start(1));
    loading.windows[0].events.loaded();
    expect(vi.getTimerCount()).toBe(1);
    loading.link.close();
    expect(vi.getTimerCount()).toBe(0);
  });
});
