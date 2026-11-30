/**
 * A call a person may interrupt (the workflow runs plan, Decisions log,
 * S57). The first SIGINT aborts the signal the work is handed: the call
 * in flight is dropped — which the host reads as the caller's own cancel
 * — and ends as `InterruptedError`, exit 130. The listener comes off at
 * that first interrupt, so a second one is the platform's own.
 */
export async function interruptible<T>(work: (interrupt: AbortSignal) => Promise<T>): Promise<T> {
  const interrupting = new AbortController();
  const onInterrupt = (): void => interrupting.abort();
  process.once('SIGINT', onInterrupt);
  try {
    return await work(interrupting.signal);
  } finally {
    process.off('SIGINT', onInterrupt);
  }
}
