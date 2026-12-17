/**
 * The wait for the page's rules. What the page asks for before they are there is
 * held, then goes on as if it had just been asked for, in the order it was.
 *
 * The rules kept on disk are there after some milliseconds. One of them may be
 * only announced there, for it holds what may not be on disk: then the requests
 * it takes wait on, for the list that has it, and no other does.
 */

import type { PagePart } from '../types';
import type { RequestTest } from './request-test';

/** The longest a call waits: past this the page's call matters more than the rule. */
export const HOLD_LIMIT_MS = 500;

/** Runs `go` when the rules are there, or are waited for no longer. */
export type Wait = (go: () => void) => void;

/** The requests a rule that is on its way takes. */
export interface AwaitedRequests {
  part: PagePart;
  takes: RequestTest;
}

export interface Hold {
  /** Whether any request may have to wait. */
  isOn(): boolean;
  /** How this one waits; `undefined` where every rule that may take it is there. */
  waitFor(part: PagePart, url: string, method: string): Wait | undefined;
  /** The rules are there, all but the ones that take these. */
  narrow(awaited: readonly AwaitedRequests[]): void;
}

interface Waiting {
  isHeld(): boolean;
  go(): void;
}

export function createHold(): Hold {
  /** `undefined`: no rule is there yet, and any may take any request. */
  let awaited: readonly AwaitedRequests[] | undefined;
  let waiting: readonly Waiting[] = [];
  let isWatched = false;
  let isOver = false;
  const now = Promise.resolve();

  const narrow = (rest: readonly AwaitedRequests[]): void => {
    if (isOver) return;
    awaited = rest;
    isOver = rest.length === 0;
    const before = waiting;
    waiting = before.filter((each) => each.isHeld());
    for (const each of before) if (!waiting.includes(each)) void now.then(each.go);
  };
  const end = (): void => narrow([]);

  return {
    isOn: () => !isOver,
    waitFor(part, url, method) {
      const isHeld = (): boolean => !awaited || awaited.some((each) => each.part === part && each.takes(url, method));
      if (isOver || !isHeld()) return undefined;
      return (go) => {
        if (!isWatched) {
          isWatched = true;
          setTimeout(end, HOLD_LIMIT_MS);
          // A page on its way out sends now what it still holds.
          window.addEventListener('pagehide', end, { once: true });
        }
        waiting = [...waiting, { isHeld, go }];
      };
    },
    narrow,
  };
}

/** Waits, but not past the page's own wish: a call given up is refused at once. */
export function heldWhileWanted(signal: AbortSignal | null | undefined, wait: Wait): Promise<void> {
  return new Promise((resolve, reject) => {
    const giveUp = (): void => reject(signal?.reason);
    signal?.addEventListener('abort', giveUp, { once: true });
    wait(() => {
      signal?.removeEventListener('abort', giveUp);
      resolve();
    });
  });
}
