/**
 * A stop from outside a run (the workflow runs plan, Decisions log, S45):
 * a person ends a run they started. Every wait of the run races it — a
 * call on the wire, a wait between two sends, a session becoming ready,
 * a window waiting for its message.
 */

export type Stoppable<T> = { stopped: true } | { stopped: false; value: T };

/**
 * `work`, or the stop where it comes first. A run nothing can stop waits
 * on `work` alone. What `work` settles to after the stop is dropped, a
 * rejection included.
 */
export function untilStopped<T>(stop: AbortSignal | undefined, work: Promise<T>): Promise<Stoppable<T>> {
  if (stop === undefined) return work.then((value) => ({ stopped: false, value }));
  return new Promise<Stoppable<T>>((resolve, reject) => {
    const onStop = (): void => resolve({ stopped: true });
    work.then(
      (value) => {
        stop.removeEventListener('abort', onStop);
        resolve({ stopped: false, value });
      },
      (error: unknown) => {
        stop.removeEventListener('abort', onStop);
        reject(error);
      },
    );
    if (stop.aborted) onStop();
    else stop.addEventListener('abort', onStop, { once: true });
  });
}
