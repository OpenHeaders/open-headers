/**
 * A room's worker from the moment it is started, in the built engine:
 * silent until it is said its limits, then a thread like any other. The
 * starter is the case's own hand (`./hand-links`); no worker is started
 * here.
 */

import type { ScriptExecutionResult } from '@openheaders/core/scripts';
import { outlastedItsTime } from '@openheaders/core/scripts/run-deadline';
import { describe, expect, it, vi } from 'vitest';
import { serveRunsOnceStarted, type ToRoomWorker } from '../../src/browser/started-runs';
import { narrowRoomLimits } from '../../src/limits';
import type { FromThread } from '../../src/threads/thread-link';
import { logged, MIB, makeOneShot } from '../runs';
import { type HandEnd, handEnd } from './hand-links';

const LIMITS = narrowRoomLimits({ memoryBytes: 32 * MIB });

type Starter = HandEnd<FromThread, ToRoomWorker>;

function worker(): Starter {
  const starter = handEnd<FromThread, ToRoomWorker>();
  serveRunsOnceStarted(starter.link);
  return starter;
}

/** The result the worker says of the run it was given. */
function answered(starter: Starter): Promise<ScriptExecutionResult> {
  return vi.waitFor(
    () => {
      const said = starter.said.find((message) => message.kind === 'result');
      if (said?.kind !== 'result') throw new Error('the worker has said no result yet');
      return said.result;
    },
    { timeout: 5000 },
  );
}

describe("a room's worker", () => {
  it('says nothing before it is started, and runs nothing it was said before', async () => {
    const starter = worker();
    starter.says({ kind: 'one-shot', request: makeOneShot(`console.log('ran');`) });
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(starter.said).toEqual([]);
  });

  it('says it is ready once it is started, and then runs what it is given', async () => {
    const starter = worker();
    starter.says({ kind: 'start', limits: LIMITS });
    expect(starter.said).toEqual([{ kind: 'ready' }]);

    starter.says({ kind: 'one-shot', request: makeOneShot(`console.log('ran');`) });
    const result = await answered(starter);
    expect(result.succeeded).toBe(true);
    expect(logged(result)).toEqual(['ran']);
  });

  it('holds every run to the limits it was started with', async () => {
    const starter = worker();
    starter.says({ kind: 'start', limits: { ...LIMITS, timeMs: 200 } });
    starter.says({ kind: 'one-shot', request: makeOneShot('while (true) {}') });
    expect((await answered(starter)).error?.message).toBe(outlastedItsTime(200));
  });

  it('is started once: a second start changes nothing', async () => {
    const starter = worker();
    starter.says({ kind: 'start', limits: { ...LIMITS, timeMs: 200 } });
    starter.says({ kind: 'start', limits: LIMITS });
    expect(starter.said).toEqual([{ kind: 'ready' }]);

    starter.says({ kind: 'one-shot', request: makeOneShot('while (true) {}') });
    expect((await answered(starter)).error?.message).toBe(outlastedItsTime(200));
  });
});
