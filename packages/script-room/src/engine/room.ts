/**
 * The room — one fresh engine, and every limit a run in it is held to,
 * kept from OUTSIDE the engine:
 *
 *   • memory: the engine lives in a memory object made here
 *     (`./room-memory`), and its maximum is the limit — the engine
 *     cannot grow past it whatever runs inside, and a growth that was
 *     refused ends the engine where it asked, caught by no script;
 *   • stack: the engine's own, far smaller than the stack of the thread
 *     it runs on, so deep recursion ends as the engine's error. Where a
 *     host can give a thread no stack of a chosen size, what the
 *     engine's compiler and built-ins nest on the thread's own stack
 *     runs that one out first: the same stop, since the script went too
 *     deep whichever stack said so, and no fault of the host's side;
 *   • time: a deadline for each run, counted from its start — the
 *     room's own time, or less when the run brings a shorter one. While
 *     the engine runs, the deadline is read at every call the engine
 *     makes out of itself — each call to its host, and the question it
 *     asks its host every so many steps — and the engine is ended
 *     there; while the run waits on an answer of its host, it is a
 *     timer here, and the clock is read again before every wait, since
 *     a host that answers without a pause lets no timer fire. A single
 *     long built-in calls nothing out: the host's own kill stays behind
 *     this deadline;
 *   • what comes out: a text no longer than the limit, read by the wall
 *     (`./text-wall`) without running the script. What a run hands
 *     back as it runs counts in that length with the text it settles
 *     to.
 *
 * A script reaches its host by the functions the room was opened with
 * and by nothing else (`./text-wall`). Time and memory end the engine
 * through its gate (`./engine-gate`), from outside: a stop thrown into
 * an engine is the script's to catch once the engine has no memory left
 * to make it with. One text runs at a time: a text
 * handed in while another is running or waiting takes its turn after
 * it, and its time starts with its turn. Whoever handed it in is told
 * when that turn comes ({@link RunTurn}), since what a host states about
 * a run — whose calls are being made — is true from that moment and not
 * from the hand-in.
 *
 * A room that was stopped is spent: it answers nothing more, and its
 * engine is never run again — after a deadline, a memory or a stack
 * that ran out, or a fault on the host's side, nothing of that engine
 * is trusted to be whole, and an answer of the host that comes after
 * the stop never enters it. Only a text that ran to its end, or threw
 * like any script may, leaves the room open. Nothing is freed at the
 * end: an engine is one instance over one memory object, and both go
 * when the room is let go of.
 *
 * The engine's compiler stays inside: without it the engine takes no
 * text from its host either. A script's own `eval` and function
 * constructor therefore work, and compile into this same engine, under
 * these same limits, with nothing more in reach than the script had.
 */

import { faultDetail } from '../fault-detail';
import type { RoomLimits } from '../limits';
import { newEngine } from './artifact';
import { RoomMemory } from './room-memory';
import { type Crossing, type HandBacks, type HostFunctions, raiseTextWall, type WaitOnHost } from './text-wall';

export type { HandBack, HandBacks, HostFunction, HostFunctions } from './text-wall';

/** Why a room stopped a run. */
export type RoomStop =
  /** The deadline passed. */
  | 'time'
  /** The engine's memory ran out. */
  | 'memory'
  /** The engine's stack ran out. */
  | 'stack'
  /** The text it came to is longer than a run may hand back. */
  | 'too-long'
  /** It left a promise nothing in the engine will settle, with no call to its host out. */
  | 'never-settles'
  /** Something failed on the host's side of the wall. */
  | 'fault'
  /** The room had already stopped, or was closed. */
  | 'spent';

/** What came of one text run in a room. */
export type RoomOutcome =
  | { outcome: 'text'; text: string }
  /** It ran to its end and settled to a value that is no text. */
  | { outcome: 'no-text' }
  /** It threw, as any script may. The room stays open. */
  | { outcome: 'threw'; name: string; message: string }
  /** The room stopped it. `detail` is the host's own sentence about a fault, never the script's. */
  | { outcome: 'stopped'; reason: RoomStop; detail?: string };

/** What a run brings to its turn in a room. */
export interface RunTurn {
  /** How long this run may take. Never more than the room's own time, which it is held to when it brings none. */
  timeMs?: number;
  /**
   * Told when the run's turn has come, before its text runs. A run the
   * room does not start — it is spent, or the run has no time — is told
   * nothing.
   */
  begins?(): void;
}

export interface Room {
  /** One text in, run as a script to where it settles, in its turn. Never rejects. */
  run(text: string, turn?: RunTurn): Promise<RoomOutcome>;
  /** Lets the engine go. A closed room is spent, and a run still waiting on its host ends as spent. */
  close(): void;
}

/**
 * Whether what was thrown is a stack that ran out — the one limit a
 * room knows only by word: the engine's, of its own stack, and the
 * thread's, of the stack the engine itself runs on. Both say it in
 * these words. A script can throw the same words; all that follows from
 * them is that its own room stops.
 */
function stackRanOut(name: string, message: string): boolean {
  return name === 'RangeError' && message === 'Maximum call stack size exceeded';
}

/** What one text came to: a crossing of the wall, the thread's own stack run out under it, or a fault on the host's side. */
type Crossed = Crossing | { came: 'thread-stack' } | { came: 'fault'; detail: string };

/** A run's wait on its host: over at the run's deadline, or sooner when ended. */
interface RunWait extends WaitOnHost {
  /** Ends the wait and lets its timer go. */
  end(): void;
}

function waitUntil(deadline: number): RunWait {
  let ended = false;
  let settle = (): void => {};
  const ends = new Promise<void>((resolve) => {
    settle = resolve;
  });
  const timer = setTimeout(settle, Math.max(0, deadline - performance.now()));
  return {
    ends,
    over: () => ended || performance.now() >= deadline,
    end() {
      ended = true;
      clearTimeout(timer);
      settle();
    },
  };
}

/**
 * Opens a room: a fresh engine under `limits`, with `hostFunctions` as
 * all of its host a script in it can call, and `handBacks` as all a run
 * in it hands back by while it runs. The limits are taken as given
 * (`narrowRoomLimits` is where a host's are made); a limit of nothing
 * is a room whose first run stops on it.
 */
export async function openRoom(
  limits: RoomLimits,
  hostFunctions: HostFunctions = {},
  handBacks: HandBacks = {},
): Promise<Room> {
  const memory = new RoomMemory(limits.memoryBytes);
  /** The deadline of the run whose turn it is. */
  let deadline = Number.POSITIVE_INFINITY;
  let outOfTime = false;

  function timeIsOver(): boolean {
    if (performance.now() < deadline) return false;
    outOfTime = true;
    return true;
  }

  const engine = await newEngine(memory, () => memory.refusedGrowth || timeIsOver());
  const runtime = engine.newRuntime();
  // The wall's own text runs first, before the stack and the clock that are the script's.
  const wall = raiseTextWall(runtime.newContext(), limits.resultChars, hostFunctions, handBacks);

  // The engine reads a stack of nothing as "no limit": such a room never runs.
  const hasStack = limits.stackBytes > 0;
  if (hasStack) runtime.setMaxStackSize(limits.stackBytes);

  // Asked for so that an engine that calls nothing else still calls out every so many steps, where its gate reads the clock.
  runtime.setInterruptHandler(() => false);
  let spent = false;
  /** The wait of the run whose turn it is, while it crosses the wall. */
  let wait: RunWait | undefined;
  /** The run the next one takes its turn after. */
  let turn: Promise<unknown> = Promise.resolve();

  function stopped(reason: RoomStop, detail?: string): RoomOutcome {
    spent = true;
    return { outcome: 'stopped', reason, ...(detail === undefined ? {} : { detail }) };
  }

  function outcomeOf(crossing: Crossed): RoomOutcome {
    switch (crossing.came) {
      case 'text':
        return { outcome: 'text', text: crossing.text };
      case 'no-text':
        return { outcome: 'no-text' };
      case 'too-long':
      case 'never-settles':
        return stopped(crossing.came);
      case 'left-waiting':
        // Its wait ended at the deadline, unless the room was closed under it.
        return stopped(spent ? 'spent' : 'time');
      case 'threw':
        if (stackRanOut(crossing.name, crossing.message)) return stopped('stack');
        return { outcome: 'threw', name: crossing.name, message: crossing.message };
      case 'thread-stack':
        return stopped('stack');
      case 'fault':
        return stopped('fault', crossing.detail);
    }
  }

  async function crossed(text: string): Promise<Crossed> {
    const waiting = waitUntil(deadline);
    wait = waiting;
    try {
      return await wall.cross(text, waiting);
    } catch (fault) {
      if (fault instanceof Error && stackRanOut(fault.name, fault.message)) return { came: 'thread-stack' };
      return { came: 'fault', detail: faultDetail(fault) };
    } finally {
      wait = undefined;
      waiting.end();
      // No run has its turn now: nothing asks the gate about a time that is no one's.
      deadline = Number.POSITIVE_INFINITY;
    }
  }

  async function ran(text: string, turn: RunTurn): Promise<RoomOutcome> {
    const timeMs = Math.min(limits.timeMs, turn.timeMs ?? limits.timeMs);
    if (spent) return stopped('spent');
    if (!hasStack) return stopped('stack');
    if (!(timeMs > 0)) return stopped('time');
    try {
      turn.begins?.();
    } catch (fault) {
      return stopped('fault', faultDetail(fault));
    }
    deadline = performance.now() + timeMs;
    const crossing = await crossed(text);
    // The room's own two facts come first, whatever the engine threw or the host met:
    // a script can throw the engine's words, and an engine ended at its gate throws none.
    if (outOfTime) return stopped('time');
    if (memory.refusedGrowth) return stopped('memory');
    return outcomeOf(crossing);
  }

  return {
    run(text, runTurn = {}) {
      const outcome = turn.then(() => ran(text, runTurn));
      turn = outcome;
      return outcome;
    },
    close() {
      spent = true;
      wait?.end();
    },
  };
}
