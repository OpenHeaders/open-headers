/**
 * A run that no room took reads as a room that failed on the host's
 * side: the one fixed sentence in the result, the host's own sentence
 * told to the host and nowhere in the result.
 */

import { describe, expect, it } from 'vitest';
import { ROOM_LIMITS } from '../src/limits';
import { ranInNoRoom } from '../src/no-room';
import { nothingKept } from '../src/run-keeper';
import { ROOM_FAILED, readRunOutcome } from '../src/run-result';

const DETAIL = 'the document that holds the rooms closed before it answered';

describe('a run that no room took', () => {
  it('is answered under its own id, as a run that failed on the one sentence, in no time', () => {
    const told: string[] = [];
    const result = ranInNoRoom({ limits: ROOM_LIMITS, noteFault: (detail) => told.push(detail) }, 'exec-7', DETAIL);
    expect(result).toEqual({
      executionId: 'exec-7',
      succeeded: false,
      error: { name: 'Error', message: ROOM_FAILED },
      assertions: [{ name: 'script error', passed: false, message: ROOM_FAILED }],
      consoleLog: [],
      durationMs: 0,
    });
    expect(told).toEqual([DETAIL]);
  });

  it("carries none of the host's words", () => {
    const result = ranInNoRoom({ limits: ROOM_LIMITS, noteFault: () => {} }, 'exec-7', DETAIL);
    expect(JSON.stringify(result)).not.toContain('document');
  });

  it('reads as a room that failed under a run does', () => {
    const underARun = readRunOutcome(
      { outcome: 'stopped', reason: 'fault', detail: DETAIL },
      ROOM_LIMITS,
      nothingKept(),
    );
    const result = ranInNoRoom({ limits: ROOM_LIMITS, noteFault: () => {} }, 'exec-7', DETAIL);
    expect(result).toMatchObject(underARun.result);
  });
});
