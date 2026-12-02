/**
 * The room — one fresh engine for one run, and every limit a run is
 * held to, kept from OUTSIDE the engine:
 *
 *   • memory: the engine lives in a memory object made here, and its
 *     maximum is the limit — the engine cannot grow past it whatever
 *     runs inside;
 *   • stack: the engine's own, far smaller than the stack of the thread
 *     it runs on, so deep recursion ends as the engine's error;
 *   • time: a deadline from the moment the room opens, enforced by the
 *     engine's interrupt — the stop it raises passes a script's `catch`
 *     and `finally`. A single long built-in is not polled: the host's
 *     own kill stays behind this deadline;
 *   • what comes out: a text no longer than the limit, read by the wall
 *     (`./text-wall`) without running the script.
 *
 * A room that was stopped is spent: it answers nothing more, and its
 * engine is never run again — after a deadline, a memory or a stack
 * that ran out, or a fault on the host's side, nothing of that engine
 * is trusted to be whole. Only a text that ran to its end, or threw
 * like any script may, leaves the room open. Nothing is freed at the
 * end: an engine is one instance over one memory object, and both go
 * when the room is let go of.
 *
 * The engine's compiler stays inside: without it the engine takes no
 * text from its host either. A script's own `eval` and function
 * constructor therefore work, and compile into this same engine, under
 * these same limits, with nothing more in reach than the script had.
 */

import { ENGINE_START_BYTES, type RoomLimits } from '../limits';
import { MAX_MESSAGE_LENGTH } from '../received-result';
import { plainText } from '../stranger-text';
import { newEngine } from './artifact';
import { type Crossing, raiseTextWall } from './text-wall';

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
  /** It left a promise nothing in the engine will settle. */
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

export interface Room {
  /** One text in, run as a script to where it settles. Never throws. */
  run(text: string): RoomOutcome;
  /** Lets the engine go. A closed room is spent. */
  close(): void;
}

const WASM_PAGE_BYTES = 65536;

function pagesOf(bytes: number): number {
  return Math.floor(bytes / WASM_PAGE_BYTES);
}

/**
 * The engine's own word for a limit it met, read from what it threw. A
 * script can throw the same words; all that follows from them is that
 * its own room stops.
 */
function limitMet(name: string, message: string): RoomStop | null {
  if (name === 'InternalError' && message === 'out of memory') return 'memory';
  if (name === 'RangeError' && message === 'Maximum call stack size exceeded') return 'stack';
  return null;
}

function faultDetail(fault: unknown): string {
  return plainText(fault instanceof Error ? `${fault.name}: ${fault.message}` : 'a fault', MAX_MESSAGE_LENGTH);
}

/**
 * Opens a room: a fresh engine under `limits`, its clock started. The
 * limits are taken as given (`narrowRoomLimits` is where a host's are
 * made); a limit of nothing is a room whose first run stops on it.
 */
export async function openRoom(limits: RoomLimits): Promise<Room> {
  const memory = new WebAssembly.Memory({
    initial: pagesOf(ENGINE_START_BYTES),
    maximum: pagesOf(limits.memoryBytes),
  });
  const engine = await newEngine(memory);
  const runtime = engine.newRuntime();
  // The wall's own text runs first, before the stack and the clock that are the script's.
  const wall = raiseTextWall(runtime.newContext(), limits.resultChars);

  // The engine reads a stack of nothing as "no limit": such a room never runs.
  const hasStack = limits.stackBytes > 0;
  if (hasStack) runtime.setMaxStackSize(limits.stackBytes);

  const deadline = performance.now() + limits.timeMs;
  let interrupted = false;
  runtime.setInterruptHandler(() => {
    if (performance.now() < deadline) return false;
    interrupted = true;
    return true;
  });
  let spent = false;

  function stopped(reason: RoomStop, detail?: string): RoomOutcome {
    spent = true;
    return { outcome: 'stopped', reason, ...(detail === undefined ? {} : { detail }) };
  }

  function outcomeOf(crossing: Crossing): RoomOutcome {
    switch (crossing.came) {
      case 'text':
        return { outcome: 'text', text: crossing.text };
      case 'no-text':
        return { outcome: 'no-text' };
      case 'too-long':
      case 'never-settles':
        return stopped(crossing.came);
      case 'threw': {
        const limit = limitMet(crossing.name, crossing.message);
        if (limit !== null) return stopped(limit);
        return { outcome: 'threw', name: crossing.name, message: crossing.message };
      }
    }
  }

  return {
    run(text) {
      if (spent) return stopped('spent');
      if (!hasStack) return stopped('stack');
      if (performance.now() >= deadline) return stopped('time');
      let crossing: Crossing;
      try {
        crossing = wall.cross(text);
      } catch (fault) {
        return stopped('fault', faultDetail(fault));
      }
      // The room's own flag, not what the engine threw: a script can throw the engine's words.
      if (interrupted) return stopped('time');
      return outcomeOf(crossing);
    },
    close() {
      spent = true;
    },
  };
}
