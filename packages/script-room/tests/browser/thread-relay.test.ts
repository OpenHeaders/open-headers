/**
 * A frame's side of its page's threads: a thread started for each number
 * the page names, what is said passed on both ways, and the end. The
 * page is the case's own hand (`./hand-links`), and so are the threads
 * (`../threads/hand-threads`).
 */

import { describe, expect, it } from 'vitest';
import { relayThreads } from '../../src/browser/thread-relay';
import { narrowRoomLimits } from '../../src/limits';
import type { FromThread, ThreadRun } from '../../src/threads/thread-link';
import { MIB, makeOneShot } from '../runs';
import { type HandThread, type HandThreads, handThreads, resultOf } from '../threads/hand-threads';
import { handPage } from './hand-links';

const LIMITS = narrowRoomLimits({ memoryBytes: 32 * MIB });
const RUN: ThreadRun = { kind: 'one-shot', request: makeOneShot('1') };
const RESULT: FromThread = { kind: 'result', result: resultOf('exec-7') };
const READY: FromThread = { kind: 'ready' };

function at(threads: HandThreads, position: number): HandThread {
  const thread = threads.started[position];
  if (thread === undefined) throw new Error(`no thread was started at position ${position}`);
  return thread;
}

function setUp(ready: 'at once' | 'by hand' = 'by hand') {
  const page = handPage();
  const threads = handThreads(ready);
  relayThreads(page.link, threads.start);
  return { page, threads };
}

describe('a frame that relays its page’s threads', () => {
  it('starts nothing until its page names a thread, then one under the limits the page said', () => {
    const { page, threads } = setUp();
    expect(threads.started).toEqual([]);

    page.says({ thread: 1, kind: 'start', limits: LIMITS });
    expect(threads.started).toHaveLength(1);
    expect(at(threads, 0).limits).toEqual(LIMITS);
    expect(page.said).toEqual([]);
  });

  it("passes on what a thread says under the page's number for it", () => {
    const { page, threads } = setUp();
    page.says({ thread: 4, kind: 'start', limits: LIMITS });
    page.says({ thread: 7, kind: 'start', limits: LIMITS });

    at(threads, 1).says(READY);
    at(threads, 0).says(RESULT);
    expect(page.said).toEqual([
      { thread: 7, kind: 'said', message: READY },
      { thread: 4, kind: 'said', message: RESULT },
    ]);
  });

  it('passes on what a thread says as it starts', () => {
    const { page } = setUp('at once');
    page.says({ thread: 1, kind: 'start', limits: LIMITS });
    expect(page.said).toEqual([{ thread: 1, kind: 'said', message: READY }]);
  });

  it('says to a thread what the page says to its number, and to no other', () => {
    const { page, threads } = setUp();
    page.says({ thread: 1, kind: 'start', limits: LIMITS });
    page.says({ thread: 2, kind: 'start', limits: LIMITS });

    page.says({ thread: 2, kind: 'say', message: RUN });
    expect(at(threads, 1).heard).toEqual([RUN]);
    expect(at(threads, 0).heard).toEqual([]);
  });

  it('ends the thread the page ends, and passes on nothing more of it', () => {
    const { page, threads } = setUp();
    page.says({ thread: 1, kind: 'start', limits: LIMITS });
    page.says({ thread: 2, kind: 'start', limits: LIMITS });

    page.says({ thread: 1, kind: 'end' });
    expect(at(threads, 0).ended).toBe(true);
    expect(at(threads, 1).ended).toBe(false);

    at(threads, 0).says(RESULT);
    at(threads, 0).endsByItself('a late end');
    page.says({ thread: 1, kind: 'say', message: RUN });
    expect(page.said).toEqual([]);
    expect(at(threads, 0).heard).toEqual([]);
  });

  it('tells the page of a thread that ended by itself, once, and forgets it', () => {
    const { page, threads } = setUp();
    page.says({ thread: 3, kind: 'start', limits: LIMITS });

    at(threads, 0).endsByItself("the room's worker failed: out of memory");
    at(threads, 0).endsByItself('a second end');
    at(threads, 0).says(RESULT);
    expect(page.said).toEqual([{ thread: 3, kind: 'ended', detail: "the room's worker failed: out of memory" }]);

    page.says({ thread: 3, kind: 'say', message: RUN });
    page.says({ thread: 3, kind: 'end' });
    expect(at(threads, 0).heard).toEqual([]);
    expect(at(threads, 0).ended).toBe(false);
  });

  it("tells the page of a thread that could not be started, in the host's own sentence", () => {
    const page = handPage();
    relayThreads(page.link, () => {
      throw new TypeError('no worker may be started from that address');
    });
    page.says({ thread: 1, kind: 'start', limits: LIMITS });
    expect(page.said).toEqual([
      { thread: 1, kind: 'ended', detail: 'TypeError: no worker may be started from that address' },
    ]);
  });

  it('starts no second thread under a number that has one', () => {
    const { page, threads } = setUp();
    page.says({ thread: 1, kind: 'start', limits: LIMITS });
    page.says({ thread: 1, kind: 'start', limits: LIMITS });
    expect(threads.started).toHaveLength(1);
  });

  it('does nothing with what is said to a number it has no thread for', () => {
    const { page, threads } = setUp();
    page.says({ thread: 5, kind: 'say', message: RUN });
    page.says({ thread: 5, kind: 'end' });
    expect(threads.started).toEqual([]);
    expect(page.said).toEqual([]);
  });
});
