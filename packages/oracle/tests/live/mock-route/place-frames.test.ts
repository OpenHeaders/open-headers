/**
 * What a place tells the peers that hand it mocks, as a host hears it:
 * the frame that says what runs there changed and the one that says a
 * mock took calls are claimed and passed on; a calls frame that does
 * not hold is claimed and dropped; every other frame is left alone.
 */

import { DELEGATED_MOCK_CALLS_CHANGED_FRAME, DELEGATED_MOCKS_CHANGED_FRAME } from '@openheaders/core/protocol';
import { describe, expect, it, vi } from 'vitest';
import { claimMockPlaceFrame } from '../../../src/live/mock-route/place-frames';

const TICK = { workspaceId: 'ws-1', mockUid: 'm-1', startedAt: 1_700_000_000_000, latestSeq: 4 };

function sink() {
  return { changed: vi.fn(), calls: vi.fn() };
}

describe('the frames a place tells its peers', () => {
  it('says what runs there changed, and carries nothing on', () => {
    const told = sink();
    expect(claimMockPlaceFrame({ type: DELEGATED_MOCKS_CHANGED_FRAME, payload: {} }, told)).toBe(true);
    expect(told.changed).toHaveBeenCalledTimes(1);
    expect(told.changed).toHaveBeenCalledWith();
    expect(told.calls).not.toHaveBeenCalled();
  });

  it('says a mock took calls, by its latest number', () => {
    const told = sink();
    expect(claimMockPlaceFrame({ type: DELEGATED_MOCK_CALLS_CHANGED_FRAME, payload: TICK }, told)).toBe(true);
    expect(told.calls).toHaveBeenCalledTimes(1);
    expect(told.calls).toHaveBeenCalledWith(TICK);
    expect(told.changed).not.toHaveBeenCalled();
  });

  it('claims a calls frame that does not hold, and passes nothing on', () => {
    const told = sink();
    expect(claimMockPlaceFrame({ type: DELEGATED_MOCK_CALLS_CHANGED_FRAME, payload: { latestSeq: 4 } }, told)).toBe(
      true,
    );
    expect(claimMockPlaceFrame({ type: DELEGATED_MOCK_CALLS_CHANGED_FRAME }, told)).toBe(true);
    expect(told.calls).not.toHaveBeenCalled();
  });

  it('leaves every other frame for whoever else listens', () => {
    const told = sink();
    expect(claimMockPlaceFrame({ type: 'requestStreamEvent', payload: TICK }, told)).toBe(false);
    expect(claimMockPlaceFrame({ payload: TICK }, told)).toBe(false);
    expect(claimMockPlaceFrame(null, told)).toBe(false);
    expect(claimMockPlaceFrame('delegatedMocksChanged', told)).toBe(false);
    expect(told.changed).not.toHaveBeenCalled();
    expect(told.calls).not.toHaveBeenCalled();
  });
});
