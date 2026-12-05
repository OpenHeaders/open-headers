/**
 * useAskedWrite — a write the PERSON asked for: a Save, a Delete, a
 * Clear. It is answered with the window's sign of work (`WorkingLine`)
 * for as long as it is out, and — unlike a read — it lands somewhere:
 * the line ends in the tone of how the write went.
 *
 * `ask` runs a write and counts it; `asked` holds while one is out;
 * `landing` is how the last ones ended, from the moment none is out
 * until the next goes out. Writes out together land as one: an error if
 * any of them failed.
 *
 * A document that replaces the one whose write re-keyed it mounts with
 * that write's landing waiting (`write-landing-handoff.ts`): named by
 * its identity, the hook takes it and lands on it.
 */

import { useCallback, useEffect, useState } from 'react';
import { takeWriteLanding } from './write-landing-handoff';

export type WriteLanding = 'success' | 'error';

/** Run a write on the person's press; answers what the write answered. */
export type AskWrite = (write: () => Promise<boolean>) => Promise<boolean>;

export interface AskedWrite {
  ask: AskWrite;
  /** A write the person asked for is out right now. */
  asked: boolean;
  /** How the writes that were out ended; `null` while one is out and
   *  before the first. */
  landing: WriteLanding | null;
}

interface WritesOut {
  out: number;
  failed: boolean;
  landing: WriteLanding | null;
}

const AT_REST: WritesOut = { out: 0, failed: false, landing: null };

/**
 * `write` answers whether it landed; one that throws did not.
 *
 * @param identity what a landing left for this document is filed under
 */
export function useAskedWrite(identity?: string): AskedWrite {
  const [writes, setWrites] = useState<WritesOut>(AT_REST);
  useEffect(() => {
    if (identity === undefined) return;
    const landing = takeWriteLanding(identity);
    if (landing !== null) setWrites((now) => (now.out > 0 ? now : { out: 0, failed: false, landing }));
  }, [identity]);
  const ask = useCallback<AskWrite>(async (write) => {
    setWrites((now) => ({ out: now.out + 1, failed: now.out > 0 && now.failed, landing: null }));
    let ok = false;
    try {
      ok = (await write()) === true;
    } finally {
      setWrites((now) => {
        const failed = now.failed || !ok;
        return now.out > 1
          ? { out: now.out - 1, failed, landing: null }
          : { out: 0, failed: false, landing: failed ? 'error' : 'success' };
      });
    }
    return ok;
  }, []);
  return { ask, asked: writes.out > 0, landing: writes.landing };
}
