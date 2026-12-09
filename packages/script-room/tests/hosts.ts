/**
 * Hosts for the cases: a function a room or a wall is opened with, that
 * notes what it was asked and is answered by the case's own hand — at
 * the moment the case chooses, or never.
 */

import type { HostFunction, WaitOnHost } from '../src/engine/text-wall';

/** What an engine is asked when nothing is to end it. */
export const NEVER_ENDS = (): boolean => false;

/** A wait on the host that nothing ends. */
export const NO_END: WaitOnHost = { ends: new Promise<void>(() => {}), over: () => false };

/** A wait on the host the case ends by its own hand. */
export function handEndedWait(): WaitOnHost & { end(): void } {
  let ended = false;
  let settle = (): void => {};
  const ends = new Promise<void>((resolve) => {
    settle = resolve;
  });
  return {
    ends,
    over: () => ended,
    end() {
      ended = true;
      settle();
    },
  };
}

export interface HandAnsweredHost {
  /** The function a script calls. Every call stays out until the case answers it. */
  ask: HostFunction;
  /** Every text it was asked with, in the order of the calls. */
  asked: string[];
  /** Answers the call made at `position` (the first is 0). */
  answer(position: number, text: string): void;
  /** Fails the call made at `position` in the host's own words. */
  fail(position: number, words: string): void;
}

interface CallOut {
  answer(text: string): void;
  fail(failure: Error): void;
}

export function handAnsweredHost(): HandAnsweredHost {
  const asked: string[] = [];
  const out: CallOut[] = [];

  function callAt(position: number): CallOut {
    const call = out[position];
    if (call === undefined) throw new Error(`no call was made at position ${position}`);
    return call;
  }

  return {
    asked,
    ask(text) {
      asked.push(text);
      return new Promise<string>((answer, fail) => {
        out.push({ answer, fail });
      });
    },
    answer(position, text) {
      callAt(position).answer(text);
    },
    fail(position, words) {
      callAt(position).fail(new Error(words));
    },
  };
}

/** Lets every answer already given reach whoever waits on it. */
export function answersLanded(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}
