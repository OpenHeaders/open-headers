/**
 * The room's limits — what one run may take of its host: time, memory,
 * stack, the size of what it is handed and of what it hands back, and
 * how often it may call its host. One value. Every limit is enforced
 * from OUTSIDE the engine, by
 * the host: the memory limit is the maximum of the memory object the
 * host hands in, the time limit is the host's interrupt with the host's
 * own kill behind it. The engine's own caps are a courtesy and are not
 * these.
 *
 * {@link ROOM_LIMITS} is the most a room allows. A host may narrow any
 * of them and may widen none: a narrowing that is not a number below
 * the limit leaves the limit as it is.
 */

import { clampScriptTimeoutMs, MAX_SCRIPT_TIMEOUT_MS } from '@openheaders/core/scripts';

export interface RoomLimits {
  /** How long one run may take before the host stops it, in milliseconds. */
  timeMs: number;
  /** The most the engine's memory may grow to, in bytes — the maximum of the memory object. */
  memoryBytes: number;
  /** The engine's own stack, in bytes. */
  stackBytes: number;
  /** The longest text one run may hand back across the wall, in characters. */
  resultChars: number;
  /** The most calls one run may make to its host. */
  hostCalls: number;
  /** The longest response body a script is handed, in characters: a run with a longer one is not run (`./run-door`). */
  responseBodyChars: number;
}

const KIB = 1024;
const MIB = 1024 * KIB;

/** What the built engine starts in: the memory object is never smaller, so no limit is. */
export const ENGINE_START_BYTES = 16 * MIB;

export const ROOM_LIMITS: Readonly<RoomLimits> = {
  timeMs: MAX_SCRIPT_TIMEOUT_MS,
  memoryBytes: 64 * MIB,
  // Small against the stack of the thread the engine runs on, so deep
  // recursion ends as the engine's own error and never as the host's.
  stackBytes: 256 * KIB,
  resultChars: 4 * MIB,
  hostCalls: 1000,
  // Measured: the room's memory takes a body of this many characters whatever they are, and
  // a script still parses one of this length as JSON; one a quarter longer stops the room.
  responseBodyChars: 4 * MIB,
};

function narrowed(limit: number, asked: number | undefined, least = 0): number {
  if (asked === undefined || !Number.isFinite(asked) || asked >= limit) return limit;
  return Math.max(least, Math.floor(asked));
}

/**
 * The room's limits with a host's narrowing applied; nothing widens. A
 * limit narrows down to nothing (a run that then cannot run ends as the
 * room's own error), except the memory: the engine is never given less
 * than it starts in.
 */
export function narrowRoomLimits(narrowing: Partial<RoomLimits>): RoomLimits {
  return {
    timeMs: narrowed(ROOM_LIMITS.timeMs, narrowing.timeMs),
    memoryBytes: narrowed(ROOM_LIMITS.memoryBytes, narrowing.memoryBytes, ENGINE_START_BYTES),
    stackBytes: narrowed(ROOM_LIMITS.stackBytes, narrowing.stackBytes),
    resultChars: narrowed(ROOM_LIMITS.resultChars, narrowing.resultChars),
    hostCalls: narrowed(ROOM_LIMITS.hostCalls, narrowing.hostCalls),
    responseBodyChars: narrowed(ROOM_LIMITS.responseBodyChars, narrowing.responseBodyChars),
  };
}

/**
 * What one run is held to: its host's limits, with the time narrowed to
 * what the run asks for — within today's bounds, and never past the
 * host's own.
 */
export function limitsOfRun(hostLimits: RoomLimits, askedTimeMs: number | undefined): RoomLimits {
  return { ...hostLimits, timeMs: Math.min(hostLimits.timeMs, clampScriptTimeoutMs(askedTimeMs)) };
}
