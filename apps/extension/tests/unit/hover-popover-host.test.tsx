// @vitest-environment jsdom
/**
 * The shared hover-popover host and its timers. A close still pending
 * when the host unmounts goes with it: no timer is left to set state on
 * a tree that is gone, and the opener is not called back.
 */

import { createHoverPopoverHost, type HoverPopoverBaseState } from '@openheaders/ui/shared/popover';
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const host = createHoverPopoverHost<HoverPopoverBaseState>({
  identity: () => 'one',
  insideSelectors: ['[data-test-popover-root]'],
  Body: () => <div data-test-popover-root="" />,
});

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('a hover-popover host that unmounts', () => {
  it('drops a close that is fading out', () => {
    const onClose = vi.fn();
    const { result, unmount } = renderHook(() => host.useApi(), { wrapper: host.Provider });
    act(() => result.current.open({ anchorEl: document.body }, { onClose }));
    act(() => result.current.closeNow());
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
    vi.runAllTimers();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('drops a close that waits out the hover grace', () => {
    const onClose = vi.fn();
    const { result, unmount } = renderHook(() => host.useApi(), { wrapper: host.Provider });
    act(() => result.current.open({ anchorEl: document.body }, { onClose }));
    act(() => result.current.scheduleClose());
    expect(vi.getTimerCount()).toBe(1);

    unmount();
    expect(vi.getTimerCount()).toBe(0);
    vi.runAllTimers();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('still closes a host that stays: the opener is called back once the fade ends', () => {
    const onClose = vi.fn();
    const { result } = renderHook(() => host.useApi(), { wrapper: host.Provider });
    act(() => result.current.open({ anchorEl: document.body }, { onClose }));
    act(() => result.current.closeNow());
    act(() => vi.runAllTimers());
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
