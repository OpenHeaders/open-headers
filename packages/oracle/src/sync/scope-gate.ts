/**
 * A scope's gate — where an engine's applies and a re-make of its store
 * are ordered against each other.
 *
 * An apply writes the store, then awaits the log's append, then tells
 * the bus; the per-entity lock orders it against other writes of the
 * same entity and nothing else. A re-make replaces the whole store from
 * the log, so it must not read the log while an apply sits between its
 * store write and its append, and no apply may start while the store is
 * being replaced. Hence two ways in:
 *
 *   - **shared** — any number at once: every apply, and the eviction's
 *     store surgery.
 *   - **alone** — one at a time, with no shared holder inside: a re-make.
 *
 * Arrivals enter in the order they came, so a re-make waits only for the
 * applies already running and every apply that arrives behind it waits
 * for it. In-process by design: a scope's store lives in one engine in
 * one process.
 *
 * A holder that finds the gate free starts at once and gets back the
 * very promise its function returned — the gate adds no tick to an apply
 * while no re-make is around.
 */

export interface ScopeGate {
  /** Run `fn` beside every other shared holder; waits behind a holder that is, or waits to be, alone. */
  shared<T>(fn: () => Promise<T>): Promise<T>;
  /** Run `fn` with no other holder inside; waits for the shared holders already running. */
  alone<T>(fn: () => Promise<T>): Promise<T>;
}

interface Waiter {
  alone: boolean;
  start: () => void;
}

export function createScopeGate(): ScopeGate {
  let sharedHolders = 0;
  let heldAlone = false;
  const waiters: Waiter[] = [];

  const mayEnter = (alone: boolean): boolean => !heldAlone && (!alone || sharedHolders === 0);

  const admit = (): void => {
    for (let head = waiters[0]; head !== undefined && mayEnter(head.alone); head = waiters[0]) {
      waiters.shift();
      head.start();
    }
  };

  const enter = <T>(alone: boolean, fn: () => Promise<T>): Promise<T> => {
    const run = (): Promise<T> => {
      if (alone) heldAlone = true;
      else sharedHolders += 1;
      const leave = (): void => {
        if (alone) heldAlone = false;
        else sharedHolders -= 1;
        admit();
      };
      const running = fn();
      void running.then(leave, leave);
      return running;
    };
    if (waiters.length === 0 && mayEnter(alone)) return run();
    return new Promise<T>((resolve) => {
      waiters.push({ alone, start: () => resolve(run()) });
    });
  };

  return {
    shared: (fn) => enter(false, fn),
    alone: (fn) => enter(true, fn),
  };
}
