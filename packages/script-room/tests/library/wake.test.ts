/**
 * The room's wake, outside the engine and on a clock the case moves:
 * it answers when the time asked for has passed, holds one timer of its
 * host whatever is asked, and never one past the longest a run may
 * take.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { wake } from '../../src/library/wake';

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
});

afterEach(() => {
  vi.useRealTimers();
});

/** Notes the answer to one ask, once it came. */
function noted(answer: string | Promise<string>): { text?: string } {
  const came: { text?: string } = {};
  void Promise.resolve(answer).then((text) => {
    came.text = text;
  });
  return came;
}

describe("the room's wake", () => {
  it('answers an empty text once the time asked for has passed, and not before', async () => {
    const room = wake(30_000);
    const came = noted(room.ask('50'));
    await vi.advanceTimersByTimeAsync(49);
    expect(came.text).toBeUndefined();
    await vi.advanceTimersByTimeAsync(1);
    expect(came.text).toBe('');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('answers the wake that was out when it is asked again, so one timer is held however many are asked', async () => {
    const room = wake(30_000);
    const came = Array.from({ length: 1000 }, (_, at) => noted(room.ask(`${1000 + at}`)));
    await vi.advanceTimersByTimeAsync(0);
    expect(vi.getTimerCount()).toBe(1);
    expect(came.filter((one) => one.text === '')).toHaveLength(999);
    expect(came.at(-1)?.text).toBeUndefined();
  });

  it('waits no longer than the room allows, whatever it is asked', async () => {
    const room = wake(100);
    const came = noted(room.ask('999999999999999999999'));
    await vi.advanceTimersByTimeAsync(100);
    expect(came.text).toBe('');
  });

  it.each(['', 'soon', '-5', '1.5', '1e3', ' 5', 'Infinity'])(
    'asked with %j, which is no whole number, starts no wake and answers the one that is out',
    async (text) => {
      const room = wake(30_000);
      const out = noted(room.ask('5000'));
      expect(room.ask(text)).toBe('');
      await vi.advanceTimersByTimeAsync(0);
      expect(out.text).toBe('');
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it('settled, answers the wake that is out and lets its timer go', async () => {
    const room = wake(30_000);
    const came = noted(room.ask('5000'));
    room.settle();
    await vi.advanceTimersByTimeAsync(0);
    expect(came.text).toBe('');
    expect(vi.getTimerCount()).toBe(0);
  });

  it('settled with none out, does nothing, and wakes again when asked', async () => {
    const room = wake(30_000);
    room.settle();
    const came = noted(room.ask('10'));
    room.settle();
    room.settle();
    await vi.advanceTimersByTimeAsync(0);
    expect(came.text).toBe('');
    const next = noted(room.ask('10'));
    await vi.advanceTimersByTimeAsync(10);
    expect(next.text).toBe('');
  });
});
