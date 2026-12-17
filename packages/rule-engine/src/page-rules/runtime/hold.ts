/**
 * The wait for the page's rules. What the page asks for before they are there is
 * held, then goes on as if it had just been asked for, in the order it was.
 */

/**
 * The longest a call waits. The copy on disk is there some milliseconds after
 * the page starts; past this the page's call matters more than the rule.
 */
export const HOLD_LIMIT_MS = 500;

export interface Hold {
  isOn(): boolean;
  /** Runs `go` when the rules are there, or are waited for no longer. */
  until(go: () => void): void;
  end(): void;
}

export function createHold(): Hold {
  let on = true;
  let letGo = (): void => undefined;
  const ended = new Promise<void>((resolve) => {
    letGo = resolve;
  });
  let isWatched = false;
  const end = (): void => {
    on = false;
    letGo();
  };
  return {
    isOn: () => on,
    until(go) {
      if (!isWatched) {
        isWatched = true;
        setTimeout(end, HOLD_LIMIT_MS);
        // A page on its way out sends now what it still holds.
        window.addEventListener('pagehide', end, { once: true });
      }
      void ended.then(go);
    },
    end,
  };
}

/** Waits, but not past the page's own wish: a call given up is refused at once. */
export function heldWhileWanted(
  signal: AbortSignal | null | undefined,
  until: (go: () => void) => void,
): Promise<void> {
  return new Promise((resolve, reject) => {
    const giveUp = (): void => reject(signal?.reason);
    signal?.addEventListener('abort', giveUp, { once: true });
    until(() => {
      signal?.removeEventListener('abort', giveUp);
      resolve();
    });
  });
}
