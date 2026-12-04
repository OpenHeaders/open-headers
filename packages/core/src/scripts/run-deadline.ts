/**
 * How a script run is held to its time — the one thing the runner core
 * (`./runner`) asks of its host beside the `oh.*` road, because what
 * holds a run differs by where the runner lives:
 *
 *   • a runtime that shares its platform's event loop with the script
 *     holds the run by a timer ({@link holdByTimer}) — every runtime
 *     behind `./runtime` does;
 *   • a runtime whose host stops the run from outside hands in a hold
 *     that holds nothing: the host's deadline is then the only one, and
 *     the runner names no timer at all.
 *
 * Whoever stops a run that outlasted its time, a person reads the one
 * sentence of {@link outlastedItsTime}.
 */

/** Settles as `run` does, or rejects once it outlasted `ms`. */
export type HoldToTime = <T>(run: Promise<T>, ms: number) => Promise<T>;

/** What a run that outlasted `ms` failed on, in one sentence. */
export function outlastedItsTime(ms: number): string {
  return `Script exceeded ${ms} ms timeout`;
}

/** Holds a run by a timer of the platform's. */
export const holdByTimer: HoldToTime = (run, ms) =>
  new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(outlastedItsTime(ms)));
    }, ms);
    run.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
