/**
 * How often a mock's calls are told: the first at once, then the latest
 * number once an interval, a mock on its own clock.
 */

import type { MockCallsChangedWire } from '@openheaders/core/bridge';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockCallTicks } from '../../src/mock/call-ticks';

function tick(latestSeq: number, mockUid = 'mock0001'): MockCallsChangedWire {
  return { workspaceId: 'workspace-1', mockUid, startedAt: 1_700_000_000_000, latestSeq };
}

let told: string[] = [];
const emit = (each: MockCallsChangedWire): void => {
  told.push(`${each.mockUid} #${each.latestSeq}`);
};

beforeEach(() => {
  vi.useFakeTimers();
  told = [];
});

afterEach(() => {
  vi.useRealTimers();
});

describe('a mock’s calls, told', () => {
  it('tells the first call at once', () => {
    const ticks = createMockCallTicks(emit, 250);
    ticks.tell(tick(1));
    expect(told).toEqual(['mock0001 #1']);
  });

  it('tells a burst once more, with its latest number, when the interval ends', () => {
    const ticks = createMockCallTicks(emit, 250);
    for (let seq = 1; seq <= 40; seq += 1) ticks.tell(tick(seq));
    expect(told).toEqual(['mock0001 #1']);

    vi.advanceTimersByTime(250);
    expect(told).toEqual(['mock0001 #1', 'mock0001 #40']);
  });

  it('keeps to one telling an interval while the calls go on', () => {
    const ticks = createMockCallTicks(emit, 250);
    ticks.tell(tick(1));
    for (let seq = 2; seq <= 9; seq += 1) {
      vi.advanceTimersByTime(125);
      ticks.tell(tick(seq));
    }
    vi.advanceTimersByTime(250);

    // Nine calls over a second: the first, one at each interval's end, and the last.
    expect(told).toEqual(['mock0001 #1', 'mock0001 #2', 'mock0001 #4', 'mock0001 #6', 'mock0001 #8', 'mock0001 #9']);
  });

  it('tells nothing again after a quiet interval, and the next call at once', () => {
    const ticks = createMockCallTicks(emit, 250);
    ticks.tell(tick(1));
    vi.advanceTimersByTime(1_000);
    expect(told).toEqual(['mock0001 #1']);

    ticks.tell(tick(2));
    expect(told).toEqual(['mock0001 #1', 'mock0001 #2']);
  });

  it('holds one mock back without holding another', () => {
    const ticks = createMockCallTicks(emit, 250);
    ticks.tell(tick(1));
    ticks.tell(tick(2));
    ticks.tell(tick(1, 'mock0002'));
    expect(told).toEqual(['mock0001 #1', 'mock0002 #1']);
  });

  it('drops what waits to be told when it is disposed', () => {
    const ticks = createMockCallTicks(emit, 250);
    ticks.tell(tick(1));
    ticks.tell(tick(2));
    ticks.dispose();
    vi.advanceTimersByTime(1_000);
    expect(told).toEqual(['mock0001 #1']);
  });
});
