/**
 * Work that every end `oh` can hear stops (the specs UX plan, the
 * ruling of S5d2): the first interrupt, terminate or hang-up aborts the
 * signal the work is handed, and the command then ends as that signal's
 * `StoppedError`, exit 128 + its number, whatever the work answered on
 * its way out. The twin of `interruptible` (`./interrupt`), which hears
 * the interrupt alone and whose callers keep it.
 *
 * The listeners come off when the work ends; the one that fired is off
 * at once, so a second signal of its kind is the platform's own. An
 * `oh` that is killed outright hears nothing: that end is not its to
 * stop anything at.
 */

import { StoppedError, type StopSignal } from './exit-codes';

const STOP_SIGNALS: readonly StopSignal[] = ['SIGINT', 'SIGTERM', 'SIGHUP'];

export async function stoppable<T>(work: (stop: AbortSignal) => Promise<T>): Promise<T> {
  const stopping = new AbortController();
  const hearing = STOP_SIGNALS.map((signal) => {
    const onStop = (): void => stopping.abort(new StoppedError(signal));
    process.once(signal, onStop);
    return { signal, onStop };
  });
  try {
    const done = await work(stopping.signal);
    stopping.signal.throwIfAborted();
    return done;
  } catch (failure) {
    throw stopping.signal.aborted ? stopping.signal.reason : failure;
  } finally {
    for (const { signal, onStop } of hearing) process.off(signal, onStop);
  }
}
