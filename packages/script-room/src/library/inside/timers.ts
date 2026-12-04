/**
 * `setTimeout`, `setInterval` and their clears for an engine that has
 * no timer, as the script editor declares them. The timers are a queue
 * in here; what comes from outside the engine is one wake for the
 * earliest of them (`../wake`), asked for again whenever an earlier one
 * is set, and given up when none is left.
 *
 * The clock decides what is due, never the wake: a wake can come early
 * (answered by a later ask, or because a script found the room's
 * function), and then nothing is called and the wake is asked for
 * again. A platform's own timer comes up to a millisecond before its
 * time, and so may one of these.
 *
 * A wake calls what was due when it came, in the order of their times
 * and then of their setting; a timer set by one of those calls waits
 * for a wake of its own. A call that throws is dropped, and the ones
 * after it are still made. A run's timers end with the run
 * ({@link runEnded}): none is called under a later run in the same
 * room.
 */

import { LIBRARY_WAKE_FUNCTION } from '../names';
import { roomFunction } from './room-function';

const wake = roomFunction(LIBRARY_WAKE_FUNCTION);
const clock = performance;

/** How long before its time a timer may be called, in milliseconds: what a platform's own timer allows itself. */
const EARLY_MS = 1;

/** The longest a timer waits, in milliseconds: a platform's own longest. */
const MOST_DELAY_MS = 2 ** 31 - 1;

/** What asks the room for no wake: a text that is no number. */
const NO_WAKE = '';

type Handler = () => void;

interface Timer {
  id: number;
  due: number;
  /** The time between two calls, for a timer that repeats. */
  every?: number;
  handler: Handler;
}

const timers = new Map<number, Timer>();
let lastId = 0;
/** The time the wake that is out was asked for; nothing while none is out. */
let wakeFor: number | undefined;
/** Which ask the wake that is out is: the answer to an earlier one is no news. */
let asks = 0;

function isHandler(value: unknown): value is Handler {
  return typeof value === 'function';
}

/** Calls every timer due by now, repeating ones set again from the moment of their call. */
function callDue(): void {
  const now = clock.now() + EARLY_MS;
  const due: Timer[] = [];
  for (const timer of timers.values()) {
    if (timer.due <= now) due.push(timer);
  }
  due.sort((one, other) => one.due - other.due || one.id - other.id);

  for (const timer of due) {
    // One called before it may have cleared it.
    if (timers.get(timer.id) !== timer) continue;
    if (timer.every === undefined) timers.delete(timer.id);
    else timer.due = clock.now() + timer.every;
    try {
      timer.handler();
    } catch {
      // Dropped: a timer's failure is no one's to catch, and the timers after it are owed their call.
    }
  }
}

/** Asks the room for a wake at `due`, in place of the one that is out. */
async function askFor(due: number): Promise<void> {
  asks += 1;
  const ask = asks;
  wakeFor = due;
  try {
    await wake(`${Math.max(0, Math.ceil(due - clock.now()))}`);
  } catch {
    // A room that cannot wake calls no timer: the run waits out its own time.
    return;
  }
  if (ask !== asks) return;
  wakeFor = undefined;
  callDue();
  arm();
}

/** Gives up the wake that is out: no timer is left to wake for. */
function askForNone(): void {
  asks += 1;
  wakeFor = undefined;
  try {
    wake(NO_WAKE);
  } catch {
    // The wake stays out and wakes no one.
  }
}

/** Asks for a wake at `due` unless one is out for a time no later. */
function wakeBy(due: number): void {
  if (wakeFor === undefined || due < wakeFor) void askFor(due);
}

/** Has a wake out for the earliest timer, and none when no timer is left. */
function arm(): void {
  let earliest: number | undefined;
  for (const timer of timers.values()) {
    if (earliest === undefined || timer.due < earliest) earliest = timer.due;
  }
  if (earliest !== undefined) wakeBy(earliest);
  else if (wakeFor !== undefined) askForNone();
}

function set(name: string, handler: unknown, timeout: unknown, repeats: boolean): number {
  if (!isHandler(handler)) throw new TypeError(`${name} takes a function to call`);
  const asked = Math.trunc(Number(timeout));
  const delay = asked > 0 ? Math.min(asked, MOST_DELAY_MS) : 0;

  lastId += 1;
  const due = clock.now() + delay;
  timers.set(lastId, repeats ? { id: lastId, due, every: delay, handler } : { id: lastId, due, handler });
  wakeBy(due);
  return lastId;
}

function clear(id: unknown): void {
  if (typeof id !== 'number' || !timers.delete(id)) return;
  if (timers.size === 0) arm();
}

export function setTimeout(handler: Handler, timeout?: number): number {
  return set('setTimeout', handler, timeout, false);
}

export function setInterval(handler: Handler, timeout?: number): number {
  return set('setInterval', handler, timeout, true);
}

export function clearTimeout(id?: number): void {
  clear(id);
}

export function clearInterval(id?: number): void {
  clear(id);
}

/**
 * A run ended: its timers end with it, and the answer to the wake it
 * left out is no news to the next run. The room answers that wake
 * itself, from outside.
 */
export function runEnded(): void {
  timers.clear();
  asks += 1;
  wakeFor = undefined;
}
