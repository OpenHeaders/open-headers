// @vitest-environment jsdom
/**
 * A text as it stands after the typing pause — the first text is taken
 * at once, each later one once it has stood unchanged for the pause; a
 * text typed back to the settled one waits for nothing; a text that
 * leaves is gone at once, and the next after it is a first text again.
 */

import { useSettledText } from '@openheaders/ui/workbench/components/specs/rules-file/use-settled-text';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const PAUSE = 500;

function mount(initial: string | null) {
  return renderHook(({ text }: { text: string | null }) => useSettledText(text, PAUSE), {
    initialProps: { text: initial },
  });
}

const pass = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('useSettledText', () => {
  it('takes the text it opens with at once', () => {
    expect(mount('rules: {}').result.current).toBe('rules: {}');
    expect(mount(null).result.current).toBeNull();
  });

  it('takes a later text once it has stood for the pause', () => {
    const { result, rerender } = mount('a');
    rerender({ text: 'ab' });
    expect(result.current).toBe('a');
    pass(PAUSE - 1);
    expect(result.current).toBe('a');
    pass(1);
    expect(result.current).toBe('ab');
  });

  it('starts the pause again at each key, and settles on the last text alone', () => {
    const { result, rerender } = mount('a');
    rerender({ text: 'ab' });
    pass(PAUSE - 100);
    rerender({ text: 'abc' });
    pass(PAUSE - 100);
    expect(result.current).toBe('a');
    pass(100);
    expect(result.current).toBe('abc');
  });

  it('waits for nothing when the text is typed back to the settled one', () => {
    const { result, rerender } = mount('a');
    rerender({ text: 'ab' });
    pass(100);
    rerender({ text: 'a' });
    pass(PAUSE * 2);
    expect(result.current).toBe('a');
  });

  it('takes the first text after none at once', () => {
    const { result, rerender } = mount(null);
    rerender({ text: 'rules: {}' });
    expect(result.current).toBe('rules: {}');
  });

  it('lets a text go at once, a waiting one with it, and takes the next as a first text', () => {
    const { result, rerender } = mount('a');
    rerender({ text: 'ab' });
    rerender({ text: null });
    expect(result.current).toBeNull();
    pass(PAUSE * 2);
    expect(result.current).toBeNull();

    rerender({ text: 'c' });
    expect(result.current).toBe('c');
  });
});
