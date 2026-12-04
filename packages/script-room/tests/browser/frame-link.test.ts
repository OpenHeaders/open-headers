/**
 * What a page reads of what its frame's window posted: the frame's one
 * word that it listens, and what a frame says of a thread. Anything
 * else a window posts is neither.
 */

import { describe, expect, it } from 'vitest';
import { FRAME_LISTENS, type FromFrame, frameListens, saidOfThread } from '../../src/browser/frame-link';

const SAID: FromFrame = { thread: 3, kind: 'said', message: { kind: 'ready' } };
const ENDED: FromFrame = { thread: 3, kind: 'ended', detail: "the room's worker failed: out of memory" };

describe('the frame saying it listens', () => {
  it('is the one word, and nothing a frame says of a thread', () => {
    expect(frameListens(FRAME_LISTENS)).toBe(true);
    expect(frameListens({ ...FRAME_LISTENS })).toBe(true);
    expect(frameListens(SAID)).toBe(false);
    expect(frameListens(ENDED)).toBe(false);
  });

  it.each([null, undefined, 'listening', 7, [], {}, { kind: 'listen' }])('is not %j', (heard) => {
    expect(frameListens(heard)).toBe(false);
  });
});

describe('what a frame says of a thread', () => {
  it('is what a thread said, and that a thread ended', () => {
    expect(saidOfThread(SAID)).toBe(true);
    expect(saidOfThread(ENDED)).toBe(true);
  });

  it('is not the word that the frame listens', () => {
    expect(saidOfThread(FRAME_LISTENS)).toBe(false);
  });

  const strangers: Array<[string, unknown]> = [
    ['nothing', null],
    ['a text', 'said'],
    ['an empty object', {}],
    ['a thread with no kind', { thread: 3 }],
    ['a kind with no thread', { kind: 'ended', detail: 'gone' }],
    ['a thread that is no number', { thread: '3', kind: 'ended', detail: 'gone' }],
    ['an end with no sentence', { thread: 3, kind: 'ended' }],
    ['an end whose sentence is no text', { thread: 3, kind: 'ended', detail: 7 }],
    ['a saying with no message', { thread: 3, kind: 'said' }],
    ['a saying whose message is no object', { thread: 3, kind: 'said', message: 'ready' }],
    ['a saying of nothing', { thread: 3, kind: 'said', message: null }],
    ['what a page says to its frame', { thread: 3, kind: 'start', limits: {} }],
    ["another room's message", { type: 'sandbox.ready' }],
  ];

  it.each(strangers)('is not %s', (_what, heard) => {
    expect(saidOfThread(heard)).toBe(false);
  });
});
