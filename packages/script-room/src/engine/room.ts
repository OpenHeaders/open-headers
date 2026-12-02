/**
 * The room — one fresh engine for one run, and every limit a run is
 * held to, kept from OUTSIDE the engine:
 *
 *   • memory: the engine lives in a memory object made here
 *     (`./room-memory`), and its maximum is the limit — the engine
 *     cannot grow past it whatever runs inside, and a growth that was
 *     refused stops the run, caught by the script or not;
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

import type { RoomLimits } from '../limits';
import { MAX_MESSAGE_LENGTH } from '../received-result';
import { plainText } from '../stranger-text';
import { newEngine } from './artifact';
import { RoomMemory } from './room-memory';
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

/**
 * Whether what was thrown is the engine saying its stack ran out — the
 * one limit a room knows only by the engine's word. A script can throw
 * the same words; all that follows from them is that its own room
 * stops.
 */
function stackRanOut(name: string, message: string): boolean {
  return name === 'RangeError' && message === 'Maximum call stack size exceeded';
}

/** What one text came to: a crossing of the wall, or a fault on the host's side of it. */
type Crossed = Crossing | { came: 'fault'; detail: string };

function faultDetail(fault: unknown): string {
  return plainText(fault instanceof Error ? `${fault.name}: ${fault.message}` : 'a fault', MAX_MESSAGE_LENGTH);
}

/**
 * Opens a room: a fresh engine under `limits`, its clock started. The
 * limits are taken as given (`narrowRoomLimits` is where a host's are
 * made); a limit of nothing is a room whose first run stops on it.
 */
export async function openRoom(limits: RoomLimits): Promise<Room> {
  const memory = new RoomMemory(limits.memoryBytes);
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

  function outcomeOf(crossing: Crossed): RoomOutcome {
    switch (crossing.came) {
      case 'text':
        return { outcome: 'text', text: crossing.text };
      case 'no-text':
        return { outcome: 'no-text' };
      case 'too-long':
      case 'never-settles':
        return stopped(crossing.came);
      case 'threw':
        if (stackRanOut(crossing.name, crossing.message)) return stopped('stack');
        return { outcome: 'threw', name: crossing.name, message: crossing.message };
      case 'fault':
        return stopped('fault', crossing.detail);
    }
  }

  function crossed(text: string): Crossed {
    try {
      return wall.cross(text);
    } catch (fault) {
      return { came: 'fault', detail: faultDetail(fault) };
    }
  }

  return {
    run(text) {
      if (spent) return stopped('spent');
      if (!hasStack) return stopped('stack');
      if (performance.now() >= deadline) return stopped('time');
      const crossing = crossed(text);
      // The room's own two facts come first, whatever the engine threw or the host met:
      // a script can throw the engine's words, and an engine out of memory throws none.
      if (interrupted) return stopped('time');
      if (memory.refusedGrowth) return stopped('memory');
      return outcomeOf(crossing);
    },
    close() {
      spent = true;
    },
  };
}
