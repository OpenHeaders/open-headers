/**
 * Work that every end `oh` can hear stops: an interrupt, a terminate
 * and a hang-up each abort the signal the work is handed, and the
 * command ends as that signal's, exit 128 + its number, whatever the
 * work answered on its way out. The first signal names the end. Work
 * that no signal stopped ends as itself, and no listener is left behind
 * either way.
 */

import { describe, expect, it, vi } from 'vitest';
import {
  EXIT_HUNG_UP,
  EXIT_INTERRUPTED,
  EXIT_OPERATION_FAILED,
  EXIT_TERMINATED,
  exitCodeFor,
  StoppedError,
  type StopSignal,
} from '../../src/exit-codes';
import { stoppable } from '../../src/stop';

const SIGNALS: readonly StopSignal[] = ['SIGINT', 'SIGTERM', 'SIGHUP'];

function listening(): number[] {
  return SIGNALS.map((signal) => process.listenerCount(signal));
}

/** Work that ends only when it is stopped, by what `end` makes of the stop. */
function untilStopped<T>(end: () => T): (stop: AbortSignal) => Promise<T> {
  return (stop) =>
    new Promise((resolve, reject) => {
      stop.addEventListener('abort', () => {
        try {
          resolve(end());
        } catch (failure) {
          reject(failure);
        }
      });
    });
}

describe('stoppable', () => {
  it.each([
    ['an interrupt', 'SIGINT', EXIT_INTERRUPTED, 'interrupted'],
    ['a terminate', 'SIGTERM', EXIT_TERMINATED, 'terminated'],
    ['a hang-up', 'SIGHUP', EXIT_HUNG_UP, 'hung up'],
  ] as const)('stops its work at %s and ends as that signal’s', async (_name, signal, exitCode, sentence) => {
    const before = listening();
    const ended = stoppable(untilStopped(() => 'the work’s own answer')).catch((err: unknown) => err);
    await vi.waitFor(() => expect(listening()).toEqual(before.map((count) => count + 1)));
    process.emit(signal);

    const err = await ended;
    expect(err).toBeInstanceOf(StoppedError);
    expect(err).toHaveProperty('message', sentence);
    expect(exitCodeFor(err)).toBe(exitCode);
    expect(listening()).toEqual(before);
  });

  it('ends as the signal’s when the stopped work throws on its way out', async () => {
    const ended = stoppable(
      untilStopped(() => {
        throw new Error('the call was dropped');
      }),
    ).catch((err: unknown) => err);
    await vi.waitFor(() => expect(process.listenerCount('SIGTERM')).toBeGreaterThan(0));
    process.emit('SIGTERM');
    expect(exitCodeFor(await ended)).toBe(EXIT_TERMINATED);
  });

  it('names its end by the first signal it heard', async () => {
    const before = listening();
    let stops = 0;
    const ended = stoppable(
      (stop) =>
        new Promise<void>((resolve) => {
          stop.addEventListener('abort', () => {
            stops += 1;
            setImmediate(resolve);
          });
        }),
    ).catch((err: unknown) => err);
    await vi.waitFor(() => expect(listening()).toEqual(before.map((count) => count + 1)));
    process.emit('SIGHUP');
    process.emit('SIGTERM');

    expect(exitCodeFor(await ended)).toBe(EXIT_HUNG_UP);
    expect(stops).toBe(1);
    expect(listening()).toEqual(before);
  });

  it('ends work no signal stopped as itself, and leaves no listener', async () => {
    const before = listening();
    expect(await stoppable(async () => 'done')).toBe('done');
    const failure = await stoppable(async () => {
      throw new Error('the work’s own failure');
    }).catch((err: unknown) => err);
    expect(failure).toHaveProperty('message', 'the work’s own failure');
    expect(exitCodeFor(failure)).toBe(EXIT_OPERATION_FAILED);
    expect(listening()).toEqual(before);
  });
});
