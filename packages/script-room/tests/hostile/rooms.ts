/**
 * What every hostile case shares: a room with limits small enough that
 * a run that must be stopped is stopped soon, and the check that the
 * run after it starts clean — a fresh room finds nothing the hostile
 * script left, and every built-in as the engine made it.
 */

import { expect } from 'vitest';
import { type HostFunctions, openRoom, type Room, type RoomOutcome } from '../../src/engine/room';
import { narrowRoomLimits, type RoomLimits } from '../../src/limits';

export const MIB = 1024 * 1024;

export function hostileRoom(narrowing: Partial<RoomLimits> = {}, hostFunctions?: HostFunctions): Promise<Room> {
  return openRoom(narrowRoomLimits({ timeMs: 300, memoryBytes: 24 * MIB, ...narrowing }), hostFunctions);
}

/** One hostile text, run in a room of its own. */
export async function ran(
  text: string,
  narrowing: Partial<RoomLimits> = {},
  hostFunctions?: HostFunctions,
): Promise<RoomOutcome> {
  return (await hostileRoom(narrowing, hostFunctions)).run(text);
}

/** A text that reads what a hostile run before it could have left. */
export const CLEAN_PROBE = `[
  typeof leftBehind,
  typeof ({}).polluted,
  [1, 2].map((n) => n * 2).join(),
  JSON.stringify({ a: 1 }),
  "abc".slice(1),
  typeof setTimeout,
].join(" ")`;

/** What that text comes to in a room nothing was left in. */
export const CLEAN_ANSWER: RoomOutcome = { outcome: 'text', text: 'undefined undefined 2,4 {"a":1} bc undefined' };

export async function expectNextRunClean(): Promise<void> {
  expect(await ran(CLEAN_PROBE)).toEqual(CLEAN_ANSWER);
}
