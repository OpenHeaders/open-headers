/**
 * The room's wake — the one thing a timer inside the engine needs from
 * outside it: to be answered when a time has passed. The engine has no
 * timer and is never touched between crossings, so the library's queue
 * of timers (`./inside/timers`) asks here for its earliest one, and the
 * answer enters the engine as any answer does, inside the run that
 * waits on it.
 *
 * ONE wake is out at a time, whatever is asked: a new ask answers the
 * one before it first. So a room holds one timer of its host however
 * many a script sets, and that timer never outlasts the longest a run
 * may take.
 *
 * A wake is a hint and never a fact about time: it may be answered
 * early — by a later ask, or at the end of the run that asked — and
 * whoever is woken reads the clock.
 */

import type { HostFunction } from '../engine/text-wall';
import { wholeNumberOf } from './whole-number';

export interface Wake {
  /**
   * The room's function. Asked with a whole number of milliseconds as
   * text, it answers an empty text once they have passed, or sooner.
   * Asked with any other text it starts no wake: it answers the one
   * that is out, and an empty text at once.
   */
  ask: HostFunction;
  /** Answers the wake that is out, if one is, and lets its timer go. */
  settle(): void;
}

/** A wake asked for, and not answered yet. */
interface WakeOut {
  timer: ReturnType<typeof setTimeout>;
  answer(text: string): void;
}

/** A room's wake, which waits `mostMs` at the most whatever it is asked. */
export function wake(mostMs: number): Wake {
  let out: WakeOut | undefined;

  function settle(): void {
    if (out === undefined) return;
    clearTimeout(out.timer);
    out.answer('');
    out = undefined;
  }

  return {
    ask(text) {
      settle();
      const asked = wholeNumberOf(text);
      if (asked === undefined) return '';
      return new Promise<string>((answer) => {
        out = { timer: setTimeout(settle, Math.min(asked, mostMs)), answer };
      });
    },
    settle,
  };
}
