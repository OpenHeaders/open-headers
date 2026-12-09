/**
 * A page's side of its rooms' threads: what it says to its frame of each
 * thread, and what it hears of each. The frame is the case's own hand
 * (`./hand-links`); no worker is started here.
 */

import { describe, expect, it } from 'vitest';
import type { FromFrame } from '../../src/browser/frame-link';
import { frameThreads, LEAST_RUNS_AT_ONCE, MOST_SESSIONS_AT_ONCE, runsAtOnce } from '../../src/browser/frame-threads';
import { narrowRoomLimits } from '../../src/limits';
import type { FromThread, ThreadEvents, ThreadRun } from '../../src/threads/thread-link';
import { MIB, makeOneShot } from '../runs';
import { resultOf } from '../threads/hand-threads';
import { handFrame } from './hand-links';

const LIMITS = narrowRoomLimits({ memoryBytes: 32 * MIB });
const OTHER_LIMITS = narrowRoomLimits({ timeMs: 300 });
const RUN: ThreadRun = { kind: 'one-shot', request: makeOneShot('1') };
const RESULT: FromThread = { kind: 'result', result: resultOf('exec-7') };

/** What a thread's starter heard of it, in order. */
interface Heard {
  events: ThreadEvents;
  said: FromThread[];
  ended: string[];
}

function hearing(): Heard {
  const said: FromThread[] = [];
  const ended: string[] = [];
  return { said, ended, events: { said: (message) => said.push(message), ended: (detail) => ended.push(detail) } };
}

describe("a thread of a page's rooms", () => {
  it('is started in the frame under a number of its own, with the limits its runs are held to', () => {
    const frame = handFrame();
    const start = frameThreads(frame.link);
    expect(frame.said).toEqual([]);

    start(LIMITS, hearing().events);
    start(OTHER_LIMITS, hearing().events);
    expect(frame.said).toEqual([
      { thread: 1, kind: 'start', limits: LIMITS },
      { thread: 2, kind: 'start', limits: OTHER_LIMITS },
    ]);
  });

  it('is said what its starter says, under its number', () => {
    const frame = handFrame();
    const start = frameThreads(frame.link);
    start(LIMITS, hearing().events);
    const second = start(LIMITS, hearing().events);

    second.say(RUN);
    expect(frame.said.at(-1)).toEqual({ thread: 2, kind: 'say', message: RUN });
  });

  it('hears what the frame says of its number, and nothing of another', () => {
    const frame = handFrame();
    const start = frameThreads(frame.link);
    const first = hearing();
    const second = hearing();
    start(LIMITS, first.events);
    start(LIMITS, second.events);

    frame.says({ thread: 2, kind: 'said', message: { kind: 'ready' } });
    frame.says({ thread: 2, kind: 'said', message: RESULT });
    expect(second.said).toEqual([{ kind: 'ready' }, RESULT]);
    expect(first.said).toEqual([]);
  });

  it('that ended in the frame is told to its starter once, and heard no more', () => {
    const frame = handFrame();
    const start = frameThreads(frame.link);
    const heard = hearing();
    const thread = start(LIMITS, heard.events);

    const ended: FromFrame = { thread: 1, kind: 'ended', detail: "the room's worker failed: out of memory" };
    frame.says(ended);
    frame.says(ended);
    frame.says({ thread: 1, kind: 'said', message: RESULT });
    expect(heard.ended).toEqual(["the room's worker failed: out of memory"]);
    expect(heard.said).toEqual([]);

    // Nothing is said to a thread that is gone, and it is not ended a second time.
    const saidSoFar = frame.said.length;
    thread.say(RUN);
    thread.end();
    expect(frame.said).toHaveLength(saidSoFar);
  });

  it('its starter ended is ended in the frame once, and heard no more', () => {
    const frame = handFrame();
    const start = frameThreads(frame.link);
    const heard = hearing();
    const thread = start(LIMITS, heard.events);

    thread.end();
    thread.end();
    thread.say(RUN);
    expect(frame.said).toEqual([
      { thread: 1, kind: 'start', limits: LIMITS },
      { thread: 1, kind: 'end' },
    ]);

    frame.says({ thread: 1, kind: 'said', message: RESULT });
    frame.says({ thread: 1, kind: 'ended', detail: 'a late end' });
    expect(heard.said).toEqual([]);
    expect(heard.ended).toEqual([]);
  });

  it('is never given the number of one before it', () => {
    const frame = handFrame();
    const start = frameThreads(frame.link);
    start(LIMITS, hearing().events).end();
    const next = hearing();
    start(LIMITS, next.events);
    expect(frame.said.at(-1)).toEqual({ thread: 2, kind: 'start', limits: LIMITS });

    // What the frame still says of the ended one reaches no one.
    frame.says({ thread: 1, kind: 'said', message: RESULT });
    expect(next.said).toEqual([]);
  });

  it('under a number the page never started is heard by no one', () => {
    const frame = handFrame();
    const start = frameThreads(frame.link);
    const heard = hearing();
    start(LIMITS, heard.events);
    frame.says({ thread: 9, kind: 'said', message: RESULT });
    frame.says({ thread: 9, kind: 'ended', detail: 'no such thread' });
    expect(heard.said).toEqual([]);
    expect(heard.ended).toEqual([]);
  });
});

describe('a page', () => {
  it('has one one-shot run a processor on threads at once, and four on a machine with fewer', () => {
    expect(runsAtOnce().oneShots).toBe(Math.max(4, navigator.hardwareConcurrency));
    expect(LEAST_RUNS_AT_ONCE).toBe(4);
  });

  it('has thirty-two live sessions on threads at once', () => {
    expect(runsAtOnce().sessions).toBe(32);
    expect(MOST_SESSIONS_AT_ONCE).toBe(32);
  });
});
