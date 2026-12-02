import { MAX_SCRIPT_TIMEOUT_MS } from '@openheaders/core/scripts';
import { describe, expect, it } from 'vitest';
import { ENGINE_START_BYTES, narrowRoomLimits, ROOM_LIMITS } from '../src/limits';

describe("the room's limits", () => {
  it('lets a run take no longer than any script may', () => {
    expect(ROOM_LIMITS.timeMs).toBe(MAX_SCRIPT_TIMEOUT_MS);
  });

  it('are the limits themselves when a host narrows nothing', () => {
    expect(narrowRoomLimits({})).toEqual(ROOM_LIMITS);
  });

  it('take a narrowing of one limit and leave the others', () => {
    expect(narrowRoomLimits({ timeMs: 250, hostCalls: 3 })).toEqual({ ...ROOM_LIMITS, timeMs: 250, hostCalls: 3 });
  });

  it('never widen', () => {
    const asked = {
      timeMs: ROOM_LIMITS.timeMs + 1,
      memoryBytes: ROOM_LIMITS.memoryBytes * 2,
      stackBytes: ROOM_LIMITS.stackBytes * 2,
      resultChars: ROOM_LIMITS.resultChars + 1,
      hostCalls: ROOM_LIMITS.hostCalls + 1,
    };
    expect(narrowRoomLimits(asked)).toEqual(ROOM_LIMITS);
  });

  it('keep a limit as it is for a narrowing that is no number', () => {
    expect(narrowRoomLimits({ timeMs: Number.NaN, memoryBytes: Number.POSITIVE_INFINITY })).toEqual(ROOM_LIMITS);
  });

  it('narrow down to nothing, and never below it', () => {
    expect(narrowRoomLimits({ timeMs: 0, hostCalls: -5, resultChars: 0.9 })).toEqual({
      ...ROOM_LIMITS,
      timeMs: 0,
      hostCalls: 0,
      resultChars: 0,
    });
  });

  it('never give the engine less memory than it starts in', () => {
    expect(narrowRoomLimits({ memoryBytes: 1 }).memoryBytes).toBe(ENGINE_START_BYTES);
    expect(narrowRoomLimits({ memoryBytes: ENGINE_START_BYTES + 65536 }).memoryBytes).toBe(ENGINE_START_BYTES + 65536);
  });
});
