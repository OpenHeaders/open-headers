import { DEFAULT_SCRIPT_TIMEOUT_MS, MAX_SCRIPT_TIMEOUT_MS } from '@openheaders/core/scripts';
import { describe, expect, it } from 'vitest';
import { ENGINE_START_BYTES, limitsOfRun, narrowRoomLimits, ROOM_LIMITS } from '../src/limits';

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
      responseBodyChars: ROOM_LIMITS.responseBodyChars * 2,
    };
    expect(narrowRoomLimits(asked)).toEqual(ROOM_LIMITS);
  });

  it('keep a limit as it is for a narrowing that is no number', () => {
    expect(narrowRoomLimits({ timeMs: Number.NaN, memoryBytes: Number.POSITIVE_INFINITY })).toEqual(ROOM_LIMITS);
  });

  it('narrow down to nothing, and never below it', () => {
    expect(narrowRoomLimits({ timeMs: 0, hostCalls: -5, resultChars: 0.9, responseBodyChars: -1 })).toEqual({
      ...ROOM_LIMITS,
      timeMs: 0,
      hostCalls: 0,
      resultChars: 0,
      responseBodyChars: 0,
    });
  });

  it('never give the engine less memory than it starts in', () => {
    expect(narrowRoomLimits({ memoryBytes: 1 }).memoryBytes).toBe(ENGINE_START_BYTES);
    expect(narrowRoomLimits({ memoryBytes: ENGINE_START_BYTES + 65536 }).memoryBytes).toBe(ENGINE_START_BYTES + 65536);
  });
});

describe('what one run is held to', () => {
  const HOST = narrowRoomLimits({ timeMs: 8000, hostCalls: 7 });

  it("is its host's limits, with the time it asks for", () => {
    expect(limitsOfRun(HOST, 250)).toEqual({ ...HOST, timeMs: 250 });
  });

  it("is never past its host's time, whatever it asks for", () => {
    expect(limitsOfRun(HOST, 30_000).timeMs).toBe(8000);
  });

  it.each([undefined, 0, -1, Number.NaN])("is today's time for a run that asks for %s", (asked) => {
    expect(limitsOfRun(HOST, asked).timeMs).toBe(DEFAULT_SCRIPT_TIMEOUT_MS);
  });
});
