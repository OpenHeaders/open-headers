/**
 * `useAskedWrite` — a write the person pressed for is counted from the
 * press until it answers, and then lands: on success when it went in,
 * on error when it did not. Writes out together land as one. The next
 * write out clears the landing, so one that ends as the last did lands
 * anew. A document that replaces the one whose write re-keyed it takes
 * the landing left under its identity, once, and only a fresh one.
 */

import { leaveWriteLanding, takeWriteLanding, useAskedWrite } from '@openheaders/ui/shared/working-line';
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

function held(): { write: () => Promise<boolean>; answer: (ok: boolean) => void } {
  let answer: (ok: boolean) => void = () => undefined;
  const promise = new Promise<boolean>((resolve) => {
    answer = resolve;
  });
  return { write: () => promise, answer };
}

describe('useAskedWrite', () => {
  it('is at rest, landed nowhere, until the person asks', () => {
    const hook = renderHook(() => useAskedWrite());
    expect(hook.result.current.asked).toBe(false);
    expect(hook.result.current.landing).toBeNull();
  });

  it('holds from the press until the write answers, then lands on success and answers what the write did', async () => {
    const first = held();
    const hook = renderHook(() => useAskedWrite());
    let asking: Promise<boolean> = Promise.resolve(false);
    act(() => {
      asking = hook.result.current.ask(first.write);
    });
    expect(hook.result.current.asked).toBe(true);
    expect(hook.result.current.landing).toBeNull();
    await act(async () => {
      first.answer(true);
      await asking;
    });
    expect(hook.result.current.asked).toBe(false);
    expect(hook.result.current.landing).toBe('success');
    expect(await asking).toBe(true);
  });

  it('lands on error when the write did not go in', async () => {
    const hook = renderHook(() => useAskedWrite());
    await act(async () => {
      expect(await hook.result.current.ask(() => Promise.resolve(false))).toBe(false);
    });
    expect(hook.result.current.landing).toBe('error');
  });

  it('lands on error when the write throws, and hands the throw on', async () => {
    const hook = renderHook(() => useAskedWrite());
    await act(async () => {
      await expect(hook.result.current.ask(() => Promise.reject(new Error('gone')))).rejects.toThrow('gone');
    });
    expect(hook.result.current.asked).toBe(false);
    expect(hook.result.current.landing).toBe('error');
  });

  it('holds across two writes and lands once, on error if either failed', async () => {
    const writes = [held(), held()];
    const hook = renderHook(() => useAskedWrite());
    const asking: Promise<boolean>[] = [];
    act(() => {
      asking.push(hook.result.current.ask(writes[0].write));
      asking.push(hook.result.current.ask(writes[1].write));
    });
    await act(async () => {
      writes[0].answer(false);
      await asking[0];
    });
    expect(hook.result.current.asked).toBe(true);
    expect(hook.result.current.landing).toBeNull();
    await act(async () => {
      writes[1].answer(true);
      await asking[1];
    });
    expect(hook.result.current.asked).toBe(false);
    expect(hook.result.current.landing).toBe('error');
  });

  it('clears the landing when the next write goes out, and an earlier failure does not stain it', async () => {
    const hook = renderHook(() => useAskedWrite());
    await act(async () => {
      await hook.result.current.ask(() => Promise.resolve(false));
    });
    expect(hook.result.current.landing).toBe('error');
    const next = held();
    let asking: Promise<boolean> = Promise.resolve(false);
    act(() => {
      asking = hook.result.current.ask(next.write);
    });
    expect(hook.result.current.landing).toBeNull();
    await act(async () => {
      next.answer(true);
      await asking;
    });
    expect(hook.result.current.landing).toBe('success');
  });
});

describe('a landing left for the document that replaces the one that asked', () => {
  it('is taken by the document that mounts under its identity, which lands on it', () => {
    leaveWriteLanding('cookie:renamed', 'success');
    const hook = renderHook(() => useAskedWrite('cookie:renamed'));
    expect(hook.result.current.asked).toBe(false);
    expect(hook.result.current.landing).toBe('success');
  });

  it('is taken once: a second document of that identity lands on nothing', () => {
    leaveWriteLanding('cookie:once', 'success');
    renderHook(() => useAskedWrite('cookie:once'));
    expect(renderHook(() => useAskedWrite('cookie:once')).result.current.landing).toBeNull();
  });

  it('is not another identity’s, nor a document’s that names none', () => {
    leaveWriteLanding('cookie:mine', 'success');
    expect(renderHook(() => useAskedWrite('cookie:other')).result.current.landing).toBeNull();
    expect(renderHook(() => useAskedWrite()).result.current.landing).toBeNull();
    expect(takeWriteLanding('cookie:mine')).toBe('success');
  });

  it('waits a moment only: a document opened later finds none', () => {
    vi.useFakeTimers();
    try {
      leaveWriteLanding('cookie:late', 'success');
      vi.advanceTimersByTime(5000);
      expect(renderHook(() => useAskedWrite('cookie:late')).result.current.landing).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });
});
