/**
 * The word a write the person pressed for is answered with once it went
 * in — "✓ added", "✓ saved", "✓ deleted" — said in the scope bar, left
 * of the section's Clear, for as long as Clear's own "✓ cleared" stands.
 * One word at a time: the next write's takes the last one's place.
 *
 * A write that failed says nothing here; the scope bar's note does. A
 * write still out when the view moved on says nothing either — its word
 * would stand over another section's rows.
 */

import type { AskWrite } from '@openheaders/ui/shared/working-line';
import { useCallback, useEffect, useRef, useState } from 'react';

export type WriteWord = 'added' | 'saved' | 'deleted' | 'cleared';

/** How long an outcome's word stands in the scope bar. */
export const OUTCOME_WORD_MS = 4000;

/** Run a write on the person's press; landed, it says `word`. */
export type AskWordedWrite = (word: WriteWord, write: () => Promise<boolean>) => Promise<boolean>;

export interface WriteWordState {
  /** The word standing now; `null` when none is. */
  word: WriteWord | null;
  ask: AskWordedWrite;
  /** The view moved on, or another outcome is said in the word's place. */
  drop: () => void;
}

export function useWriteWord(askWrite: AskWrite): WriteWordState {
  const [word, setWord] = useState<WriteWord | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // What a write is asked under: a drop starts another.
  const view = useRef(0);

  const stopTimer = useCallback(() => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  }, []);

  const drop = useCallback(() => {
    view.current += 1;
    stopTimer();
    setWord(null);
  }, [stopTimer]);

  const ask = useCallback<AskWordedWrite>(
    async (said, write) => {
      const askedIn = view.current;
      const ok = await askWrite(write);
      if (ok && askedIn === view.current) {
        stopTimer();
        setWord(said);
        timer.current = setTimeout(() => setWord(null), OUTCOME_WORD_MS);
      }
      return ok;
    },
    [askWrite, stopTimer],
  );

  useEffect(() => stopTimer, [stopTimer]);

  return { word, ask, drop };
}
