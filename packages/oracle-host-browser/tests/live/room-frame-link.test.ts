/**
 * The frame a page's script rooms live in — mounted at the first thing
 * said to it; what is said before it listens delivered in order once it
 * does; what it says of a thread handed on and nothing else; a frame
 * that never listens telling each thread it was asked to start as
 * ended, and the next thing said mounting afresh.
 */

import { FRAME_LISTENS, type FromFrame, type ToFrame } from '@openheaders/script-room/browser/frame-link';
import { ROOM_LIMITS } from '@openheaders/script-room/limits';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ROOM_FRAME_SILENT, ROOM_FRAME_TEST_ID, roomFrameLink } from '../../src/live/room-frame-link';
import { SANDBOX_READY_GRACE_MS } from '../../src/live/sandbox-frame';
import { type FakeFrameDom, installFakeFrameDom } from '../helpers/fake-frame-dom';

const start = (thread: number): ToFrame => ({ thread, kind: 'start', limits: ROOM_LIMITS });
const run = (thread: number): ToFrame => ({ thread, kind: 'say', message: { kind: 'no-answer', call: 1 } });
const end = (thread: number): ToFrame => ({ thread, kind: 'end' });

let dom: FakeFrameDom;
let heard: FromFrame[];

/** Lets what was said reach the frame: a link says nothing in the step it is spoken to. */
const settled = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

function link() {
  const frame = roomFrameLink({ src: 'chrome-extension://x/sandbox.html' });
  frame.hear((message) => heard.push(message));
  return frame;
}

beforeEach(() => {
  dom = installFakeFrameDom();
  heard = [];
});

afterEach(() => {
  dom.uninstall();
  vi.useRealTimers();
});

describe("a page's link to its rooms' frame", () => {
  it('mounts nothing until it is spoken to, then one frame of the page it was given', () => {
    const frame = link();
    expect(dom.created).toHaveLength(0);
    frame.say(start(1));
    frame.say(start(2));
    expect(dom.created).toHaveLength(1);
    expect(dom.created[0].src).toBe('chrome-extension://x/sandbox.html');
    expect(dom.created[0].attributes).toMatchObject({ sandbox: 'allow-scripts', 'data-testid': ROOM_FRAME_TEST_ID });
  });

  it('says nothing into a frame that has not said it listens, then everything in the order it was said', async () => {
    const frame = link();
    frame.say(start(1));
    frame.say(run(1));
    frame.say(end(1));
    await settled();
    const element = dom.created[0];
    expect(element.contentWindow.posted).toEqual([]);
    dom.dispatch(element.contentWindow, FRAME_LISTENS);
    await settled();
    expect(element.contentWindow.posted).toEqual([start(1), run(1), end(1)]);
    frame.say(start(2));
    await settled();
    expect(element.contentWindow.posted).toEqual([start(1), run(1), end(1), start(2)]);
    expect(heard).toEqual([]);
  });

  it('hands on what the frame says of a thread, and nothing else its window posts', async () => {
    const frame = link();
    frame.say(start(1));
    const element = dom.created[0];
    dom.dispatch(element.contentWindow, FRAME_LISTENS);
    await settled();
    const said: FromFrame = { thread: 1, kind: 'said', message: { kind: 'ready' } };
    const ended: FromFrame = { thread: 1, kind: 'ended', detail: "the room's worker failed: out of memory" };
    dom.dispatch(element.contentWindow, said);
    dom.dispatch(element.contentWindow, { type: 'script.result', result: { executionId: 'exec-1' } });
    dom.dispatch(element.contentWindow, 'ended');
    dom.dispatch(element.contentWindow, ended);
    expect(heard).toEqual([said, ended]);
  });

  it("takes nothing from another frame's window", async () => {
    const frame = link();
    frame.say(start(1));
    dom.dispatch(dom.created[0].contentWindow, FRAME_LISTENS);
    await settled();
    dom.dispatch({}, { thread: 1, kind: 'ended', detail: 'forged by a frame beside it' });
    expect(heard).toEqual([]);
  });

  it('tells every thread it was asked to start as ended when the frame never listens, and mounts afresh after', async () => {
    vi.useFakeTimers();
    const frame = link();
    frame.say(start(1));
    frame.say(run(1));
    frame.say(start(2));
    const silent = dom.created[0];
    silent.load();
    await vi.advanceTimersByTimeAsync(SANDBOX_READY_GRACE_MS);
    expect(heard).toEqual([
      { thread: 1, kind: 'ended', detail: ROOM_FRAME_SILENT },
      { thread: 2, kind: 'ended', detail: ROOM_FRAME_SILENT },
    ]);
    expect(silent.removed).toBe(true);
    expect(silent.contentWindow.posted).toEqual([]);

    frame.say(start(3));
    expect(dom.created).toHaveLength(2);
    dom.dispatch(dom.created[1].contentWindow, FRAME_LISTENS);
    await vi.advanceTimersByTimeAsync(0);
    expect(dom.created[1].contentWindow.posted).toEqual([start(3)]);
  });
});
